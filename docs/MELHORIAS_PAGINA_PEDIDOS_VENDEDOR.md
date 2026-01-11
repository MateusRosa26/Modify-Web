# Plano de Implementação - Página de Pedidos do Vendedor

## 📋 Objetivo

Documento consolidado com especificações completas para implementação da página de Gerenciamento de Pedidos (`OrdersManagement`) do painel do vendedor.

---

## 📐 Especificações da Interface

### Card do Pedido (Listagem)

#### Informações Exibidas
- **#Pedido** - Número identificador
- **Data** - Data da compra (dd/mm/aaaa)
- **Cliente** - Nome completo ou username
- **Valor Total** - Valor formatado (R$ XX,XX)
- **Status** - Badge visual com cores diferenciadas
- **Quantidade de Itens** - Ex: "3 itens" ou "1 item"

#### Ações Rápidas
- **Ver Detalhes** - Botão principal (sempre visível)
- **Ação Contextual** - Botão secundário baseado no status (ver matriz de ações)
- **Anexar NF-e** - Botão placeholder (secundário/terciário, sempre visível)

**Nota**: "Ação Contextual" no card = ação mais relevante para o status atual (ex: "Gerar Etiqueta" se disponível)

---

### Modal de Detalhes do Pedido

#### 📋 Informações do Pedido
- Número do Pedido
- Data e Hora da Compra (formato completo)
- Status Atual (badge + descrição)
- Última Atualização (`updated_at` - não existe histórico detalhado)

#### 🛍️ Itens do Pedido
Para cada item, exibir:
- Nome do Produto
- Variação (cor, tamanho, material)
- Quantidade
- Preço Unitário
- Subtotal (quantidade × unitário)

#### 💰 Resumo Financeiro
- **Subtotal dos Produtos** - Soma de todos os itens
- **Frete** - Valor + método de envio
- **Desconto** - Valor do desconto (se houver)
- **Taxa Modify** - Comissão da plataforma:
  - Percentual: 10%, 12% ou 15% (baseado no plano)
  - Valor calculado: `(subtotal - discount_amount) * taxa_comissao`
- **Valor Total do Pedido** - Total bruto

#### ⚙️ Ações Disponíveis (no Modal)
**Diferença entre "Ação Contextual" (Card) e "Ações Disponíveis" (Modal)**:
- **Ação Contextual** (Card): Uma ação rápida destacada baseada no status (ex: "Gerar Etiqueta")
- **Ações Disponíveis** (Modal): Todas as ações possíveis para o pedido em um painel completo

Botões contextuais baseados no status (ver matriz abaixo):
- Gerar Etiqueta de Envio (placeholder)
- Anexar Nota Fiscal (placeholder)
- Cancelar Pedido (placeholder)
- Solicitar Suporte (redireciona para `/seller/support`)

---

## 📊 Sistema de Status (7 status ativos)

### Status Definidos para Exibição

1. **`PAYMENT_CONFIRMED`** - Pagamento Aprovado
2. **`LABEL_GENERATED`** - Etiqueta Gerada (somente consulta - não modificar)
3. **`LABEL_EXPIRED`** - Etiqueta Expirada (somente consulta - não modificar)
4. **`SHIPPED`** - Postado
5. **`COMPLETED`** - Concluído
6. **`CANCELLED`** - Cancelado
7. **`REFUNDED`** - Reembolsado
8. **`DISPUTED`** - Em Disputa

**Notas**:
- `PENDING_PAYMENT` existe temporariamente no banco, mas **NÃO deve aparecer na página de pedidos do vendedor**
- `LABEL_GENERATED` e `LABEL_EXPIRED`: Se existirem no banco, devem ser exibidos, mas **não modificar nada** (apenas consulta)
- `IN_TRANSIT`: **Não utilizar** - usar apenas `SHIPPED` como equivalente a "postado"

### Fluxo de Status

```
PAYMENT_CONFIRMED → [LABEL_GENERATED/LABEL_EXPIRED] → SHIPPED → COMPLETED
```

**Status Finais**: CANCELLED, REFUNDED, DISPUTED (podem ocorrer a qualquer momento, respeitando regras específicas)

---

## ⚙️ Matriz de Ações por Status

| Status | Gerar Etiqueta | Anexar NF | Cancelar | Solicitar Suporte |
|--------|----------------|-----------|----------|-------------------|
| `PAYMENT_CONFIRMED` | ✅ (placeholder) | ✅ (placeholder) | ✅ (placeholder) | ✅ |
| `LABEL_GENERATED` | ✅ (placeholder) | ✅ (placeholder) | ✅ (placeholder) | ✅ |
| `LABEL_EXPIRED` | ✅ (placeholder) | ✅ (placeholder) | ✅ (placeholder) | ✅ |
| `SHIPPED` | ❌ | ✅ (placeholder) | ❌ | ✅ |
| `COMPLETED` | ❌ | ✅ (placeholder) | ❌ | ✅ |
| `CANCELLED` | ❌ | ✅ (placeholder) | ❌ | ✅ |
| `REFUNDED` | ❌ | ✅ (placeholder) | ❌ | ✅ |
| `DISPUTED` | ❌ | ✅ (placeholder) | ❌ | ✅ |

**Regras**:
- **Gerar Etiqueta**: Disponível apenas até `SHIPPED` (placeholder - integração Melhor Envio futura)
- **Anexar NF**: Sempre disponível (placeholder)
- **Cancelar**: Apenas entre `PAYMENT_CONFIRMED` e `SHIPPED` (placeholder por enquanto)
- **Solicitar Suporte**: Sempre disponível (redireciona para `/seller/support`)

---

## 💰 Cálculo de Comissão

### Fórmula
```
Comissão = (subtotal - discount_amount) * taxa_comissao
```

### Taxas por Plano
- **FREE**: 15%
- **PLUS**: 12%
- **PRO**: 10%

### Como Buscar o Plano
- Hook: `useSellerSubscription`
- Tabela: `public_seller_subscriptions`
- Campo: `subscription_plan` ('FREE' | 'PLUS' | 'PRO' | 'PREMIUM' | null)
- Padrão: Se não encontrar, retornar 'FREE'

---

## ⏱️ Prazos

- **Prazo recomendado**: 2 dias úteis (após isso é considerado em atraso)
- **Prazo máximo**: 7 dias corridos (pode ser cancelado, mas não implementar cancelamento automático)
- **Expiração de etiqueta**: 7 dias corridos após ser gerada (informação apenas - não implementar)

---

## 🔧 Implementação Técnica

### Hooks a Usar
- **`useSellerOrders`** - Buscar pedidos (já busca `items` e `product` relacionado)
- **`useSellerSubscription`** - Buscar plano do vendedor

### Interface TypeScript

```typescript
interface SellerOrder {
  id: string;
  order_number: string;
  customer_id: string;
  seller_id: string;
  status:
    | "PAYMENT_CONFIRMED"
    | "LABEL_GENERATED"    // Somente consulta
    | "LABEL_EXPIRED"      // Somente consulta
    | "SHIPPED"
    | "COMPLETED"
    | "CANCELLED"
    | "REFUNDED"
    | "DISPUTED";
  subtotal: number;
  shipping_cost: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_date: string;
  estimated_delivery_date: string | null;
  actual_delivery_date: string | null;
  customer_notes: string | null;
  seller_notes: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  selected_size: string | null;
  selected_color: string | null;
  selected_material: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    sale_price: number | null;
  };
}
```

### Observações Técnicas

1. **Histórico de Status**: Não existe tabela de histórico. Usar apenas `updated_at` do pedido.
2. **Nomenclatura**: A interface já usa `seller_notes` (correto).
3. **Mutation**: Hook `useSellerOrders` já possui `updateOrderStatus` para atualizar status.
4. **Status de Label**: `LABEL_GENERATED` e `LABEL_EXPIRED` são apenas para exibição. Se existirem no banco, mostrar, mas **não criar funcionalidade para gerar/modificar esses status**.
5. **Não modificar banco**: Não criar/enumerar novos status no banco. Apenas consultar e exibir o que já existe.

---

## ❌ Não Implementar (Por Enquanto)

1. ❌ Endereço de Entrega (não encontrado no código)
2. ❌ Histórico de Status Detalhado (usar apenas `updated_at`)
3. ❌ Cálculo "Você Recebe" (tem taxas do Mercado Pago)
4. ❌ Tempo entre Confirmação e Postagem
5. ❌ Rastreamento do Pedido
6. ❌ Sistema Completo de NF-e (apenas placeholder "Anexar NF-e")
7. ❌ Integração Melhor Envio (apenas placeholder "Gerar Etiqueta")
8. ❌ Cancelar Pedido funcional (apenas placeholder por enquanto)
9. ❌ Imprimir Pedido
10. ❌ Imagens dos itens no modal
11. ❌ Status `PENDING_PAYMENT` na página (existe no banco, mas não mostrar)
12. ❌ Status `IN_PRODUCTION`, `READY_TO_SHIP`, `DELIVERED`, `IN_TRANSIT` (desconsiderar)
13. ❌ Webhooks automáticos (estrutura pronta, mas não implementar ainda)
14. ❌ Modificar status `LABEL_GENERATED` e `LABEL_EXPIRED` (apenas consulta)

---

## 📋 Checklist de Implementação

### Fase 1: Estrutura Básica
- [ ] Migrar para usar hook `useSellerOrders`
- [ ] Atualizar interface `SellerOrder` com status existentes (sem modificar banco)
- [ ] Extrair componente `OrderCard`
- [ ] Extrair componente `OrderDetailsModal`
- [ ] Corrigir nomenclatura (`designer_notes` → `seller_notes` se necessário)

### Fase 2: Card do Pedido
- [ ] Adicionar quantidade de itens
- [ ] Implementar ação contextual rápida (Ver Detalhes + ação contextual + Anexar NF-e)
- [ ] Reorganizar layout do card

### Fase 3: Modal - Seções
- [ ] Seção "Informações do Pedido" (usar `updated_at`)
- [ ] Seção "Itens do Pedido" (sem imagens)
- [ ] Seção "Resumo Financeiro" com cálculo de comissão
- [ ] Área de "Ações Disponíveis" com botões contextuais

### Fase 4: Funcionalidades
- [ ] Calcular comissão (subtotal após desconto × taxa do plano)
- [ ] Implementar ações contextuais (matriz de status × ações)
- [ ] Sistema de placeholders (NF-e, Melhor Envio, Cancelar)
- [ ] Integrar hook `useSellerSubscription` para buscar plano
- [ ] Implementar redirecionamento para suporte

### Fase 5: Filtros e Status
- [ ] Atualizar filtros com status existentes (consultar apenas)
- [ ] Adicionar traduções para status (incluindo LABEL_GENERATED/LABEL_EXPIRED se existirem)
- [ ] Criar badges de status com cores apropriadas

---

## 🎨 Notas de Design

### Padrão de Header
- Já segue o padrão padronizado ✅
- Manter consistência com outras páginas do painel

### Cores e Estilo
- Botões primários: `#e6a57e`
- Background: `#f8fafc`
- Cards: `#FFFFFF` com bordas `#E5E5E5`

---

**Data**: 2024
**Status**: ✅ Pronto para implementação
