# Teste Manual — Migração CSS Modules: OrdersManagement

**Data:** 2026-03-26
**Arquivos alterados:**
- `src/pages/seller/orders/OrdersManagement.module.css` (novo, substitui .css)
- `src/pages/seller/orders/OrdersManagement.tsx`
- `src/components/orders/OrderDetailsModal.module.css`
- `src/components/orders/OrderDetailsModal.tsx`
- `src/components/orders/OrderCard.module.css`

---

## Pré-requisitos

1. Rodar `npm run dev`
2. Fazer login como vendedor que tenha pedidos
3. Navegar para **Área do Vendedor → Pedidos** (`/area-do-vendedor/pedidos`)
4. Testar em **Desktop (1280px+)**, **Tablet (768px)** e **Mobile (375px)**
   - Use DevTools → Toggle Device Toolbar (Ctrl+Shift+M)

---

## 1. Header da Página

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 1.1 | Botao "Voltar" aparece com seta e navega para `/area-do-vendedor` | [ ] | [ ] | [ ] |
| 1.2 | Titulo "Gerenciamento de Pedidos" visivel | [ ] | [ ] | [ ] |
| 1.3 | Subtitulo "Anexe a NF-e..." visivel abaixo do titulo | [ ] | [ ] | [ ] |
| 1.4 | Contadores "Total: X" e "Filtrados: Y" alinhados a direita (desktop) ou abaixo (mobile) | [ ] | [ ] | [ ] |
| 1.5 | Card branco com borda arredondada e sombra | [ ] | [ ] | [ ] |

---

## 2. Banner de Fluxo (Workflow)

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 2.1 | 5 etapas em linha horizontal com setas entre elas | [ ] | [ ] | — |
| 2.2 | Cada etapa tem cor distinta (azul, laranja, verde, roxo, verde) | [ ] | [ ] | [ ] |
| 2.3 | No mobile: etapas empilham verticalmente, setas desaparecem | — | — | [ ] |
| 2.4 | No mobile: borda esquerda laranja (#e6a57e) em cada etapa | — | — | [ ] |

---

## 3. Guia de NF-e

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 3.1 | Caixa com fundo creme e borda esquerda laranja | [ ] | [ ] | [ ] |
| 3.2 | Icone de documento a esquerda (desktop/tablet) | [ ] | [ ] | — |
| 3.3 | No mobile: icone some, texto ocupa largura total | — | — | [ ] |
| 3.4 | Lista numerada com 4 passos legivel | [ ] | [ ] | [ ] |
| 3.5 | Alerta inferior "Emita em ate 3 dias uteis..." | [ ] | [ ] | [ ] |

---

## 4. Filtros e Busca

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 4.1 | Campo de busca com icone de lupa a esquerda | [ ] | [ ] | [ ] |
| 4.2 | Busca funciona (digitar nome de produto/cliente) | [ ] | [ ] | [ ] |
| 4.3 | Filtro de data: dois campos date + select de periodo | [ ] | [ ] | [ ] |
| 4.4 | Filtro de status: dropdown com todas opcoes | [ ] | [ ] | [ ] |
| 4.5 | No mobile: filtros empilham verticalmente | — | — | [ ] |
| 4.6 | Focus nos inputs NAO mostra borda colorida (deve ser neutra) | [ ] | [ ] | [ ] |

---

## 5. Lista de Pedidos (OrderCard)

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 5.1 | Cards brancos com sombra e hover (eleva ao passar mouse) | [ ] | [ ] | — |
| 5.2 | Numero do pedido + data no header do card | [ ] | [ ] | [ ] |
| 5.3 | Produtos listados com quantidade (ex: "2x Camiseta...") | [ ] | [ ] | [ ] |
| 5.4 | Badge de status com cor correta (ver tabela abaixo) | [ ] | [ ] | [ ] |
| 5.5 | Footer: valor total a esquerda, botoes a direita | [ ] | [ ] | [ ] |
| 5.6 | No mobile: body do card empilha (info acima, status abaixo) | — | — | [ ] |
| 5.7 | No mobile: botoes do footer em coluna, largura total | — | — | [ ] |

**Cores dos status para verificar:**
- Aguardando Pagamento → amarelo
- Pagamento Confirmado → azul
- Etiqueta Gerada → amarelo
- Postado → indigo/roxo
- Concluido → verde
- Cancelado → vermelho
- Reembolsado → indigo
- Em Disputa → rosa

---

## 6. Estado Vazio

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 6.1 | Aplicar filtro que retorne 0 resultados | [ ] | [ ] | [ ] |
| 6.2 | Icone de caixa, titulo e descricao centralizados | [ ] | [ ] | [ ] |
| 6.3 | Mensagem muda conforme filtro ativo vs nenhum pedido | [ ] | [ ] | [ ] |

---

## 7. Modal de Detalhes do Pedido

Clicar em "Ver Detalhes" em qualquer OrderCard.

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 7.1 | Modal abre centralizado com overlay escuro | [ ] | [ ] | [ ] |
| 7.2 | Header com "Detalhes do Pedido #..." e botao X | [ ] | [ ] | [ ] |
| 7.3 | **Status badge** com cor correta (mesmo padrao da lista) | [ ] | [ ] | [ ] |
| 7.4 | Info do pedido: Status, Valor, Data, Ultima atualizacao em grid 4 colunas (desktop) | [ ] | — | — |
| 7.5 | No mobile (640px): info grid vira 1 coluna | — | — | [ ] |
| 7.6 | Dados do cliente: Nome, CPF, endereco em 3 colunas (desktop) | [ ] | — | — |
| 7.7 | No tablet (900px): dados cliente em 2 colunas | — | [ ] | — |
| 7.8 | No mobile: dados cliente em 1 coluna | — | — | [ ] |
| 7.9 | **Itens do pedido**: nome, variacao, quantidade, preco unitario, subtotal | [ ] | [ ] | [ ] |
| 7.10 | Itens tem fonte correta (nome bold, variacao cinza menor) | [ ] | [ ] | [ ] |
| 7.11 | Resumo financeiro: subtotal, frete, desconto, total | [ ] | [ ] | [ ] |
| 7.12 | Linha de "Valor Total" com fonte maior e bold | [ ] | [ ] | [ ] |
| 7.13 | Fechar modal clicando no X | [ ] | [ ] | [ ] |
| 7.14 | Fechar modal clicando fora (overlay) | [ ] | [ ] | [ ] |
| 7.15 | No mobile: modal sobe de baixo (bottom sheet style) | — | — | [ ] |

---

## 8. Acoes do Modal

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 8.1 | Secao "Acoes Disponiveis" no final do modal | [ ] | [ ] | [ ] |
| 8.2 | Botao "Gerar Etiqueta" (se disponivel) — estilo outline cinza | [ ] | [ ] | [ ] |
| 8.3 | Botao "Anexar NF-e" — estilo outline cinza | [ ] | [ ] | [ ] |
| 8.4 | Botao "Cancelar Pedido" — estilo outline vermelho | [ ] | [ ] | [ ] |
| 8.5 | Botao "Suporte" — estilo fundo laranja (#e6a57e) | [ ] | [ ] | [ ] |
| 8.6 | Hover nos botoes tem efeito visual (cor muda) | [ ] | [ ] | — |
| 8.7 | No mobile: botoes empilham verticalmente, largura total | — | — | [ ] |

---

## 9. Ponto de Coleta (dentro do modal)

Se o pedido tiver envio associado:

| # | O que verificar | Desktop | Tablet | Mobile |
|---|----------------|---------|--------|--------|
| 9.1 | Botao "Buscar ponto de coleta" funciona | [ ] | [ ] | [ ] |
| 9.2 | Loading state aparece ao clicar | [ ] | [ ] | [ ] |
| 9.3 | Resultado mostra transportadora, CEP, agencias | [ ] | [ ] | [ ] |
| 9.4 | Links "Ver no Google Maps" funcionam | [ ] | [ ] | [ ] |

---

## 10. Navegacao via URL

| # | O que verificar |  OK  |
|---|----------------|------|
| 10.1 | `/area-do-vendedor/pedidos?status=PAYMENT_CONFIRMED` filtra corretamente | [ ] |
| 10.2 | `/area-do-vendedor/pedidos?orderId=<id>` abre modal automaticamente | [ ] |
| 10.3 | Botao "Voltar" retorna para `/area-do-vendedor` | [ ] |

---

## Resultado

| Categoria | Total Checks | Passou | Falhou | Observacoes |
|-----------|:---:|:---:|:---:|-------------|
| Header | 5 | | | |
| Workflow Banner | 4 | | | |
| Guia NF-e | 5 | | | |
| Filtros | 6 | | | |
| OrderCard | 7 | | | |
| Estado Vazio | 3 | | | |
| Modal Detalhes | 15 | | | |
| Acoes Modal | 7 | | | |
| Ponto Coleta | 4 | | | |
| Navegacao URL | 3 | | | |
| **TOTAL** | **59** | | | |

**Testado por:** _______________
**Data:** _______________
**Dispositivos:** _______________
**Browser:** _______________
