# Fix: Filtro de transportadoras bloqueadas na Edge Function me-shipping-quote

**Data:** 2026-04-09
**Branch:** `feature/seller-carrier-selection`
**Escopo:** Edge Function `me-shipping-quote/index.ts` (apenas)

## Problema

Quando um vendedor desativa transportadoras nas configurações de frete (mantendo apenas 1 ou poucas habilitadas), a seleção é ignorada no checkout: o cliente vê opções de frete de transportadoras que deveriam estar bloqueadas.

### Causa raiz

O filtro de transportadoras bloqueadas (bloco 14.1 da edge function) usa match exato de string:

```typescript
const isBlocked = blockedCarriers.includes(normalized);
```

Dois cenários causam vazamento:

1. **`company` vazio/null:** Se um serviço do ME não tem empresa identificada (`company` = `null`, `undefined` ou `""`), o `normalized` fica `""` e nunca bate com nenhum bloqueio. O serviço passa pelo filtro sem verificação.

2. **Nome divergente:** Se o ME retorna um nome ligeiramente diferente do valor armazenado (ex: `"Azul Cargo Express"` vs `"azul cargo"`), o match exato falha e o serviço vaza.

### Bug secundario encontrado (deployed vs local)

A versao deployada usa `??` ao inves de `||` no sort por tempo de entrega:

```typescript
// Deployada (bug): ?? nunca dispara porque Number() nunca retorna null/undefined
(Number(a.custom_delivery_time ?? a.delivery_time) ?? Infinity)

// Local (correto): || dispara quando Number() retorna 0 ou NaN
(Number(a.custom_delivery_time ?? a.delivery_time) || Infinity)
```

Isso pode causar ordenacao instavel quando `delivery_time` e `null`/`undefined`, resultando em selecao imprevisivel de "mais rapida".

## Solucao

Tres mudancas cirurgicas no filtro de transportadoras da edge function, mais o fix do sort que ja esta correto na versao local.

### Mudanca 1: Bloquear servicos sem empresa identificada

Quando o vendedor tem transportadoras bloqueadas e um servico chega sem `company` preenchido, bloquear por precaucao (nao sabemos de qual transportadora e).

**Antes:**
```typescript
const normalized = companyName.toLowerCase().trim();
const isBlocked = blockedCarriers.includes(normalized);
```

**Depois:**
```typescript
const normalized = companyName.toLowerCase().trim();
if (!normalized) {
  console.log(`🚫 Serviço ${svc.name} bloqueado: empresa não identificada`);
  return false;
}
const isBlocked = blockedCarriers.some(b => normalized.startsWith(b));
```

### Mudanca 2: Match por startsWith unidirecional

Trocar `blockedCarriers.includes(normalized)` por `blockedCarriers.some(b => normalized.startsWith(b))`.

Apenas uma direcao: o nome do ME comeca com o nome bloqueado. A direcao reversa (`b.startsWith(normalized)`) foi descartada por risco de falso positivo (ex: ME retorna `"via"` truncado matchando `"via brasil"`).

Isso cobre:
- `"azul cargo express".startsWith("azul cargo")` = true (ME retorna nome mais longo)
- `"tnt".startsWith("tnt")` = true (match exato continua funcionando)
- `"correios".startsWith("correios")` = true (match exato)

**Analise de falsos positivos:** nenhum dos valores em CARRIERS e prefixo de outro:
`correios`, `jadlog`, `loggi`, `azul cargo`, `latam cargo`, `sequoia`, `j&t express`, `buslog`, `tnt`, `via brasil`

### Mudanca 3: Log de debug dos nomes recebidos do ME

Adicionar log antes do filtro listando todos os nomes de empresa que o ME retornou, para monitorar divergencias em producao.

```typescript
if (blockedCarriers.length > 0) {
  const companyNames = withTotalPrice.map(svc => {
    const c = svc.company;
    return typeof c === 'string' ? c : c?.name ?? '(vazio)';
  });
  console.log('📦 Transportadoras recebidas do ME:', [...new Set(companyNames)]);
}
```

### Mudanca 4: Fix do sort (ja corrigido no local)

A versao local ja usa `||` ao inves de `??`. Ao fazer deploy, essa correcao vai junto automaticamente.

## Arquivos alterados

| Arquivo | Mudanca |
|---------|---------|
| `supabase/functions/me-shipping-quote/index.ts` | Bloco 14.1 (filtro) + sort delivery_time |

## O que NAO muda

- Frontend (ShippingSettings, useShippingCalculation, CheckoutShippingSection)
- Banco de dados (seller_profiles.blocked_carriers continua string[])
- Formato de resposta da edge function (`{ cheapest, fastest }`)
- Deploy coordenado nao necessario

## Cenarios de teste

| Cenario | Entrada | Esperado |
|---------|---------|----------|
| Vendedor bloqueia tudo exceto Correios | blocked_carriers: todos exceto "correios" | Apenas servicos Correios retornados |
| ME retorna servico sem company | company: null | Servico bloqueado (precaucao) |
| ME retorna nome longo | "Azul Cargo Express" vs bloqueio "azul cargo" | Servico bloqueado (startsWith) |
| Vendedor sem blocked_carriers | blocked_carriers: [] | Todos os servicos passam (sem filtro) |
| Apenas 1 servico valido apos filtro | validServices.length === 1 | cheapest === fastest, frontend mostra 1 opcao |
| delivery_time null em servico | delivery_time: null | Sort usa Infinity, servico vai pro final |

## Riscos

| Risco | Probabilidade | Mitigacao |
|-------|--------------|-----------|
| startsWith bloqueia transportadora errada | Muito baixa (nenhum CARRIER e prefixo de outro) | Verificado manualmente; bidirecional descartado por risco |
| Servico sem company era valido | Baixa (ME geralmente preenche) | Log permite detectar e ajustar se necessario |
| ME muda nomes radicalmente | Baixa (nomes sao de empresas reais) | Log de debug mostra nomes recebidos para monitoramento |

## Rollback

A versao atual deployada e **v47** (SHA: `ce703a3d96a58704ac48503b1f969c1d059951b089b3bcc161623eb0614c79e3`).

**Backup:** antes do deploy, salvar a versao atual da edge function:

```bash
# Salvar versao atual como backup
cp supabase/functions/me-shipping-quote/index.ts supabase/functions/me-shipping-quote/index.ts.backup-v47
```

**Rollback imediato:** se algo quebrar apos deploy, restaurar a versao anterior:

```bash
# Restaurar backup
cp supabase/functions/me-shipping-quote/index.ts.backup-v47 supabase/functions/me-shipping-quote/index.ts
# Re-deploy versao anterior
supabase functions deploy me-shipping-quote --project-ref ubbihsxoyvkprmtaqile
```

**Alternativa via git:**

```bash
# Reverter para o commit anterior a essa mudanca
git log --oneline -5  # achar o commit anterior
git checkout <commit-anterior> -- supabase/functions/me-shipping-quote/index.ts
supabase functions deploy me-shipping-quote --project-ref ubbihsxoyvkprmtaqile
```

**Tempo estimado de rollback:** < 2 minutos (1 comando de restore + 1 deploy).
