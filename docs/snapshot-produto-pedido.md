# 📦 Solução: Snapshot de Produto em Pedidos

## 🎯 Problema

Quando um produto é deletado do sistema, os pedidos que contêm esse produto ficam com informações incompletas:
- Produto aparece como "Produto não encontrado"
- Foto do produto desaparece
- Informações importantes como nome, preço, descrição são perdidas
- Apenas dados básicos do pedido (preço, endereço) são preservados

Isso prejudica a experiência do usuário ao visualizar histórico de pedidos e pode causar problemas em relatórios e auditorias.

## ✅ Solução Proposta

Salvar um **snapshot completo dos dados do produto** diretamente no `order_item` no momento da criação do pedido. Assim, mesmo que o produto seja deletado posteriormente, todas as informações necessárias para exibir o pedido estarão preservadas.

## 🏗️ Arquitetura

### 1. Estrutura do Banco de Dados

Adicionar campo `product_snapshot` na tabela `order_items`:

```sql
ALTER TABLE order_items 
ADD COLUMN product_snapshot JSONB;
```

### 2. Estrutura do Snapshot

O snapshot será um objeto JSONB contendo todas as informações necessárias para exibir o produto no pedido:

```json
{
  "name": "Vestido Floral Verão",
  "price": 150.00,
  "sale_price": null,
  "slug": "vestido-floral-verao",
  "description": "Vestido confeccionado em tecido leve...",
  "images": [
    {
      "image": "https://xxx.supabase.co/storage/v1/object/public/product-images/...",
      "alt_text": "Vestido floral visto de frente",
      "is_primary": true
    },
    {
      "image": "https://xxx.supabase.co/storage/v1/object/public/product-images/...",
      "alt_text": "Detalhe do tecido",
      "is_primary": false
    }
  ],
  "category": {
    "id": "uuid",
    "name": "Vestidos"
  },
  "subcategory": {
    "id": "uuid",
    "name": "Vestidos de Festa"
  },
  "seller": {
    "id": "uuid",
    "brand_name": "Marca Fashion"
  },
  "selected_variants": {
    "size": "M",
    "color": "Rosa",
    "material": "Algodão"
  },
  "snapshot_date": "2025-01-15T10:30:00Z"
}
```

### 3. Local de Implementação

O snapshot deve ser salvo durante o processo de criação do pedido, especificamente:

- **No checkout web** (quando implementado)
- **No checkout do aplicativo** (já funcional)

## 📝 Implementação

### Passo 1: Modificar Criação do Pedido

Ao criar `order_items`, buscar dados completos do produto e salvar snapshot:

```typescript
// Exemplo de implementação no checkout
const createOrderItem = async (orderItemData: {
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  selected_size?: string;
  selected_color?: string;
  selected_material?: string;
  // ... outros campos
}) => {
  // 1. Buscar dados completos do produto
  const { data: product, error: productError } = await supabase
    .from('products')
    .select(`
      id,
      name,
      slug,
      price,
      sale_price,
      description,
      short_description,
      category:product_categories(
        id,
        name
      ),
      subcategory:product_subcategories(
        id,
        name
      ),
      seller:seller_profiles(
        id,
        brand_name
      ),
      images:product_images(
        image,
        alt_text,
        is_primary
      )
    `)
    .eq('id', orderItemData.product_id)
    .single();

  if (productError || !product) {
    throw new Error(`Produto não encontrado: ${orderItemData.product_id}`);
  }

  // 2. Criar snapshot
  const productSnapshot = {
    name: product.name,
    price: product.price,
    sale_price: product.sale_price,
    slug: product.slug,
    description: product.description || product.short_description,
    images: product.images || [],
    category: product.category ? {
      id: product.category.id,
      name: product.category.name
    } : null,
    subcategory: product.subcategory ? {
      id: product.subcategory.id,
      name: product.subcategory.name
    } : null,
    seller: product.seller ? {
      id: product.seller.id,
      brand_name: product.seller.brand_name
    } : null,
    selected_variants: {
      size: orderItemData.selected_size || null,
      color: orderItemData.selected_color || null,
      material: orderItemData.selected_material || null
    },
    snapshot_date: new Date().toISOString()
  };

  // 3. Criar order_item com snapshot
  const { data: orderItem, error: insertError } = await supabase
    .from('order_items')
    .insert({
      order_id: orderItemData.order_id,
      product_id: orderItemData.product_id,
      quantity: orderItemData.quantity,
      unit_price: orderItemData.unit_price,
      total_price: orderItemData.unit_price * orderItemData.quantity,
      selected_size: orderItemData.selected_size,
      selected_color: orderItemData.selected_color,
      selected_material: orderItemData.selected_material,
      product_snapshot: productSnapshot // ✅ Snapshot salvo aqui
    })
    .select()
    .single();

  if (insertError) {
    throw insertError;
  }

  return orderItem;
};
```

### Passo 2: Modificar Queries de Pedidos

Atualizar hooks e queries para usar snapshot quando produto não existir:

```typescript
// src/hooks/user/use-user-orders.ts
export function useUserOrders() {
  const { user } = useAuthSupabase();

  const { data: orders, isLoading, error, refetch } = useQuery({
    queryKey: ["user-orders", user?.id],
    queryFn: async (): Promise<UserOrder[]> => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select(`
          id,
          order_number,
          user_id,
          seller_id,
          status,
          order_type,
          subtotal,
          shipping_cost,
          tax_amount,
          discount_amount,
          total_amount,
          payment_method,
          payment_status,
          order_date,
          customer_notes,
          seller_notes,
          created_at,
          updated_at,
          seller:seller_profiles(
            id,
            brand_name,
            profile_image
          ),
          items:order_items(
            id,
            order_id,
            product_id,
            quantity,
            unit_price,
            total_price,
            selected_size,
            selected_color,
            selected_material,
            customization_details,
            item_status,
            customer_notes,
            seller_notes,
            created_at,
            updated_at,
            product_snapshot, // ✅ Incluir snapshot na query
            product:products(
              id,
              name,
              slug,
              price,
              sale_price,
              images:product_images(
                id,
                image,
                alt_text,
                is_primary
              )
            )
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersError) {
        console.error("Erro ao buscar pedidos:", ordersError);
        throw new Error("Erro ao buscar pedidos");
      }

      // ✅ Processar items para usar snapshot quando produto não existir
      const processedOrders = (ordersData || []).map(order => ({
        ...order,
        items: (order.items || []).map(item => {
          // Se produto não existir mas tiver snapshot, usar snapshot
          const productData = item.product || item.product_snapshot;
          
          return {
            ...item,
            product: productData ? {
              id: item.product_id || item.product_snapshot?.id || null,
              name: productData.name || 'Produto não encontrado',
              slug: productData.slug,
              price: productData.price,
              sale_price: productData.sale_price,
              images: productData.images || [],
              // Adicionar flag para indicar que é snapshot
              is_snapshot: !item.product && !!item.product_snapshot
            } : null
          };
        })
      }));

      return processedOrders;
    },
    enabled: !!user?.id,
  });

  return {
    orders: orders || [],
    isLoading,
    error,
    refetch,
  };
}
```

### Passo 3: Atualizar Componentes de Exibição

Modificar componentes para usar dados do snapshot:

```typescript
// src/pages/user/orders/UserOrders.tsx
{order.items?.map((item, index) => {
  // Usar produto ou snapshot
  const productData = item.product;
  const productName = productData?.name || 'Produto não encontrado';
  const productImage = productData?.images?.find(img => img.is_primary)?.image 
    || productData?.images?.[0]?.image;

  return (
    <div key={item.id} className="order-item">
      {index === 0 && productImage && (
        <img 
          src={productImage} 
          alt={productName}
          className="product-thumbnail"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      )}
      <div className="item-info">
        <p className="item-name">
          {productName}
          {productData?.is_snapshot && (
            <span className="snapshot-badge" title="Produto não está mais disponível">
              (Arquivado)
            </span>
          )}
        </p>
        <p className="item-seller">
          {order.seller?.brand_name || 'Modify Upcycle Studio'} - Qtd: {item.quantity}
        </p>
      </div>
    </div>
  );
})}
```

## 🔄 Migração de Dados Existentes

Para pedidos já criados antes da implementação, podemos criar um script de migração que:

1. Busca todos os `order_items` sem `product_snapshot`
2. Tenta buscar o produto atual
3. Se produto existir, cria snapshot com dados atuais
4. Se produto não existir, mantém como está (já está com "produto não encontrado")

```sql
-- Script de migração (opcional)
DO $$
DECLARE
  item_record RECORD;
  product_data JSONB;
BEGIN
  FOR item_record IN 
    SELECT id, product_id 
    FROM order_items 
    WHERE product_snapshot IS NULL 
      AND product_id IS NOT NULL
  LOOP
    -- Buscar dados do produto
    SELECT jsonb_build_object(
      'name', p.name,
      'price', p.price,
      'sale_price', p.sale_price,
      'slug', p.slug,
      'description', p.description,
      'images', (
        SELECT jsonb_agg(jsonb_build_object(
          'image', image,
          'alt_text', alt_text,
          'is_primary', is_primary
        ))
        FROM product_images
        WHERE product_id = p.id
      )
    ) INTO product_data
    FROM products p
    WHERE p.id = item_record.product_id;
    
    -- Atualizar order_item com snapshot se produto existir
    IF product_data IS NOT NULL THEN
      UPDATE order_items
      SET product_snapshot = product_data
      WHERE id = item_record.id;
    END IF;
  END LOOP;
END $$;
```

## ✅ Vantagens da Solução

1. **Preserva histórico completo**: Todos os dados do produto no momento da compra são salvos
2. **Não polui o banco**: Dados apenas em pedidos existentes, não em produtos deletados
3. **Hard delete permitido**: Produtos podem ser deletados normalmente
4. **Performance**: Dados no mesmo registro (sem JOINs extras)
5. **Flexibilidade**: JSONB permite evoluir estrutura do snapshot
6. **Transparência**: Usuário vê exatamente o que comprou, mesmo se produto for deletado

## 📋 Checklist de Implementação

- [ ] Adicionar campo `product_snapshot JSONB` na tabela `order_items`
- [ ] Criar migration para adicionar campo
- [ ] Modificar função/hook de criação de pedido para salvar snapshot
- [ ] Atualizar hook `useUserOrders` para usar snapshot
- [ ] Atualizar hook `useSellerOrders` para usar snapshot
- [ ] Atualizar componentes de exibição de pedidos
- [ ] Adicionar indicador visual quando produto é snapshot (opcional)
- [ ] Testar criação de pedido com snapshot
- [ ] Testar exibição de pedido com produto deletado
- [ ] Criar script de migração para pedidos existentes (opcional)

## 🚀 Quando Implementar

Esta solução deve ser implementada quando:
- ✅ Sistema de checkout web estiver funcional
- ✅ Sistema de checkout do app for atualizado
- ✅ Ambos os sistemas estiverem salvando snapshot na criação

## 📝 Notas Importantes

1. **Imagens**: URLs das imagens no snapshot devem ser permanentes (não deletar do storage quando produto for deletado, ou usar CDN)
2. **Consistência**: Garantir que snapshot seja sempre salvo na criação do pedido
3. **Validação**: Validar estrutura do snapshot antes de salvar
4. **Versionamento**: Considerar adicionar campo `snapshot_version` para futuras mudanças na estrutura

## 🔗 Referências

- Tabela: `order_items`
- Tabela relacionada: `products`, `product_images`, `product_categories`
- Hooks afetados: `useUserOrders`, `useSellerOrders`
- Componentes afetados: `UserOrders`, `UserOrderDetail`, `OrdersManagement`










