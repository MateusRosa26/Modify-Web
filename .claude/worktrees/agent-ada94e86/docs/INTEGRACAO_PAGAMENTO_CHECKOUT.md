# Integração do Sistema de Pagamento com o Checkout

## 📋 Sumário Executivo

Este documento descreve como integrar o sistema de pagamento Mercado Pago existente no banco de dados com o checkout do site, baseado na análise via MCP do Supabase.

---

## 🗄️ 1. ESTRUTURA DO BANCO DE DADOS

### 1.1 Tabela `orders` (Pedidos)

**Campos de Pagamento Mercado Pago:**
- `mp_preference_id` (varchar) - ID da preference criada no MP
- `mp_payment_id` (varchar) - ID do pagamento confirmado
- `mp_external_reference` (varchar) - Referência externa (geralmente = order_id)
- `mp_init_point` (text) - URL do checkout gerada pelo MP
- `mp_marketplace_fee` (numeric) - Taxa/comissão do marketplace
- `mp_merchant_order_id` (varchar) - ID da merchant order

**Campos de Status:**
- `payment_method` (enum) - Inclui `MERCADO_PAGO`
- `payment_status` (enum) - `PENDING`, `PAID`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`
- `status` (enum) - Estados do pedido, incluindo `PENDING_PAYMENT`, `PAYMENT_CONFIRMED`

**Campos de Cupom:**
- `coupon_code` (varchar) - Código do cupom aplicado
- `coupon_discount_amount` (numeric) - Valor do desconto
- `platform_subsidy` (numeric) - Subsídio da plataforma
- `seller_subsidy` (numeric) - Subsídio do vendedor

### 1.2 Tabelas Relacionadas

- `order_items` - Itens do pedido
- `order_shipments` - Informações de envio
- `addresses` - Endereços de entrega
- `coupons` - Cupons de desconto
- `coupon_usage` - Histórico de uso de cupons
- `mp_webhook_events` - Eventos de webhook para auditoria

---

## 🔧 2. EDGE FUNCTIONS EXISTENTES

### 2.1 `mp-create-preference` (Versão 54)

**Status:** ✅ ATIVA  
**Autenticação:** Requer JWT (verify_jwt: true)

**Funcionalidades:**
- ✅ Cria preference no Mercado Pago via API
- ✅ Suporta split payment (marketplace fee)
- ✅ Suporta cupons de desconto
- ✅ Calcula marketplace fee ajustado baseado em subsídios de cupom
- ✅ Salva dados na tabela `orders`
- ✅ Configura webhook automaticamente
- ✅ Define expiração de 24 horas

**Endpoint:**
```
POST /functions/v1/mp-create-preference
```

**Request Body:**
```typescript
{
  order_id: string;        // ID do pedido já criado no banco
  items: Array<{
    id?: string;
    title: string;
    description?: string;
    picture_url?: string;
    category_id?: string;
    quantity: number;
    unit_price: number;
  }>;
  redirect_uri: string;     // URL base para back_urls (ex: "https://site.com/orders/")
}
```

**Response:**
```typescript
{
  success: true;
  preference_id: string;      // ID da preference criada
  init_point: string;         // URL do checkout do MP
  sandbox_init_point?: string;
  total_amount: number;
  marketplace_fee: number;
  order_id: string;
  coupon_applied: boolean;
  coupon_discount: number;
  final_amount: number;
}
```

**Fluxo Interno:**
1. Valida autenticação do usuário
2. Busca dados do pedido (seller_id, cupom, etc.)
3. Busca credenciais do seller (descriptografadas)
4. Calcula marketplace fee (ajustado por subsídios de cupom)
5. Cria preference no MP com:
   - Items do pedido
   - Marketplace fee (split payment)
   - External reference = order_id
   - Notification URL = webhook
   - Back URLs (success/pending/failure)
   - Expiração de 24h
6. Salva `mp_preference_id`, `mp_init_point`, `mp_marketplace_fee` no pedido
7. Retorna dados da preference

---

### 2.2 `mp-webhook-2-0` (Versão 29)

**Status:** ✅ ATIVA  
**Autenticação:** NÃO requer JWT (verify_jwt: false) - webhook público

**Funcionalidades:**
- ✅ Valida assinatura HMAC do webhook
- ✅ Processa eventos de pagamento (`payment`)
- ✅ Processa eventos de assinatura (`subscription_preapproval`)
- ✅ Registra eventos em `mp_webhook_events` para auditoria
- ✅ Atualiza status do pedido automaticamente
- ✅ Mapeia status do MP para status interno

**Endpoint:**
```
POST /functions/v1/mp-webhook-2-0
```

**Headers Obrigatórios:**
- `x-signature`: Assinatura HMAC
- `x-request-id`: ID da requisição

**Payload do Webhook:**
```typescript
{
  type: 'payment' | 'subscription_preapproval';
  action: 'updated' | 'created';
  data: {
    id: string; // Payment ID ou Subscription ID
  };
}
```

**Mapeamento de Status:**
- `approved` → `PAID` → `PAYMENT_CONFIRMED`
- `pending` → `PENDING` → `PENDING_PAYMENT`
- `rejected` → `FAILED` → `PENDING_PAYMENT`
- `refunded` → `REFUNDED` → `REFUNDED`

**Fluxo Interno:**
1. Valida HMAC signature
2. Registra evento em `mp_webhook_events`
3. Busca dados completos do pagamento na API do MP
4. Busca pedido por `mp_payment_id` ou `external_reference`
5. Atualiza `payment_status` e `status` do pedido
6. Marca evento como processado

---

## 🔄 3. FLUXO DE INTEGRAÇÃO COM O CHECKOUT

### 3.1 Fluxo Completo (Checkout Pro - Redirecionamento)

```
┌─────────────────────┐
│   Checkout Step 1   │
│  (Revisão/Info)    │
└──────────┬──────────┘
           │
           │ 1. Usuário preenche dados
           │    - Revisa pedido
           │    - Seleciona endereço
           │    - Escolhe frete
           │    - Aplica cupom (opcional)
           │
           ▼
┌─────────────────────┐
│   Checkout Step 2   │
│    (Pagamento)      │
└──────────┬──────────┘
           │
           │ 2. Criar pedido no banco
           │    - INSERT em `orders`
           │    - INSERT em `order_items`
           │    - INSERT em `order_shipments`
           │    - INSERT em `coupon_usage` (se cupom)
           │    - Status: PENDING_PAYMENT
           │
           ▼
┌─────────────────────┐
│  Frontend (React)   │
└──────────┬──────────┘
           │
           │ 3. Chamar mp-create-preference
           │    supabase.functions.invoke('mp-create-preference', {
           │      body: {
           │        order_id: order.id,
           │        items: formattedItems,
           │        redirect_uri: 'https://site.com/orders/'
           │      }
           │    })
           │
           ▼
┌─────────────────────┐
│ mp-create-preference│
│   (Edge Function)   │
└──────────┬──────────┘
           │
           │ 4. Cria preference no MP
           │    - Calcula marketplace fee
           │    - Aplica cupom (se houver)
           │    - Configura webhook
           │    - Salva dados no pedido
           │
           ▼
┌─────────────────────┐
│  Mercado Pago API   │
└──────────┬──────────┘
           │
           │ 5. Retorna preference
           │    - preference_id
           │    - init_point (URL checkout)
           │
           ▼
┌─────────────────────┐
│  Frontend (React)   │
└──────────┬──────────┘
           │
           │ 6. Redireciona para init_point
           │    window.location.href = data.init_point
           │
           ▼
┌─────────────────────┐
│  Checkout MP (Web)  │
│  (Redirecionamento) │
└──────────┬──────────┘
           │
           │ 7. Usuário paga no MP
           │
           ▼
┌─────────────────────┐
│  Mercado Pago       │
│  (Processa)         │
└──────────┬──────────┘
           │
           │ 8. Redireciona para back_urls
           │    (success/pending/failure)
           │
           │ 9. Envia webhook
           │
           ▼
┌─────────────────────┐
│  mp-webhook-2-0     │
│   (Edge Function)   │
└──────────┬──────────┘
           │
           │ 10. Atualiza pedido
           │     - payment_status
           │     - status
           │     - mp_payment_id
           │
           ▼
┌─────────────────────┐
│   Orders (DB)       │
└─────────────────────┘
```

---

## 💻 4. IMPLEMENTAÇÃO NO CHECKOUT

### 4.1 Hook `useCreateOrder`

**Localização:** `src/hooks/checkout/useCreateOrder.ts`

**Responsabilidades:**
1. Criar pedido no banco de dados
2. Criar itens do pedido
3. Criar registro de envio
4. Aplicar cupom (se houver)
5. Reservar estoque
6. Chamar `mp-create-preference`
7. Retornar dados para redirecionamento

**Estrutura:**
```typescript
export function useCreateOrder() {
  const { user } = useAuth();
  const supabase = useSupabaseClient();

  const createOrder = async (orderData: {
    sellerId: string;
    items: CartItem[];
    shippingAddressId: string;
    shippingOption: ShippingOption;
    couponCode?: string;
    customerNotes?: string;
  }) => {
    // 1. Validar dados
    // 2. Criar pedido no banco
    // 3. Criar order_items
    // 4. Criar order_shipments
    // 5. Aplicar cupom (se houver)
    // 6. Reservar estoque
    // 7. Chamar mp-create-preference
    // 8. Retornar dados
  };

  return { createOrder, isLoading, error };
}
```

### 4.2 Componente `CheckoutPaymentStep`

**Localização:** `src/components/checkout/CheckoutPaymentStep.tsx`

**Responsabilidades:**
1. Exibir revisão final do pedido
2. Campo de observações (opcional)
3. Botão "Finalizar Pagamento"
4. Chamar `useCreateOrder`
5. Redirecionar para checkout do MP

**Estrutura:**
```typescript
export function CheckoutPaymentStep() {
  const { createOrder, isLoading } = useCreateOrder();
  const { checkoutData } = useCheckout();

  const handlePayment = async () => {
    try {
      // 1. Criar pedido
      const order = await createOrder({
        sellerId: checkoutData.sellerId,
        items: checkoutData.items,
        shippingAddressId: checkoutData.shippingAddressId,
        shippingOption: checkoutData.shippingOption,
        couponCode: checkoutData.couponCode,
        customerNotes: checkoutData.customerNotes,
      });

      // 2. Chamar mp-create-preference
      const { data, error } = await supabase.functions.invoke(
        'mp-create-preference',
        {
          body: {
            order_id: order.id,
            items: formatItemsForMP(checkoutData.items),
            redirect_uri: `${window.location.origin}/orders/`,
          },
        }
      );

      if (error) throw error;

      // 3. Redirecionar para checkout do MP
      if (data.init_point) {
        window.location.href = data.init_point;
      }
    } catch (error) {
      // Tratar erro
    }
  };

  return (
    <div>
      {/* Revisão final */}
      {/* Campo de observações */}
      {/* Botão de pagamento */}
    </div>
  );
}
```

### 4.3 Formatação de Items para Mercado Pago

**Função auxiliar:**
```typescript
function formatItemsForMP(items: CartItem[]): MPItem[] {
  return items.map((item) => ({
    id: item.product_id,
    title: item.product.name,
    description: item.product.description || item.product.name,
    picture_url: item.product.images?.[0]?.url,
    category_id: item.product.category_id || 'others',
    quantity: item.quantity,
    unit_price: item.product.price,
  }));
}
```

---

## ✅ 5. CHECKLIST DE IMPLEMENTAÇÃO

### 5.1 Pré-requisitos

- [x] Edge function `mp-create-preference` ativa
- [x] Edge function `mp-webhook-2-0` ativa
- [x] Tabela `orders` com campos de MP
- [x] Sistema de autenticação funcionando
- [x] Hook `useCheckout` implementado
- [ ] Hook `useCreateOrder` implementado
- [ ] Componente `CheckoutPaymentStep` implementado

### 5.2 Implementação

#### Fase 1: Criação do Pedido
- [ ] Implementar `useCreateOrder` hook
- [ ] Criar função de formatação de items para MP
- [ ] Implementar reserva de estoque
- [ ] Implementar aplicação de cupom
- [ ] Testar criação de pedido

#### Fase 2: Integração com MP
- [ ] Implementar chamada a `mp-create-preference`
- [ ] Implementar redirecionamento para `init_point`
- [ ] Tratar erros da edge function
- [ ] Testar fluxo completo

#### Fase 3: Página de Status
- [ ] Criar página `/orders/:orderId/status`
- [ ] Exibir status do pagamento
- [ ] Verificar atualização via webhook
- [ ] Implementar polling (opcional)

#### Fase 4: Testes
- [ ] Testar pagamento aprovado
- [ ] Testar pagamento pendente
- [ ] Testar pagamento rejeitado
- [ ] Testar com cupom
- [ ] Testar sem cupom
- [ ] Testar webhook

---

## 🔍 6. DADOS NECESSÁRIOS DO CHECKOUT

### 6.1 Dados do Step 1 (Revisão)

```typescript
interface CheckoutData {
  // Pedido
  items: CartItem[];
  subtotal: number;
  
  // Endereço
  shippingAddressId: string;
  shippingAddress: Address;
  
  // Frete
  shippingOption: {
    id: string;
    name: string;
    cost: number;
    estimatedDays: number;
  };
  
  // Cupom
  couponCode?: string;
  couponDiscount?: number;
  
  // Totais
  shippingCost: number;
  discountAmount: number;
  totalAmount: number;
}
```

### 6.2 Dados do Step 2 (Pagamento)

```typescript
interface PaymentData {
  // Observações
  customerNotes?: string;
  
  // Seller
  sellerId: string;
}
```

---

## 🎯 7. EXEMPLO DE CÓDIGO COMPLETO

### 7.1 Hook `useCreateOrder`

```typescript
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { supabase } from '@lib/supabase';

export function useCreateOrder() {
  const { user } = useAuthSupabase();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createOrder = async (data: CreateOrderData) => {
    setIsLoading(true);
    setError(null);

    try {
      // 1. Criar pedido
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          user_id: user.id,
          seller_id: data.sellerId,
          status: 'PENDING_PAYMENT',
          payment_method: 'MERCADO_PAGO',
          payment_status: 'PENDING',
          subtotal: data.subtotal,
          shipping_cost: data.shippingCost,
          discount_amount: data.discountAmount,
          total_amount: data.totalAmount,
          billing_address_id: data.shippingAddressId,
          coupon_code: data.couponCode,
          coupon_discount_amount: data.couponDiscount || 0,
          customer_notes: data.customerNotes,
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. Criar order_items
      const orderItems = data.items.map((item) => ({
        order_id: order.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.product.price,
        total_price: item.product.price * item.quantity,
        selected_size: item.size,
        selected_color: item.color,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw itemsError;

      // 3. Criar order_shipments
      const { error: shipmentError } = await supabase
        .from('order_shipments')
        .insert({
          order_id: order.id,
          destination_address_id: data.shippingAddressId,
          shipping_cost: data.shippingCost,
          status: 'PENDING',
        });

      if (shipmentError) throw shipmentError;

      // 4. Aplicar cupom (se houver)
      if (data.couponCode) {
        const { error: couponError } = await supabase
          .from('coupon_usage')
          .insert({
            coupon_code: data.couponCode,
            order_id: order.id,
            user_id: user.id,
            discount_amount: data.couponDiscount || 0,
          });

        if (couponError) throw couponError;
      }

      // 5. Reservar estoque (implementar função separada)
      // await reserveStock(order.id);

      return order;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  return { createOrder, isLoading, error };
}
```

### 7.2 Componente `CheckoutPaymentStep`

```typescript
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useCheckout } from '@hooks/checkout/useCheckout';
import { supabase } from '@lib/supabase';

export function CheckoutPaymentStep() {
  const { checkoutData, goToStep } = useCheckout();
  const { createOrder, isLoading } = useCreateOrder();
  const [customerNotes, setCustomerNotes] = useState('');

  const handlePayment = async () => {
    try {
      // 1. Criar pedido
      const order = await createOrder({
        sellerId: checkoutData.sellerId,
        items: checkoutData.items,
        shippingAddressId: checkoutData.shippingAddressId,
        shippingOption: checkoutData.shippingOption,
        couponCode: checkoutData.couponCode,
        customerNotes,
        subtotal: checkoutData.subtotal,
        shippingCost: checkoutData.shippingCost,
        discountAmount: checkoutData.discountAmount,
        totalAmount: checkoutData.totalAmount,
      });

      // 2. Formatar items para MP
      const mpItems = checkoutData.items.map((item) => ({
        id: item.product_id,
        title: item.product.name,
        description: item.product.description || item.product.name,
        picture_url: item.product.images?.[0]?.url,
        category_id: item.product.category_id || 'others',
        quantity: item.quantity,
        unit_price: item.product.price,
      }));

      // 3. Chamar mp-create-preference
      const { data, error } = await supabase.functions.invoke(
        'mp-create-preference',
        {
          body: {
            order_id: order.id,
            items: mpItems,
            redirect_uri: `${window.location.origin}/orders/`,
          },
        }
      );

      if (error) throw error;

      // 4. Redirecionar para checkout do MP
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        throw new Error('init_point não retornado');
      }
    } catch (error) {
      console.error('Erro ao processar pagamento:', error);
      // Exibir mensagem de erro ao usuário
    }
  };

  return (
    <div className="checkout-payment-step">
      {/* Revisão final */}
      <CheckoutOrderSummary data={checkoutData} />

      {/* Campo de observações */}
      <div>
        <label>Observações (opcional)</label>
        <textarea
          value={customerNotes}
          onChange={(e) => setCustomerNotes(e.target.value)}
          placeholder="Alguma observação sobre seu pedido?"
        />
      </div>

      {/* Botão de pagamento */}
      <button
        onClick={handlePayment}
        disabled={isLoading}
      >
        {isLoading ? 'Processando...' : 'Finalizar Pagamento'}
      </button>
    </div>
  );
}
```

---

## 📝 8. NOTAS IMPORTANTES

### 8.1 Segurança

- ✅ Edge function `mp-create-preference` valida autenticação (JWT)
- ✅ Webhook valida assinatura HMAC
- ✅ Dados sensíveis nunca passam pelo frontend
- ✅ Credenciais do seller são descriptografadas apenas no backend

### 8.2 Tratamento de Erros

- ⚠️ Sempre tratar erros da edge function
- ⚠️ Validar dados antes de criar pedido
- ⚠️ Implementar rollback em caso de erro
- ⚠️ Não limpar carrinho se houver erro

### 8.3 Performance

- ⚠️ Reservar estoque apenas após criar preference
- ⚠️ Implementar loading states
- ⚠️ Não bloquear UI durante criação do pedido

### 8.4 Webhook

- ✅ Webhook atualiza pedido automaticamente
- ✅ Não é necessário polling (mas pode ser útil para UX)
- ✅ Webhook é idempotente (usa `mp_webhook_events`)

---

## 🔗 9. REFERÊNCIAS

- [Análise de Pagamento Mercado Pago](./ANALISE_PAGAMENTO_MERCADO_PAGO_SITE.md)
- [Plano de Implementação do Checkout](./PLANO_IMPLEMENTACAO_CHECKOUT.md)
- [Mapeamento do Sistema de Checkout](./MAPEAMENTO_SISTEMA_CHECKOUT.md)

---

**Documento criado em:** 2026-01-26  
**Última atualização:** 2026-01-26  
**Baseado em:** Análise via MCP do Supabase
