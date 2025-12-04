# 🔍 Instruções de Debug - Meus Produtos

## Problema Atual
A página "Meus Produtos" fica em branco quando você clica no botão no dashboard.

## O que foi feito
1. ✅ Alterado para `HashRouter` (URLs com `#`)
2. ✅ Adicionados logs de debug no código
3. ✅ Build gerado com logs

## Como Debugar

### Passo 1: Fazer Upload do Novo Build
1. Faça upload da pasta `dist` completa para o servidor
2. Substitua todos os arquivos

### Passo 2: Abrir o Console do Navegador
1. Acesse: `https://modifybr.com.br/#/seller-dashboard`
2. Abra o DevTools (F12)
3. Vá na aba "Console"
4. Limpe o console (botão 🚫 ou Ctrl+L)

### Passo 3: Clicar em "Meus Produtos"
Clique no botão "Meus Produtos" e observe os logs no console.

### O que procurar nos logs:

#### ✅ Logs Esperados (funcionando):
```
🔍 MyProductsWrapper: Componente iniciado
🔐 useAuthSupabase: { hasUser: true, userId: "xxx-xxx-xxx", isLoading: false }
📦 useSellerProducts iniciado: { hasUser: true, userId: "xxx-xxx-xxx", filters: {...} }
📦 useSellerProducts queryFn executando...
✅ useSellerProducts: Usuário autenticado: xxx-xxx-xxx
🔍 MyProducts: Componente iniciado
🔍 MyProducts: Dados recebidos { productsCount: X, isLoading: false, ... }
```

#### ❌ Logs de Erro (problema):

**Erro 1: Usuário não autenticado**
```
🔐 useAuthSupabase: { hasUser: false, userId: undefined, isLoading: false }
❌ useSellerProducts: Usuário não autenticado!
```
**Solução:** O problema é de autenticação. Verifique se você está logado.

**Erro 2: Erro de permissão do Supabase**
```
Error: permission denied for table products
```
**Solução:** Problema de RLS (Row Level Security) no Supabase.

**Erro 3: Erro de rede**
```
NetworkError: Failed to fetch
```
**Solução:** Problema de conexão com o Supabase.

### Passo 4: Me Envie os Logs
Após clicar em "Meus Produtos", copie TODOS os logs do console e me envie. Isso vai me ajudar a identificar o problema exato.

## Possíveis Causas

### 1. Problema de Autenticação
- O usuário não está sendo mantido entre as rotas
- A sessão do Supabase está expirando
- O AuthContext não está funcionando corretamente

### 2. Problema de RLS (Row Level Security)
- As políticas do Supabase podem estar bloqueando a consulta
- Verifique no Supabase: `Database > Tables > products > RLS`

### 3. Problema de Configuração do Supabase
- As variáveis de ambiente podem estar incorretas
- Verifique se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão corretas

## Verificar Políticas RLS no Supabase

Acesse o Supabase Dashboard e verifique se existe uma política para SELECT na tabela `products`:

```sql
-- Política necessária
CREATE POLICY "Sellers can view their own products"
ON products FOR SELECT
USING (auth.uid() = seller_id);
```

Ou se você usa `seller_profiles`:

```sql
-- Política alternativa
CREATE POLICY "Sellers can view their own products via profile"
ON products FOR SELECT
USING (
  seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  )
);
```

## Próximos Passos

1. **Faça upload do novo build**
2. **Abra o console e clique em "Meus Produtos"**
3. **Me envie os logs completos**
4. **Me envie um print da aba "Network" também** (para ver se as requisições estão falhando)

Com essas informações, vou conseguir identificar o problema exato! 🔍

