# Mapeamento do Sistema de Checkout

## 📋 Sumário Executivo

Este documento mapeia toda a estrutura do sistema de checkout, incluindo banco de dados, componentes existentes, fluxos necessários e integrações, para orientar a implementação da página de checkout.

---

## 🗄️ 1. ESTRUTURA DO BANCO DE DADOS

### 1.1 Tabela `orders` (Pedidos)

**Campos Principais:**
- `id` (uuid, PK)
- `order_number` (varchar, unique) - Número do pedido
- `user_id` (uuid, FK → users.id) - Cliente
- `seller_id` (uuid, FK → seller_profiles.id) - Vendedor
- `status` (enum) - Estados: `PENDING_PAYMENT`, `PAYMENT_CONFIRMED`, `IN_PRODUCTION`, `READY_TO_SHIP`, `SHIPPED`, `DELIVERED`, `COMPLETED`, `CANCELLED`, `REFUNDED`, `DISPUTED`
- `order_type` (enum) - Tipos: `READY_TO_WEAR`, `MADE_TO_ORDER`, `CUSTOM_DESIGN`, `UPCYCLING`
- `subtotal` (numeric) - Subtotal dos produtos
- `shipping_cost` (numeric, default: 0) - Custo de frete
- `tax_amount` (numeric, default: 0) - Impostos
- `discount_amount` (numeric, default: 0) - Desconto total
- `total_amount` (numeric) - Valor total do pedido
- `billing_address_id` (uuid, FK → addresses.id) - Endereço de cobrança
- `payment_method` (enum) - Métodos: `CREDIT_CARD`, `DEBIT_CARD`, `PIX`, `BANK_TRANSFER`, `ESCROW`, `MERCADO_PAGO`
- `payment_status` (enum) - Estados: `PENDING`, `PAID`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`
- `payment_date` (timestamptz) - Data do pagamento
- `order_date` (timestamptz) - Data do pedido
- `customer_notes` (text) - Observações do cliente
- `seller_notes` (text) - Observações do vendedor

**Campos Mercado Pago:**
- `mp_preference_id` (varchar) - ID da preference criada no MP
- `mp_payment_id` (varchar) - ID do pagamento confirmado
- `mp_external_reference` (varchar) - Referência externa única
- `mp_init_point` (text) - URL do checkout gerada pelo MP
- `mp_marketplace_fee` (numeric, default: 0) - Taxa/comissão do marketplace
- `mp_merchant_order_id` (varchar) - ID da merchant order

**Campos de Cupom:**
- `coupon_code` (varchar) - Código do cupom aplicado
- `coupon_discount_amount` (numeric, default: 0) - Valor do desconto do cupom
- `platform_subsidy` (numeric, default: 0) - Subsídio da plataforma
- `seller_subsidy` (numeric, default: 0) - Subsídio do vendedor

### 1.2 Tabela `order_items` (Itens do Pedido)

**Campos Principais:**
- `id` (uuid, PK)
- `order_id` (uuid, FK → orders.id)
- `product_id` (uuid, FK → products.id)
- `quantity` (integer, default: 1)
- `unit_price` (numeric) - Preço unitário no momento da compra
- `total_price` (numeric) - Preço total (unit_price × quantity)
- `selected_size` (varchar) - Tamanho selecionado
- `selected_color` (varchar) - Cor selecionada
- `selected_material` (varchar) - Material selecionado
- `customization_details` (json) - Detalhes de customização
- `item_status` (enum) - Estados: `PENDING`, `IN_PRODUCTION`, `COMPLETED`, `SHIPPED`, `DELIVERED`, `CANCELLED`
- `customer_notes` (text) - Observações do cliente
- `seller_notes` (text) - Observações do vendedor
- `inventory_id` (uuid, FK → product_inventory.id) - Referência ao estoque específico

### 1.3 Tabela `addresses` (Endereços)

**Campos Principais:**
- `id` (uuid, PK)
- `user_id` (uuid, FK → users.id)
- `address_type` (enum) - Tipos: `HOME`, `WORK`, `BILLING`, `SHIPPING`, `OTHER`
- `label` (varchar) - Rótulo (ex: "Casa", "Trabalho")
- `street_address` (varchar) - Endereço completo
- `address_line_2` (varchar, nullable) - Complemento
- `city` (varchar) - Cidade
- `state` (varchar) - Estado
- `postal_code` (varchar) - CEP
- `country` (varchar, default: 'Brasil')
- `is_default` (boolean, default: false) - Endereço padrão
- `is_active` (boolean, default: true)
- `recipient_name` (varchar, nullable) - Nome do destinatário
- `latitude` (numeric, nullable) - Coordenada para cálculo de frete
- `longitude` (numeric, nullable) - Coordenada para cálculo de frete

### 1.4 Tabela `order_shipments` (Envios)

**Campos Principais:**
- `id` (uuid, PK)
- `order_id` (uuid, FK → orders.id)
- `destination_address_id` (uuid, FK → addresses.id) - Endereço de destino
- `shipping_cost` (numeric, default: 0) - Custo do frete
- `weight_kg` (numeric) - Peso em kg
- `height_cm` (numeric) - Altura em cm
- `width_cm` (numeric) - Largura em cm
- `length_cm` (numeric) - Comprimento em cm
- `status` (enum) - Estados: `PENDING`, `QUOTED`, `PURCHASED`, `POSTED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`, `RETURNED`
- `estimated_delivery_days` (integer) - Prazo estimado de entrega
- `me_service_id` (varchar) - ID do serviço do Melhor Envio
- `me_service_name` (varchar) - Nome do serviço
- `me_order_id` (varchar) - ID do pedido no Melhor Envio
- `me_tracking_code` (varchar) - Código de rastreamento
- `me_label_id` (varchar) - ID da etiqueta
- `me_label_url` (text) - URL do PDF da etiqueta
- `origin_postal_code` (text) - CEP de origem

### 1.5 Tabela `coupons` (Cupons de Desconto)

**Campos Principais:**
- `id` (uuid, PK)
- `code` (varchar, unique) - Código do cupom
- `discount_type` (varchar) - Tipos: `percentage`, `fixed_amount`
- `discount_value` (numeric) - Valor do desconto
- `subsidy_type` (varchar) - Tipos: `platform`, `seller`, `shared`
- `max_uses` (integer, nullable) - Máximo de usos (NULL = ilimitado)
- `max_uses_per_user` (integer, default: 1) - Máximo por usuário
- `current_uses` (integer, default: 0) - Usos atuais
- `min_purchase_amount` (numeric, default: 0) - Valor mínimo de compra
- `max_discount_amount` (numeric, nullable) - Valor máximo de desconto
- `applicable_to` (varchar) - Aplicabilidade: `all`, `specific_users`, `first_order_only`, `specific_sellers`, `specific_products`
- `valid_from` (timestamptz) - Válido a partir de
- `valid_until` (timestamptz, nullable) - Válido até
- `is_active` (boolean, default: true)
- `is_public` (boolean, default: true)
- `platform_share_percent` (numeric, default: 50.00) - Percentual do desconto subsidiado pela plataforma

### 1.6 Tabela `coupon_usage` (Histórico de Uso de Cupons)

**Campos Principais:**
- `id` (uuid, PK)
- `coupon_id` (uuid, FK → coupons.id)
- `user_id` (uuid, FK → users.id)
- `order_id` (uuid, FK → orders.id, unique) - Um cupom por pedido
- `original_amount` (numeric) - Valor original
- `discount_amount` (numeric) - Valor do desconto aplicado
- `final_amount` (numeric) - Valor final após desconto
- `platform_subsidy` (numeric, default: 0)
- `seller_subsidy` (numeric, default: 0)
- `status` (varchar) - Estados: `pending`, `confirmed`, `cancelled`
- `used_at` (timestamptz) - Data de uso

### 1.7 Tabela `carts` (Carrinhos no Banco)

**Nota:** O sistema atual usa `localStorage` para o carrinho, mas existe uma tabela `carts` no banco.

**Campos Principais:**
- `id` (uuid, PK)
- `user_id` (uuid, FK → users.id, unique) - Um carrinho por usuário
- `session_id` (varchar, nullable) - Para usuários não logados
- `total_items` (integer, default: 0)
- `total_amount` (numeric, default: 0)
- `seller_id` (uuid, FK → seller_profiles.id, nullable) - Garante que todos os produtos sejam do mesmo vendedor

### 1.8 Tabela `cart_items` (Itens do Carrinho no Banco)

**Nota:** Atualmente não é usada, mas existe no banco.

**Campos Principais:**
- `id` (uuid, PK)
- `cart_id` (uuid, FK → carts.id)
- `product_id` (uuid, FK → products.id)
- `quantity` (integer, default: 1)
- `unit_price` (numeric)
- `total_price` (numeric)
- `selected_size` (varchar, nullable)
- `selected_color` (varchar, nullable)
- `inventory_id` (uuid, FK → product_inventory.id, nullable) - Referência ao estoque específico
- `seller_id` (uuid, FK → seller_profiles.id) - Denormalizado para performance

---

## 🛒 2. SISTEMA DE CARRINHO ATUAL

### 2.1 Contexto do Carrinho (`CartContext.tsx`)

**Localização:** `src/contexts/CartContext.tsx`

**Interface `CartItem`:**
```typescript
interface CartItem {
  id: string; // Formato: productId-color-size
  productId: string;
  name: string;
  price: number;
  image: string;
  color: {
    name: string;
    hex: string;
  };
  size: string;
  quantity: number;
  sellerName: string;
}
```

**Funcionalidades:**
- `cartItems` - Array de itens
- `addToCart(item)` - Adiciona item ao carrinho
- `removeFromCart(itemId)` - Remove item
- `updateQuantity(itemId, quantity)` - Atualiza quantidade
- `clearCart()` - Limpa o carrinho
- `totalItems` - Total de itens
- `totalPrice` - Preço total
- `isCartOpen` - Estado do drawer
- `setIsCartOpen(isOpen)` - Controla drawer

**Armazenamento:**
- Usa `localStorage` com chave `'modify_cart'`
- Persiste automaticamente quando o carrinho muda

### 2.2 Componente CartDrawer

**Localização:** `src/components/cart/CartDrawer/CartDrawer.tsx`

**Estrutura:**
- Header com título e botão fechar
- Lista de itens do carrinho
- Footer com subtotal e botão "FINALIZAR COMPRA"

**Botão de Checkout:**
```tsx
<button className="btn-checkout">
  FINALIZAR COMPRA
</button>
```

**Status Atual:** O botão não tem ação implementada (sem `onClick`)

---

## 🔌 3. INTEGRAÇÕES NECESSÁRIAS

### 3.1 Mercado Pago

**Status:** Integração parcialmente implementada

**Tabelas Relacionadas:**
- `seller_payment_credentials` - Credenciais dos vendedores
- `orders.mp_*` - Campos de integração no pedido
- `mp_webhook_events` - Eventos recebidos via webhook

**Campos no Pedido:**
- `mp_preference_id` - ID da preference criada
- `mp_payment_id` - ID do pagamento confirmado
- `mp_external_reference` - Referência externa única
- `mp_init_point` - URL do checkout
- `mp_marketplace_fee` - Taxa do marketplace

**Fluxo Necessário:**
1. Criar preference no Mercado Pago com os itens do carrinho
2. Salvar `mp_preference_id` e `mp_init_point` no pedido
3. Redirecionar usuário para `mp_init_point`
4. Processar webhook de confirmação de pagamento
5. Atualizar status do pedido

### 3.2 Melhor Envio (Cálculo de Frete)

**Status:** Estrutura de banco pronta, integração não implementada

**Tabelas Relacionadas:**
- `order_shipments` - Envios do pedido
- `seller_addresses` - Endereços de origem dos vendedores
- `addresses` - Endereços de destino (clientes)

**Campos Necessários:**
- `order_shipments.me_service_id` - Serviço escolhido
- `order_shipments.me_order_id` - Pedido no Melhor Envio
- `order_shipments.me_tracking_code` - Código de rastreamento
- `order_shipments.shipping_cost` - Custo do frete

**Fluxo Necessário:**
1. Obter endereço de origem do vendedor (`seller_addresses`)
2. Obter endereço de destino do cliente (`addresses`)
3. Calcular dimensões e peso dos produtos
4. Consultar API do Melhor Envio para cotações
5. Permitir seleção do serviço de frete
6. Salvar cotação escolhida em `order_shipments`

---

## 📦 4. COMPONENTES E HOOKS EXISTENTES

### 4.1 Hooks de Pedidos

**`useUserOrders`** (`src/hooks/user/use-user-orders.ts`)
- Busca pedidos do usuário autenticado
- Retorna pedidos com itens e produtos relacionados
- Interface `UserOrder` e `OrderItem` definidas

**`useSellerOrders`** (`src/hooks/seller/use-seller-orders.ts`)
- Busca pedidos do vendedor autenticado
- Similar ao `useUserOrders`

### 4.2 Hooks de Endereços

**`useUserAddresses`** (`src/hooks/user/use-user-addresses.ts`)
- Busca endereços do usuário
- Cria, atualiza e deleta endereços
- Interface `UserAddress` e `CreateAddressData` definidas

### 4.3 Hooks de Cupons

**`useDiscounts`** (`src/hooks/discounts/useDiscounts.ts`)
- Busca cupons disponíveis
- Valida cupons
- Aplica descontos

### 4.4 Páginas Relacionadas

**`UserOrders`** (`src/pages/user/orders/UserOrders.tsx`)
- Lista de pedidos do usuário

**`UserOrderDetail`** (`src/pages/user/orders/UserOrderDetail.tsx`)
- Detalhes de um pedido específico

**`UserAddresses`** (`src/pages/user/addresses/UserAddresses.tsx`)
- Gerenciamento de endereços

**`UserAddressForm`** (`src/pages/user/addresses/UserAddressForm.tsx`)
- Formulário de criação/edição de endereço

---

## 🚀 5. FLUXO DE CHECKOUT NECESSÁRIO

### 5.1 Fluxo Principal

1. **Entrada no Checkout**
   - Usuário clica em "FINALIZAR COMPRA" no carrinho
   - Verificar se usuário está autenticado
   - Verificar se carrinho não está vazio
   - Redirecionar para `/checkout`

2. **Página de Checkout - Passo 1: Revisão do Pedido**
   - Exibir resumo dos itens do carrinho
   - Mostrar subtotal
   - Permitir editar quantidade ou remover itens
   - Validar disponibilidade de estoque

3. **Página de Checkout - Passo 2: Endereço de Entrega**
   - Listar endereços salvos do usuário
   - Permitir selecionar endereço existente
   - Permitir criar novo endereço
   - Validar CEP e endereço completo

4. **Página de Checkout - Passo 3: Cálculo de Frete**
   - Obter endereço de origem do vendedor
   - Consultar API do Melhor Envio com:
     - CEP de origem (vendedor)
     - CEP de destino (cliente)
     - Peso e dimensões dos produtos
   - Exibir opções de frete disponíveis
   - Permitir seleção do serviço de frete
   - Atualizar total com valor do frete

5. **Página de Checkout - Passo 4: Cupom de Desconto (Opcional)**
   - Campo para inserir código do cupom
   - Validar cupom:
     - Verificar se existe e está ativo
     - Verificar se está dentro do prazo de validade
     - Verificar se não excedeu máximo de usos
     - Verificar se usuário pode usar (primeira compra, etc.)
     - Verificar valor mínimo de compra
   - Aplicar desconto ao subtotal
   - Exibir valor do desconto e total atualizado

6. **Página de Checkout - Passo 5: Revisão Final**
   - Resumo completo:
     - Itens do pedido
     - Endereço de entrega
     - Frete escolhido
     - Cupom aplicado (se houver)
     - Subtotal, desconto, frete, total
   - Observações do cliente (opcional)

7. **Página de Checkout - Passo 6: Pagamento**
   - Criar pedido no banco com status `PENDING_PAYMENT`
   - Criar `order_items` para cada item do carrinho
   - Criar `order_shipments` com o frete escolhido
   - Aplicar cupom (se houver) e criar registro em `coupon_usage`
   - Criar preference no Mercado Pago:
     - Incluir itens do pedido
     - Configurar split de pagamento (marketplace fee)
     - Definir `external_reference` como ID do pedido
   - Salvar `mp_preference_id` e `mp_init_point` no pedido
   - Redirecionar usuário para `mp_init_point`
   - Limpar carrinho após redirecionamento

8. **Pós-Pagamento (Webhook)**
   - Mercado Pago envia webhook de confirmação
   - Atualizar `payment_status` para `PAID`
   - Atualizar `status` para `PAYMENT_CONFIRMED`
   - Atualizar `payment_date`
   - Reservar estoque dos produtos
   - Notificar vendedor e cliente

### 5.2 Validações Necessárias

**Antes de Criar o Pedido:**
- ✅ Usuário autenticado
- ✅ Carrinho não vazio
- ✅ Todos os itens têm estoque disponível
- ✅ Endereço de entrega válido e completo
- ✅ Frete selecionado
- ✅ Vendedor tem credenciais do Mercado Pago válidas
- ✅ Cupom válido (se aplicado)

**Durante a Criação:**
- ✅ Verificar estoque novamente (race condition)
- ✅ Reservar estoque
- ✅ Validar preços dos produtos (podem ter mudado)
- ✅ Calcular totais corretamente

---

## 📝 6. O QUE PRECISA SER CRIADO

### 6.1 Página de Checkout

**Arquivo:** `src/pages/checkout/CheckoutPage.tsx`

**Estrutura Sugerida:**
- Multi-step form com os passos descritos acima
- Usar stepper/indicador de progresso
- Validação em cada passo
- Navegação entre passos
- Persistência de dados durante o processo

### 6.2 Hook de Checkout

**Arquivo:** `src/hooks/checkout/useCheckout.ts`

**Funcionalidades:**
- Gerenciar estado do checkout (step atual, dados do formulário)
- Validar cupom
- Calcular frete (integração com Melhor Envio)
- Criar pedido
- Integrar com Mercado Pago

### 6.3 Hook de Cálculo de Frete

**Arquivo:** `src/hooks/checkout/useShippingCalculation.ts`

**Funcionalidades:**
- Consultar API do Melhor Envio
- Retornar opções de frete disponíveis
- Calcular prazo de entrega
- Selecionar melhor opção (sugestão)

### 6.4 Hook de Validação de Cupom

**Arquivo:** `src/hooks/checkout/useCouponValidation.ts`

**Funcionalidades:**
- Validar código do cupom
- Verificar regras de aplicabilidade
- Calcular desconto
- Aplicar ao pedido

### 6.5 Hook de Criação de Pedido

**Arquivo:** `src/hooks/checkout/useCreateOrder.ts`

**Funcionalidades:**
- Criar registro em `orders`
- Criar registros em `order_items`
- Criar registro em `order_shipments`
- Aplicar cupom (se houver)
- Integrar com Mercado Pago
- Reservar estoque

### 6.6 Componentes de UI

**Componentes Sugeridos:**
- `CheckoutStepIndicator` - Indicador de progresso
- `CheckoutOrderSummary` - Resumo do pedido
- `CheckoutAddressSelector` - Seletor de endereço
- `CheckoutShippingOptions` - Opções de frete
- `CheckoutCouponInput` - Input de cupom
- `CheckoutPaymentButton` - Botão de finalizar pagamento

### 6.7 Rota

**Arquivo:** `src/app/routes/user.routes.tsx` ou `public.routes.tsx`

**Rota:** `/checkout`

**Proteção:** Requer autenticação (`UserProtectedRoute`)

### 6.8 Constante de Rota

**Arquivo:** `src/constants/routes.ts`

Adicionar:
```typescript
CHECKOUT: '/checkout',
```

---

## 🔗 7. VINCULAÇÃO COM O CARRINHO

### 7.1 Modificar CartDrawer

**Arquivo:** `src/components/cart/CartDrawer/CartDrawer.tsx`

**Alteração Necessária:**
```tsx
import { useNavigate } from 'react-router-dom';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

// Dentro do componente:
const navigate = useNavigate();
const { user } = useAuthSupabase();

const handleCheckout = () => {
  if (!user) {
    // Redirecionar para login com returnUrl
    navigate('/login?returnUrl=/checkout');
    return;
  }
  
  if (cartItems.length === 0) {
    // Mostrar mensagem de carrinho vazio
    return;
  }
  
  // Fechar drawer e navegar para checkout
  setIsCartOpen(false);
  navigate('/checkout');
};

// No botão:
<button className="btn-checkout" onClick={handleCheckout}>
  FINALIZAR COMPRA
</button>
```

---

## 📊 8. ESTRUTURA DE DADOS DO CHECKOUT

### 8.1 Estado do Checkout

```typescript
interface CheckoutState {
  // Step atual
  currentStep: number;
  
  // Dados do pedido
  items: CartItem[]; // Do contexto do carrinho
  
  // Endereço
  selectedAddressId: string | null;
  newAddress?: CreateAddressData;
  
  // Frete
  shippingOption: ShippingOption | null;
  shippingQuotes: ShippingQuote[];
  
  // Cupom
  couponCode: string | null;
  couponData: Coupon | null;
  couponDiscount: number;
  
  // Totais
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  
  // Observações
  customerNotes: string;
  
  // Estado de loading
  isLoading: boolean;
  error: string | null;
}
```

### 8.2 Interface de Frete

```typescript
interface ShippingQuote {
  serviceId: string;
  serviceName: string;
  cost: number;
  estimatedDays: number;
  company: string;
}

interface ShippingOption {
  quote: ShippingQuote;
  selected: boolean;
}
```

---

## ⚠️ 9. PONTOS DE ATENÇÃO

### 9.1 Estoque

- **Race Condition:** Verificar estoque novamente antes de criar o pedido
- **Reserva:** Reservar estoque ao criar o pedido (não apenas ao confirmar pagamento)
- **Liberação:** Liberar estoque se pagamento falhar ou pedido for cancelado

### 9.2 Preços

- **Preços Dinâmicos:** Preços podem mudar entre adicionar ao carrinho e finalizar compra
- **Solução:** Salvar preço no momento da criação do `order_item` (`unit_price`)

### 9.3 Multi-Vendedor

- **Restrição:** Carrinho atual permite apenas produtos do mesmo vendedor
- **Validação:** Garantir que todos os itens sejam do mesmo vendedor antes de criar pedido

### 9.4 Autenticação

- **Obrigatória:** Checkout requer usuário autenticado
- **Redirecionamento:** Se não autenticado, redirecionar para login com `returnUrl`

### 9.5 Validação de Endereço

- **CEP:** Validar formato do CEP
- **Completude:** Garantir que endereço está completo antes de calcular frete
- **Coordenadas:** Obter coordenadas (lat/lng) para cálculo de frete preciso

### 9.6 Integração Mercado Pago

- **Split Payment:** Configurar corretamente o split de pagamento
- **Marketplace Fee:** Calcular e aplicar taxa do marketplace
- **Webhook:** Implementar handler de webhook para confirmação de pagamento

### 9.7 Integração Melhor Envio

- **Token OAuth:** Verificar se token está válido
- **Cotações:** Cachear cotações para evitar múltiplas chamadas
- **Timeout:** Tratar timeout da API do Melhor Envio

---

## 📚 10. REFERÊNCIAS

### 10.1 Arquivos Relacionados

- `src/contexts/CartContext.tsx` - Contexto do carrinho
- `src/components/cart/CartDrawer/CartDrawer.tsx` - Drawer do carrinho
- `src/hooks/user/use-user-orders.ts` - Hook de pedidos do usuário
- `src/hooks/user/use-user-addresses.ts` - Hook de endereços
- `src/hooks/discounts/useDiscounts.ts` - Hook de cupons
- `src/pages/user/orders/UserOrders.tsx` - Lista de pedidos
- `src/pages/user/addresses/UserAddresses.tsx` - Gerenciamento de endereços

### 10.2 Documentação Externa

- [Mercado Pago Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro)
- [Melhor Envio API](https://melhorenvio.com.br/documentacao/api)
- [Supabase Documentation](https://supabase.com/docs)

---

## ✅ 11. CHECKLIST DE IMPLEMENTAÇÃO

### Fase 1: Estrutura Base
- [ ] Criar página `CheckoutPage.tsx`
- [ ] Criar rota `/checkout`
- [ ] Vincular botão do carrinho ao checkout
- [ ] Implementar stepper/indicador de progresso
- [ ] Criar hook `useCheckout.ts`

### Fase 2: Passo 1 - Revisão do Pedido
- [ ] Exibir itens do carrinho
- [ ] Permitir editar quantidade
- [ ] Permitir remover itens
- [ ] Validar disponibilidade de estoque

### Fase 3: Passo 2 - Endereço de Entrega
- [ ] Listar endereços salvos
- [ ] Permitir selecionar endereço
- [ ] Permitir criar novo endereço
- [ ] Validar endereço completo

### Fase 4: Passo 3 - Cálculo de Frete
- [ ] Criar hook `useShippingCalculation.ts`
- [ ] Integrar com API do Melhor Envio
- [ ] Exibir opções de frete
- [ ] Permitir seleção do frete

### Fase 5: Passo 4 - Cupom de Desconto
- [ ] Criar hook `useCouponValidation.ts`
- [ ] Campo de input de cupom
- [ ] Validar cupom
- [ ] Aplicar desconto

### Fase 6: Passo 5 - Revisão Final
- [ ] Exibir resumo completo
- [ ] Campo de observações
- [ ] Validar todos os dados

### Fase 7: Passo 6 - Pagamento
- [ ] Criar hook `useCreateOrder.ts`
- [ ] Criar pedido no banco
- [ ] Criar itens do pedido
- [ ] Criar envio
- [ ] Aplicar cupom
- [ ] Integrar com Mercado Pago
- [ ] Redirecionar para checkout do MP
- [ ] Limpar carrinho

### Fase 8: Testes e Ajustes
- [ ] Testar fluxo completo
- [ ] Testar validações
- [ ] Testar integrações
- [ ] Ajustar UI/UX
- [ ] Tratar erros

---

**Documento criado em:** 2025-01-27  
**Última atualização:** 2025-01-27




