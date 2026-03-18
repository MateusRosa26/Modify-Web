# Preferências de Envio por Vendedor

**Data:** 2026-03-18
**Status:** Aprovado

## Problema

Vendedores querem evitar transportadoras específicas com as quais tiveram problemas. Hoje o `me-shipping-quote` retorna qualquer serviço disponível no Melhor Envio sem filtro por preferência do vendedor.

## Solução

Coluna `blocked_carriers` (array de texto, nomes normalizados em lowercase) em `seller_profiles`. O `me-shipping-quote` filtra os resultados do ME removendo transportadoras bloqueadas. Nova página de configuração no painel do vendedor.

## Dados

- **Tabela:** `seller_profiles`
- **Coluna nova:** `blocked_carriers text[] DEFAULT '{}'`
- **Valores:** nomes das transportadoras em lowercase (ex: `{"jadlog", "loggi"}`)
- **Array vazio** = aceita todas (comportamento atual, sem breaking change)
- **Matching:** `company.name` do ME normalizado com `.toLowerCase().trim()` comparado contra o array

## Lógica no `me-shipping-quote`

1. Após extrair `seller_id` dos produtos (linha ~183), buscar `blocked_carriers` com query adicional: `supabaseAdmin.from('seller_profiles').select('blocked_carriers').eq('id', seller_id).single()`
2. Receber resposta completa do ME API (array de serviços)
3. Filtrar: remover serviços cuja `company.name.toLowerCase().trim()` esteja no array `blocked_carriers`
4. Se zero serviços restarem → retornar erro 404: "Nenhuma opção de frete disponível para este endereço" (consistente com o 404 já usado na linha 371 para "No services available")
5. Recalcular cheapest/fastest apenas entre os serviços restantes
6. Retornar normalmente

## UI — Página `/seller/shipping-settings`

Lista de transportadoras com toggles (habilitado/desabilitado):

| Transportadora (label) | Valor no array (lowercase) |
|---|---|
| Correios | `correios` |
| Jadlog | `jadlog` |
| Loggi | `loggi` |
| Azul Cargo | `azul cargo` |
| LATAM Cargo | `latam cargo` |
| Sequoia | `sequoia` |
| J&T Express | `j&t express` |
| Buslog | `buslog` |
| TNT | `tnt` |
| Via Brasil | `via brasil` |

- Toggle **habilitado** (padrão) = transportadora aceita
- Toggle **desabilitado** = nome adicionado ao `blocked_carriers`
- **Mínimo 1 transportadora habilitada** — o último toggle ativo fica desabilitado (não pode ser desligado)
- Salvar atualiza `seller_profiles.blocked_carriers` via Supabase
- Aviso visual: "Se você bloquear muitas transportadoras, alguns compradores podem não ter opção de frete disponível"

## Rota e Navegação

- Nova rota: `/seller/shipping-settings` em `seller.routes.tsx` (padrão flat, igual `/seller/store-settings`)
- Componente: `src/pages/seller/settings/ShippingSettings.tsx`
- Link no sidebar: adicionado em `src/components/layout/SellerSidebar/SellerSidebar.tsx` no array `menuSections`, seção "Minha Loja", usando ícone `FiTruck`
- Label: "Configurações de Frete"

## Comportamento de borda

- **Vendedor bloqueia 9 de 10 transportadoras:** Permitido, comprador pode ter frete limitado
- **Vendedor tenta bloquear todas:** UI impede (mínimo 1 habilitada)
- **Vendedor bloqueia a única transportadora que atende um CEP:** Comprador vê "Nenhuma opção de frete disponível"
- **Pedidos existentes:** Não são afetados. Configuração só afeta cotações futuras
- **Novo vendedor:** `blocked_carriers` inicia vazio — aceita todas (zero fricção no onboarding)

## RLS

Verificar que a policy UPDATE existente em `seller_profiles` permite ao vendedor atualizar a coluna `blocked_carriers`. Se houver restrição por coluna, adicionar na migration.

## TypeScript

Atualizar interfaces em `src/hooks/seller/use-seller-profile.ts`:
- `SellerProfile`: adicionar `blocked_carriers: string[]`
- `UpdateSellerProfileData`: adicionar `blocked_carriers?: string[]`

O hook já usa `.select("*")`, então a coluna nova será retornada automaticamente após a migration.

## Arquivos impactados

| Arquivo | Mudança |
|---|---|
| `supabase/migrations/XXXXXXXXX_seller_blocked_carriers.sql` | ADD COLUMN + verificar RLS |
| `supabase/functions/me-shipping-quote/index.ts` | Buscar `blocked_carriers`, filtrar serviços |
| `src/pages/seller/settings/ShippingSettings.tsx` | Nova página com toggles |
| `src/app/routes/seller.routes.tsx` | Nova rota `/seller/shipping-settings` |
| `src/components/layout/SellerSidebar/SellerSidebar.tsx` | Link no sidebar |
| `src/hooks/seller/use-seller-profile.ts` | Atualizar interfaces TypeScript |

## Fora de escopo

- Filtro por serviço individual (ex: bloquear PAC mas permitir SEDEX) — granularidade por empresa apenas
- Restrições regionais (ex: não enviar para Norte)
- Markups de preço por transportadora
- Configuração de frete grátis por vendedor (já existe regra global)
- Busca dinâmica de transportadoras via API do ME (lista estática por ora)
