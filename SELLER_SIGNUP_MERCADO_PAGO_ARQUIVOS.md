# 📋 ARQUIVOS DO SELLER-SIGNUP E AUTORIZAÇÃO MERCADO PAGO

Este documento lista todos os arquivos relacionados ao cadastro de vendedor (seller-signup) e à autorização da conta do Mercado Pago, para facilitar a cópia e adaptação para o projeto web.

---

## 📁 ESTRUTURA DE ARQUIVOS

### 🎯 **1. ARQUIVOS PRINCIPAIS DO SELLER-SIGNUP**

#### **1.1. Página de Seleção de Tipo de Conta**
- **Arquivo:** `apps/mobile/app/signup-type.tsx`
- **Descrição:** Tela inicial que permite escolher entre cadastro de CLIENT ou SELLER
- **Função:** Redireciona para `/seller-signup` quando o usuário escolhe vendedor
- **Relevância:** ⭐⭐⭐ (Importante para fluxo de navegação)

#### **1.2. Página de Cadastro Seguro de Vendedor**
- **Arquivo:** `apps/mobile/app/seller-signup-secure.tsx`
- **Descrição:** Formulário completo de cadastro de vendedor com validação prévia e rollback automático
- **Funcionalidades:**
  - Suporte a Pessoa Física (CPF) e Pessoa Jurídica (CNPJ)
  - Validação de todos os campos
  - Integração com `safeCreateUser` para criação segura
- **Relevância:** ⭐⭐⭐⭐⭐ (Arquivo principal do cadastro)

---

### 🔐 **2. UTILITÁRIOS DE AUTENTICAÇÃO**

#### **2.1. Criação Segura de Usuário**
- **Arquivo:** `apps/mobile/utils/auth/safe-signup.ts`
- **Descrição:** Implementa criação segura de usuário com validação prévia e rollback automático
- **Funções principais:**
  - `safeCreateUser()`: Cria usuário, registro na tabela users e perfil de vendedor de forma atômica
  - `cleanupOrphanUsers()`: Limpa usuários órfãos (usuários que existem em auth mas não em users)
- **Relevância:** ⭐⭐⭐⭐⭐ (Crítico para evitar dados inconsistentes)

#### **2.2. Validação de Cadastro**
- **Arquivo:** `apps/mobile/utils/auth/signup-validation.ts`
- **Descrição:** Validação prévia de todos os dados antes de criar registros
- **Funcionalidades:**
  - Validação de email único
  - Validação de CPF único (Pessoa Física)
  - Validação de CNPJ único (Pessoa Jurídica)
  - Validação de formato de CPF/CNPJ
  - Validação de idade mínima (18 anos)
- **Relevância:** ⭐⭐⭐⭐⭐ (Previne erros antes da criação)

---

### 💳 **3. AUTORIZAÇÃO MERCADO PAGO (OAUTH)**

#### **3.1. Hook de OAuth do Mercado Pago**
- **Arquivo:** `apps/mobile/hooks/mercado-pago/use-mp-oauth.ts`
- **Descrição:** Hook React para iniciar o fluxo de autorização OAuth do Mercado Pago
- **Funcionalidades:**
  - `getMPOAuthURL()`: Obtém a URL de autorização do Mercado Pago
  - Chama a Edge Function `mp-oauth-start`
  - Configura redirect_uri para `/seller-dashboard`
- **Relevância:** ⭐⭐⭐⭐⭐ (Arquivo principal para OAuth)

#### **3.2. Hook de Checkout do Mercado Pago**
- **Arquivo:** `apps/mobile/hooks/mercado-pago/use-mp-checkout.ts`
- **Descrição:** Hook para criar preferências de pagamento no Mercado Pago
- **Funcionalidades:**
  - `createPreference()`: Cria preferência de pagamento
  - Chama a Edge Function `mp-create-preference`
- **Relevância:** ⭐⭐⭐ (Relacionado mas não diretamente OAuth)

---

### 🔗 **4. INTEGRAÇÃO E NAVEGAÇÃO**

#### **4.1. Página de Login**
- **Arquivo:** `apps/mobile/app/login.tsx`
- **Descrição:** Verifica se vendedor tem credenciais do Mercado Pago válidas
- **Funcionalidades:**
  - Verifica `seller_payment_credentials` após login
  - Redireciona para `/seller-signup?step=3` se não tiver credenciais válidas
  - Verifica se `status === 'active'` e `token_expires_at` não expirou
- **Relevância:** ⭐⭐⭐⭐ (Importante para fluxo completo)

#### **4.2. Layout de Rotas**
- **Arquivo:** `apps/mobile/app/_layout.tsx`
- **Descrição:** Define as rotas do aplicativo, incluindo `/seller-signup`
- **Relevância:** ⭐⭐ (Configuração de rotas)

---

### 📊 **5. ESTRUTURA DE DADOS**

#### **5.1. Tabelas do Banco de Dados (referências)**

As seguintes tabelas são mencionadas no código:

1. **`users`**
   - Campos: `id`, `email`, `username`, `first_name`, `last_name`, `user_type`, `phone`, `birth_date`, `is_verified`, `is_email_verified`, `is_active`

2. **`seller_profiles`**
   - Campos: `user_id`, `brand_name`, `razao_social`, `nome_fantasia`, `store_address`, `bio`, `specializations`, `experience_level`, `tipo_vendedor`, `cpf`, `cnpj`, `endereco_completo`, `cep`, `instagram_handle`, `is_verified`, `is_active`

3. **`seller_payment_credentials`** (mencionada no login)
   - Campos: `status`, `token_expires_at` (referenciados no código)
   - **Nota:** Esta tabela provavelmente armazena as credenciais do OAuth do Mercado Pago

---

### 🔧 **6. EDGE FUNCTIONS (SUPABASE)**

#### **6.1. Edge Function: `mp-oauth-start`**
- **Status:** Referenciada no código, mas arquivo não encontrado no projeto
- **Uso:** Chamada em `use-mp-oauth.ts` linha 17
- **Função esperada:**
  - Receber `redirect_uri` como parâmetro
  - Retornar `auth_url` para redirecionar o usuário ao Mercado Pago
  - **Implementação necessária:** Esta Edge Function precisa ser criada no Supabase

#### **6.2. Edge Function: `mp-create-preference`**
- **Status:** Referenciada no código, mas arquivo não encontrado no projeto
- **Uso:** Chamada em `use-mp-checkout.ts` linha 22
- **Função esperada:** Criar preferências de pagamento no Mercado Pago

---

## 🚀 **FLUXO COMPLETO DE AUTORIZAÇÃO**

### **Fluxo de Cadastro de Vendedor:**

1. **Usuário escolhe tipo de conta** (`signup-type.tsx`)
   - Seleciona "Vendedor"
   - Redireciona para `/seller-signup`

2. **Preenchimento do formulário** (`seller-signup-secure.tsx`)
   - Usuário preenche dados pessoais/empresariais
   - Escolhe entre Pessoa Física ou Jurídica

3. **Validação prévia** (`signup-validation.ts`)
   - Verifica email único, CPF/CNPJ único
   - Valida formatos e dados obrigatórios

4. **Criação segura** (`safe-signup.ts`)
   - Cria usuário no Auth
   - Cria registro na tabela `users`
   - Cria perfil em `seller_profiles`
   - Rollback automático em caso de erro

5. **Autorização do Mercado Pago** (NÃO IMPLEMENTADO COMPLETAMENTE)
   - **Esperado:** Página `/seller-signup?step=3` para conectar conta MP
   - **Atual:** Hook `use-mp-oauth.ts` existe mas não está sendo usado em nenhuma tela
   - **Necessário:** Criar tela que usa o hook para iniciar OAuth

### **Fluxo de Login de Vendedor:**

1. **Login** (`login.tsx`)
   - Usuário faz login normalmente

2. **Verificação de credenciais MP**
   - Verifica se `seller_payment_credentials` existe e está ativo
   - Verifica se `token_expires_at` não expirou

3. **Redirecionamento:**
   - Se não tem credenciais válidas → `/seller-signup?step=3`
   - Se tem credenciais válidas → `/seller-dashboard`

---

## 📝 **ARQUIVOS PARA COPIAR PARA O PROJETO WEB**

### **Prioridade Alta (Essenciais):**

1. ✅ `apps/mobile/app/seller-signup-secure.tsx`
   - Adaptar componentes React Native para React/Next.js
   - Converter `TouchableOpacity` → `button`, `TextInput` → `input`, etc.

2. ✅ `apps/mobile/utils/auth/safe-signup.ts`
   - Pode ser usado quase diretamente (usa Supabase client)
   - Ajustar imports se necessário

3. ✅ `apps/mobile/utils/auth/signup-validation.ts`
   - Pode ser usado quase diretamente
   - Funções de validação são reutilizáveis

4. ✅ `apps/mobile/hooks/mercado-pago/use-mp-oauth.ts`
   - Adaptar para web:
     - Remover `Alert` do React Native → usar notificações web
     - Remover `Linking.createURL()` → usar `window.location.origin`
     - Manter a lógica de chamada da Edge Function

### **Prioridade Média (Importantes):**

5. ⚠️ `apps/mobile/app/signup-type.tsx`
   - Adaptar para web (componentes React)

6. ⚠️ `apps/mobile/app/login.tsx` (parte de verificação de credenciais)
   - Extrair lógica de verificação de credenciais MP
   - Adaptar redirecionamento para Next.js router

### **Prioridade Baixa (Suporte):**

7. 📄 Documentação de estrutura de dados
   - Criar migrations SQL para as tabelas necessárias
   - Documentar schema de `seller_payment_credentials`

---

## 🔨 **IMPLEMENTAÇÕES NECESSÁRIAS**

### **1. Edge Function: `mp-oauth-start`**

**Localização esperada:** `supabase/functions/mp-oauth-start/index.ts`

**Implementação sugerida:**

```typescript
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req: Request) => {
  const { redirect_uri } = await req.json();
  
  // Obter credenciais do Mercado Pago do ambiente
  const MP_CLIENT_ID = Deno.env.get('MP_CLIENT_ID');
  const MP_CLIENT_SECRET = Deno.env.get('MP_CLIENT_SECRET');
  
  // Construir URL de autorização OAuth
  const authURL = `https://auth.mercadopago.com/authorization?client_id=${MP_CLIENT_ID}&response_type=code&platform_id=mp&redirect_uri=${encodeURIComponent(redirect_uri)}`;
  
  return new Response(JSON.stringify({ auth_url: authURL }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

### **2. Edge Function: Callback OAuth**

**Necessário criar:** `supabase/functions/mp-oauth-callback/index.ts`

**Função:** Receber o callback do Mercado Pago após autorização e salvar credenciais na tabela `seller_payment_credentials`

### **3. Página de Conexão MP (Step 3)**

**Criar:** `apps/web/src/app/seller-signup/connect-mp/page.tsx` (ou similar)

**Funcionalidades:**
- Usar o hook `useMPOAuth` adaptado
- Exibir botão "Conectar Conta Mercado Pago"
- Redirecionar para URL retornada pelo hook
- Tratar callback do Mercado Pago

---

## 🎯 **RESUMO DAS DEPENDÊNCIAS**

### **Hooks/Dependências:**
- `use-auth-supabase`: Hook para autenticação (usado em `use-mp-oauth.ts`)
- `supabase`: Cliente Supabase (usado em todos os arquivos)
- `expo-linking`: Para criar URLs de redirect (mobile) - substituir por `window.location` na web

### **Tabelas do Banco:**
- `users`
- `seller_profiles`
- `seller_payment_credentials` (precisa ser criada se não existir)

### **Edge Functions:**
- `mp-oauth-start` (precisa ser criada)
- `mp-oauth-callback` (precisa ser criada)
- `mp-create-preference` (opcional, para checkout)

---

## 📚 **PRÓXIMOS PASSOS PARA IMPLEMENTAÇÃO WEB**

1. ✅ Copiar arquivos listados acima
2. ✅ Adaptar componentes React Native → React/Next.js
3. ✅ Criar Edge Functions no Supabase
4. ✅ Criar tabela `seller_payment_credentials` se não existir
5. ✅ Implementar página de conexão MP (step 3)
6. ✅ Configurar variáveis de ambiente do Mercado Pago
7. ✅ Testar fluxo completo de OAuth

---

## 🔍 **OBSERVAÇÕES IMPORTANTES**

1. **O hook `useMPOAuth` existe mas não está sendo usado em nenhuma tela atualmente**
   - Isso sugere que a funcionalidade de conexão MP ainda não foi completamente implementada no mobile
   - Você precisará criar a interface que usa este hook

2. **A referência a `/seller-signup?step=3` no login.tsx sugere que deveria haver uma página multi-step**
   - Atualmente só existe `seller-signup-secure.tsx` que não tem steps
   - Você pode precisar criar uma versão multi-step ou uma página separada para step 3

3. **As Edge Functions não estão no projeto**
   - Você precisará criá-las no Supabase Dashboard ou via CLI
   - Seguir a documentação do Mercado Pago para OAuth

---

**Última atualização:** 2024
**Status:** ✅ Identificação completa dos arquivos relacionados

