# Seller Signup V2 — Edge Function Atômica

**Data:** 2026-04-08
**Branch:** `fix/orphan-user-prevention`
**Status:** Spec aprovado, aguardando implementação

---

## Problema

O cadastro de vendedor (v1) roda **client-side** em `src/utils/auth/safe-signup.ts` (~937 linhas). O rollback depende de duas Edge Functions que **não existem** (`rollback-user-creation`, `delete-user-by-email`), o que causa:

1. **Usuários órfãos** — Se qualquer step falhar após `auth.signUp()`, o usuário fica em `auth.users` sem `public.users`
2. **Secret exposto no bundle** — `VITE_ROLLBACK_SECRET` é visível no DevTools do browser
3. **Race conditions** — `setTimeout` de 500ms-1500ms entre steps não garante atomicidade
4. **`cleanupOrphanUsers()` não funciona** — Tenta query `auth.users` via PostgREST (impossível)

O cadastro de **comprador** já usa o padrão correto via Edge Function `create-client-user`.

## Solução

Criar um cadastro v2 para vendedor seguindo o padrão do comprador: Edge Function server-side atômica com rollback automático via `service_role`.

### Estratégia de migração segura

1. V2 acessível apenas via `/seller/signup-v2` (sem link no site)
2. V1 continua funcionando em `/seller/signup` — **zero alterações**
3. Testar v2 até estar 100% funcional
4. Switch: trocar a rota `/seller/signup` para apontar ao v2
5. Remover v1 (`safe-signup.ts`, `SignupPage.tsx` antigo)

---

## Arquitetura

```
[Browser]                              [Supabase Edge Function]
   │                                            │
   │  1. Validação client-side                  │
   │     (reutiliza signup-validation.ts        │
   │      + validation utils)                   │
   │                                            │
   │  2. POST create-seller-user ──────────────>│
   │     { email, password, fullName,           │
   │       phone, cpf, cnpj, birthDate,         │
   │       tipoVendedor, nomeFantasia,          │
   │       endereco, cep, cidade, estado,       │
   │       instagram, inscricaoEstadual }       │
   │                                            │
   │                              3. Validação server-side
   │                              4. Checar email duplicado (409 se verificado)
   │                              5. Limpar órfão se existir (não verificado)
   │                              6. admin.createUser() → auth.users
   │                              7. INSERT public.users (trigger cria seller_profiles)
   │                              8. UPDATE seller_profiles (dados completos)
   │                              9. INSERT seller_addresses
   │                             10. INSERT email_confirmations
   │                             11. Enviar email verificação (best-effort)
   │                              * FALHA EM QUALQUER STEP → rollback total
   │                                            │
   │  <──────── { success, userId } ────────────│
   │                                            │
   │  12. signInWithPassword()                  │
   │  13. Redirecionar para step 3 (MP OAuth)   │
```

---

## Arquivos

### Novos (3 arquivos)

| Arquivo | Linhas estimadas | Descrição |
|---------|-----------------|-----------|
| `supabase/functions/create-seller-user/index.ts` | ~400 | Edge Function atômica: validação, criação, rollback, email |
| `src/utils/auth/safe-signup-seller-v2.ts` | ~80 | Wrapper client: validação local + invoke Edge Function + signIn |
| `src/pages/auth/seller/signup-v2/SignupV2Page.tsx` | ~900 | Página v2 com wizard 3 steps (formulários duplicados do v1) |

### Alterados (1 arquivo)

| Arquivo | Alteração |
|---------|-----------|
| `src/app/routes/auth.tsx` | Adicionar rota `/seller/signup-v2` → `SignupV2Page` |

### Intocados

| Arquivo | Motivo |
|---------|--------|
| `src/utils/auth/safe-signup.ts` | V1 — não tocar até switch |
| `src/pages/auth/seller/signup/SignupPage.tsx` | V1 — não tocar até switch |
| `src/utils/auth/safe-signup-user.ts` | Comprador — fora do escopo |
| `supabase/functions/create-client-user/index.ts` | Comprador — fora do escopo |
| Todas as migrations SQL | Nenhuma alteração de banco |
| Trigger `create_seller_profile()` | Continua funcionando igual |

---

## Edge Function: `create-seller-user`

### Request

```typescript
POST /functions/v1/create-seller-user
Content-Type: application/json
Authorization: Bearer <SUPABASE_ANON_KEY>

{
  email: string           // obrigatório
  password: string        // obrigatório, min 8 chars
  fullName: string        // obrigatório ("Nome Sobrenome")
  phone: string           // obrigatório, 10+ dígitos
  cpf: string             // obrigatório, 11 dígitos (responsável legal)
  birthDate: string       // obrigatório, formato DD/MM/YYYY
  tipoVendedor: "PESSOA_JURIDICA"  // fixo por enquanto
  nomeFantasia: string    // obrigatório (nome da marca)
  cnpj: string            // obrigatório, 14 dígitos
  inscricaoEstadual?: string | null
  instagram?: string | null
  endereco: string        // obrigatório ("Rua, Número, Complemento")
  cep: string             // obrigatório, 8 dígitos
  cidade: string          // obrigatório
  estado: string          // obrigatório, 2 chars (UF)
  appUrl?: string         // origem do app para link de verificação
}
```

### Response

**Sucesso (200):**
```json
{ "success": true, "userId": "uuid" }
```

**Erro de validação (400):**
```json
{ "success": false, "error": "CPF deve ter 11 dígitos." }
```

**Email já cadastrado e verificado (409):**
```json
{ "success": false, "error": "Este email já está cadastrado e verificado." }
```

**Erro interno (500):**
```json
{ "success": false, "error": "Erro inesperado. Tente novamente." }
```

### Rollback

Se qualquer step falhar após `admin.createUser()`:

```typescript
const rollback = async () => {
  if (!userId) return
  try {
    // Deleta em ordem reversa de dependência
    // seller_addresses → seller_profiles → public.users → auth.users
    await supabase.from('seller_addresses').delete().eq('seller_id', sellerId)
    await supabase.from('seller_profiles').delete().eq('user_id', userId)
    await supabase.from('users').delete().eq('id', userId)
    await supabase.auth.admin.deleteUser(userId)
  } catch (e) {
    console.error('[create-seller-user] Erro no rollback:', e)
  }
}
```

Pontos-chave:
- Roda server-side com `SUPABASE_SERVICE_ROLE_KEY` — sem restrição de RLS
- Deleção explícita em ordem reversa — não depende de CASCADE
- `admin.deleteUser()` funciona porque tem service_role
- Sem secrets no frontend

### Validações server-side

Duplica as validações do client para segurança (nunca confiar no client):
- Email formato válido
- Password min 8 caracteres
- CPF: 11 dígitos + validação de dígitos verificadores
- CNPJ: 14 dígitos + validação de dígitos verificadores
- Phone: 10+ dígitos
- CEP: 8 dígitos
- Estado: 2 caracteres
- Campos obrigatórios não vazios

### Tratamento de email duplicado

1. Buscar em `public.users` por email
2. Se existe e `is_email_verified = true` → retornar 409
3. Se existe e `is_email_verified = false` → limpar (deletar users + auth) e prosseguir
4. Se não existe em `public.users`, checar `auth.users` via `admin.listUsers()` → limpar se encontrar
5. Prosseguir com criação

### Email de verificação

- Gerar token + código de 6 dígitos
- Salvar em `email_confirmations` (expira em 10 min)
- Enviar via Edge Function `send-email` (Resend)
- **Best-effort:** se falhar, signup continua — usuário pode solicitar reenvio
- Template HTML reutiliza o padrão existente (adaptar do `create-client-user`)

### Endereço do vendedor

- Parsear `endereco` em `street_address` + `address_line_2`
- Formatar CEP com hífen (`12345-678`)
- Coordenadas: usar centro do estado (lookup por UF) — sem geocodificação
- `address_type: 'STORE'`
- `company_document`: CNPJ se PESSOA_JURIDICA

---

## Wrapper Client: `safe-signup-seller-v2.ts`

```typescript
// Fluxo:
// 1. Validar inputs localmente (UX rápida)
// 2. Chamar Edge Function create-seller-user
// 3. Se sucesso, fazer signInWithPassword()
// 4. Retornar resultado

export async function safeCreateSellerV2(data: SellerSignupData): Promise<SafeSignupResult> {
  // 1. Validação local (reutiliza validateSignupData)
  // 2. supabase.functions.invoke('create-seller-user', { body: data })
  // 3. Se sucesso: supabase.auth.signInWithPassword({ email, password })
  // 4. Retornar { success, userId, error }
}
```

Sem secrets, sem rollback client-side, sem setTimeout.

---

## SignupV2Page.tsx

### Estrutura

- **Step 1:** Email + Senha (mesmos campos do v1)
- **Step 2:** Dados completos — nome, CPF, CNPJ, endereço, etc.
  - No step 2, ao clicar "Criar Conta", chama `safeCreateSellerV2()`
  - Se sucesso, avança para step 3
- **Step 3:** Integração Mercado Pago (OAuth) — mesma lógica do v1

### Diferenças do v1

| Aspecto | V1 | V2 |
|---------|----|----|
| Criação do user | `supabase.auth.signUp()` no step 1 | Edge Function no step 2 (tudo junto) |
| Rollback | Client-side com Edge Functions inexistentes | Server-side automático |
| Login automático | Já logado após signUp | `signInWithPassword()` após Edge Function |
| Secrets no frontend | `VITE_ROLLBACK_SECRET` | Nenhum |
| setTimeout hacks | 500ms, 1000ms, 1500ms | Nenhum |

### Ponto de atenção: Step 1 no v2

No v1, o step 1 já cria o user em `auth.users`. No v2, o step 1 é **apenas validação local** (email formato válido, senha forte). A criação acontece toda no step 2. Isso simplifica bastante — se o usuário abandonar no step 1, nada foi criado.

---

## Rota

Adicionar em `src/app/routes/auth.tsx`:

```typescript
{
  path: '/seller/signup-v2',
  element: <SignupV2Page />,
}
```

Sem link no site — acesso apenas por URL direta para testes.

---

## Variáveis de ambiente

### Supabase Edge Function (já existentes, reutilizadas)

- `SUPABASE_URL` — URL do projeto
- `SUPABASE_SERVICE_ROLE_KEY` — Chave admin

### Frontend

- Nenhuma nova variável necessária
- `VITE_ROLLBACK_SECRET` pode ser removido no switch (futuro)

---

## Testes

### Manual (pré-switch)

1. Acessar `/seller/signup-v2`
2. Preencher formulário completo e submeter
3. Verificar criação em `auth.users`, `public.users`, `seller_profiles`, `seller_addresses`
4. Verificar email de verificação recebido
5. Testar cenários de erro:
   - Email já cadastrado e verificado → 409
   - Email órfão (só em auth.users) → limpar e criar
   - CPF/CNPJ inválido → 400
   - Campos obrigatórios faltando → 400
   - Simular falha no banco → verificar rollback (sem órfãos)
6. Verificar login automático após criação
7. Verificar que step 3 (MP OAuth) funciona normalmente

### Automatizado (futuro)

- Testes da Edge Function com payloads válidos/inválidos
- Testes do wrapper `safe-signup-seller-v2.ts` com mocks

---

## Plano de switch (fora desta branch)

1. Confirmar v2 100% funcional via testes manuais
2. Em nova branch: alterar rota `/seller/signup` → `SignupV2Page`
3. Manter `/seller/signup-v1` apontando para `SignupPage.tsx` (rollback rápido)
4. Após período de estabilidade:
   - Remover `safe-signup.ts`
   - Remover `SignupPage.tsx`
   - Remover `VITE_ROLLBACK_SECRET`
   - Remover referências a `rollback-user-creation` e `delete-user-by-email`
   - Remover rota `/seller/signup-v1`

---

## Riscos e mitigações

| Risco | Probabilidade | Mitigação |
|-------|--------------|-----------|
| Edge Function falha no deploy | Baixa | Testar localmente com `supabase functions serve` antes |
| Trigger não dispara na Edge Function | Muito baixa | Mesmo comportamento do `create-client-user` (comprador) que funciona |
| Formulários v2 com bug visual | Média | Duplicar CSS module do v1, testar em mobile e desktop |
| Email de verificação não envia | Baixa | Best-effort + botão de reenvio (já existe) |
| Login automático falha | Muito baixa | Retornar sucesso com aviso — user faz login manual |
