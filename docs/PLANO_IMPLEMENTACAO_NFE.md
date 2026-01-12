# Plano de Implementação - Upload de NF-E para Pedidos

## 📋 Visão Geral

Este documento descreve a implementação completa do sistema de upload e gerenciamento de Notas Fiscais Eletrônicas (NF-E) para pedidos na área do vendedor.

## 🎯 Objetivos

### Fase 1 - Upload e Armazenamento (Implementação Atual)
- ✅ Vendedor pode fazer upload de NF-E (PDF)
- ✅ Arquivo é salvo no Supabase Storage
- ✅ Referência é salva no banco de dados
- ✅ Validação de tipo de arquivo e tamanho
- ✅ Interface visual para upload e visualização

### Fase 2 - Envio ao Cliente (Futuro)
- ⏳ Notificação ao cliente quando NF-E é anexada
- ⏳ Visualização da NF-E no painel do cliente
- ⏳ Histórico de envios de NF-E
- ⏳ Download da NF-E pelo cliente

## 🗄️ Estrutura do Banco de Dados

### Tabela: `order_invoices`

```sql
CREATE TABLE IF NOT EXISTS order_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL, -- Caminho no Supabase Storage
  file_url TEXT NOT NULL, -- URL pública do arquivo
  file_size BIGINT NOT NULL, -- Tamanho em bytes
  file_type VARCHAR(50) NOT NULL DEFAULT 'application/pdf',
  uploaded_by UUID NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_to_customer BOOLEAN DEFAULT FALSE,
  sent_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_order_invoices_order_id ON order_invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_order_invoices_seller_id ON order_invoices(seller_id);
CREATE INDEX IF NOT EXISTS idx_order_invoices_uploaded_at ON order_invoices(uploaded_at DESC);

-- RLS (Row Level Security)
ALTER TABLE order_invoices ENABLE ROW LEVEL SECURITY;

-- Política: Vendedores podem ver suas próprias NF-Es
CREATE POLICY "Sellers can view their own invoices"
  ON order_invoices FOR SELECT
  USING (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Vendedores podem inserir NF-Es em seus pedidos
CREATE POLICY "Sellers can insert invoices for their orders"
  ON order_invoices FOR INSERT
  WITH CHECK (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Vendedores podem atualizar suas próprias NF-Es
CREATE POLICY "Sellers can update their own invoices"
  ON order_invoices FOR UPDATE
  USING (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Clientes podem ver NF-Es de seus pedidos
CREATE POLICY "Customers can view invoices for their orders"
  ON order_invoices FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE user_id = auth.uid()
    )
  );
```

### Bucket no Supabase Storage: `order-invoices`

- **Nome**: `order-invoices`
- **Público**: Não (privado, acesso via RLS)
- **Estrutura de pastas**: `seller/{seller_id}/orders/{order_id}/{timestamp}_{filename}.pdf`

## 📁 Estrutura de Arquivos

```
src/
├── hooks/
│   └── seller/
│       └── use-order-invoice.ts          # Hook para upload e gerenciamento de NF-E
├── components/
│   └── orders/
│       └── InvoiceUploadModal.tsx         # Modal para upload de NF-E
│       └── InvoiceViewer.tsx             # Componente para visualizar NF-E
├── utils/
│   └── invoice-upload.ts                  # Utilitários para upload de NF-E
└── types/
    └── order.ts                           # Tipos TypeScript para NF-E
```

## 🔄 Fluxo de Upload

1. **Vendedor clica em "Anexar NF-e"** no modal de detalhes do pedido
2. **Modal de upload é aberto** com:
   - Input de arquivo (aceita apenas PDF)
   - Preview do arquivo selecionado
   - Botão de upload
   - Lista de NF-Es já anexadas (se houver)
3. **Validação do arquivo**:
   - Tipo: apenas PDF
   - Tamanho máximo: 10MB
   - Verificação de extensão
4. **Upload para Supabase Storage**:
   - Gera nome único com timestamp
   - Faz upload para bucket `order-invoices`
   - Obtém URL pública
5. **Salva referência no banco**:
   - Insere registro na tabela `order_invoices`
   - Vincula ao pedido e vendedor
6. **Atualiza interface**:
   - Mostra NF-E anexada
   - Permite visualizar/download
   - Permite substituir (desativa anterior, cria nova)

## 🔒 Segurança

- ✅ RLS habilitado na tabela
- ✅ Validação de tipo de arquivo
- ✅ Limite de tamanho
- ✅ Verificação de permissões (apenas vendedor do pedido)
- ✅ Nomes de arquivo seguros (sem caracteres especiais)
- ✅ Storage privado (não público)

## 📊 Validações

- **Tipo de arquivo**: Apenas PDF (`application/pdf`)
- **Tamanho máximo**: 10MB
- **Extensões permitidas**: `.pdf`
- **Permissões**: Apenas vendedor do pedido pode anexar

## 🎨 UI/UX

- Modal limpo e intuitivo
- Feedback visual durante upload (progress bar)
- Mensagens de erro claras
- Preview do arquivo antes de enviar
- Lista de NF-Es anexadas com opção de visualizar/baixar
- Indicador visual quando NF-E está anexada

## 🚀 Próximos Passos (Fase 2)

1. Sistema de notificação por email ao cliente
2. Visualização de NF-E no painel do cliente
3. Histórico completo de envios
4. Webhook para integração com sistemas externos
5. Geração automática de NF-E (integração com API de emissão)

