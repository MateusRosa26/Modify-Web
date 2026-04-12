# Checkout Layout Redesign — Design Spec

**Goal:** Redesenhar o layout do checkout transparente de multi-step (2 paginas) para pagina unica accordion, com visual neutro/clean alinhado aos melhores padroes de conversao (Amazon, Shopify, Stripe).

**Motivacao:** Perda de venda de R$600 por falha no checkout. Oportunidade de refazer o layout com foco em velocidade, confianca e zero distracao.

---

## 1. Direcao Visual

### Paleta do checkout
- **CTA principal:** `#2B2B2B` (escuro), hover `#1F1F1F` — transmite seriedade
- **Accent sutil:** `#E6A57E` (peach) — apenas em: icone de secao completada, borda do campo em focus, badges de trust
- **Background:** `#F5F4EF` (off-white do site) para a pagina, `#FFFFFF` para cards/containers
- **Texto primario:** `#171717`
- **Texto secundario:** `#6B7280`
- **Bordas:** `#E5E7EB`
- **Sucesso:** `#10B981` (verde)
- **Erro:** `#EF4444`

### Tipografia
- Fonte: Inter (ja usada no site)
- Titulos: 600-700 weight
- Labels: 500 weight, 0.8125rem
- Body: 400 weight, 0.875-1rem

### Forma
- Border-radius: 8px (cards, inputs, botoes)
- Sombras: `0 1px 3px rgba(0,0,0,0.1)` para cards
- Transicoes: `all 0.2s ease`

---

## 2. Estrutura: Pagina Unica Accordion

### Layout Desktop (>1024px)

```
┌──────────────────────────────────────────────────────────┐
│  [X] Cancelar              Finalizar Compra              │
├──────────────────────────────┬───────────────────────────┤
│                              │                           │
│  ACCORDION (main col)        │  RESUMO DO PEDIDO         │
│                              │  (sidebar sticky)         │
│  [1] Endereco de entrega     │                           │
│  [2] Frete                   │  [itens compactos]        │
│  [3] Pagamento               │  [cupom link]             │
│                              │  [totais]                 │
│  [CTA: Finalizar Compra]     │                           │
│                              │                           │
├──────────────────────────────┴───────────────────────────┤
```

- Grid: `1fr 380px`, gap `2rem`
- Sidebar: `position: sticky; top: 2rem`
- Container: `max-width: 1200px; margin: 0 auto; padding: 0 1rem`

### Layout Mobile/Tablet (<=1024px)

```
┌──────────────────────────────┐
│  [X]    Finalizar Compra     │
├──────────────────────────────┤
│  [Ver resumo ▼ R$ 607,90]   │  ← colapsavel
├──────────────────────────────┤
│  [1] Endereco                │
│  [2] Frete                   │
│  [3] Pagamento               │
│  [CTA: Finalizar Compra]     │
├──────────────────────────────┤
│  Total R$ 607,90   (sticky)  │
└──────────────────────────────┘
```

- Grid: `1fr` (coluna unica)
- Sidebar vira resumo colapsavel no topo
- Sticky total bar no bottom (ja implementado)

---

## 3. Accordion — Comportamento

### Estados de cada secao

Cada secao (endereco, frete, pagamento) tem 3 estados:

**Pendente (cinza, colapsada):**
- Numero + titulo em cinza
- Nao clicavel ate a secao anterior estar completa
- Altura minima: ~48px

**Ativa (expandida):**
- Numero em destaque (fundo escuro, texto branco)
- Conteudo visivel com animacao de expand (max-height transition)
- Borda esquerda accent sutil (2px peach)

**Completa (colapsada com resumo):**
- Checkmark verde no lugar do numero
- Linha resumida com dados preenchidos
- Link "Alterar" alinhado a direita
- Clicar "Alterar" reabre a secao e colapsa todas abaixo

### Fluxo automatico

**Usuario recorrente (tem endereco principal cadastrado):**
1. Pagina abre com secao **Endereco** ja completa/colapsada (endereco principal pre-selecionado)
2. Secao **Frete** ativa automaticamente (calculo de frete ja disparado)
3. Usuario seleciona frete → colapsa, **Pagamento** abre
4. Usuario preenche pagamento → CTA habilitado

**Usuario primeira compra (sem endereco salvo):**
1. Pagina abre com secao **Endereco** ativa
2. Usuario seleciona/cadastra endereco → colapsa, **Frete** abre automaticamente
3. Usuario seleciona frete → colapsa, **Pagamento** abre automaticamente
4. Usuario preenche pagamento → CTA habilitado

Se usuario clica "Alterar" no endereco:
- Endereco reabre
- Frete e Pagamento colapsam (podem precisar revalidar se endereco mudar)

Se usuario clica "Alterar" no frete:
- Frete reabre
- Pagamento colapsa

---

## 4. Secao 1: Endereco de Entrega

### Estado ativo (expandido)
- Titulo: "Endereco de entrega"
- Lista de enderecos cadastrados como radio cards (mesmo componente atual `CheckoutAddressSection`)
- Botao "Adicionar novo endereco" abre modal (manter modal atual)
- Ao selecionar, secao colapsa automaticamente apos 300ms

### Estado completo (colapsado)
```
✓ Endereco de entrega                          [Alterar]
  Rua das Flores, 123 - Apt 4B · Sao Paulo/SP · 01234-000
```
- Checkmark verde
- Endereco em 1 linha, texto secundario (#6B7280), font-size 0.875rem
- "Alterar" como link texto, cor `#E6A57E`

---

## 5. Secao 2: Frete

### Estado ativo (expandido)
- Titulo: "Opcoes de frete"
- Lista de opcoes de envio como radio cards (mesmo componente atual `CheckoutShippingSection`)
- Calculo de frete depende do endereco selecionado (ja implementado)

### Exibicao de datas de entrega
- O Melhor Envio retorna `min_days` e `max_days` — usar ambos
- Formato range: "Chega entre 1 e 4 de abril"
- Converter dias em datas reais: `new Date(Date.now() + days * 24 * 60 * 60 * 1000)`
- Usar `toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })`
- Se `min_days === max_days`, mostrar data unica: "Chega em 1 de abril"

### Estado completo (colapsado)
```
✓ Frete                                        [Alterar]
  PAC · Chega entre 1 e 4 de abril · R$ 18,90
```
- Mesmo padrao do endereco: checkmark + resumo 1 linha + "Alterar"
- Se frete gratis: "Economico · Chega entre 7 e 10 de abril · Gratis" com "Gratis" em verde

---

## 6. Secao 3: Pagamento

### Estado ativo (expandido)
- Titulo: "Pagamento"
- Todo o conteudo atual do `CheckoutPaymentStepV2`:
  - Tabs: Cartao | Pix
  - Card brand detection
  - Formulario do cartao com parcelas
  - Formulario do Pix (CPF)
  - Observacoes (textarea)
  - Trust badges
  - Processador badge (Mercado Pago)

### Estado pendente
- "Pagamento" em cinza com numero 3
- Nao expande ate frete estar selecionado

### Nao colapsa
- Secao de pagamento nao colapsa apos preenchida (diferente das outras)
- CTA "Finalizar Compra" fica abaixo dela

---

## 7. Resumo do Pedido (Sidebar / Colapsavel Mobile)

### Desktop: sidebar sticky

```
┌─────────────────────────────────┐
│  Resumo do Pedido               │
├─────────────────────────────────┤
│  [img48] Vestido Floral Longo   │
│          Tam M · Preto · Qty 1  │
│                      R$ 589,00  │
├─────────────────────────────────┤
│  [img48] Brinco Argola          │
│          Unico · Qty 2          │
│                       R$ 78,00  │
├─────────────────────────────────┤
│  Editar carrinho                │  ← link discreto
├─────────────────────────────────┤
│  Subtotal (3 itens)   R$ 667,00 │
│  Frete                 R$ 18,90 │
│  Desconto             -R$ 50,00 │  ← so se tiver cupom
│                                 │
│  Tem cupom de desconto? ▼       │  ← link que expande
│  ┌─────────────────┬─────────┐  │
│  │ MODIFY20        │ Aplicar │  │  ← input + botao
│  └─────────────────┴─────────┘  │
│                                 │
├─────────────────────────────────┤
│  Total              R$ 635,90   │  ← font-size 1.25rem, bold
│         ou 3x de R$ 211,96     │  ← font-size 0.75rem, cor secundaria
└─────────────────────────────────┘
```

### Mobile: colapsavel no topo

**Estado fechado:**
```
┌─────────────────────────────────────────┐
│  Ver resumo do pedido ▼    R$ 635,90    │
└─────────────────────────────────────────┘
```

**Estado aberto:** expande mostrando o mesmo conteudo da sidebar.

### Itens: somente leitura, compactos
- Thumbnail: 48x48px, border-radius 6px, object-fit cover
- Nome do produto: line-clamp-1, font-size 0.875rem
- Detalhes (cor/tamanho/qty): font-size 0.75rem, cor secundaria
- Preco alinhado a direita
- Sem botoes de editar/remover quantidade
- Link "Editar carrinho" abaixo dos itens — navega de volta pro carrinho

### Cupom
- Link "Tem cupom de desconto?" que ao clicar mostra input + botao "Aplicar"
- Input e botao inline (flex row)
- Cupom aplicado: mostra o codigo com "X" pra remover + valor do desconto nos totais

---

## 8. CTA — Finalizar Compra

### Aparencia
- Full-width dentro da coluna principal
- `background: #2B2B2B; color: #fff; border-radius: 8px`
- `font-size: 1.125rem; font-weight: 600; padding: 1rem`
- Hover: `background: #1F1F1F; transform: translateY(-1px); box-shadow`
- Texto: "Finalizar Compra · R$ 607,90"

### Estados
- **Desabilitado:** quando falta endereco, frete, ou dados de pagamento. Opacity 0.5.
- **Loading:** spinner + mensagens progressivas (ja implementado)
- **Habilitado:** todas as 3 secoes completas

### Posicao
- Abaixo da secao de pagamento, dentro da coluna principal
- No mobile, alem do botao inline, o sticky bottom bar continua mostrando o total

---

## 9. O que sai do checkout

| Elemento | Acao | Motivo |
|----------|------|--------|
| Step indicator (1-2) | Removido | Substituido pelo accordion |
| Botao "Voltar" | Removido | Accordion permite navegar entre secoes |
| Upsell banner | Movido pra confirmacao | Distracao no checkout |
| Controles de qty/remover nos itens | Removidos | Itens somente leitura, link "Editar carrinho" |
| Cores azuis (#3b82f6) | Substituidas | Botoes escuros, accent peach |

---

## 10. O que mantem intacto (zero mudanca)

| Elemento | Arquivo |
|----------|---------|
| processCardPayment / processPixPayment | useTransparentPayment.ts |
| useCreateOrder | useCreateOrder.ts |
| 3DS challenge modal | ThreeDsChallengeModal.tsx |
| Edge functions (mp-process-payment, mp-webhook) | supabase/functions/ |
| Card brand detection | CardBrandIcon.tsx |
| Installment selector | InstallmentSelector.tsx |
| Pix inline result com countdown | PixResultInline.tsx + usePixCountdown.ts |
| Trust badges | CheckoutTrustBadges.tsx |
| Inline validation + autocomplete | Dentro do form (ja no componente) |
| Smart retry + order number | Dentro do resultado (ja no componente) |
| Loading progressivo + beforeunload | Dentro do handler (ja no componente) |
| Pre-preenchimento CPF/nome | useQuery no componente |
| MobileStickyTotal | MobileStickyTotal.tsx |

---

## 11. Componentes: o que muda

### Novos componentes

| Componente | Responsabilidade |
|-----------|-----------------|
| `CheckoutAccordion.tsx` | Container do accordion — gerencia qual secao esta ativa, estados das secoes |
| `CheckoutAccordionSection.tsx` | Secao individual — header (numero/titulo/resumo), expand/collapse, animacao |
| `CheckoutSummaryCollapsible.tsx` | Resumo colapsavel mobile — "Ver resumo ▼ R$ X" |
| `CheckoutSummaryItems.tsx` | Lista compacta somente leitura dos itens |
| `CheckoutCouponInline.tsx` | Cupom inline no resumo — link + input expansivel |

### Componentes modificados

| Componente | Mudanca |
|-----------|---------|
| `CheckoutPageV2.tsx` | Refatorado: troca layout 2-step por accordion pagina unica |
| `CheckoutPage.module.css` | Layout atualizado: remove step-content, ajusta grid |
| `CheckoutOrderSummary.tsx` | Refatorado: usa novos sub-componentes (items, coupon) |
| `CheckoutPaymentStepV2.tsx` | Remove botao "Voltar", ajusta pra funcionar como secao do accordion |

### Componentes removidos

| Componente | Motivo |
|-----------|--------|
| `CheckoutStepIndicator.tsx` | Substituido pelo accordion |
| `CheckoutReviewStep.tsx` | Desmembrado nas secoes do accordion |

---

## 12. Responsividade

### Breakpoints

| Viewport | Layout | Resumo | CTA |
|----------|--------|--------|-----|
| >1024px | 2 colunas (main + sidebar 380px) | Sidebar sticky | Inline abaixo do pagamento |
| 768-1024px | 1 coluna | Colapsavel no topo | Inline + sticky bottom total |
| <768px | 1 coluna, padding reduzido | Colapsavel no topo | Inline + sticky bottom total |
| <480px | 1 coluna, padding minimo | Colapsavel no topo | Inline + sticky bottom total |

### Accordion no mobile
- Secoes ocupam 100% da largura
- Headers com min-height 48px (touch target)
- Animacao de expand: max-height transition 300ms
- "Alterar" link com min touch area 44x44px

---

## 13. Acessibilidade

- Accordion sections com `role="region"` e `aria-labelledby`
- Headers com `role="button"`, `aria-expanded`, `aria-controls`
- Focus management: ao expandir secao, focus vai pro primeiro elemento interativo
- Resumo colapsavel mobile: `aria-expanded` no trigger
- CTA desabilitado: `aria-disabled="true"` + tooltip explicando o que falta
- Todas as labels dos inputs ja tem `htmlFor` (manter)

---

## 14. Animacoes

| Elemento | Animacao | Duracao |
|----------|----------|---------|
| Secao expand/collapse | max-height + opacity | 300ms ease |
| Resumo mobile expand | max-height + opacity | 250ms ease |
| CTA hover | translateY(-1px) + shadow | 200ms ease |
| Secao completada | checkmark fade-in | 200ms ease |
| Cupom expand | height + opacity | 200ms ease |

---

## 15. Radio Cards — Estilo Customizado

Os cards de selecao de endereco e frete NAO usam `<input type="radio">` nativo. Usam indicador visual customizado:

```
┌──────────────────────────────────────────┐
│  (●) Casa                                │  ← bolinha preenchida peach
│      Rua das Flores, 123 - Apt 4B       │
│      Sao Paulo/SP · 01234-000           │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│  ( ) Trabalho                            │  ← bolinha vazia cinza
│      Av. Paulista, 1000                  │
│      Sao Paulo/SP · 01310-100           │
└──────────────────────────────────────────┘
```

- Indicador: circulo 20px com borda 2px. Selecionado: borda peach + circulo interno 10px peach. Nao selecionado: borda cinza, vazio.
- Card selecionado: `border: 2px solid #E6A57E; background: #fef7f2`
- Card nao selecionado: `border: 2px solid #e5e7eb; background: #fff`
- Transicao suave entre estados (150ms)

---

## 16. Parcela no Resumo

Abaixo do total no resumo do pedido, mostrar:
```
Total           R$ 607,90
           ou 3x de R$ 202,63
```
- Font-size 0.75rem, cor secundaria (#6b7280), alinhado a direita
- Fixo em 3x (nao muda com selecao de parcelas no formulario — e apenas informativo)
- Calculo simples: `total / 3` sem juros (referencia para atrair)

---

## 17. Fora de escopo (nao fazer)

| Item | Motivo |
|------|--------|
| Desconto no Pix | Precisa logica de backend por vendedor |
| Salvar metodo de pagamento | Nao temos essa feature implementada |
| Urgencia real ("compre em 2h") | Precisa dados de logistica em tempo real |
| Guest checkout | Requer auth, manter como esta |
