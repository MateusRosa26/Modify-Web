# Brainstorm: Sistema de Referral / Afiliados / Indicação

> **Data:** 2026-03-31
> **Status:** Em andamento — fase de perguntas de clarificação
> **Branch:** a definir

---

## Resumo do Sistema

Três programas separados para incentivar pessoas a venderem/indicarem produtos da Modify:

| Programa | Quem | Como entra | Incentivo | Código/Link |
|----------|------|------------|-----------|-------------|
| **Indicação (Cliente)** | Compradores existentes da Modify | Automático ao comprar | Metas progressivas → cupons de desconto | Código + link rastreável |
| **Afiliado Aberto** | Qualquer pessoa | Se cadastra livremente | % menor de cashback sobre vendas | Código + link rastreável |
| **Influenciador/Parceiro** | Convidado pela Modify | Convite manual da equipe | % maior de cashback sobre vendas | Código + link rastreável |

**Os programas são separados** — cliente tem código de indicação (ganha cupons), afiliado/influenciador tem código de afiliado (ganha cashback). São programas diferentes que podem coexistir na mesma pessoa.

---

## Decisões já tomadas

### 1. Base de cálculo da comissão/cashback
**Valor do produto após descontos, sem frete.**

Exemplo: pedido R$100, cupom R$10, frete R$20 → base = R$90. Afiliado com 5% ganha R$4,50.

### 2. Modelo de pagamento do cashback (afiliado/influenciador)
**Saque via PIX, manual.** O afiliado acumula saldo, solicita saque, a equipe Modify recebe notificação e faz o PIX manualmente. Sem automação de pagamento por enquanto.

### 3. Programa de Indicação (clientes)
**Metas progressivas.** Múltiplos níveis baseados em quantidade de indicações que resultaram em compra.

Exemplo (valores a definir):
- 3 indicações que compraram → cupom de 5%
- 5 indicações → cupom de 10%
- 10 indicações → cupom de 15%

### 4. Rastreamento
**Código texto + link com parâmetro.** Cada participante (dos 3 programas) tem:
- Um código único (ex: `MARIA10`) que o comprador pode digitar no checkout
- Um link rastreável (ex: `modifybr.com.br?ref=ABC123`) que salva cookie/localStorage e atribui a venda automaticamente

### 5. Separação dos programas
**Sistemas separados.** Cliente tem código de indicação (ganha cupons por metas), afiliado/influenciador tem código de afiliado (ganha cashback %). São programas diferentes. Uma pessoa pode participar de ambos.

---

## Decisões tomadas (continuação)

### 6. Percentuais de cashback
**Sistema de tiers progressivos.** O cashback aumenta conforme o afiliado vende mais. Limite máximo de 10% (a empresa retém 15% por venda, então o cashback nunca pode exceder isso). Valores preliminares: 3% → 5% → 7% (a refinar depois). Os tiers e thresholds serão definidos na fase de refinamento.

### 7. Programa de indicação (clientes) — mecânica dupla
**Benefício bidirecional:**
- **Indicado** (quem recebe o link/código): ganha um desconto na compra
- **Indicador** (quem indicou): ganha um cupom de uso único quando o indicado compra

Os valores exatos dos descontos/cupons serão definidos na fase de refinamento.

### 8. Cookie e prioridade de rastreamento
- **Duração do cookie:** 7 dias
- **Prioridade:** código digitado no checkout prevalece sobre o cookie do link. Justificativa: o código é o que gera o desconto para o comprador, então deve estar vinculado ao afiliado que gerou aquele desconto.

---

### 9. Cadastro do afiliado aberto
**Conta Modify existente com ativação de perfil.** O afiliado usa sua conta normal da Modify e ativa o programa de afiliado na área logada, preenchendo dados adicionais (chave PIX, etc.). Página pública `/afiliados` explica o programa e direciona ao cadastro/login. **Aprovação manual** pela equipe Modify inicialmente.

### 10. Dashboards
- **Afiliado:** painel próprio com vendas atribuídas, comissões, saldo acumulado, histórico de saques
- **Cliente (indicação):** visualização do progresso das metas de indicação e cupons ganhos
- **Admin:** painel de controle de comissões, gerenciamento de afiliados, aprovação de saques, relatórios

### 11. Regras de negócio
- **Valor mínimo para saque:** R$50 inicialmente (aumentar para R$100 futuramente)
- **Quarentena da comissão:** 14 dias após a compra (prevenir estornos)
- **Comissão na própria compra:** NÃO permitida
- **Limite de comissão por pedido/mês:** sem limite definido por enquanto

---

### 12. Notificações
**Todos os cenários:**
- **Para o afiliado:** email quando nova venda é atribuída; quando saque é aprovado/pago
- **Para o cliente (indicação):** email quando atinge uma meta de indicação
- **Para a equipe Modify:** notificação quando saque é solicitado; quando novo afiliado pede aprovação

### 13. Cadastro do afiliado
**Página pública `/afiliados`** explica o programa + CTA para cadastro/login. Ativação dentro da área logada (conta Modify existente). Dados adicionais: chave PIX, etc.

### 14. Admin
**Painel admin completo:** gerenciar afiliados, ajustar %, aprovar/rejeitar afiliados, aprovar saques, ver relatórios de comissões.

---

> **Status:** ✅ Brainstorm completo. Todas as perguntas respondidas. Ajustes finos (valores exatos de %, tiers, cupons) serão feitos após feature funcional.

---

## Contexto técnico relevante

### Modelo de receita atual
- Taxa fixa de 15% por venda (planos de seller foram removidos)
- A comissão do afiliado sai da receita da Modify (dos 15%), não do seller

### Sistema de cupons existente
- Tabela `coupons` com `seller_id` (NULL = plataforma, UUID = seller)
- Hooks: `useValidateCoupon`, `use-seller-coupons`, `use-public-coupons`
- Cupons já funcionam no checkout

### Checkout
- Mercado Pago (crédito, débito, PIX)
- Edge Functions para processamento de pagamento
- Orders + order_items no Supabase

### Autenticação
- Supabase Auth com PKCE flow
- Roles: buyer, seller (sem role de afiliado ainda)
