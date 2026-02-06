# Configuração de usuário administrador

O cadastro de administrador **não** é feito pela aplicação. Um usuário admin deve ser criado diretamente por código ou pelo Supabase (Auth + SQL).

## Opção A: Supabase Dashboard (Auth + SQL)

1. **Criar usuário no Authentication**
   - No [Supabase Dashboard](https://supabase.com/dashboard), abra o projeto.
   - Vá em **Authentication** → **Users** → **Add user** → **Create new user**.
   - Preencha **Email** e **Password** e confirme.
   - Copie o **User UID** do usuário criado (será o `id` em `public.users`).

2. **Inserir registro em `public.users`**
   - Vá em **SQL Editor** e execute um `INSERT` na tabela `public.users` usando o mesmo `id` (UUID) do passo anterior e `user_type = 'ADMIN'`. Os demais campos obrigatórios devem seguir o schema da tabela.

   Exemplo (substitua `SEU_USER_UID_AQUI`, email e demais dados):

   ```sql
   INSERT INTO public.users (
     id,
     username,
     email,
     first_name,
     last_name,
     user_type,
     phone,
     birth_date,
     cpf,
     is_email_verified,
     is_active,
     created_at,
     updated_at
   ) VALUES (
     'SEU_USER_UID_AQUI'::uuid,
     'admin@modify.com',           -- mesmo email do Auth
     'admin@modify.com',
     'Admin',
     'Modify',
     'ADMIN'::enum_users_user_type,
     '00000000000',
     '1990-01-01',
     '00000000000',
     true,
     true,
     now(),
     now()
   );
   ```

   Use o **User UID** do passo 1 no lugar de `SEU_USER_UID_AQUI`.

3. **Acesso**
   - Faça login na aplicação em `/login` com o email e senha definidos no passo 1.
   - O fluxo redireciona usuários com `user_type = 'ADMIN'` para `/admin` (painel administrativo).

## Opção B: Script com API Admin do Supabase

Para ambientes múltiplos ou CI, use a API Admin do Supabase (`auth.admin.createUser`) e em seguida um `INSERT` em `public.users` com o mesmo `id` e `user_type = 'ADMIN'`.

- Use a **service role key** (nunca no frontend).
- Exemplo de fluxo: criar usuário com `supabase.auth.admin.createUser({ email, password, ... })`, obter `user.id` da resposta e inserir em `public.users` com esse `id` e os campos obrigatórios (username, first_name, last_name, phone, birth_date, cpf, etc.).

## Segurança

- Não exponha a criação de admin na interface da aplicação.
- Guarde a **service role key** apenas em variáveis de ambiente no servidor/CI.
- O painel admin em `/admin` é protegido pelo componente `AdminProtectedRoute`, que verifica sessão e `user_type = 'ADMIN'` na tabela `public.users`.
