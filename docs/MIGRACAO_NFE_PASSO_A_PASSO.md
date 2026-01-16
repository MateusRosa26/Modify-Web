# 🚀 Migração NF-E - Passo a Passo Completo

## ✅ **VERIFICAÇÃO PRÉVIA (via MCP)**

✅ **Status Atual Verificado:**
- ✅ Tabela `order_invoices` **NÃO existe** (pronto para criar)
- ✅ Tabelas relacionadas existem: `orders`, `seller_profiles`, `users`
- ✅ Foreign keys estão corretas
- ✅ Estrutura do banco validada

---

## 📋 **PASSO 1: Criar Tabela no Banco de Dados**

### **1.1 Acessar Supabase Dashboard**
1. Acesse: https://supabase.com/dashboard
2. Selecione o projeto: **Modify** (ID: `ubbihsxoyvkprmtaqile`)
3. Vá em **SQL Editor** (menu lateral)

### **1.2 Executar Migração**
1. Clique em **New query**
2. Abra o arquivo: `docs/migrations/001_create_order_invoices_table.sql`
3. **Copie TODO o conteúdo** do arquivo
4. Cole no SQL Editor
5. Clique em **Run** (ou pressione `Ctrl+Enter`)

**O que será criado:**
- ✅ Tabela `order_invoices` com todas as colunas
- ✅ 4 índices para performance
- ✅ Função e trigger para `updated_at`
- ✅ RLS habilitado
- ✅ 4 políticas de segurança

### **1.3 Verificar Migração**
1. Execute o script de verificação: `docs/migrations/001_verify_order_invoices_table.sql`
2. Verifique se todos os itens estão ✅

**Resultado esperado:**
- ✅ Tabela existe
- ✅ 14 colunas criadas
- ✅ 4 índices criados
- ✅ 3 foreign keys criadas
- ✅ 1 trigger criado
- ✅ 4 políticas RLS criadas
- ✅ RLS habilitado

---

## 📦 **PASSO 2: Criar Bucket no Supabase Storage**

### **2.1 Acessar Storage**
1. No Supabase Dashboard, vá em **Storage** (menu lateral)
2. Clique em **New bucket** (botão no topo)

### **2.2 Configurar Bucket**
Preencha os campos:

- **Name**: `order-invoices` (exatamente assim, sem espaços, sem maiúsculas)
- **Public bucket**: ❌ **DESMARCADO** (deve ser privado)
- **File size limit**: `10` (MB)
- **Allowed MIME types**: `application/pdf` (opcional, mas recomendado)

### **2.3 Criar Bucket**
1. Clique em **Create bucket**
2. Aguarde a confirmação

**Verificação:**
- O bucket `order-invoices` deve aparecer na lista
- Deve estar marcado como **Private** (não Public)

---

## 🔒 **PASSO 3: Configurar Políticas RLS do Storage**

### **3.1 Acessar Policies**
1. Vá em **Storage** > **Policies**
2. Selecione o bucket `order-invoices` no dropdown

### **3.2 Criar Política 1: INSERT (Upload)**
1. Clique em **New Policy**
2. Selecione **For full customization**
3. Configure:
   - **Policy name**: `Sellers can upload invoices`
   - **Allowed operation**: `INSERT`
   - **Policy definition**: Cole o código abaixo

```sql
(bucket_id = 'order-invoices'::text) AND ((storage.foldername(name))[1] = 'seller'::text) AND ((storage.foldername(name))[2] IN ( SELECT seller_profiles.id::text FROM seller_profiles WHERE (seller_profiles.user_id = auth.uid()))))
```

4. Clique em **Review** e depois **Save policy**

### **3.3 Criar Política 2: SELECT (Vendedores)**
1. Clique em **New Policy**
2. Selecione **For full customization**
3. Configure:
   - **Policy name**: `Sellers can view their invoices`
   - **Allowed operation**: `SELECT`
   - **Policy definition**: Cole o código abaixo

```sql
(bucket_id = 'order-invoices'::text) AND ((storage.foldername(name))[1] = 'seller'::text) AND ((storage.foldername(name))[2] IN ( SELECT seller_profiles.id::text FROM seller_profiles WHERE (seller_profiles.user_id = auth.uid()))))
```

4. Clique em **Review** e depois **Save policy**

### **3.4 Criar Política 3: SELECT (Clientes)**
1. Clique em **New Policy**
2. Selecione **For full customization**
3. Configure:
   - **Policy name**: `Customers can view invoices for their orders`
   - **Allowed operation**: `SELECT`
   - **Policy definition**: Cole o código abaixo

```sql
(bucket_id = 'order-invoices'::text) AND ((storage.foldername(name))[1] = 'seller'::text) AND ((storage.foldername(name))[3] = 'orders'::text) AND ((storage.foldername(name))[4] IN ( SELECT orders.id::text FROM orders WHERE (orders.user_id = auth.uid()))))
```

4. Clique em **Review** e depois **Save policy**

### **3.5 Criar Política 4: DELETE**
1. Clique em **New Policy**
2. Selecione **For full customization**
3. Configure:
   - **Policy name**: `Sellers can delete their invoices`
   - **Allowed operation**: `DELETE`
   - **Policy definition**: Cole o código abaixo

```sql
(bucket_id = 'order-invoices'::text) AND ((storage.foldername(name))[1] = 'seller'::text) AND ((storage.foldername(name))[2] IN ( SELECT seller_profiles.id::text FROM seller_profiles WHERE (seller_profiles.user_id = auth.uid()))))
```

4. Clique em **Review** e depois **Save policy**

### **3.6 Verificar Políticas**
Você deve ter **4 políticas** criadas:
- ✅ `Sellers can upload invoices` (INSERT)
- ✅ `Sellers can view their invoices` (SELECT)
- ✅ `Customers can view invoices for their orders` (SELECT)
- ✅ `Sellers can delete their invoices` (DELETE)

---

## ✅ **PASSO 4: Teste Final**

### **4.1 Testar Upload**
1. Acesse a área do vendedor no app
2. Vá em **Pedidos**
3. Clique no botão **"Anexar NF-e"** em qualquer pedido
4. Selecione um arquivo PDF
5. Faça o upload

**Resultado esperado:**
- ✅ Upload funciona sem erros
- ✅ Arquivo aparece na lista
- ✅ É possível visualizar e baixar

### **4.2 Verificar no Banco**
Execute no SQL Editor:

```sql
SELECT 
  id,
  order_id,
  file_name,
  file_size,
  uploaded_at,
  is_active
FROM order_invoices
ORDER BY uploaded_at DESC
LIMIT 10;
```

**Resultado esperado:**
- ✅ Deve retornar os registros de NF-Es anexadas
- ✅ Sem erros

---

## 🔄 **ROLLBACK (Se Necessário)**

Se precisar reverter a migração:

1. **⚠️ ATENÇÃO**: Isso irá **DELETAR TODOS OS DADOS** da tabela `order_invoices`!
2. Execute o arquivo: `docs/migrations/001_rollback_order_invoices_table.sql`
3. Verifique se a tabela foi removida

**Para remover o bucket:**
1. Vá em **Storage** > **order-invoices**
2. Clique nos **3 pontos** > **Delete bucket**
3. Confirme a exclusão

---

## 📝 **Checklist Final**

- [ ] Tabela `order_invoices` criada
- [ ] Índices criados (4)
- [ ] Trigger criado
- [ ] Políticas RLS da tabela criadas (4)
- [ ] Bucket `order-invoices` criado (privado)
- [ ] Políticas RLS do Storage criadas (4)
- [ ] Teste de upload funcionando
- [ ] Dados salvos no banco

---

## 🎉 **Pronto!**

Após completar todos os passos, a funcionalidade estará **100% operacional**!

O vendedor poderá:
- ✅ Fazer upload de NF-Es
- ✅ Visualizar NF-Es anexadas
- ✅ Baixar NF-Es
- ✅ Remover NF-Es
- ✅ Tudo salvo no banco de dados

---

## 🐛 **Troubleshooting**

### Erro: "relation 'order_invoices' does not exist"
- Execute o script de migração novamente
- Verifique se não houve erros ao executar

### Erro: "Bucket não encontrado"
- Verifique se o bucket `order-invoices` foi criado
- Verifique se o nome está exatamente `order-invoices`

### Erro: "new row violates row-level security policy"
- Verifique se as políticas RLS da tabela foram criadas
- Verifique se as políticas RLS do Storage foram criadas
- Verifique se o usuário está autenticado como vendedor

### Erro: "permission denied for table order_invoices"
- Verifique se as políticas RLS estão corretas
- Verifique se o usuário tem um `seller_profile` associado

