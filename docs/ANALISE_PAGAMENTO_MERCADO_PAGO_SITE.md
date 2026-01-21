# Análise: Estrutura de Pagamento Mercado Pago e Pagamento no Site

## 📋 Sumário Executivo

Este documento analisa a estrutura atual de pagamento baseada no Mercado Pago que utiliza webhooks para gerar links de pagamento, e avalia a possibilidade de utilizar as mesmas edge functions para realizar pagamento através do site (sem redirecionamento).

---

## 🔍 1. ESTRUTURA ATUAL DE PAGAMENTO

### 1.1 Edge Functions Existentes

#### **`mp-create-preference`** (Versão 54)
**Status:** ✅ ATIVA  
**Autenticação:** Requer JWT (verify_jwt: true)

**Funcionalidades:**
- Cria preference no Mercado Pago via API
- Suporta split payment (marketplace fee)
- Suporta cupons de desconto
- Calcula marketplace fee ajustado baseado em subsídios de cupom
- Salva `mp_preference_id`, `mp_init_point`, `mp_marketplace_fee` na tabela `orders`
- Configura `external_reference` como `order_id`
- Configura `notification_url` para webhook `mp-webhook-2-0`
- Configura `back_urls` para redirecionamento após pagamento
- Define expiração de 24 horas para a preference

**Fluxo Atual:**
1. Frontend chama edge function com `order_id`, `items`, `redirect_uri`
2. Edge function busca credenciais do seller (descriptografadas)
3. Edge function calcula marketplace fee
4. Edge function cria preference no MP via API
5. Edge function salva dados no pedido
6. Edge function retorna `init_point` (URL de checkout)
7. Frontend redireciona usuário para `init_point`
8. Usuário paga no checkout do Mercado Pago
9. MP redireciona de volta para `back_urls`
10. MP envia webhook para `mp-webhook-2-0`

**Dados de Entrada:**
```typescript
{
  order_id: string;
  items: Array<{
    id?: string;
    title: string;
    description?: string;
    picture_url?: string;
    category_id?: string;
    quantity: number;
    unit_price: number;
  }>;
  redirect_uri: string; // URL base para back_urls
}
```

**Dados de Saída:**
```typescript
{
  success: true;
  preference_id: string;
  init_point: string; // URL do checkout do MP
  sandbox_init_point?: string;
  total_amount: number;
  marketplace_fee: number;
  order_id: string;
  coupon_applied: boolean;
  coupon_discount: number;
  final_amount: number;
}
```

---

#### **`mp-webhook-2-0`** (Versão 29)
**Status:** ✅ ATIVA  
**Autenticação:** NÃO requer JWT (verify_jwt: false) - webhook público

**Funcionalidades:**
- Valida assinatura HMAC do webhook do Mercado Pago
- Processa eventos de pagamento (`payment`)
- Processa eventos de assinatura (`subscription_preapproval`)
- Registra eventos na tabela `mp_webhook_events` para auditoria
- Atualiza status do pedido na tabela `orders`
- Mapeia status do MP para status interno:
  - `approved` → `PAID` → `PAYMENT_CONFIRMED`
  - `pending` → `PENDING` → `PENDING_PAYMENT`
  - `rejected` → `FAILED` → `PENDING_PAYMENT`
  - `refunded` → `REFUNDED` → `REFUNDED`

**Fluxo Atual:**
1. Mercado Pago envia webhook após mudança de status de pagamento
2. Edge function valida HMAC signature
3. Edge function registra evento em `mp_webhook_events`
4. Edge function busca dados completos do pagamento na API do MP
5. Edge function busca pedido por `mp_payment_id` ou `external_reference`
6. Edge function atualiza `payment_status` e `status` do pedido
7. Edge function marca evento como processado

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

---

### 1.2 Fluxo Completo Atual

```
┌─────────────┐
│  Frontend   │
│  (Checkout) │
└──────┬──────┘
       │
       │ 1. Criar pedido no banco
       │    (status: PENDING_PAYMENT)
       │
       ▼
┌─────────────────────┐
│ mp-create-preference│
│   (Edge Function)   │
└──────┬──────────────┘
       │
       │ 2. Criar preference no MP
       │    - Items
       │    - Marketplace fee
       │    - Cupom (se houver)
       │    - External reference (order_id)
       │    - Notification URL (webhook)
       │    - Back URLs
       │
       ▼
┌─────────────────────┐
│  Mercado Pago API   │
└──────┬──────────────┘
       │
       │ 3. Retorna preference
       │    - preference_id
       │    - init_point (URL checkout)
       │
       ▼
┌─────────────┐
│  Frontend   │
└──────┬──────┘
       │
       │ 4. Redireciona para init_point
       │
       ▼
┌─────────────────────┐
│  Checkout MP (Web)  │
│  (Redirecionamento) │
└──────┬──────────────┘
       │
       │ 5. Usuário paga
       │
       ▼
┌─────────────────────┐
│  Mercado Pago       │
│  (Processa Pagamento)│
└──────┬──────────────┘
       │
       │ 6. Redireciona para back_urls
       │    (success/pending/failure)
       │
       │ 7. Envia webhook
       │
       ▼
┌─────────────────────┐
│  mp-webhook-2-0     │
│   (Edge Function)   │
└──────┬──────────────┘
       │
       │ 8. Atualiza pedido
       │    - payment_status
       │    - status
       │    - mp_payment_id
       │
       ▼
┌─────────────┐
│   Orders   │
│  (Database)│
└────────────┘
```

---

## ✅ 2. POSSIBILIDADE DE USAR AS MESMAS EDGE FUNCTIONS PARA PAGAMENTO NO SITE

### 2.1 Resposta Direta

**SIM, é possível usar as mesmas edge functions**, mas com algumas adaptações e considerações importantes.

---

### 2.2 Análise Detalhada

#### **2.2.1 Edge Function `mp-create-preference`**

**✅ PODE SER REUTILIZADA PARCIALMENTE**

**O que funciona:**
- Criação da preference no Mercado Pago
- Cálculo de marketplace fee
- Suporte a cupons
- Configuração de split payment
- Salvamento de dados no banco
- Configuração de webhook

**O que precisa ser adaptado:**
- **`back_urls`**: Atualmente configurado para redirecionamento. Para pagamento no site, pode ser mantido como fallback, mas não será usado como fluxo principal.
- **`init_point`**: Atualmente retornado para redirecionamento. Para pagamento no site, ainda será necessário, mas será usado de forma diferente (ver seção 2.3).

**Conclusão:** A edge function pode ser reutilizada **sem modificações** para criar a preference. O `init_point` ainda será necessário, mas não será usado para redirecionamento.

---

#### **2.2.2 Edge Function `mp-webhook-2-0`**

**✅ PODE SER REUTILIZADA COMPLETAMENTE**

**O que funciona:**
- Validação de HMAC
- Processamento de eventos de pagamento
- Atualização de status do pedido
- Registro de eventos para auditoria
- Mapeamento de status

**Conclusão:** A edge function **não precisa de nenhuma modificação**. Ela já processa webhooks independentemente de como o pagamento foi iniciado (redirecionamento ou no site).

---

### 2.3 Opções de Implementação para Pagamento no Site

O Mercado Pago oferece duas formas de checkout:

#### **Opção 1: Checkout Pro (Atual - Redirecionamento)**
- ✅ Já implementado
- ✅ Usa `init_point` para redirecionar
- ✅ Funciona com as edge functions atuais
- ❌ Usuário sai do site

#### **Opção 2: Checkout Transparente (Embedded)**
- ✅ Pagamento acontece no próprio site
- ✅ Melhor experiência do usuário
- ✅ Usa SDK do Mercado Pago no frontend
- ⚠️ Requer adaptações no frontend
- ✅ Pode usar as mesmas edge functions

---

### 2.4 Como Funcionaria o Checkout Transparente

#### **Fluxo com Checkout Transparente:**

```
┌─────────────┐
│  Frontend   │
│  (Checkout) │
└──────┬──────┘
       │
       │ 1. Criar pedido no banco
       │
       ▼
┌─────────────────────┐
│ mp-create-preference│
│   (Edge Function)   │
└──────┬──────────────┘
       │
       │ 2. Criar preference no MP
       │    (MESMA FUNÇÃO ATUAL)
       │
       ▼
┌─────────────────────┐
│  Mercado Pago API   │
└──────┬──────────────┘
       │
       │ 3. Retorna preference
       │    - preference_id
       │    - init_point (ainda necessário)
       │
       ▼
┌─────────────┐
│  Frontend   │
│  (SDK MP)   │
└──────┬──────┘
       │
       │ 4. Inicializa SDK do MP
       │    com preference_id
       │
       │ 5. Renderiza formulário
       │    de pagamento no site
       │
       │ 6. Usuário preenche dados
       │    e paga no site
       │
       ▼
┌─────────────────────┐
│  Mercado Pago       │
│  (Processa Pagamento)│
└──────┬──────────────┘
       │
       │ 7. Envia webhook
       │
       ▼
┌─────────────────────┐
│  mp-webhook-2-0     │
│   (Edge Function)   │
│   (MESMA FUNÇÃO)    │
└──────┬──────────────┘
       │
       │ 8. Atualiza pedido
       │
       ▼
┌─────────────┐
│   Orders   │
└────────────┘
```

---

### 2.5 Diferenças Técnicas

#### **Checkout Pro (Atual):**
```typescript
// Frontend
const { data } = await supabase.functions.invoke('mp-create-preference', {
  body: { order_id, items, redirect_uri }
});

// Redireciona para checkout do MP
window.location.href = data.init_point;
```

#### **Checkout Transparente (Proposto):**
```typescript
// Frontend
const { data } = await supabase.functions.invoke('mp-create-preference', {
  body: { order_id, items, redirect_uri }
});

// Inicializa SDK do MP no site
const mp = new MercadoPago(MP_PUBLIC_KEY);
const checkout = mp.checkout({
  preference: {
    id: data.preference_id
  }
});

// Renderiza formulário no site
checkout.render({
  container: '.checkout-container',
  label: 'Pagar'
});
```

---

### 2.6 Adaptações Necessárias

#### **2.6.1 Edge Functions**

**`mp-create-preference`:**
- ✅ **Nenhuma modificação necessária** para suportar checkout transparente
- A preference criada funciona tanto para Checkout Pro quanto Checkout Transparente
- O `init_point` ainda é retornado, mas não precisa ser usado no checkout transparente

**`mp-webhook-2-0`:**
- ✅ **Nenhuma modificação necessária**
- Processa webhooks independentemente do método de checkout

#### **2.6.2 Frontend**

**Novas dependências:**
```json
{
  "dependencies": {
    "@mercadopago/sdk-react": "^2.0.0"
  }
}
```

**Novo componente:**
```typescript
// CheckoutPaymentStep.tsx
import { initMercadoPago, Wallet } from '@mercadopago/sdk-react';

// Inicializar SDK
initMercadoPago('YOUR_PUBLIC_KEY');

// Usar componente Wallet
<Wallet 
  initialization={{ preferenceId: preferenceId }}
  customization={{ 
    texts: { valueProp: 'security_safety' } 
  }}
/>
```

**Modificações no hook de checkout:**
- Chamar `mp-create-preference` (já existe)
- Receber `preference_id` (já retornado)
- Inicializar SDK do MP com `preference_id`
- Renderizar formulário no site

---

### 2.7 Vantagens e Desvantagens

#### **Vantagens do Checkout Transparente:**
- ✅ Usuário não sai do site (melhor UX)
- ✅ Pode reutilizar as edge functions existentes
- ✅ Webhook continua funcionando igual
- ✅ Mesma segurança (PCI compliance do MP)
- ✅ Suporta todos os métodos de pagamento do MP

#### **Desvantagens:**
- ⚠️ Requer integração do SDK do MP no frontend
- ⚠️ Requer chave pública do MP no frontend
- ⚠️ Mais complexidade no frontend
- ⚠️ Precisa gerenciar estado de pagamento no frontend

#### **Vantagens do Checkout Pro (Atual):**
- ✅ Implementação mais simples
- ✅ Menos código no frontend
- ✅ MP gerencia toda a UI de pagamento
- ✅ Já está funcionando

#### **Desvantagens:**
- ❌ Usuário sai do site
- ❌ Pior experiência do usuário
- ❌ Pode perder conversão

---

## 🎯 3. RECOMENDAÇÕES

### 3.1 Estratégia Recomendada

**Opção Híbrida:**
1. Manter Checkout Pro como padrão (já funciona)
2. Adicionar opção de Checkout Transparente
3. Permitir que usuário escolha (ou configurar por padrão)

**Implementação:**
- Reutilizar `mp-create-preference` sem modificações
- Reutilizar `mp-webhook-2-0` sem modificações
- Adicionar SDK do MP no frontend
- Criar componente de checkout transparente
- Adicionar flag/configuração para escolher método

---

### 3.2 Checklist de Implementação

#### **Fase 1: Preparação**
- [ ] Obter chave pública do Mercado Pago
- [ ] Instalar SDK do Mercado Pago no frontend
- [ ] Configurar variáveis de ambiente

#### **Fase 2: Frontend**
- [ ] Criar componente `CheckoutPaymentForm.tsx`
- [ ] Integrar SDK do MP
- [ ] Adicionar tratamento de erros
- [ ] Adicionar loading states
- [ ] Adicionar feedback visual

#### **Fase 3: Integração**
- [ ] Modificar hook `useCreateOrder` para suportar ambos os métodos
- [ ] Adicionar lógica para escolher método de checkout
- [ ] Testar fluxo completo

#### **Fase 4: Testes**
- [ ] Testar pagamento com cartão
- [ ] Testar pagamento com PIX
- [ ] Testar pagamento com boleto
- [ ] Testar webhook
- [ ] Testar tratamento de erros

---

## 📊 4. COMPARAÇÃO TÉCNICA

| Aspecto | Checkout Pro (Atual) | Checkout Transparente |
|---------|---------------------|---------------------|
| **Edge Functions** | ✅ Funciona | ✅ Funciona (mesmas) |
| **Webhook** | ✅ Funciona | ✅ Funciona (mesmo) |
| **Complexidade Frontend** | ⭐ Baixa | ⭐⭐ Média |
| **Experiência do Usuário** | ⭐⭐ Média | ⭐⭐⭐ Alta |
| **Conversão** | ⭐⭐ Média | ⭐⭐⭐ Alta |
| **Manutenção** | ⭐⭐⭐ Baixa | ⭐⭐ Média |
| **Segurança** | ✅ Alta (MP) | ✅ Alta (MP) |
| **Métodos de Pagamento** | ✅ Todos | ✅ Todos |

---

## 🔐 5. SEGURANÇA

### 5.1 Considerações de Segurança

**Ambos os métodos são seguros:**
- ✅ Dados de cartão nunca passam pelo servidor
- ✅ Mercado Pago gerencia PCI compliance
- ✅ Webhook valida HMAC signature
- ✅ Edge functions validam autenticação

**Checkout Transparente:**
- ⚠️ Chave pública do MP exposta no frontend (normal e seguro)
- ⚠️ Precisa validar preferência no backend antes de processar

---

## 📝 6. CONCLUSÃO

### 6.1 Resposta Final

**SIM, é possível usar as mesmas edge functions para pagamento através do site.**

### 6.2 Resumo

1. **`mp-create-preference`**: ✅ Pode ser reutilizada sem modificações
2. **`mp-webhook-2-0`**: ✅ Pode ser reutilizada sem modificações
3. **Frontend**: ⚠️ Precisa adicionar SDK do Mercado Pago
4. **Experiência**: ✅ Melhor UX com checkout transparente

### 6.3 Próximos Passos

1. Decidir se quer implementar Checkout Transparente
2. Se sim, seguir checklist de implementação
3. Manter Checkout Pro como fallback
4. Testar ambos os métodos

---

**Documento criado em:** 2025-01-27  
**Última atualização:** 2025-01-27
