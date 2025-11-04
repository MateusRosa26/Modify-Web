# Análise do Fluxo Mercado Pago OAuth

## 📋 **Estrutura Atual**

### Edge Functions
1. **`mp-oauth-start`** (verify_jwt: true)
   - Requer usuário autenticado
   - Busca `seller_profile` por `user_id`
   - Gera URL OAuth com `seller_id` no `state`
   - Retorna `{ auth_url: "..." }`

2. **`mp-oauth-callback`** (verify_jwt: false - pública)
   - Recebe `code` e `state` do MP
   - Decodifica `state` → extrai `seller_id` e `returnTo`
   - Troca `code` por tokens no MP
   - Salva tokens criptografados via `save_mp_tokens()`
   - **PROBLEMA**: Retorna `Response.redirect(returnTo, 302)` → sempre redirect!

### Tabelas
- `seller_payment_credentials`: Armazena tokens criptografados do MP
- `users.mp_connected`: Flag booleana (true após conexão bem-sucedida)

### Função SQL
- `save_mp_tokens()`: Salva tokens criptografados na tabela `seller_payment_credentials`

## 🔴 **Problema Identificado**

### Fluxo Mobile (Atual)
1. App chama `mp-oauth-start` → obtém `auth_url`
2. Abre WebView com `auth_url`
3. MP redireciona para `mp-oauth-callback` (Edge Function)
4. Edge Function processa e **redireciona para `modify://oauth/mp`** (deep link)
5. App detecta deep link e atualiza UI

### Fluxo Web (Desejado)
1. Web chama `mp-oauth-start` → obtém `auth_url`
2. Redireciona navegador para `auth_url`
3. MP redireciona para `/seller/signup/callback?code=XXX&state=YYY`
4. **Frontend precisa chamar `mp-oauth-callback` via `invoke()`**
5. Edge Function deve retornar **JSON**, não redirect!

## ✅ **Solução**

### Opção 1: Modificar `mp-oauth-callback` para suportar ambos
- Detectar se é chamada via `invoke` (POST com body) ou redirect direto (GET)
- Se POST: retornar JSON `{ success: true }`
- Se GET: manter redirect (compatibilidade mobile)

### Opção 2: Criar versão web específica
- Nova Edge Function `mp-oauth-callback-web` que sempre retorna JSON
- Usar no frontend web

### Opção 3: Modificar callback para detectar origem
- Verificar header ou query param
- Web: retornar JSON
- Mobile: retornar redirect

## 🎯 **Recomendação: Opção 1**

Modificar `mp-oauth-callback` para:
1. Detectar método HTTP (GET = mobile, POST = web)
2. Se POST: processar e retornar JSON `{ success: true, credential_id: "..." }`
3. Se GET: manter comportamento atual (redirect)

## 📝 **Próximos Passos**

1. ✅ Verificar estrutura atual (FEITO)
2. ⏳ Modificar `mp-oauth-callback` para suportar web
3. ⏳ Atualizar `signup-callback.tsx` para lidar com resposta JSON
4. ⏳ Testar fluxo completo

