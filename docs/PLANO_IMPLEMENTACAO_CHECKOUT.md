# Plano de Implementação do Checkout - 2 Steps Simplificado

## 🎯 Estratégia de Implementação

Checkout simplificado em **apenas 2 steps** para máxima agilidade e conversão:
- **Step 1:** Revisão e Informações (tudo junto: pedido, endereço, frete, cupom)
- **Step 2:** Pagamento e Finalização

Implementação dividida em **4 fases incrementais**, cada uma testável e validável independentemente.

---

## 📋 FASE 1: Estrutura Base (Fundação) ✅

**Status:** ✅ **CONCLUÍDA**

**Objetivo:** Criar a estrutura mínima do checkout com navegação básica.

### Tasks Concluídas:
1. ✅ Criar página `CheckoutPage.tsx` com estrutura básica
2. ✅ Adicionar rota `/checkout` em `user.routes.tsx`
3. ✅ Adicionar constante `CHECKOUT` em `routes.ts`
4. ✅ Criar hook `useCheckout.ts` com gerenciamento de estado básico (2 steps)
5. ✅ Implementar stepper/indicador de progresso visual (2 steps)
6. ✅ Vincular botão do carrinho ao checkout com verificação de autenticação
7. ✅ Criar `AuthProtectedRoute` para permitir acesso de todos os usuários autenticados

### Arquivos Criados:
- `src/pages/checkout/CheckoutPage.tsx`
- `src/pages/checkout/CheckoutPage.css`
- `src/hooks/checkout/useCheckout.ts`
- `src/hooks/checkout/index.ts`
- `src/components/checkout/CheckoutStepIndicator.tsx`
- `src/components/checkout/CheckoutStepIndicator.css`
- `src/components/checkout/index.ts`
- `src/components/routes/AuthProtectedRoute.tsx`

### Arquivos Modificados:
- `src/app/routes/user.routes.tsx`
- `src/constants/routes.ts`
- `src/components/cart/CartDrawer/CartDrawer.tsx`
- `src/components/routes/index.ts`

---

## 📦 FASE 2: Step 1 - Revisão e Informações

**Objetivo:** Implementar o Step 1 com todos os campos necessários na mesma tela.

### Estrutura do Step 1:
O Step 1 deve conter **tudo na mesma página**, organizado em seções:

1. **Seção: Revisão do Pedido**
   - Lista de itens do carrinho
   - Editar quantidade
   - Remover itens
   - Subtotal calculado
   - Validação de estoque

2. **Seção: Endereço de Entrega**
   - Listar endereços salvos
   - Selecionar endereço existente
   - Criar novo endereço (formulário inline ou modal)
   - Validação de CEP e endereço completo

3. **Seção: Cálculo de Frete**
   - Calcular frete automaticamente quando endereço for selecionado
   - Exibir opções de frete disponíveis
   - Selecionar opção de frete
   - Atualizar total com frete

4. **Seção: Cupom de Desconto** (Opcional)
   - Campo de input para código do cupom
   - Validar e aplicar cupom
   - Exibir desconto aplicado
   - Remover cupom

5. **Resumo Lateral (Sidebar)**
   - Subtotal
   - Frete
   - Desconto (se houver)
   - Total
   - Botão "Continuar para Pagamento"

### Tasks:
1. Criar componente `CheckoutReviewStep.tsx` (Step 1 completo)
2. Criar componente `CheckoutOrderReview.tsx` (seção de revisão do pedido)
3. Criar componente `CheckoutAddressSection.tsx` (seção de endereço)
4. Criar componente `CheckoutShippingSection.tsx` (seção de frete)
5. Criar componente `CheckoutCouponSection.tsx` (seção de cupom)
6. Criar componente `CheckoutOrderSummary.tsx` (resumo lateral reutilizável)
7. Criar hook `useStockValidation.ts` (validação de estoque)
8. Criar hook `useShippingCalculation.ts` (cálculo de frete)
9. Criar hook `useCouponValidation.ts` (validação de cupom)
10. Integrar todos os componentes no Step 1

### Critérios de Sucesso:
- ✅ Todos os campos visíveis na mesma tela (scroll se necessário)
- ✅ Validação de estoque funciona
- ✅ Seleção/criação de endereço funciona
- ✅ Cálculo de frete funciona
- ✅ Aplicação de cupom funciona
- ✅ Resumo lateral atualiza em tempo real
- ✅ Botão "Continuar" só habilita quando tudo estiver válido

### Validações Necessárias para Prosseguir:
- Carrinho não vazio
- Todos os itens têm estoque disponível
- Endereço de entrega válido e completo
- Frete selecionado
- Cupom válido (se aplicado)

### Arquivos a Criar:
- `src/components/checkout/CheckoutReviewStep.tsx` (NOVO - Step 1 completo)
- `src/components/checkout/CheckoutReviewStep.css` (NOVO)
- `src/components/checkout/CheckoutOrderReview.tsx` (NOVO)
- `src/components/checkout/CheckoutOrderReview.css` (NOVO)
- `src/components/checkout/CheckoutAddressSection.tsx` (NOVO)
- `src/components/checkout/CheckoutAddressSection.css` (NOVO)
- `src/components/checkout/CheckoutShippingSection.tsx` (NOVO)
- `src/components/checkout/CheckoutShippingSection.css` (NOVO)
- `src/components/checkout/CheckoutCouponSection.tsx` (NOVO)
- `src/components/checkout/CheckoutCouponSection.css` (NOVO)
- `src/components/checkout/CheckoutOrderSummary.tsx` (NOVO)
- `src/components/checkout/CheckoutOrderSummary.css` (NOVO)
- `src/hooks/checkout/useStockValidation.ts` (NOVO)
- `src/hooks/checkout/useShippingCalculation.ts` (NOVO)
- `src/hooks/checkout/useCouponValidation.ts` (NOVO)
- `src/utils/shipping/melhor-envio-api.ts` (NOVO)

### Notas:
- Todas as seções devem ser visíveis na mesma tela (layout vertical com scroll)
- Resumo lateral fixo (sticky) para sempre estar visível
- Validações em tempo real
- Loading states para cálculos de frete
- Mensagens de erro claras

---

## 💳 FASE 3: Step 2 - Pagamento e Criação do Pedido

**Objetivo:** Implementar o Step 2 com criação do pedido e integração com Mercado Pago.

### Estrutura do Step 2:
1. **Revisão Final**
   - Resumo completo do pedido
   - Endereço de entrega
   - Frete escolhido
   - Cupom aplicado (se houver)
   - Totais finais

2. **Campo de Observações** (Opcional)
   - Textarea para observações do cliente

3. **Integração com Mercado Pago**
   - Criar pedido no banco
   - Criar preference no MP
   - Redirecionar para checkout do MP

### Tasks:
1. Criar componente `CheckoutPaymentStep.tsx` (Step 2 completo)
2. Criar hook `useCreateOrder.ts` (criação de pedido)
3. Criar utilitário `mercado-pago-api.ts` (integração com MP)
4. Criar utilitário `reserve-stock.ts` (reserva de estoque)
5. Implementar criação de pedido no banco:
   - Criar registro em `orders`
   - Criar registros em `order_items`
   - Criar registro em `order_shipments`
   - Aplicar cupom (criar `coupon_usage`)
   - Reservar estoque
6. Integrar com Mercado Pago:
   - Criar preference
   - Configurar split de pagamento
   - Salvar `mp_preference_id` e `mp_init_point`
7. Redirecionar para checkout do MP
8. Limpar carrinho após redirecionamento

### Critérios de Sucesso:
- ✅ Pedido criado corretamente no banco
- ✅ Todos os itens são salvos
- ✅ Estoque é reservado
- ✅ Cupom é aplicado corretamente
- ✅ Preference do MP é criada
- ✅ Redirecionamento funciona
- ✅ Carrinho é limpo

### Validações Finais:
- Usuário autenticado
- Carrinho não vazio
- Estoque disponível (verificação final)
- Endereço válido
- Frete selecionado
- Cupom válido (se aplicado)

### Arquivos a Criar:
- `src/components/checkout/CheckoutPaymentStep.tsx` (NOVO)
- `src/components/checkout/CheckoutPaymentStep.css` (NOVO)
- `src/hooks/checkout/useCreateOrder.ts` (NOVO)
- `src/utils/payment/mercado-pago-api.ts` (NOVO)
- `src/utils/inventory/reserve-stock.ts` (NOVO)

### Notas:
- Esta é a fase mais crítica
- Transações devem ser atômicas (rollback em caso de erro)
- Tratamento robusto de erros
- Loading states durante criação do pedido
- Não limpar carrinho se houver erro

---

## 🧪 FASE 4: Testes e Ajustes

**Objetivo:** Testar fluxo completo e corrigir problemas.

### Tasks:
1. Testar fluxo completo do checkout (2 steps)
2. Testar todos os cenários de erro:
   - Usuário não autenticado
   - Carrinho vazio
   - Item sem estoque
   - Endereço inválido
   - Frete indisponível
   - Cupom inválido
   - Erro ao criar pedido
   - Erro na integração com MP
3. Testar validações em cada step
4. Testar navegação entre steps (voltar/avançar)
5. Ajustar UI/UX conforme necessário
6. Melhorar mensagens de erro
7. Adicionar loading states
8. Adicionar confirmações (ex: remover item)
9. Testar em diferentes dispositivos
10. Otimizar performance

### Critérios de Sucesso:
- ✅ Fluxo completo funciona sem erros
- ✅ Todos os cenários de erro são tratados
- ✅ UI/UX está polida
- ✅ Performance é aceitável
- ✅ Código está limpo e documentado

---

## 🎯 Ordem de Implementação

1. **FASE 1** → Estrutura base ✅ **CONCLUÍDA**
2. **FASE 2** → Step 1 - Revisão e Informações (tudo junto)
3. **FASE 3** → Step 2 - Pagamento e Criação do Pedido
4. **FASE 4** → Testes e Ajustes (contínuo durante todo o processo)

---

## 📝 Notas Importantes

### MVP vs Versão Completa

Podemos criar uma versão MVP primeiro:
- **MVP:** Frete fixo, sem cupom, integração MP básica
- **Completo:** Todas as funcionalidades

### Tratamento de Erros

Cada fase deve ter tratamento de erros robusto:
- Loading states
- Mensagens de erro claras
- Fallbacks quando possível
- Logs para debug

### Performance

- Lazy loading de componentes pesados
- Cache de cotações de frete
- Debounce em inputs
- Otimização de re-renders

### Segurança

- Validar todos os dados no backend (via RLS do Supabase)
- Não confiar apenas em validações do frontend
- Sanitizar inputs
- Proteger rotas com autenticação

---

## ✅ CHECKLIST DE PRÉ-REQUISITOS

### Infraestrutura Base
- [x] **CartContext** - Implementado e funcional
- [x] **AuthContext** - Implementado e funcional
- [x] **Sistema de Rotas** - Implementado
- [x] **AuthProtectedRoute** - Criado para checkout

### Hooks e Utilitários Existentes
- [x] **Hooks de Endereços** - `useUserAddresses()` disponível
- [x] **Validação de Endereços** - Implementado
- [x] **Formatação** - `formatCurrency()` disponível

### Banco de Dados
- [x] **Tabelas Mapeadas** - Documentadas em `MAPEAMENTO_SISTEMA_CHECKOUT.md`
  - `orders`, `order_items`, `order_shipments`, `addresses`, `coupons`, `coupon_usage`, `product_inventory`

### Componentes Existentes
- [x] **CartDrawer** - Botão "FINALIZAR COMPRA" implementado
- [x] **Páginas de Endereço** - Implementadas

### Integrações Externas
- [ ] **Mercado Pago** - ⚠️ **VERIFICAR**
  - [ ] SDK/configuração do Mercado Pago
  - [ ] Credenciais de acesso (access_token)
  - [ ] Função para criar preferences
  - [ ] Configuração de split payment

- [ ] **Melhor Envio** - ⚠️ **VERIFICAR**
  - [ ] Token OAuth do Melhor Envio
  - [ ] API de cotações configurada
  - [ ] Endereço de origem do vendedor (`seller_addresses`)

---

## 🚀 STATUS ATUAL

**✅ FASE 1 CONCLUÍDA**

**Próximos Passos:**
1. Iniciar **FASE 2** (Step 1 - Revisão e Informações)
2. Implementar todas as seções na mesma tela
3. Testar validações e fluxo
4. Avançar para FASE 3 (Pagamento)

**Documento atualizado em:** 2025-01-27  
**Status:** ✅ FASE 1 concluída | Pronto para FASE 2
