# Pontos de Deposito por Transportadora

**Data:** 2026-04-09
**Status:** Aprovado
**Branch:** revisaoux11

## Objetivo

Mostrar na pagina de configuracoes de frete (ShippingSettings) os pontos de deposito/agencias proximos ao endereco do vendedor, agrupados por transportadora. O vendedor usa essa informacao para decidir quais transportadoras habilitar/desabilitar.

## Fluxo de Dados

```
Vendedor salva endereco (PersonalDataSettings)
  -> fire-and-forget: chama me-carrier-agencies com o CEP
  -> edge function busca agencias de todas as transportadoras (paralelo)
  -> grava em seller_addresses.nearby_agencies (JSONB)

Vendedor abre ShippingSettings
  -> le seller_addresses.nearby_agencies do banco
  -> se null -> fallback: chama me-carrier-agencies sob demanda
  -> exibe accordion por transportadora com agencias inline
```

## Banco de Dados

### Nova coluna em `seller_addresses`

```sql
ALTER TABLE seller_addresses
ADD COLUMN nearby_agencies JSONB DEFAULT NULL;
```

### Formato do JSONB

```json
{
  "fetched_at": "2026-04-09T14:30:00Z",
  "origin_cep": "01310100",
  "carriers": {
    "correios": {
      "agencies": [
        {
          "name": "AC Centro",
          "address": "Rua X, 100",
          "city": "Sao Paulo",
          "state": "SP",
          "postal_code": "01310100",
          "phone": "(11) 3333-4444"
        }
      ],
      "fallback_url": "https://www.correios.com.br/localize-sua-agencia",
      "fallback_label": "Buscar agencia dos Correios",
      "maps_search_url": "https://www.google.com/maps/search/..."
    },
    "jadlog": { "..." : "..." }
  }
}
```

- `fetched_at`: timestamp da busca, para saber se os dados estao velhos
- `origin_cep`: CEP usado na busca, para detectar se o endereco mudou
- `carriers`: mapa carrier_value -> dados (todas as 10 transportadoras)
- Cada carrier tem ate 3 agencias (mais proximas por distancia de CEP)
- `fallback_label`: texto do link de fallback (ex: "Buscar agencia dos Correios")
- Transportadoras sem companyId no ME (J&T, Buslog, TNT, Via Brasil): agencies=[], apenas fallback_url, fallback_label e maps_search_url

### RLS

Vendedor pode ler `nearby_agencies` da propria `seller_addresses`:

```sql
-- Ja deve existir policy de SELECT para seller_addresses
-- Verificar que cobre a nova coluna (JSONB nao precisa de policy separada)
```

## Edge Function: `me-carrier-agencies`

### Contrato

**Input (POST body):**
```json
{ "postal_code": "01310100" }
```

**Autenticacao:** Bearer token do vendedor via header Authorization.

**Comportamento:**
1. Autentica vendedor
2. Busca seller_profile.id pelo user_id
3. Para cada transportadora com companyId no ME, chama `/api/v2/me/shipment/agencies?postal_code=X&company=Y` em paralelo
4. Normaliza e ordena por proximidade (distancia de CEP)
5. Limita a 3 agencias por transportadora
6. Grava o JSON completo em `seller_addresses.nearby_agencies` onde `seller_id` e `is_default=true`
7. Retorna `{ success: true }` ou `{ error: "..." }`

**Output (sucesso):**
```json
{ "success": true }
```

**Output (erro):**
```json
{ "error": "mensagem" }
```

### Transportadoras e companyIds

| Carrier       | Value          | ME companyId | Tem agencias na API |
|---------------|----------------|--------------|---------------------|
| Correios      | correios       | 1            | Sim                 |
| Jadlog        | jadlog         | 2            | Sim                 |
| Loggi         | loggi          | 6            | Sim                 |
| Azul Cargo    | azul cargo     | 7            | Sim                 |
| LATAM Cargo   | latam cargo    | 14           | Sim                 |
| Sequoia       | sequoia        | 20           | Sim                 |
| J&T Express   | j&t express    | null         | Nao (so fallback)   |
| Buslog        | buslog         | null         | Nao (so fallback)   |
| TNT           | tnt            | null         | Nao (so fallback)   |
| Via Brasil    | via brasil     | null         | Nao (so fallback)   |

## Frontend

### `useSellerPersonalData` (hook de save do endereco)

Apos o save do endereco com sucesso, dispara fire-and-forget:

```ts
supabase.functions.invoke('me-carrier-agencies', {
  body: { postal_code: cep }
});
// sem await — nao bloqueia o save
```

### `ShippingSettings` (pagina de configuracoes de frete)

**Leitura dos dados:**
- Query em `seller_addresses` pegando `nearby_agencies` onde `is_default=true` e `is_active=true`
- Pode usar o seller_id do `useSellerProfile` que ja esta no componente

**Fallback (nearby_agencies === null):**
- Mostra loading
- Chama `me-carrier-agencies` com await
- Apos sucesso, refaz a query

**UI:**
- Secao "Pontos de Deposito" com accordion por transportadora
- Cada transportadora mostra ate 3 agencias inline (nome, endereco, cidade/UF, CEP, telefone)
- Transportadoras sem agencias na API mostram mensagem + links de fallback
- Links de Google Maps e site da transportadora em cada accordion
- Transportadoras desabilitadas aparecem com opacidade reduzida

### Secao "Local de Coleta"

Ja implementada nesta branch. Mostra o endereco do vendedor com botao "Editar" que leva a PersonalDataSettings.

## O que NAO muda

- `me-pickup-points` — intocada, continua servindo a pagina de pedidos
- Schema de `seller_addresses` fora da nova coluna
- Fluxo de toggles de transportadoras (blocked_carriers)
- `me-shipping-quote` — intocada

## Arquivos Afetados

| Arquivo | Mudanca |
|---------|---------|
| `supabase/functions/me-carrier-agencies/index.ts` | Adaptar: receber CEP, gravar no banco, remover logica de blocked_carriers |
| `src/hooks/seller/use-seller-personal-data.ts` | Adicionar fire-and-forget apos save do endereco |
| `src/pages/seller/settings/ShippingSettings.tsx` | Ler do banco em vez de chamar edge function |
| `src/pages/seller/settings/ShippingSettings.module.css` | Ja tem os estilos da sessao anterior |
| SQL (via dashboard) | `ALTER TABLE seller_addresses ADD COLUMN nearby_agencies JSONB DEFAULT NULL` |
