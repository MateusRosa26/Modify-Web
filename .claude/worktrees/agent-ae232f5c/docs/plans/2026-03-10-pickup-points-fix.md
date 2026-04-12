# Pickup Points Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Corrigir a integração de ponto de coleta mais próximo: consertar o crash da ME agencies API, melhorar a detecção de transportadora, armazenar `me_service_name` corretamente no pedido e entregar um fallback 100% funcional por transportadora.

**Architecture:** A função Edge `me-pickup-points` chama a `/api/v2/me/agencies` da ME, que está retornando HTML (200 com `<!DOCTYPE`) em vez de JSON — causando `SyntaxError` silenciado e `agencies: []` sempre. A correção adiciona verificação de `Content-Type` antes do `.json()`, logging real do response, e melhora o `detectCarrier` para cobrir todos os IDs conhecidos e ter fallback seguro. Paralelamente, o fluxo de criação de pedido é corrigido para persistir `me_service_name` desde a cotação de frete, passando pelo contexto de checkout até o INSERT em `order_shipments`.

**Tech Stack:** Deno (Edge Functions), React 19, TypeScript, Supabase, Vitest + React Testing Library

---

## Contexto: o que está quebrado hoje

| # | Problema | Causa raiz | Arquivo |
|---|----------|-----------|---------|
| 1 | ME agencies API retorna HTML, não JSON | URL retorna HTML 200 em vez de JSON → `SyntaxError` engolido no `catch` → `agencies: []` sempre | `supabase/functions/me-pickup-points/index.ts:256–270` |
| 2 | `carrier_name` pode exibir valor não-tratado | `companyName: serviceName ?? "Transportadora"` usa o campo bruto do banco quando `serviceName` não é nulo | `supabase/functions/me-pickup-points/index.ts:95` |
| 3 | IDs de transportadoras incompletos | Azul Cargo ID 12, LATAM Cargo ID 13, Jadlog Express 18, Mini Envios 19, Sequoia Expressa 21, TNT 22 não estão mapeados | `supabase/functions/me-pickup-points/index.ts:18–99` |
| 4 | `me_service_name` nunca armazenado | INSERT em `order_shipments` não inclui o nome do serviço → coluna sempre `null` → detecção depende 100% do `me_service_id` | `src/hooks/checkout/useCreateOrder.ts:225–238` |
| 5 | Fallback sem CEP pré-preenchido | URLs de fallback são páginas iniciais das transportadoras sem contexto de localização | `supabase/functions/me-pickup-points/index.ts:34–98` |

---

## Task 1: Corrigir `detectCarrier` — IDs completos e fallback seguro

**Files:**
- Modify: `supabase/functions/me-pickup-points/index.ts:18–99`

**Contexto:** A função `detectCarrier` mapeia nome/ID do serviço ME para informações da transportadora. Faltam vários IDs (12, 13, 18, 19, 21, 22) e o fallback genérico expõe `serviceName` como `companyName`, o que pode exibir qualquer valor do banco.

**Step 1: Substituir a função `detectCarrier` inteira**

Localizar a função entre as linhas 18–99 e substituir por:

```typescript
function detectCarrier(serviceName: string | null, serviceId: string | null): {
  companyId: number | null;
  companyName: string;
  searchUrl: string;
  fallbackLabel: string;
} {
  const name = (serviceName ?? "").toLowerCase();
  const id = serviceId ? String(serviceId).trim() : "";

  // Correios (IDs: 1-7)
  if (
    name.includes("pac") ||
    name.includes("sedex") ||
    name.includes("carta registrada") ||
    name.includes("mini envios") ||
    ["1", "2", "3", "4", "5", "6", "7", "19"].includes(id)
  ) {
    return {
      companyId: 1,
      companyName: "Correios",
      searchUrl: "https://www.correios.com.br/localize-sua-agencia",
      fallbackLabel: "Buscar agência dos Correios",
    };
  }

  // Jadlog (IDs: 8, 9, 18)
  if (name.includes("jadlog") || ["8", "9", "18"].includes(id)) {
    return {
      companyId: 2,
      companyName: "Jadlog",
      searchUrl: "https://www.jadlog.com.br/site/conteudo/filiais",
      fallbackLabel: "Buscar filial da Jadlog",
    };
  }

  // Loggi (IDs: 17, 23)
  if (name.includes("loggi") || ["17", "23"].includes(id)) {
    return {
      companyId: 6,
      companyName: "Loggi",
      searchUrl: "https://www.loggi.com/rastreamento",
      fallbackLabel: "Buscar ponto Loggi",
    };
  }

  // Azul Cargo (IDs: 12, 15)
  if (name.includes("azul") || ["12", "15"].includes(id)) {
    return {
      companyId: 7,
      companyName: "Azul Cargo",
      searchUrl: "https://www.voeazul.com.br/cargo/rastreamento",
      fallbackLabel: "Buscar ponto Azul Cargo",
    };
  }

  // LATAM Cargo (IDs: 13, 16)
  if (name.includes("latam") || ["13", "16"].includes(id)) {
    return {
      companyId: 14,
      companyName: "LATAM Cargo",
      searchUrl: "https://cargo.latam.com/br/rastreio",
      fallbackLabel: "Buscar ponto LATAM Cargo",
    };
  }

  // Sequoia (IDs: 20, 21)
  if (name.includes("sequoia") || ["20", "21"].includes(id)) {
    return {
      companyId: 20,
      companyName: "Sequoia",
      searchUrl: "https://www.sequoialog.com.br/rastreio",
      fallbackLabel: "Buscar ponto Sequoia",
    };
  }

  // TNT (ID: 22)
  if (name.includes("tnt") || ["22"].includes(id)) {
    return {
      companyId: null,
      companyName: "TNT",
      searchUrl: "https://www.tnt.com/express/pt_br/site/home.html",
      fallbackLabel: "Buscar ponto TNT",
    };
  }

  // Via Brasil (IDs: 10, 11, 14)
  if (name.includes("via brasil") || ["10", "11", "14"].includes(id)) {
    return {
      companyId: null,
      companyName: "Via Brasil",
      searchUrl: "https://www.viabrasiltransportes.com.br",
      fallbackLabel: "Buscar ponto Via Brasil",
    };
  }

  // Genérico/desconhecido — NUNCA expor serviceName como companyName
  return {
    companyId: null,
    companyName: "Transportadora",
    searchUrl: "",
    fallbackLabel: "Verificar ponto de coleta",
  };
}
```

**Step 2: Commit**

```bash
git add supabase/functions/me-pickup-points/index.ts
git commit -m "fix: expand detectCarrier service IDs and sanitize fallback companyName"
```

---

## Task 2: Melhorar URLs de fallback com CEP pré-preenchido

**Files:**
- Modify: `supabase/functions/me-pickup-points/index.ts:296–299` (função `buildMapsSearchUrl`)

**Contexto:** Atualmente o único link contextualizado é o Google Maps genérico. Cada transportadora tem uma URL de busca melhor que pode incluir o CEP. Além disso, `buildMapsSearchUrl` deve ser melhorada para queries mais específicas.

**Step 1: Substituir `buildMapsSearchUrl` e adicionar `buildCarrierSearchUrl`**

Localizar `buildMapsSearchUrl` (perto do final do arquivo) e substituir + adicionar:

```typescript
/** Gera URL de busca no Google Maps para a transportadora mais próxima do CEP */
function buildMapsSearchUrl(carrierName: string, cep: string): string {
  // Formatar CEP com hífen para melhor resultado no Maps (ex: 01310-100)
  const cepFormatted = cep.length === 8
    ? `${cep.slice(0, 5)}-${cep.slice(5)}`
    : cep;
  const query = encodeURIComponent(`${carrierName} próximo ao CEP ${cepFormatted}`);
  return `https://www.google.com/maps/search/${query}`;
}

/** Gera URL de localização da transportadora com CEP pré-preenchido quando disponível */
function buildCarrierSearchUrl(carrierName: string, cep: string): string {
  switch (carrierName) {
    case "Correios":
      // Busca de agências dos Correios com CEP
      return `https://www2.correios.com.br/sistemas/agencias/agenciasPlataforma.cfm?cep=${cep}`;
    case "Jadlog":
      // Site de filiais da Jadlog (não tem CEP via URL, Maps é melhor)
      return buildMapsSearchUrl("Jadlog Filial", cep);
    default:
      return buildMapsSearchUrl(carrierName, cep);
  }
}
```

**Step 2: Atualizar o retorno da função principal para usar `buildCarrierSearchUrl`**

Localizar onde `fallback_url` é construído (duas ocorrências: dentro do bloco de token não encontrado, ~linha 219, e no retorno final, ~linha 276). Em **ambos**, trocar:

```typescript
// ANTES:
fallback_url: carrier.searchUrl,

// DEPOIS:
fallback_url: carrier.searchUrl || buildCarrierSearchUrl(carrier.companyName, originCep),
```

Assim, quando `carrier.searchUrl` está vazio (genérico), usa o Google Maps com CEP.

**Step 3: Commit**

```bash
git add supabase/functions/me-pickup-points/index.ts
git commit -m "fix: add CEP-aware carrier fallback URLs in pickup points function"
```

---

## Task 3: Consertar a chamada à ME agencies API — safe JSON parsing e logging real

**Files:**
- Modify: `supabase/functions/me-pickup-points/index.ts:235–271`

**Contexto:** O erro atual é `SyntaxError: Unexpected token '<'` — a API retorna HTML 200 em vez de JSON. O código não verifica o `Content-Type` antes de chamar `.json()`, e o `catch` é silencioso. A correção verifica o content-type, loga o status e um trecho do body antes de tentar parsear, e trata o HTML graciosamente.

**Step 1: Substituir o bloco de chamada à ME agencies API (linhas ~234–271)**

```typescript
// 7. Chamar ME API para buscar agências próximas
let agencies: object[] = [];
try {
  const params = new URLSearchParams({ postal_code: originCep });
  if (carrier.companyId !== null) {
    params.set("company_id", String(carrier.companyId));
  }

  const agenciesRes = await fetch(
    `${baseUrl}/api/v2/me/agencies?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Modify-Web/1.0 (contato@modifybr.com.br)",
      },
    },
  );

  const contentType = agenciesRes.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json") || contentType.includes("text/json");

  if (!agenciesRes.ok) {
    const bodySnippet = await agenciesRes.text().then((t) => t.slice(0, 200));
    console.warn(
      `[me-pickup-points] ME agencies HTTP ${agenciesRes.status}: content-type="${contentType}" body="${bodySnippet}"`,
    );
  } else if (!isJson) {
    // API retornou 200 mas com HTML — endpoint pode ter mudado ou token rejeitado com redirect
    const bodySnippet = await agenciesRes.text().then((t) => t.slice(0, 200));
    console.warn(
      `[me-pickup-points] ME agencies retornou content-type não-JSON: "${contentType}". ` +
        `Primeiros 200 chars: "${bodySnippet}"`,
    );
  } else {
    const raw = await agenciesRes.json();
    // A API pode retornar array ou objeto paginado { data: [...] }
    if (Array.isArray(raw)) {
      agencies = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      agencies = raw.data;
    } else if (typeof raw === "object" && raw !== null) {
      agencies = Object.values(raw).filter((v) => typeof v === "object" && v !== null);
    }
    console.log(`[me-pickup-points] ME agencies retornou ${agencies.length} agência(s) para CEP ${originCep}`);
  }
} catch (err) {
  console.warn("[me-pickup-points] Erro inesperado ao chamar ME agencies API:", err);
}
```

**Step 2: Verificar que o restante do arquivo está intacto — comparar linhas 272 em diante**

O bloco de retorno final (a partir do `// 8. Retornar resultado`) deve permanecer igual:
```typescript
return jsonResponse({
  success: true,
  data: {
    carrier_name: carrier.companyName,
    service_name: serviceName,
    origin_cep: originCep,
    agencies,
    fallback_url: carrier.searchUrl || buildCarrierSearchUrl(carrier.companyName, originCep),
    fallback_label: carrier.fallbackLabel,
    maps_search_url: buildMapsSearchUrl(carrier.companyName, originCep),
  },
}, 200);
```

**Step 3: Commit**

```bash
git add supabase/functions/me-pickup-points/index.ts
git commit -m "fix: safe JSON parsing in ME agencies API call with content-type check and real logging"
```

---

## Task 4: Persistir `me_service_name` no pedido — CheckoutContext

**Files:**
- Modify: `src/contexts/CheckoutContext.tsx:6–21` (interface + estado)

**Contexto:** `CheckoutState.selectedShippingId` armazena o ID do serviço mas não o nome. O nome (ex.: "PAC", "SEDEX") está disponível no `ShippingOption` quando o usuário seleciona o frete, mas não é persistido em nenhum lugar.

**Step 1: Adicionar `selectedShippingName` ao `CheckoutState` e à assinatura de `setShipping`**

```typescript
// ANTES — CheckoutState interface:
export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  shippingCost: number;
  couponCode: string | null;
  discountAmount: number;
}

// DEPOIS:
export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  selectedShippingName: string | null;   // ← novo
  shippingCost: number;
  couponCode: string | null;
  discountAmount: number;
}
```

```typescript
// ANTES — CheckoutContextType:
setShipping: (shippingId: string, cost: number) => void;

// DEPOIS:
setShipping: (shippingId: string, cost: number, name?: string) => void;
```

**Step 2: Atualizar o estado inicial e a implementação de `setShipping`**

```typescript
// ANTES — estado inicial:
const [state, setState] = useState<CheckoutState>({
  selectedAddressId: null,
  selectedShippingId: null,
  shippingCost: 0,
  couponCode: null,
  discountAmount: 0,
});

// DEPOIS:
const [state, setState] = useState<CheckoutState>({
  selectedAddressId: null,
  selectedShippingId: null,
  selectedShippingName: null,   // ← novo
  shippingCost: 0,
  couponCode: null,
  discountAmount: 0,
});
```

```typescript
// ANTES — setShipping:
const setShipping = useCallback(async (shippingId: string, cost: number) => {
  setState(prev => ({
    ...prev,
    selectedShippingId: shippingId,
    shippingCost: cost,
  }));
  // ... tracking

// DEPOIS:
const setShipping = useCallback(async (shippingId: string, cost: number, name?: string) => {
  setState(prev => ({
    ...prev,
    selectedShippingId: shippingId,
    selectedShippingName: name ?? null,   // ← novo
    shippingCost: cost,
  }));
  // ... tracking (restante inalterado)
```

**Step 3: Commit**

```bash
git add src/contexts/CheckoutContext.tsx
git commit -m "feat: add selectedShippingName to CheckoutContext state"
```

---

## Task 5: Persistir `me_service_name` — CheckoutShippingSection passa o nome

**Files:**
- Modify: `src/components/checkout/CheckoutShippingSection.tsx:7–29`

**Contexto:** `handleSelect` chama `onShippingSelect(optionId, price)` mas não passa `option.name`. Precisa passar o nome do serviço para que o contexto possa armazená-lo.

**Step 1: Atualizar prop `onShippingSelect` e `handleSelect`**

```typescript
// ANTES — interface props:
onShippingSelect: (shippingId: string, price: number) => void;

// DEPOIS:
onShippingSelect: (shippingId: string, price: number, name?: string) => void;
```

```typescript
// ANTES — handleSelect:
const handleSelect = (optionId: string, originalPrice: number) => {
  onShippingSelect(optionId, isFreeShipping ? 0 : originalPrice);
};

// DEPOIS:
const handleSelect = (optionId: string, originalPrice: number, name?: string) => {
  onShippingSelect(optionId, isFreeShipping ? 0 : originalPrice, name);
};
```

**Step 2: Passar `option.name` nas chamadas de `handleSelect` (duas ocorrências, linhas ~70 e ~77)**

```tsx
// ANTES (linha ~70):
onClick={() => handleSelect(option.id, option.price)}
// DEPOIS:
onClick={() => handleSelect(option.id, option.price, option.name)}

// ANTES (linha ~77):
onChange={() => handleSelect(option.id, option.price)}
// DEPOIS:
onChange={() => handleSelect(option.id, option.price, option.name)}
```

**Step 3: Commit**

```bash
git add src/components/checkout/CheckoutShippingSection.tsx
git commit -m "feat: pass shipping option name through onShippingSelect callback"
```

---

## Task 6: Persistir `me_service_name` — useCreateOrder armazena o nome

**Files:**
- Modify: `src/hooks/checkout/useCreateOrder.ts:6–15` (interface)
- Modify: `src/hooks/checkout/useCreateOrder.ts:225–238` (INSERT)

**Contexto:** `CreateOrderData` não tem campo para o nome do serviço. O INSERT em `order_shipments` não inclui `me_service_name`.

**Step 1: Adicionar `shippingOptionName` à interface**

```typescript
// ANTES:
export interface CreateOrderData {
  cartItems: CartItem[];
  subtotal: number;
  shippingAddressId: string;
  shippingCost: number;
  shippingOptionId: string;
  couponCode?: string | null;
  discountAmount: number;
  customerNotes?: string;
}

// DEPOIS:
export interface CreateOrderData {
  cartItems: CartItem[];
  subtotal: number;
  shippingAddressId: string;
  shippingCost: number;
  shippingOptionId: string;
  shippingOptionName?: string | null;  // ← novo
  couponCode?: string | null;
  discountAmount: number;
  customerNotes?: string;
}
```

**Step 2: Incluir `me_service_name` no INSERT de `order_shipments` (~linha 225)**

```typescript
// ANTES:
const { error: shipmentError } = await supabase
  .from('order_shipments')
  .insert({
    order_id: order.id,
    me_service_id: data.shippingOptionId,
    destination_address_id: data.shippingAddressId,
    origin_postal_code: originPostalCode || null,
    weight_kg: weightKg,
    height_cm: maxHeight,
    width_cm: maxWidth,
    length_cm: maxLength,
    shipping_cost: data.shippingCost,
    status: 'QUOTED',
  });

// DEPOIS:
const { error: shipmentError } = await supabase
  .from('order_shipments')
  .insert({
    order_id: order.id,
    me_service_id: data.shippingOptionId,
    me_service_name: data.shippingOptionName ?? null,   // ← novo
    destination_address_id: data.shippingAddressId,
    origin_postal_code: originPostalCode || null,
    weight_kg: weightKg,
    height_cm: maxHeight,
    width_cm: maxWidth,
    length_cm: maxLength,
    shipping_cost: data.shippingCost,
    status: 'QUOTED',
  });
```

**Step 3: Commit**

```bash
git add src/hooks/checkout/useCreateOrder.ts
git commit -m "feat: store me_service_name in order_shipments at order creation"
```

---

## Task 7: Passar `shippingOptionName` nos dois passos de pagamento

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:81–90`
- Modify: `src/components/checkout/CheckoutPaymentStep.tsx:86–95`

**Contexto:** Ambos os componentes chamam `createOrder(...)` com `state` do `CheckoutContext`. Agora que `state.selectedShippingName` existe, basta adicioná-lo ao objeto.

**Step 1: `CheckoutPaymentStepV2.tsx` — adicionar `shippingOptionName`**

```typescript
// ANTES:
const order = await createOrder({
  cartItems,
  subtotal: totalPrice,
  shippingAddressId: state.selectedAddressId!,
  shippingCost: state.shippingCost,
  shippingOptionId: state.selectedShippingId!,
  couponCode: state.couponCode,
  discountAmount: state.discountAmount,
  customerNotes,
});

// DEPOIS:
const order = await createOrder({
  cartItems,
  subtotal: totalPrice,
  shippingAddressId: state.selectedAddressId!,
  shippingCost: state.shippingCost,
  shippingOptionId: state.selectedShippingId!,
  shippingOptionName: state.selectedShippingName,   // ← novo
  couponCode: state.couponCode,
  discountAmount: state.discountAmount,
  customerNotes,
});
```

**Step 2: `CheckoutPaymentStep.tsx` — adicionar `shippingOptionName`**

```typescript
// ANTES:
const order = await createOrder({
  cartItems,
  subtotal: totalPrice,
  shippingAddressId: state.selectedAddressId,
  shippingCost: state.shippingCost,
  shippingOptionId: state.selectedShippingId,
  couponCode: state.couponCode,
  discountAmount: state.discountAmount,
  customerNotes,
});

// DEPOIS:
const order = await createOrder({
  cartItems,
  subtotal: totalPrice,
  shippingAddressId: state.selectedAddressId,
  shippingCost: state.shippingCost,
  shippingOptionId: state.selectedShippingId,
  shippingOptionName: state.selectedShippingName,   // ← novo
  couponCode: state.couponCode,
  discountAmount: state.discountAmount,
  customerNotes,
});
```

**Step 3: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStep.tsx
git commit -m "feat: pass shippingOptionName from checkout state to createOrder"
```

---

## Task 8: Rodar testes e build

**Step 1: Rodar suite de testes**

```bash
npm run test
```

Expected: `Tests  13 passed (13)` — nenhum dos testes existentes é afetado (eles mockam `useCheckoutContext` e `useCreateOrder`). Se houver falha, verificar se o mock do `useCheckoutContext` precisa incluir `selectedShippingName`.

**Step 2: Se necessário, atualizar mock em `CheckoutPaymentStep3ds.test.tsx`**

Caso o teste falhe com erro de TypeScript/runtime no mock do contexto, adicionar `selectedShippingName: null` ao mock state (linha ~19 do arquivo):

```typescript
// src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx — linha ~18
vi.mock('@contexts/CheckoutContext', () => ({
  useCheckoutContext: () => ({
    state: {
      selectedAddressId: 'addr1',
      selectedShippingId: 'ship1',
      selectedShippingName: null,      // ← adicionar se necessário
      shippingCost: 10,
      discountAmount: 0,
      couponCode: null,
    },
  }),
}));
```

**Step 3: Rodar build**

```bash
npm run build
```

Expected: Build bem-sucedido sem erros TypeScript. A única mensagem esperada é o aviso de chunk > 500 kB (pré-existente).

**Step 4: Commit final se build passou**

```bash
git add .
git commit -m "test: verify all tests pass after pickup points and me_service_name fixes"
```

---

## Task 9: Deploy da Edge Function

**Step 1: Deploy `me-pickup-points` via Supabase MCP**

Usar a ferramenta MCP do Supabase para fazer deploy da função atualizada:

```
mcp__supabase__deploy_edge_function(
  function_name: "me-pickup-points",
  // conteúdo do arquivo atualizado
)
```

**Step 2: Verificar deploy nos logs do Supabase**

Após o deploy, chamar manualmente o endpoint e verificar nos logs do Supabase Edge Functions:
- Não deve mais aparecer `SyntaxError: Unexpected token '<'`
- Deve aparecer `[me-pickup-points] ME agencies HTTP NNN: content-type="text/html" body="..."` (mostrando o status real)
- Isso revelará o próximo passo: se for 401 → problema de token/scope; se for 404 → URL errada; se for 200 com HTML → redirect ou WAF

**Step 3: Commit de confirmação**

```bash
git add supabase/functions/me-pickup-points/index.ts
git commit -m "deploy: update me-pickup-points edge function with agency API fix"
```

---

## Notas de debugging pós-deploy

Após o deploy e primeiro teste real, verificar nos logs qual é o status HTTP real da ME agencies API:

| Status retornado | Diagnóstico | Próximo passo |
|-----------------|-------------|---------------|
| `HTTP 401` | Token sem scope para `/agencies` | Verificar se o token ME tem permissão para este endpoint |
| `HTTP 404` | URL do endpoint incorreta | Consultar documentação ME: pode ser `/api/v2/me/agencies/search` ou similar |
| `HTTP 200` com HTML | Redirect ou WAF bloqueando | Testar com `curl` direto com o mesmo token para confirmar |
| `HTTP 200` com JSON | Fix funcionou, `agencies` agora populado | Verificar campos retornados vs. parsing esperado |

Se o problema for URL (404), a url correta pode ser testada via Supabase → Edge Functions → Logs com um `curl` manual:
```bash
curl -s -H "Authorization: Bearer SEU_TOKEN_ME" \
  "https://melhorenvio.com.br/api/v2/me/agencies?postal_code=01310100&company_id=1"
```
