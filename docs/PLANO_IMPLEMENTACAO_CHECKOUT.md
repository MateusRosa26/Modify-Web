# Plano de Implementação do Checkout - Etapas Incrementais

## 🎯 Estratégia de Implementação

Implementação dividida em **8 fases incrementais**, cada uma testável e validável independentemente. Cada fase pode ser commitada e testada antes de avançar para a próxima.

---

## 📋 FASE 1: Estrutura Base (Fundação)

**Objetivo:** Criar a estrutura mínima do checkout com navegação básica.

### Tasks:
1. ✅ Criar página `CheckoutPage.tsx` com estrutura básica
2. ✅ Adicionar rota `/checkout` em `user.routes.tsx`
3. ✅ Adicionar constante `CHECKOUT` em `routes.ts`
4. ✅ Criar hook `useCheckout.ts` com gerenciamento de estado básico
5. ✅ Implementar stepper/indicador de progresso visual
6. ✅ Vincular botão do carrinho ao checkout com verificação de autenticação

### Critérios de Sucesso:
- ✅ Rota `/checkout` acessível (com autenticação)
- ✅ Botão do carrinho redireciona para checkout
- ✅ Stepper visual funcionando
- ✅ Navegação básica entre steps (mesmo sem conteúdo)

### Testes:
1. **Teste Unitário - `CheckoutPage.tsx`:**
   - Renderiza corretamente quando autenticado
   - Redireciona para login quando não autenticado
   - Exibe stepper com steps corretos

2. **Teste Unitário - `useCheckout.ts`:**
   - Gerencia estado de step atual
   - Permite navegação entre steps (next/previous)
   - Valida limites de navegação (não permite voltar do step 1, avançar do último)

3. **Teste Unitário - `CheckoutStepIndicator.tsx`:**
   - Renderiza todos os steps
   - Marca step atual corretamente
   - Marca steps completados

4. **Teste de Integração - Rota:**
   - Rota `/checkout` é protegida (requer autenticação)
   - Redireciona usuário não autenticado para login

5. **Teste de Integração - CartDrawer:**
   - Botão "Finalizar Compra" redireciona para `/checkout`
   - Verifica autenticação antes de redirecionar

6. **Teste E2E - Fluxo Básico:**
   - Usuário autenticado acessa checkout
   - Stepper é exibido corretamente
   - Navegação entre steps funciona

### Arquivos de Teste a Criar:
- `src/pages/checkout/__tests__/CheckoutPage.test.tsx`
- `src/hooks/checkout/__tests__/useCheckout.test.ts`
- `src/components/checkout/__tests__/CheckoutStepIndicator.test.tsx`

### Arquivos a Criar/Modificar:
- `src/pages/checkout/CheckoutPage.tsx` (NOVO)
- `src/pages/checkout/CheckoutPage.css` (NOVO)
- `src/hooks/checkout/useCheckout.ts` (NOVO)
- `src/components/checkout/CheckoutStepIndicator.tsx` (NOVO)
- `src/app/routes/user.routes.tsx` (MODIFICAR)
- `src/constants/routes.ts` (MODIFICAR)
- `src/components/cart/CartDrawer/CartDrawer.tsx` (MODIFICAR)

---

## 📦 FASE 2: Passo 1 - Revisão do Pedido

**Objetivo:** Exibir itens do carrinho e permitir edição antes de prosseguir.

### Tasks:
1. ✅ Criar componente `CheckoutOrderReview.tsx`
2. ✅ Exibir lista de itens do carrinho com detalhes
3. ✅ Permitir editar quantidade de itens
4. ✅ Permitir remover itens do carrinho
5. ✅ Exibir subtotal calculado
6. ✅ Validar disponibilidade de estoque antes de prosseguir
7. ✅ Exibir mensagens de erro se item sem estoque

### Critérios de Sucesso:
- ✅ Itens do carrinho exibidos corretamente
- ✅ Edição de quantidade funciona
- ✅ Remoção de itens funciona
- ✅ Subtotal atualiza automaticamente
- ✅ Validação de estoque bloqueia prosseguimento se necessário

### Testes:
1. **Teste Unitário - `CheckoutOrderReview.tsx`:**
   - Renderiza lista de itens do carrinho
   - Exibe informações corretas de cada item (nome, preço, quantidade, tamanho, cor)
   - Exibe subtotal calculado corretamente
   - Botão de editar quantidade funciona
   - Botão de remover item funciona

2. **Teste Unitário - `useStockValidation.ts`:**
   - Valida estoque disponível para cada item
   - Retorna erro quando quantidade > estoque disponível
   - Retorna erro quando item está fora de estoque
   - Permite prosseguir quando estoque é suficiente

3. **Teste de Integração - Edição de Quantidade:**
   - Atualiza quantidade no carrinho
   - Recalcula subtotal automaticamente
   - Valida estoque após edição

4. **Teste de Integração - Remoção de Item:**
   - Remove item do carrinho
   - Atualiza subtotal após remoção
   - Bloqueia prosseguimento se carrinho ficar vazio

5. **Teste de Integração - Validação de Estoque:**
   - Bloqueia botão "Continuar" quando há item sem estoque
   - Exibe mensagem de erro clara
   - Permite prosseguir quando todos os itens têm estoque

6. **Teste E2E - Revisão do Pedido:**
   - Usuário vê itens do carrinho
   - Usuário edita quantidade de um item
   - Usuário remove um item
   - Subtotal atualiza corretamente
   - Validação de estoque funciona

### Arquivos de Teste a Criar:
- `src/components/checkout/__tests__/CheckoutOrderReview.test.tsx`
- `src/hooks/checkout/__tests__/useStockValidation.test.ts`

### Arquivos a Criar:
- `src/components/checkout/CheckoutOrderReview.tsx` (NOVO)
- `src/components/checkout/CheckoutOrderReview.css` (NOVO)
- `src/hooks/checkout/useStockValidation.ts` (NOVO)

---

## 🏠 FASE 3: Passo 2 - Endereço de Entrega

**Objetivo:** Permitir seleção ou criação de endereço de entrega.

### Tasks:
1. ✅ Criar componente `CheckoutAddressSelector.tsx`
2. ✅ Listar endereços salvos do usuário
3. ✅ Permitir selecionar endereço existente
4. ✅ Exibir formulário para criar novo endereço
5. ✅ Validar CEP e endereço completo
6. ✅ Obter coordenadas (lat/lng) do endereço
7. ✅ Marcar endereço selecionado como padrão (opcional)

### Critérios de Sucesso:
- ✅ Lista de endereços exibida
- ✅ Seleção de endereço funciona
- ✅ Criação de novo endereço funciona
- ✅ Validação de CEP funciona
- ✅ Endereço completo é obrigatório para prosseguir

### Testes:
1. **Teste Unitário - `CheckoutAddressSelector.tsx`:**
   - Renderiza lista de endereços salvos
   - Exibe botão para criar novo endereço
   - Permite selecionar endereço existente
   - Exibe formulário de novo endereço quando solicitado
   - Marca endereço selecionado visualmente

2. **Teste Unitário - `useAddressValidation.ts`:**
   - Valida formato de CEP (8 dígitos)
   - Valida CEP via API (ViaCEP ou similar)
   - Valida campos obrigatórios (rua, número, cidade, estado)
   - Retorna coordenadas (lat/lng) do endereço
   - Retorna erro para CEP inválido
   - Retorna erro para endereço incompleto

3. **Teste de Integração - Seleção de Endereço:**
   - Seleciona endereço existente
   - Atualiza estado do checkout com endereço selecionado
   - Permite marcar como padrão (opcional)

4. **Teste de Integração - Criação de Endereço:**
   - Preenche formulário de novo endereço
   - Valida CEP e preenche campos automaticamente
   - Salva novo endereço no banco
   - Seleciona automaticamente o novo endereço

5. **Teste de Integração - Validação de CEP:**
   - Valida CEP válido (ex: 01310-100)
   - Rejeita CEP inválido (ex: 123)
   - Busca endereço via API quando CEP é válido
   - Trata erro de API (CEP não encontrado)

6. **Teste E2E - Endereço de Entrega:**
   - Usuário vê lista de endereços salvos
   - Usuário seleciona endereço existente
   - Usuário cria novo endereço
   - Validação de CEP funciona
   - Bloqueia prosseguimento sem endereço válido

### Arquivos de Teste a Criar:
- `src/components/checkout/__tests__/CheckoutAddressSelector.test.tsx`
- `src/hooks/checkout/__tests__/useAddressValidation.test.ts`

### Arquivos a Criar:
- `src/components/checkout/CheckoutAddressSelector.tsx` (NOVO)
- `src/components/checkout/CheckoutAddressSelector.css` (NOVO)
- `src/hooks/checkout/useAddressValidation.ts` (NOVO)

---

## 🚚 FASE 4: Passo 3 - Cálculo de Frete

**Objetivo:** Calcular e exibir opções de frete disponíveis.

### Tasks:
1. ✅ Criar hook `useShippingCalculation.ts`
2. ✅ Obter endereço de origem do vendedor (`seller_addresses`)
3. ✅ Obter endereço de destino do cliente
4. ✅ Calcular peso e dimensões totais dos produtos
5. ✅ Integrar com API do Melhor Envio para cotações
6. ✅ Criar componente `CheckoutShippingOptions.tsx`
7. ✅ Exibir opções de frete com preço e prazo
8. ✅ Permitir seleção do serviço de frete
9. ✅ Atualizar total com valor do frete selecionado
10. ✅ Tratar erros de API (timeout, indisponibilidade)

### Critérios de Sucesso:
- ✅ Cotações de frete são obtidas corretamente
- ✅ Opções de frete são exibidas com clareza
- ✅ Seleção de frete atualiza o total
- ✅ Erros são tratados adequadamente
- ✅ Loading state durante cálculo

### Testes:
1. **Teste Unitário - `useShippingCalculation.ts`:**
   - Obtém endereço de origem do vendedor
   - Obtém endereço de destino do cliente
   - Calcula peso total dos produtos
   - Calcula dimensões totais (volume)
   - Chama API do Melhor Envio com parâmetros corretos
   - Retorna lista de opções de frete
   - Trata erro de API (timeout, indisponibilidade)
   - Retorna estado de loading durante cálculo

2. **Teste Unitário - `melhor-envio-api.ts`:**
   - Formata requisição corretamente para API
   - Parseia resposta da API corretamente
   - Trata diferentes tipos de erro da API
   - Retorna opções de frete no formato esperado

3. **Teste Unitário - `CheckoutShippingOptions.tsx`:**
   - Renderiza lista de opções de frete
   - Exibe informações de cada opção (serviço, preço, prazo)
   - Permite selecionar opção de frete
   - Exibe loading state durante cálculo
   - Exibe mensagem de erro quando falha

4. **Teste de Integração - Cálculo de Frete:**
   - Calcula frete com endereços válidos
   - Atualiza total do pedido com frete selecionado
   - Recalcula quando endereço muda
   - Cacheia cotações para evitar chamadas desnecessárias

5. **Teste de Integração - Erros:**
   - Trata timeout da API
   - Trata API indisponível
   - Trata endereço inválido
   - Exibe mensagem de erro clara ao usuário
   - Permite tentar novamente

6. **Teste E2E - Cálculo de Frete:**
   - Usuário vê opções de frete após selecionar endereço
   - Usuário seleciona opção de frete
   - Total do pedido atualiza com frete
   - Loading state aparece durante cálculo

### Arquivos de Teste a Criar:
- `src/hooks/checkout/__tests__/useShippingCalculation.test.ts`
- `src/components/checkout/__tests__/CheckoutShippingOptions.test.tsx`
- `src/utils/shipping/__tests__/melhor-envio-api.test.ts`

### Arquivos a Criar:
- `src/hooks/checkout/useShippingCalculation.ts` (NOVO)
- `src/components/checkout/CheckoutShippingOptions.tsx` (NOVO)
- `src/components/checkout/CheckoutShippingOptions.css` (NOVO)
- `src/utils/shipping/melhor-envio-api.ts` (NOVO)

### Nota:
Esta fase pode ser simplificada inicialmente com um valor fixo de frete se a integração com Melhor Envio for complexa. Podemos criar uma versão MVP primeiro.

---

## 🎟️ FASE 5: Passo 4 - Cupom de Desconto

**Objetivo:** Permitir aplicação de cupom de desconto.

### Tasks:
1. ✅ Criar hook `useCouponValidation.ts`
2. ✅ Criar componente `CheckoutCouponInput.tsx`
3. ✅ Campo de input para código do cupom
4. ✅ Validar cupom:
   - Verificar se existe e está ativo
   - Verificar prazo de validade
   - Verificar máximo de usos
   - Verificar se usuário pode usar (primeira compra, etc.)
   - Verificar valor mínimo de compra
5. ✅ Calcular desconto (percentual ou valor fixo)
6. ✅ Exibir valor do desconto e total atualizado
7. ✅ Permitir remover cupom aplicado
8. ✅ Exibir mensagens de erro/validação

### Critérios de Sucesso:
- ✅ Validação de cupom funciona corretamente
- ✅ Desconto é calculado e aplicado
- ✅ Total é atualizado automaticamente
- ✅ Mensagens de erro são claras
- ✅ Remoção de cupom funciona

### Testes:
1. **Teste Unitário - `useCouponValidation.ts`:**
   - Valida se cupom existe no banco
   - Valida se cupom está ativo
   - Valida prazo de validade (data início/fim)
   - Valida máximo de usos (não excedido)
   - Valida se usuário pode usar (primeira compra, etc.)
   - Valida valor mínimo de compra
   - Calcula desconto percentual corretamente
   - Calcula desconto fixo corretamente
   - Retorna erro para cupom inválido
   - Retorna erro para cupom expirado
   - Retorna erro para cupom esgotado
   - Retorna erro para valor mínimo não atingido

2. **Teste Unitário - `CheckoutCouponInput.tsx`:**
   - Renderiza campo de input para código
   - Permite inserir código do cupom
   - Exibe loading durante validação
   - Exibe mensagem de sucesso quando cupom válido
   - Exibe mensagem de erro quando cupom inválido
   - Exibe valor do desconto aplicado
   - Permite remover cupom aplicado

3. **Teste de Integração - Aplicação de Cupom:**
   - Aplica cupom válido
   - Calcula desconto corretamente
   - Atualiza total do pedido
   - Salva cupom aplicado no estado do checkout

4. **Teste de Integração - Validações:**
   - Rejeita cupom inexistente
   - Rejeita cupom inativo
   - Rejeita cupom expirado
   - Rejeita cupom com máximo de usos excedido
   - Rejeita cupom quando valor mínimo não atingido
   - Aceita cupom válido

5. **Teste de Integração - Remoção de Cupom:**
   - Remove cupom aplicado
   - Recalcula total sem desconto
   - Atualiza estado do checkout

6. **Teste E2E - Cupom de Desconto:**
   - Usuário insere código de cupom válido
   - Desconto é aplicado e total atualizado
   - Usuário insere código de cupom inválido
   - Mensagem de erro é exibida
   - Usuário remove cupom aplicado
   - Total volta ao valor original

### Arquivos de Teste a Criar:
- `src/hooks/checkout/__tests__/useCouponValidation.test.ts`
- `src/components/checkout/__tests__/CheckoutCouponInput.test.tsx`

### Arquivos a Criar:
- `src/hooks/checkout/useCouponValidation.ts` (NOVO)
- `src/components/checkout/CheckoutCouponInput.tsx` (NOVO)
- `src/components/checkout/CheckoutCouponInput.css` (NOVO)

---

## 📋 FASE 6: Passo 5 - Revisão Final

**Objetivo:** Exibir resumo completo do pedido antes de finalizar.

### Tasks:
1. ✅ Criar componente `CheckoutFinalReview.tsx`
2. ✅ Exibir resumo completo:
   - Itens do pedido (lista completa)
   - Endereço de entrega selecionado
   - Frete escolhido (serviço, preço, prazo)
   - Cupom aplicado (se houver)
   - Subtotal, desconto, frete, total
3. ✅ Campo de observações do cliente (opcional)
4. ✅ Botão "Finalizar Compra" (ainda sem ação)
5. ✅ Validação final de todos os dados

### Critérios de Sucesso:
- ✅ Resumo completo e claro
- ✅ Todos os dados estão corretos
- ✅ Campo de observações funciona
- ✅ Validação final bloqueia se algo estiver faltando

### Testes:
1. **Teste Unitário - `CheckoutFinalReview.tsx`:**
   - Renderiza resumo completo do pedido
   - Exibe lista de itens corretamente
   - Exibe endereço de entrega selecionado
   - Exibe frete escolhido (serviço, preço, prazo)
   - Exibe cupom aplicado (se houver)
   - Exibe valores: subtotal, desconto, frete, total
   - Renderiza campo de observações
   - Botão "Finalizar Compra" está presente

2. **Teste Unitário - `CheckoutOrderSummary.tsx`:**
   - Renderiza resumo reutilizável
   - Calcula e exibe valores corretamente
   - Formata valores monetários corretamente
   - Exibe todos os componentes do resumo

3. **Teste de Integração - Validação Final:**
   - Valida todos os dados necessários:
     - Carrinho não vazio
     - Endereço selecionado
     - Frete selecionado
     - Estoque disponível
   - Bloqueia botão "Finalizar Compra" se algo faltar
   - Permite prosseguir quando tudo está válido

4. **Teste de Integração - Campo de Observações:**
   - Permite inserir texto no campo
   - Salva observações no estado do checkout
   - Limita tamanho máximo do texto (se aplicável)

5. **Teste de Integração - Cálculo de Valores:**
   - Subtotal calculado corretamente
   - Desconto aplicado corretamente (se houver)
   - Frete adicionado corretamente
   - Total final calculado corretamente

6. **Teste E2E - Revisão Final:**
   - Usuário vê resumo completo do pedido
   - Todos os dados estão corretos
   - Usuário adiciona observações
   - Validação bloqueia se algo faltar
   - Botão "Finalizar Compra" funciona quando tudo está válido

### Arquivos de Teste a Criar:
- `src/components/checkout/__tests__/CheckoutFinalReview.test.tsx`
- `src/components/checkout/__tests__/CheckoutOrderSummary.test.tsx`

### Arquivos a Criar:
- `src/components/checkout/CheckoutFinalReview.tsx` (NOVO)
- `src/components/checkout/CheckoutFinalReview.css` (NOVO)
- `src/components/checkout/CheckoutOrderSummary.tsx` (NOVO - componente reutilizável)

---

## 💳 FASE 7: Passo 6 - Pagamento e Criação do Pedido

**Objetivo:** Criar pedido no banco e integrar com Mercado Pago.

### Tasks:
1. ✅ Criar hook `useCreateOrder.ts`
2. ✅ Validar todos os dados antes de criar pedido:
   - Usuário autenticado
   - Carrinho não vazio
   - Estoque disponível (verificação final)
   - Endereço válido
   - Frete selecionado
3. ✅ Criar registro em `orders`:
   - Calcular todos os valores (subtotal, frete, desconto, total)
   - Definir status como `PENDING_PAYMENT`
   - Salvar endereço de cobrança
4. ✅ Criar registros em `order_items`:
   - Um registro para cada item do carrinho
   - Salvar preço no momento da compra
   - Salvar tamanho, cor, etc.
   - Referenciar `inventory_id`
5. ✅ Criar registro em `order_shipments`:
   - Salvar frete escolhido
   - Salvar dados do Melhor Envio (se aplicável)
6. ✅ Aplicar cupom (se houver):
   - Criar registro em `coupon_usage`
   - Atualizar contador de usos do cupom
7. ✅ Reservar estoque:
   - Atualizar `product_inventory.quantity`
   - Criar registros em `stock_ledger` ou `inventory_transactions`
8. ✅ Integrar com Mercado Pago:
   - Criar preference no MP
   - Configurar split de pagamento
   - Salvar `mp_preference_id` e `mp_init_point` no pedido
9. ✅ Redirecionar para checkout do Mercado Pago
10. ✅ Limpar carrinho após redirecionamento

### Critérios de Sucesso:
- ✅ Pedido criado corretamente no banco
- ✅ Todos os itens são salvos
- ✅ Estoque é reservado
- ✅ Cupom é aplicado corretamente
- ✅ Preference do MP é criada
- ✅ Redirecionamento funciona
- ✅ Carrinho é limpo

### Testes:
1. **Teste Unitário - `useCreateOrder.ts`:**
   - Valida usuário autenticado
   - Valida carrinho não vazio
   - Valida estoque disponível (verificação final)
   - Valida endereço válido
   - Valida frete selecionado
   - Calcula valores corretamente (subtotal, frete, desconto, total)
   - Cria registro em `orders` com status `PENDING_PAYMENT`
   - Cria registros em `order_items` para cada item
   - Cria registro em `order_shipments`
   - Aplica cupom (cria `coupon_usage`, atualiza contador)
   - Reserva estoque (atualiza `product_inventory`, cria `stock_ledger`)
   - Cria preference no Mercado Pago
   - Retorna `mp_preference_id` e `mp_init_point`
   - Limpa carrinho após sucesso

2. **Teste Unitário - `mercado-pago-api.ts`:**
   - Formata requisição para criar preference
   - Configura split de pagamento corretamente
   - Parseia resposta da API
   - Trata erros da API do MP
   - Retorna `preference_id` e `init_point`

3. **Teste Unitário - `reserve-stock.ts`:**
   - Atualiza `product_inventory.quantity` corretamente
   - Cria registros em `stock_ledger` ou `inventory_transactions`
   - Trata erro quando estoque insuficiente
   - Valida que quantidade não fica negativa

4. **Teste de Integração - Criação de Pedido:**
   - Cria pedido completo no banco
   - Todos os dados são salvos corretamente
   - Relacionamentos entre tabelas estão corretos
   - Transação é atômica (rollback em caso de erro)

5. **Teste de Integração - Aplicação de Cupom:**
   - Cria registro em `coupon_usage`
   - Atualiza contador de usos do cupom
   - Valida que cupom não pode ser usado novamente se esgotado

6. **Teste de Integração - Reserva de Estoque:**
   - Reserva estoque corretamente
   - Atualiza quantidade disponível
   - Cria histórico de transações
   - Trata erro quando estoque insuficiente

7. **Teste de Integração - Mercado Pago:**
   - Cria preference com dados corretos
   - Configura split de pagamento
   - Salva `mp_preference_id` e `mp_init_point` no pedido
   - Redireciona para `init_point`

8. **Teste de Integração - Limpeza de Carrinho:**
   - Limpa carrinho após redirecionamento
   - Não limpa carrinho se houver erro antes

9. **Teste de Integração - Tratamento de Erros:**
   - Trata erro ao criar pedido (rollback)
   - Trata erro ao reservar estoque
   - Trata erro ao criar preference no MP
   - Exibe mensagem de erro clara ao usuário
   - Não limpa carrinho em caso de erro

10. **Teste E2E - Fluxo Completo de Pagamento:**
    - Usuário finaliza compra
    - Pedido é criado no banco
    - Estoque é reservado
    - Preference do MP é criada
    - Usuário é redirecionado para checkout do MP
    - Carrinho é limpo

### Arquivos de Teste a Criar:
- `src/hooks/checkout/__tests__/useCreateOrder.test.ts`
- `src/utils/payment/__tests__/mercado-pago-api.test.ts`
- `src/utils/inventory/__tests__/reserve-stock.test.ts`

### Arquivos a Criar:
- `src/hooks/checkout/useCreateOrder.ts` (NOVO)
- `src/utils/payment/mercado-pago-api.ts` (NOVO)
- `src/utils/inventory/reserve-stock.ts` (NOVO)

### Nota:
Esta é a fase mais complexa. Podemos dividir em sub-etapas:
- 7.1: Criar pedido no banco (sem MP)
- 7.2: Integrar com Mercado Pago
- 7.3: Reservar estoque

---

## 🧪 FASE 8: Testes e Ajustes

**Objetivo:** Testar fluxo completo e corrigir problemas.

### Tasks:
1. ✅ Testar fluxo completo do checkout
2. ✅ Testar todos os cenários de erro:
   - Usuário não autenticado
   - Carrinho vazio
   - Item sem estoque
   - Endereço inválido
   - Frete indisponível
   - Cupom inválido
   - Erro ao criar pedido
   - Erro na integração com MP
3. ✅ Testar validações em cada step
4. ✅ Testar navegação entre steps (voltar/avançar)
5. ✅ Ajustar UI/UX conforme necessário
6. ✅ Melhorar mensagens de erro
7. ✅ Adicionar loading states
8. ✅ Adicionar confirmações (ex: remover item)
9. ✅ Testar em diferentes dispositivos
10. ✅ Otimizar performance

### Critérios de Sucesso:
- ✅ Fluxo completo funciona sem erros
- ✅ Todos os cenários de erro são tratados
- ✅ UI/UX está polida
- ✅ Performance é aceitável
- ✅ Código está limpo e documentado

### Testes:
1. **Teste E2E - Fluxo Completo:**
   - Usuário autenticado com carrinho preenchido
   - Navega por todos os steps do checkout
   - Preenche todos os dados necessários
   - Aplica cupom (opcional)
   - Finaliza compra
   - É redirecionado para Mercado Pago
   - Carrinho é limpo

2. **Teste E2E - Cenário: Usuário Não Autenticado:**
   - Usuário não autenticado tenta acessar `/checkout`
   - É redirecionado para página de login
   - Após login, retorna para checkout

3. **Teste E2E - Cenário: Carrinho Vazio:**
   - Usuário tenta acessar checkout com carrinho vazio
   - É redirecionado ou recebe mensagem apropriada
   - Não consegue prosseguir

4. **Teste E2E - Cenário: Item Sem Estoque:**
   - Item no carrinho fica sem estoque
   - Mensagem de erro é exibida
   - Não consegue prosseguir para próximo step
   - Pode remover item ou aguardar estoque

5. **Teste E2E - Cenário: Endereço Inválido:**
   - Usuário tenta prosseguir sem endereço
   - Validação bloqueia prosseguimento
   - Mensagem clara é exibida

6. **Teste E2E - Cenário: Frete Indisponível:**
   - API de frete retorna erro
   - Mensagem de erro é exibida
   - Opção de frete fixo é oferecida (fallback)

7. **Teste E2E - Cenário: Cupom Inválido:**
   - Usuário insere cupom inválido
   - Mensagem de erro específica é exibida
   - Pode continuar sem cupom

8. **Teste E2E - Cenário: Erro ao Criar Pedido:**
   - Erro ocorre ao criar pedido no banco
   - Mensagem de erro é exibida
   - Carrinho não é limpo
   - Usuário pode tentar novamente

9. **Teste E2E - Cenário: Erro na Integração com MP:**
   - Erro ao criar preference no MP
   - Mensagem de erro é exibida
   - Pedido não é criado (ou é criado com status de erro)
   - Usuário pode tentar novamente

10. **Teste de Integração - Validações em Cada Step:**
    - Step 1: Valida estoque antes de prosseguir
    - Step 2: Valida endereço antes de prosseguir
    - Step 3: Valida frete selecionado antes de prosseguir
    - Step 4: Cupom é opcional (não bloqueia)
    - Step 5: Validação final de todos os dados
    - Step 6: Valida tudo antes de criar pedido

11. **Teste de Integração - Navegação Entre Steps:**
    - Pode avançar quando step atual é válido
    - Não pode avançar quando step atual é inválido
    - Pode voltar para steps anteriores
    - Não pode voltar do step 1
    - Dados são preservados ao navegar entre steps

12. **Teste de Performance:**
    - Tempo de carregamento inicial < 2s
    - Cálculo de frete < 5s
    - Criação de pedido < 3s
    - Navegação entre steps é instantânea
    - Sem memory leaks

13. **Teste de Responsividade:**
    - Funciona em desktop (1920x1080)
    - Funciona em tablet (768x1024)
    - Funciona em mobile (375x667)
    - UI é adaptável e legível em todos os tamanhos

14. **Teste de Acessibilidade:**
    - Navegação por teclado funciona
    - Screen readers conseguem ler conteúdo
    - Contraste de cores adequado
    - Foco visível em elementos interativos

15. **Teste de Regressão:**
    - Todas as funcionalidades anteriores continuam funcionando
    - Não quebra integrações existentes
    - Compatibilidade com versões anteriores de dados

### Arquivos de Teste a Criar:
- `src/pages/checkout/__tests__/CheckoutPage.e2e.test.tsx` (testes E2E)
- `src/pages/checkout/__tests__/CheckoutPage.integration.test.tsx` (testes de integração)
- `src/pages/checkout/__tests__/CheckoutPage.performance.test.tsx` (testes de performance)

---

## 🎯 Ordem de Implementação Recomendada

1. **FASE 1** → Estrutura base (fundação)
2. **FASE 2** → Revisão do pedido (mais simples, valida conceito)
3. **FASE 3** → Endereço (usa hooks existentes)
4. **FASE 6** → Revisão final (pode ser feito antes do frete)
5. **FASE 5** → Cupom (opcional, pode ser feito depois)
6. **FASE 4** → Frete (mais complexo, pode ter versão MVP)
7. **FASE 7** → Pagamento (mais crítico, fazer com cuidado)
8. **FASE 8** → Testes (contínuo durante todo o processo)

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

Antes de iniciar a implementação, verifique se todos os itens abaixo estão prontos:

### Infraestrutura Base
- [x] **CartContext** - Implementado e funcional (`src/contexts/CartContext.tsx`)
  - ✅ `cartItems`, `addToCart`, `removeFromCart`, `updateQuantity`, `clearCart`
  - ✅ `totalItems`, `totalPrice`
  - ✅ Persistência em `localStorage`

- [x] **AuthContext** - Implementado e funcional (`src/contexts/AuthContext.tsx`)
  - ✅ Autenticação via Supabase
  - ✅ `user`, `session`, `signIn`, `signOut`

- [x] **Sistema de Rotas** - Implementado
  - ✅ `UserProtectedRoute` existe e funciona
  - ✅ Estrutura de rotas em `user.routes.tsx`
  - ✅ Constantes de rotas em `routes.ts`

### Hooks e Utilitários Existentes
- [x] **Hooks de Endereços** - Implementado (`src/hooks/user/use-user-addresses.ts`)
  - ✅ `useUserAddresses()` - CRUD completo de endereços
  - ✅ Validação de CEP e endereço
  - ✅ Suporte a coordenadas (lat/lng)

- [x] **Validação de Endereços** - Implementado (`src/utils/address-validation.ts`)
  - ✅ Validação de CEP
  - ✅ Estados e cidades brasileiras

- [x] **Formatação** - Implementado (`src/utils/formatters.ts`)
  - ✅ `formatCurrency()` para valores monetários

### Banco de Dados
- [x] **Tabelas Mapeadas** - Documentadas em `MAPEAMENTO_SISTEMA_CHECKOUT.md`
  - ✅ `orders` - Estrutura completa
  - ✅ `order_items` - Estrutura completa
  - ✅ `order_shipments` - Estrutura completa
  - ✅ `addresses` - Estrutura completa
  - ✅ `coupons` - Estrutura completa
  - ✅ `coupon_usage` - Estrutura completa
  - ✅ `product_inventory` - Referenciada

### Componentes Existentes
- [x] **CartDrawer** - Implementado (`src/components/cart/CartDrawer/CartDrawer.tsx`)
  - ⚠️ **AÇÃO NECESSÁRIA:** Adicionar botão "FINALIZAR COMPRA" com redirecionamento

- [x] **Páginas de Endereço** - Implementadas
  - ✅ `UserAddresses` - Lista de endereços
  - ✅ `UserAddressForm` - Formulário de criação/edição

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

### Hooks a Criar (Durante Implementação)
- [ ] `useCheckout.ts` - Gerenciamento de estado do checkout
- [ ] `useStockValidation.ts` - Validação de estoque
- [ ] `useAddressValidation.ts` - Validação de endereço (pode reutilizar existente)
- [ ] `useShippingCalculation.ts` - Cálculo de frete
- [ ] `useCouponValidation.ts` - Validação de cupom
- [ ] `useCreateOrder.ts` - Criação de pedido

### Utilitários a Criar (Durante Implementação)
- [ ] `melhor-envio-api.ts` - Integração com API do Melhor Envio
- [ ] `mercado-pago-api.ts` - Integração com API do Mercado Pago
- [ ] `reserve-stock.ts` - Reserva de estoque

### Observações Importantes
1. **CartDrawer**: O botão "FINALIZAR COMPRA" existe mas não tem ação. Será implementado na FASE 1.
2. **Cupons**: Não há hooks específicos, mas a tabela existe no banco. Será criado na FASE 5.
3. **Estoque**: Verificar se há hooks de estoque existentes ou se será criado durante a implementação.
4. **Mercado Pago**: Verificar se já existe integração ou se será criada do zero na FASE 7.
5. **Melhor Envio**: Verificar se já existe integração ou se será criada do zero na FASE 4.

---

## 🚀 STATUS FINAL

**✅ PRONTO PARA IMPLEMENTAÇÃO**

Todos os pré-requisitos críticos estão atendidos:
- ✅ Contextos (Cart, Auth) funcionando
- ✅ Sistema de rotas configurado
- ✅ Hooks de endereços disponíveis
- ✅ Estrutura de banco mapeada
- ✅ Plano completo com testes detalhados

**Próximos Passos:**
1. Iniciar pela **FASE 1** (Estrutura Base)
2. Implementar cada fase incrementalmente
3. Testar após cada fase
4. Ajustar conforme necessário

**Documento criado em:** 2025-01-27  
**Última atualização:** 2025-01-27  
**Status:** ✅ Pronto para implementação incremental

