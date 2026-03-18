# Preferências de Envio por Vendedor

**Data:** 2026-03-18
**Status:** Aprovado

## Problema

Vendedores querem evitar transportadoras específicas com as quais tiveram problemas. Hoje o `me-shipping-quote` retorna qualquer serviço disponível no Melhor Envio sem filtro por preferência do vendedor.

## Solução

Coluna `blocked_carriers` (array de texto) em `seller_profiles`. O `me-shipping-quote` filtra os resultados do ME removendo transportadoras bloqueadas. Nova página de configuração no painel do vendedor.

## Dados

- **Tabela:** `seller_profiles`
- **Coluna nova:** `blocked_carriers text[] DEFAULT '{}'`
- **Valores:** nomes das transportadoras como retornados pelo ME (ex: `{"Jadlog", "Loggi"}`)
- **Array vazio** = aceita todas (comportamento atual, sem breaking change)

## Lógica no `me-shipping-quote`

1. Buscar `blocked_carriers` do seller via `seller_id` extraído dos produtos (query adicional ou join com `seller_profiles`)
2. Receber resposta completa do ME API (array de serviços)
3. Filtrar: remover serviços cuja `company.name` (case-insensitive) esteja no array `blocked_carriers`
4. Se zero serviços restarem → retornar erro 404: "Nenhuma opção de frete disponível para este endereço"
5. Recalcular cheapest/fastest apenas entre os serviços restantes
6. Retornar normalmente

## UI — Página `/seller/settings/shipping`

Lista de transportadoras com toggles (habilitado/desabilitado):

| Transportadora | Valor no array |
|---|---|
| Correios | `Correios` |
| Jadlog | `Jadlog` |
| Loggi | `Loggi` |
| Azul Cargo | `Azul Cargo` |
| LATAM Cargo | `LATAM Cargo` |
| Sequoia | `Sequoia` |
| J&T Express | `J&T Express` |
| Buslog | `Buslog` |
| TNT | `TNT` |
| Via Brasil | `Via Brasil` |

- Toggle **habilitado** (padrão) = transportadora aceita
- Toggle **desabilitado** = nome adicionado ao `blocked_carriers`
- Salvar atualiza `seller_profiles.blocked_carriers` via Supabase
- Aviso visual: "Se você bloquear muitas transportadoras, alguns compradores podem não ter opção de frete disponível"

## Rota e Navegação

- Nova rota: `/seller/settings/shipping` em `seller.routes.tsx`
- Componente: `src/pages/seller/settings/ShippingSettings.tsx`
- Link no sidebar do `SellerLayout`: "Configurações de Frete" (ícone de caminhão)

## Comportamento de borda

- **Vendedor bloqueia todas as transportadoras:** O comprador vê "Nenhuma opção de frete disponível"
- **Vendedor bloqueia a única transportadora que atende um CEP:** Mesmo comportamento — sem frete disponível
- **Pedidos existentes:** Não são afetados. Configuração só afeta cotações futuras
- **Novo vendedor:** `blocked_carriers` inicia vazio — aceita todas (zero fricção no onboarding)

## Arquivos impactados

| Arquivo | Mudança |
|---|---|
| `supabase/migrations/XXXXXXXXX_seller_blocked_carriers.sql` | ADD COLUMN `blocked_carriers text[] DEFAULT '{}'` |
| `supabase/functions/me-shipping-quote/index.ts` | Buscar `blocked_carriers`, filtrar serviços |
| `src/pages/seller/settings/ShippingSettings.tsx` | Nova página com toggles |
| `src/app/routes/seller.routes.tsx` | Nova rota `/seller/settings/shipping` |
| `src/components/layout/SellerLayout/SellerLayout.tsx` | Link no sidebar |
| `src/hooks/seller/use-seller-profile.ts` | Incluir `blocked_carriers` no select |

## Fora de escopo

- Filtro por serviço individual (ex: bloquear PAC mas permitir SEDEX) — granularidade por empresa apenas
- Restrições regionais (ex: não enviar para Norte)
- Markups de preço por transportadora
- Configuração de frete grátis por vendedor (já existe regra global)
