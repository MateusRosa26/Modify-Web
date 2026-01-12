# Setup - Upload de NF-E

## 📋 Pré-requisitos

Antes de usar a funcionalidade de upload de NF-E, você precisa:

1. **Criar a tabela no banco de dados**
2. **Criar o bucket no Supabase Storage**

## 🗄️ 1. Criar Tabela no Banco de Dados

Execute o script SQL localizado em `docs/migrations/create_order_invoices_table.sql` no Supabase SQL Editor.

### Passos:

1. Acesse o Supabase Dashboard
2. Vá para **SQL Editor**
3. Cole o conteúdo do arquivo `docs/migrations/create_order_invoices_table.sql`
4. Execute o script

O script irá:
- ✅ Criar a tabela `order_invoices`
- ✅ Criar índices para performance
- ✅ Configurar RLS (Row Level Security)
- ✅ Criar políticas de acesso

## 📦 2. Criar Bucket no Supabase Storage

### Passos:

1. Acesse o Supabase Dashboard
2. Vá para **Storage**
3. Clique em **New bucket**
4. Configure:
   - **Name**: `order-invoices`
   - **Public bucket**: ❌ **NÃO** (deixe desmarcado - bucket privado)
   - **File size limit**: 10 MB (ou o limite que preferir)
   - **Allowed MIME types**: `application/pdf` (opcional, mas recomendado)

5. Clique em **Create bucket**

### Configurar Políticas de Storage (RLS)

Após criar o bucket, configure as políticas de acesso:

1. Vá em **Storage** > **Policies** > **order-invoices**
2. Crie as seguintes políticas:

#### Política 1: Vendedores podem fazer upload
```sql
CREATE POLICY "Sellers can upload invoices"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'order-invoices' AND
  (storage.foldername(name))[1] = 'seller' AND
  (storage.foldername(name))[2] IN (
    SELECT id::text FROM seller_profiles WHERE user_id = auth.uid()
  )
);
```

#### Política 2: Vendedores podem visualizar suas NF-Es
```sql
CREATE POLICY "Sellers can view their invoices"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'order-invoices' AND
  (storage.foldername(name))[1] = 'seller' AND
  (storage.foldername(name))[2] IN (
    SELECT id::text FROM seller_profiles WHERE user_id = auth.uid()
  )
);
```

#### Política 3: Clientes podem visualizar NF-Es de seus pedidos
```sql
CREATE POLICY "Customers can view invoices for their orders"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'order-invoices' AND
  (storage.foldername(name))[3] = 'orders' AND
  (storage.foldername(name))[4] IN (
    SELECT id::text FROM orders WHERE user_id = auth.uid()
  )
);
```

#### Política 4: Vendedores podem deletar suas NF-Es
```sql
CREATE POLICY "Sellers can delete their invoices"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'order-invoices' AND
  (storage.foldername(name))[1] = 'seller' AND
  (storage.foldername(name))[2] IN (
    SELECT id::text FROM seller_profiles WHERE user_id = auth.uid()
  )
);
```

## ✅ Verificação

Após configurar tudo, verifique:

1. **Tabela criada**: Execute `SELECT * FROM order_invoices LIMIT 1;` no SQL Editor
2. **Bucket criado**: Verifique se o bucket `order-invoices` aparece na lista de Storage
3. **Políticas configuradas**: Verifique se as políticas aparecem em Storage > Policies

## 🚀 Uso

Após o setup, a funcionalidade estará disponível:

1. Acesse a página de **Pedidos** na área do vendedor
2. Clique em **Ver Detalhes** em qualquer pedido
3. Clique no botão **Anexar NF-e**
4. Selecione um arquivo PDF e faça o upload

## 📝 Notas

- **Tamanho máximo**: 10MB por arquivo (configurável no bucket)
- **Formato**: Apenas PDF
- **Segurança**: Bucket privado com RLS habilitado
- **Estrutura de pastas**: `seller/{seller_id}/orders/{order_id}/{filename}.pdf`

## 🔧 Troubleshooting

### Erro: "Bucket não encontrado"
- Verifique se o bucket `order-invoices` foi criado
- Verifique se o nome está exatamente como `order-invoices` (sem espaços)

### Erro: "Permissão negada"
- Verifique se as políticas RLS estão configuradas corretamente
- Verifique se o usuário está autenticado como vendedor

### Erro: "Tabela não encontrada"
- Execute o script de migração SQL novamente
- Verifique se a tabela `order_invoices` existe no banco

### Erro: "Arquivo muito grande"
- Verifique o limite de tamanho configurado no bucket
- O limite padrão é 10MB

