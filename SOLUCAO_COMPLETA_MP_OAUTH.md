# Solução Completa: Vincular Conta App ↔ Mercado Pago

## 🎯 **Objetivo Final**
Vincular a conta do vendedor no nosso app com a conta do Mercado Pago, permitindo que o vendedor receba pagamentos através do MP.

## 📊 **Fluxo Completo de Vinculação**

### **Passo a Passo Detalhado**

#### **1. Início do Fluxo (Ambos: Mobile e Web)**
```
Usuário clica "Conectar Mercado Pago"
↓
Frontend chama: supabase.functions.invoke('mp-oauth-start')
↓
Edge Function 'mp-oauth-start':
  - Verifica se usuário está autenticado (JWT)
  - Busca seller_profile pelo user_id
  - Gera URL OAuth do MP com seller_id no state
  - Retorna: { auth_url: "https://auth.mercadopago.com/authorization?..." }
```

#### **2. Autorização no Mercado Pago**
```
Frontend redireciona navegador para auth_url
↓
Usuário faz login no Mercado Pago e autoriza acesso
↓
Mercado Pago redireciona para: MP_OAUTH_CALLBACK_URI?code=XXX&state=YYY
```

#### **3. Processamento do Callback (DIFERENTE para Mobile vs Web)**

**MOBILE (Fluxo Atual):**
```
MP redireciona para: https://[supabase-url]/functions/v1/mp-oauth-callback?code=XXX&state=YYY
↓
Edge Function 'mp-oauth-callback' (GET):
  - Extrai code e state da query string
  - Troca code por tokens no MP
  - Salva tokens criptografados via save_mp_tokens()
  - REDIRECIONA para: modify://oauth/mp (deep link)
↓
App React Native detecta deep link e atualiza UI
```

**WEB (Fluxo Necessário):**
```
MP redireciona para: https://[app-url]/seller/signup/callback?code=XXX&state=YYY
↓
Página React 'signup-callback.tsx' carrega
↓
useEffect chama: supabase.functions.invoke('mp-oauth-callback', { body: { code, state } })
↓
Edge Function 'mp-oauth-callback' (POST):
  - Extrai code e state do body
  - Troca code por tokens no MP
  - Salva tokens criptografados via save_mp_tokens()
  - RETORNA JSON: { success: true, credential_id: "..." }
↓
Frontend atualiza users.mp_connected = true
↓
Redireciona para /seller-dashboard
```

## 🔧 **Solução: Modificar Edge Function para Suportar Ambos**

### **Como Funciona a Detecção**

A Edge Function `mp-oauth-callback` já aceita GET e POST! O problema é que ela **sempre retorna redirect**, mesmo quando chamada via POST.

### **Modificação Necessária**

```typescript
// No final da função, ANTES de retornar:
if (req.method === 'POST') {
  // WEB: Retornar JSON
  return new Response(JSON.stringify({
    success: true,
    credential_id: data, // ID da credencial salva
    seller_id: seller_id,
    mp_user_id: user_id
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json'
    }
  });
} else {
  // MOBILE: Retornar redirect (comportamento atual)
  return redirectToApp(returnTo);
}
```

### **Por Que Isso Funciona?**

1. **Mobile (GET)**: Mercado Pago redireciona diretamente para a Edge Function → método GET → retorna redirect → app detecta deep link
2. **Web (POST)**: Frontend chama via `invoke()` → método POST → retorna JSON → frontend processa resposta

## ✅ **Validação: O Fluxo Está 100% Funcional?**

### **✅ O que já está funcionando:**

1. ✅ **`mp-oauth-start`**: Gera URL OAuth corretamente
2. ✅ **Troca de tokens**: Edge Function troca `code` por `access_token` e `refresh_token`
3. ✅ **Salvamento seguro**: Função `save_mp_tokens()` criptografa e salva tokens
4. ✅ **Tabela de credenciais**: `seller_payment_credentials` armazena tudo corretamente
5. ✅ **Frontend web**: `signup-callback.tsx` já está pronto para receber JSON

### **⚠️ O que precisa ser ajustado:**

1. ⚠️ **Edge Function**: Retornar JSON quando chamada via POST (web)
2. ⚠️ **Frontend web**: Já está OK! Só precisa receber a resposta JSON correta

## 📝 **Implementação**

### **1. Modificar Edge Function `mp-oauth-callback`**

Adicionar no final, antes de `return redirectToApp(returnTo)`:

```typescript
// Se for POST (web), retornar JSON
if (req.method === 'POST') {
  return new Response(JSON.stringify({
    success: true,
    credential_id: data,
    seller_id: seller_id,
    mp_user_id: user_id
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Se for GET (mobile), manter redirect
return redirectToApp(returnTo);
```

### **2. Tratamento de Erros (POST)**

Também ajustar os erros para retornar JSON quando POST:

```typescript
if (!code || !stateRaw) {
  if (req.method === 'POST') {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'missing_params' 
    }), { 
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  return redirectToApp(); // Mobile
}
```

## 🎯 **Conclusão**

**SIM, o caminho está 100% funcional!** A única modificação necessária é:
- Fazer a Edge Function retornar JSON quando chamada via POST (web)
- Manter redirect quando chamada via GET (mobile)

O resto do fluxo (tokens, criptografia, salvamento) já está funcionando perfeitamente! 🚀

