# Plano de Execução Passo a Passo - Página de Pedidos

## 📋 Objetivo

Plano detalhado com passos individuais para implementação da página de Pedidos. Cada passo deve ser concluído e revisado antes de passar para o próximo.

---

## ⚙️ Como Usar Este Plano

1. **Execute um passo por vez**
2. **Confira o resultado** antes de avançar
3. **Marque como concluído** (✅) quando estiver satisfeito
4. **Em caso de problema**, resolva antes de continuar

---

## 🔧 Pré-requisitos

- [ ] Código atual revisado
- [ ] Documento de especificações lido
- [ ] Ambiente de desenvolvimento configurado

---

## 📦 FASE 1: ESTRUTURA BÁSICA

### Passo 1.1: Migrar para hook `useSellerOrders`

**Objetivo**: Substituir a query direta pelo hook existente.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Importar `useSellerOrders` do hook:
   ```typescript
   import { useSellerOrders } from '@hooks/seller/use-seller-orders';
   ```
2. Remover o `useQuery` direto que busca pedidos
3. Substituir por:
   ```typescript
   const { orders, isLoading, error } = useSellerOrders();
   ```
4. Remover import de `useQuery` se não for mais usado
5. Remover import de `supabase` se não for mais usado nesta parte

**Resultado esperado**:
- Página carrega pedidos usando o hook
- Dados são exibidos corretamente
- Não há erros no console

**Como testar**:
- Abrir a página `/seller/orders`
- Verificar se os pedidos aparecem
- Verificar console do navegador (sem erros)

---

### Passo 1.2: Remover interface `Order` local e usar `SellerOrder`

**Objetivo**: Usar a interface do hook em vez da interface local.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Importar `SellerOrder` do hook:
   ```typescript
   import { useSellerOrders, type SellerOrder } from '@hooks/seller/use-seller-orders';
   ```
2. Remover a interface `Order` local (linhas ~10-29)
3. Substituir todas as referências a `Order` por `SellerOrder`:
   - `const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);`
   - → `const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);`
4. Ajustar acesso aos campos se necessário (verificar diferenças de estrutura)

**Resultado esperado**:
- Código usa `SellerOrder` do hook
- TypeScript não apresenta erros
- Dados são acessados corretamente

**Como testar**:
- Verificar se TypeScript compila sem erros
- Verificar se a página ainda funciona
- Verificar se os dados são exibidos corretamente

---

### Passo 1.3: Corrigir acesso aos dados do cliente

**Objetivo**: Ajustar como os dados do cliente são acessados (estrutura pode ser diferente).

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Verificar se `SellerOrder` tem campo `customer` ou se precisa buscar separadamente
2. Se necessário, ajustar a query do hook ou fazer join adicional
3. Verificar acesso em `order.customer` no código
4. Ajustar exibição do nome do cliente se necessário

**Resultado esperado**:
- Nome do cliente aparece corretamente no card
- Não há erros ao acessar dados do cliente

**Como testar**:
- Verificar se nome do cliente aparece nos cards
- Verificar console (sem erros)

---

### Passo 1.4: Atualizar status options e labels (Fase 1 - remover antigos)

**Objetivo**: Remover status antigos que não serão mais usados.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Localizar `statusOptions` (array)
2. Remover: `IN_PRODUCTION`, `READY_TO_SHIP`, `DELIVERED`
3. Manter: `PENDING_PAYMENT` (para filtro, mas não aparece na lista), `PAYMENT_CONFIRMED`, `SHIPPED`, `CANCELLED`
4. Localizar `statusLabels` (objeto)
5. Remover as mesmas chaves do objeto

**Resultado esperado**:
- Filtros não mostram status antigos
- Labels antigos não aparecem

**Como testar**:
- Abrir filtro de status (dropdown)
- Verificar que status antigos não aparecem
- Verificar que pedidos ainda funcionam

---

### Passo 1.5: Filtrar `PENDING_PAYMENT` da lista (não mostrar, mas manter no filtro)

**Objetivo**: Esconder pedidos com `PENDING_PAYMENT` da lista, mas manter no filtro.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Localizar `filteredOrders` (useMemo)
2. Adicionar filtro para excluir `PENDING_PAYMENT`:
   ```typescript
   return orders.filter(order => {
     const matchesSearch = ...;
     const matchesStatus = ...;
     const isNotPendingPayment = order.status !== 'PENDING_PAYMENT';
     
     return matchesSearch && matchesStatus && isNotPendingPayment;
   });
   ```

**Resultado esperado**:
- Pedidos `PENDING_PAYMENT` não aparecem na lista
- Filtro ainda funciona (se selecionar `PENDING_PAYMENT`, não mostra nada)

**Como testar**:
- Verificar que pedidos `PENDING_PAYMENT` não aparecem na lista
- Testar filtro com outros status

---

## 🎨 FASE 2: COMPONENTES

### Passo 2.1: Criar estrutura de pasta para componentes de pedidos

**Objetivo**: Organizar componentes em pasta própria.

**Ações**:
1. Criar pasta `src/components/orders/` (se não existir)
2. Criar arquivo `src/components/orders/OrderCard.tsx` (vazio por enquanto)
3. Criar arquivo `src/components/orders/OrderDetailsModal.tsx` (vazio por enquanto)

**Resultado esperado**:
- Estrutura de pastas criada
- Arquivos vazios criados

**Como testar**:
- Verificar que pastas/arquivos foram criados

---

### Passo 2.2: Extrair OrderCard - Estrutura básica

**Objetivo**: Criar componente `OrderCard` com props e estrutura básica.

**Arquivos a modificar**:
- `src/components/orders/OrderCard.tsx` (criar)
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Em `OrderCard.tsx`, criar componente básico:
   ```typescript
   import React from 'react';
   import { SellerOrder } from '@hooks/seller/use-seller-orders';

   interface OrderCardProps {
     order: SellerOrder;
     onViewDetails: (order: SellerOrder) => void;
   }

   export const OrderCard: React.FC<OrderCardProps> = ({ order, onViewDetails }) => {
     return (
       <div className="order-card">
         {/* Conteúdo será movido no próximo passo */}
       </div>
     );
   };
   ```
2. Em `OrdersManagement.tsx`, importar o componente (mesmo que vazio por enquanto):
   ```typescript
   import { OrderCard } from '@components/orders/OrderCard';
   ```

**Resultado esperado**:
- Componente criado (mesmo que vazio)
- Import funciona

**Como testar**:
- Verificar que TypeScript compila
- Nenhum erro no console

---

### Passo 2.3: Mover conteúdo do card para OrderCard

**Objetivo**: Mover o JSX do card para dentro do componente.

**Arquivos a modificar**:
- `src/components/orders/OrderCard.tsx`
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Em `OrdersManagement.tsx`, localizar o JSX do card (dentro do `.map`)
2. Copiar todo o conteúdo JSX do `<div className="order-card">` até `</div>`
3. Colar dentro do return de `OrderCard.tsx`
4. Ajustar referências:
   - `order` → usar prop `order`
   - `handleViewDetails(order)` → chamar `onViewDetails(order)`
5. Em `OrdersManagement.tsx`, substituir o JSX antigo por:
   ```typescript
   <OrderCard 
     key={order.id} 
     order={order} 
     onViewDetails={handleViewDetails}
   />
   ```
6. Importar `formatCurrency` e outras dependências no `OrderCard.tsx` se necessário

**Resultado esperado**:
- Card funciona igual ao antes
- Código está mais organizado

**Como testar**:
- Verificar que cards aparecem igual ao antes
- Verificar que "Ver Detalhes" funciona

---

### Passo 2.4: Extrair OrderDetailsModal - Estrutura básica

**Objetivo**: Criar componente `OrderDetailsModal` com props básicas.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx` (criar)
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Em `OrderDetailsModal.tsx`, criar componente básico:
   ```typescript
   import React from 'react';
   import { SellerOrder } from '@hooks/seller/use-seller-orders';

   interface OrderDetailsModalProps {
     order: SellerOrder;
     isOpen: boolean;
     onClose: () => void;
   }

   export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({ 
     order, 
     isOpen, 
     onClose 
   }) => {
     if (!isOpen) return null;

     return (
       <div className="modal-overlay" onClick={onClose}>
         <div className="modal-content" onClick={(e) => e.stopPropagation()}>
           {/* Conteúdo será movido no próximo passo */}
         </div>
       </div>
     );
   };
   ```
2. Em `OrdersManagement.tsx`, importar:
   ```typescript
   import { OrderDetailsModal } from '@components/orders/OrderDetailsModal';
   ```

**Resultado esperado**:
- Componente criado
- Import funciona

**Como testar**:
- TypeScript compila sem erros

---

### Passo 2.5: Mover conteúdo do modal para OrderDetailsModal

**Objetivo**: Mover JSX do modal para dentro do componente.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Em `OrdersManagement.tsx`, localizar o JSX do modal (condicional `{showOrderDetails && selectedOrder && ...}`)
2. Copiar todo o conteúdo JSX do modal
3. Colar dentro do return de `OrderDetailsModal.tsx`
4. Ajustar referências:
   - `selectedOrder` → usar prop `order`
   - `setShowOrderDetails(false)` → chamar `onClose()`
5. Em `OrdersManagement.tsx`, substituir o JSX do modal por:
   ```typescript
   <OrderDetailsModal
     order={selectedOrder!}
     isOpen={showOrderDetails && !!selectedOrder}
     onClose={() => setShowOrderDetails(false)}
   />
   ```
6. Importar dependências necessárias no `OrderDetailsModal.tsx`

**Resultado esperado**:
- Modal funciona igual ao antes
- Código está mais organizado

**Como testar**:
- Clicar em "Ver Detalhes"
- Verificar que modal abre igual ao antes
- Verificar que fechar funciona

---

## 📊 FASE 3: DADOS DO CARD

### Passo 3.1: Adicionar quantidade de itens no card

**Objetivo**: Mostrar quantidade de itens no card do pedido.

**Arquivos a modificar**:
- `src/components/orders/OrderCard.tsx`

**Ações**:
1. Localizar onde exibir a quantidade de itens (sugestão: após o cliente ou antes do valor)
2. Adicionar:
   ```typescript
   <span className="order-items-count">
     {order.items.length} {order.items.length === 1 ? 'item' : 'itens'}
   </span>
   ```
3. Adicionar estilos CSS se necessário (ou usar classe existente)

**Resultado esperado**:
- Quantidade de itens aparece no card
- Formato: "3 itens" ou "1 item" (singular/plural)

**Como testar**:
- Verificar que quantidade aparece nos cards
- Verificar singular/plural funciona

---

### Passo 3.2: Corrigir nomenclatura designer_notes → seller_notes no modal

**Objetivo**: Usar `seller_notes` em vez de `designer_notes`.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Localizar referências a `designer_notes` ou `designerNotes`
2. Substituir por `seller_notes` ou `sellerNotes`
3. Verificar que a interface `SellerOrder` já usa `seller_notes`

**Resultado esperado**:
- Código usa `seller_notes`
- Dados são exibidos corretamente

**Como testar**:
- Abrir modal de um pedido
- Verificar que observações aparecem (se houver)

---

## 🎨 FASE 4: MODAL - INFORMAÇÕES BÁSICAS

### Passo 4.1: Melhorar seção "Informações do Pedido" no modal

**Objetivo**: Exibir data/hora completa e última atualização formatada.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Localizar seção "Informações do Pedido"
2. Ajustar formatação de data:
   - Data da compra: formato completo (dd/mm/aaaa HH:mm)
   - Última atualização: formato completo (dd/mm/aaaa HH:mm)
3. Usar:
   ```typescript
   new Date(order.order_date).toLocaleString('pt-BR', {
     day: '2-digit',
     month: '2-digit',
     year: 'numeric',
     hour: '2-digit',
     minute: '2-digit'
   })
   ```

**Resultado esperado**:
- Datas aparecem com hora completa
- Formato brasileiro

**Como testar**:
- Abrir modal
- Verificar formato das datas

---

### Passo 4.2: Criar seção "Itens do Pedido" no modal (sem imagens)

**Objetivo**: Listar itens do pedido com informações básicas.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Localizar onde adicionar a seção (após "Informações do Pedido")
2. Adicionar seção:
   ```typescript
   <div className="order-detail-section">
     <h3>Itens do Pedido</h3>
     <div className="order-items-list">
       {order.items.map(item => (
         <div key={item.id} className="order-item">
           <div className="item-info">
             <span className="item-name">{item.product.name}</span>
             {(item.selected_size || item.selected_color || item.selected_material) && (
               <span className="item-variations">
                 {[item.selected_size, item.selected_color, item.selected_material]
                   .filter(Boolean)
                   .join(' · ')}
               </span>
             )}
           </div>
           <div className="item-quantity">{item.quantity}x</div>
           <div className="item-price">{formatCurrency(item.unit_price)}</div>
           <div className="item-subtotal">{formatCurrency(item.total_price)}</div>
         </div>
       ))}
     </div>
   </div>
   ```
3. Importar `formatCurrency` se necessário

**Resultado esperado**:
- Lista de itens aparece no modal
- Informações: nome, variações, quantidade, preço unitário, subtotal
- Sem imagens

**Como testar**:
- Abrir modal
- Verificar que itens aparecem
- Verificar que informações estão corretas

---

## 💰 FASE 5: CÁLCULO DE COMISSÃO

### Passo 5.1: Integrar hook useSellerSubscription

**Objetivo**: Buscar plano do vendedor para calcular comissão.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Importar hook:
   ```typescript
   import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
   ```
2. Dentro do componente, chamar:
   ```typescript
   const { subscriptionPlan } = useSellerSubscription();
   ```
3. Criar função helper para taxa de comissão:
   ```typescript
   const getCommissionRate = (plan: string | null): number => {
     switch (plan) {
       case 'PLUS': return 0.12;
       case 'PRO': return 0.10;
       default: return 0.15; // FREE
     }
   };
   ```

**Resultado esperado**:
- Hook integrado
- Plano é obtido

**Como testar**:
- Verificar que não há erros
- Verificar que plano é obtido (pode logar temporariamente)

---

### Passo 5.2: Criar seção "Resumo Financeiro" com comissão

**Objetivo**: Exibir valores financeiros e calcular comissão.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Criar cálculos antes do return:
   ```typescript
   const commissionRate = getCommissionRate(subscriptionPlan);
   const subtotalAfterDiscount = order.subtotal - (order.discount_amount || 0);
   const commission = subtotalAfterDiscount * commissionRate;
   ```
2. Adicionar seção após "Itens do Pedido":
   ```typescript
   <div className="order-detail-section">
     <h3>Resumo Financeiro</h3>
     <div className="financial-summary">
       <div className="summary-row">
         <span>Subtotal dos Produtos</span>
         <span>{formatCurrency(order.subtotal)}</span>
       </div>
       <div className="summary-row">
         <span>Frete</span>
         <span>{formatCurrency(order.shipping_cost)}</span>
       </div>
       {order.discount_amount > 0 && (
         <div className="summary-row">
           <span>Desconto</span>
           <span>-{formatCurrency(order.discount_amount)}</span>
         </div>
       )}
       <div className="summary-row">
         <span>Taxa Modify ({(commissionRate * 100).toFixed(0)}%)</span>
         <span>{formatCurrency(commission)}</span>
       </div>
       <div className="summary-row summary-total">
         <span>Valor Total do Pedido</span>
         <span>{formatCurrency(order.total_amount)}</span>
       </div>
     </div>
   </div>
   ```

**Resultado esperado**:
- Seção financeira aparece no modal
- Comissão é calculada corretamente
- Valores são formatados

**Como testar**:
- Abrir modal
- Verificar que valores aparecem corretamente
- Verificar cálculo da comissão

---

## ⚙️ FASE 6: AÇÕES

### Passo 6.1: Criar função helper para ações disponíveis por status

**Objetivo**: Definir quais ações estão disponíveis para cada status.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx` ou criar arquivo helper
- Criar `src/utils/order-actions.ts` (opcional, ou colocar no componente)

**Ações**:
1. Criar tipo e função helper:
   ```typescript
   type OrderAction = 'generateLabel' | 'attachInvoice' | 'cancel' | 'support';

   const getAvailableActions = (status: string): OrderAction[] => {
     const actions: OrderAction[] = ['attachInvoice', 'support'];
     
     if (['PAYMENT_CONFIRMED', 'LABEL_GENERATED', 'LABEL_EXPIRED'].includes(status)) {
       actions.push('generateLabel', 'cancel');
     }
     
     return actions;
   };
   ```

**Resultado esperado**:
- Função helper criada
- Lógica de ações definida

**Como testar**:
- Verificar que função retorna ações corretas (testar com diferentes status)

---

### Passo 6.2: Criar área de "Ações Disponíveis" no modal (estrutura)

**Objetivo**: Criar área visual para botões de ações.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Adicionar seção antes do fechamento do modal:
   ```typescript
   <div className="modal-actions">
     <h3>Ações Disponíveis</h3>
     <div className="actions-buttons">
       {/* Botões serão adicionados no próximo passo */}
     </div>
   </div>
   ```

**Resultado esperado**:
- Área de ações criada (mesmo que vazia)

**Como testar**:
- Verificar que área aparece no modal

---

### Passo 6.3: Implementar botão "Solicitar Suporte" (funcional)

**Objetivo**: Botão que redireciona para página de suporte.

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Importar `useNavigate`:
   ```typescript
   import { useNavigate } from 'react-router-dom';
   ```
2. Dentro do componente:
   ```typescript
   const navigate = useNavigate();
   const handleSupport = () => {
     navigate('/seller/support', { state: { orderId: order.id } });
     onClose();
   };
   ```
3. Adicionar botão na área de ações:
   ```typescript
   <button className="btn-action btn-support" onClick={handleSupport}>
     Solicitar Suporte
   </button>
   ```

**Resultado esperado**:
- Botão aparece sempre
- Clicar redireciona para suporte
- Modal fecha ao clicar

**Como testar**:
- Clicar em "Solicitar Suporte"
- Verificar redirecionamento
- Verificar que state é passado

---

### Passo 6.4: Implementar botões placeholder (Gerar Etiqueta, Anexar NF, Cancelar)

**Objetivo**: Criar botões placeholder que mostram toast "Em breve".

**Arquivos a modificar**:
- `src/components/orders/OrderDetailsModal.tsx`

**Ações**:
1. Criar função handler para placeholders:
   ```typescript
   const handlePlaceholder = (actionName: string) => {
     // Se tiver sistema de toast, usar aqui
     // Por enquanto, alert ou console.log
     alert(`Funcionalidade "${actionName}" em breve`);
   };
   ```
2. Adicionar botões condicionalmente (usar `getAvailableActions`):
   ```typescript
   {getAvailableActions(order.status).includes('generateLabel') && (
     <button 
       className="btn-action btn-placeholder"
       onClick={() => handlePlaceholder('Gerar Etiqueta')}
     >
       Gerar Etiqueta de Envio
     </button>
   )}
   {getAvailableActions(order.status).includes('attachInvoice') && (
     <button 
       className="btn-action btn-placeholder"
       onClick={() => handlePlaceholder('Anexar Nota Fiscal')}
     >
       Anexar Nota Fiscal
     </button>
   )}
   {getAvailableActions(order.status).includes('cancel') && (
     <button 
       className="btn-action btn-placeholder"
       onClick={() => handlePlaceholder('Cancelar Pedido')}
     >
       Cancelar Pedido
     </button>
   )}
   ```

**Resultado esperado**:
- Botões aparecem conforme status
- Clicar mostra mensagem "Em breve"
- Botões têm estilo diferente (placeholder)

**Como testar**:
- Abrir modal com diferentes status
- Verificar que botões corretos aparecem
- Clicar e verificar mensagem

---

### Passo 6.5: Implementar ação contextual no card (simplificado)

**Objetivo**: Adicionar botão contextual no card baseado no status.

**Arquivos a modificar**:
- `src/components/orders/OrderCard.tsx`

**Ações**:
1. Criar função helper simples:
   ```typescript
   const getContextualAction = (status: string) => {
     if (['PAYMENT_CONFIRMED', 'LABEL_GENERATED', 'LABEL_EXPIRED'].includes(status)) {
       return { label: 'Gerar Etiqueta', isPlaceholder: true };
     }
     return null;
   };
   ```
2. Adicionar botão contextual antes de "Anexar NF-e":
   ```typescript
   {getContextualAction(order.status) && (
     <button className="btn-contextual btn-placeholder">
       {getContextualAction(order.status)?.label}
     </button>
   )}
   ```

**Resultado esperado**:
- Botão contextual aparece no card quando apropriado
- Estilo placeholder

**Como testar**:
- Verificar que botão aparece em pedidos apropriados
- Verificar que não aparece em outros

---

## 🎨 FASE 7: FILTROS E STATUS

### Passo 7.1: Adicionar novos status aos filtros (consultar apenas)

**Objetivo**: Adicionar status que podem existir no banco aos filtros.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Atualizar `statusOptions`:
   ```typescript
   const statusOptions = [
     { value: 'all', label: 'Todos os Pedidos' },
     { value: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado' },
     { value: 'LABEL_GENERATED', label: 'Etiqueta Gerada' },
     { value: 'LABEL_EXPIRED', label: 'Etiqueta Expirada' },
     { value: 'SHIPPED', label: 'Postado' },
     { value: 'COMPLETED', label: 'Concluído' },
     { value: 'CANCELLED', label: 'Cancelado' },
     { value: 'REFUNDED', label: 'Reembolsado' },
     { value: 'DISPUTED', label: 'Em Disputa' }
   ];
   ```

**Resultado esperado**:
- Filtro mostra novos status
- Filtro funciona corretamente

**Como testar**:
- Abrir dropdown de filtros
- Verificar que novos status aparecem
- Testar filtrar por cada status

---

### Passo 7.2: Adicionar traduções para novos status

**Objetivo**: Adicionar labels para os novos status.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.tsx`

**Ações**:
1. Atualizar `statusLabels`:
   ```typescript
   const statusLabels: Record<string, string> = {
     'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
     'LABEL_GENERATED': 'Etiqueta Gerada',
     'LABEL_EXPIRED': 'Etiqueta Expirada',
     'SHIPPED': 'Postado',
     'COMPLETED': 'Concluído',
     'CANCELLED': 'Cancelado',
     'REFUNDED': 'Reembolsado',
     'DISPUTED': 'Em Disputa'
   };
   ```

**Resultado esperado**:
- Labels aparecem corretamente nos badges
- Todos os status têm tradução

**Como testar**:
- Verificar que badges mostram labels corretos
- Testar com diferentes status

---

### Passo 7.3: Adicionar estilos CSS para novos status (badges)

**Objetivo**: Criar cores para badges dos novos status.

**Arquivos a modificar**:
- `src/pages/seller/orders/OrdersManagement.css`

**Ações**:
1. Adicionar classes CSS para novos status (seguir padrão existente):
   ```css
   .status-label_generated {
     background: #fef3c7;
     color: #92400e;
   }
   
   .status-label_expired {
     background: #fee2e2;
     color: #991b1b;
   }
   
   .status-completed {
     background: #d1fae5;
     color: #065f46;
   }
   
   .status-refunded {
     background: #e0e7ff;
     color: #3730a3;
   }
   
   .status-disputed {
     background: #fce7f3;
     color: #9f1239;
   }
   ```

**Resultado esperado**:
- Badges têm cores apropriadas
- Mantém padrão visual existente

**Como testar**:
- Verificar que badges têm cores corretas
- Verificar contraste e legibilidade

---

## ✅ FASE 8: FINALIZAÇÃO

### Passo 8.1: Revisão geral e ajustes finais

**Objetivo**: Revisar tudo e fazer ajustes finais.

**Ações**:
1. Revisar código:
   - Verificar imports não utilizados
   - Verificar console por erros
   - Verificar TypeScript sem erros
2. Testar funcionalidades:
   - Listar pedidos
   - Filtrar por status
   - Abrir modal
   - Ver detalhes
   - Ações disponíveis
   - Redirecionamento suporte
3. Ajustar estilos se necessário
4. Verificar responsividade

**Resultado esperado**:
- Código limpo
- Funcionalidades funcionando
- Sem erros

**Como testar**:
- Teste completo de todas as funcionalidades
- Verificar em diferentes navegadores/tamanhos de tela

---

## 📋 Checklist Geral

Use este checklist para acompanhar o progresso:

**Fase 1 - Estrutura Básica**:
- [ ] 1.1 - Migrar para hook useSellerOrders
- [ ] 1.2 - Remover interface Order local
- [ ] 1.3 - Corrigir acesso dados do cliente
- [ ] 1.4 - Atualizar status options (remover antigos)
- [ ] 1.5 - Filtrar PENDING_PAYMENT

**Fase 2 - Componentes**:
- [ ] 2.1 - Criar estrutura de pasta
- [ ] 2.2 - Extrair OrderCard - estrutura
- [ ] 2.3 - Mover conteúdo do card
- [ ] 2.4 - Extrair OrderDetailsModal - estrutura
- [ ] 2.5 - Mover conteúdo do modal

**Fase 3 - Dados do Card**:
- [ ] 3.1 - Adicionar quantidade de itens
- [ ] 3.2 - Corrigir nomenclatura designer_notes

**Fase 4 - Modal - Informações**:
- [ ] 4.1 - Melhorar seção Informações do Pedido
- [ ] 4.2 - Criar seção Itens do Pedido

**Fase 5 - Cálculo de Comissão**:
- [ ] 5.1 - Integrar hook useSellerSubscription
- [ ] 5.2 - Criar seção Resumo Financeiro

**Fase 6 - Ações**:
- [ ] 6.1 - Criar função helper ações
- [ ] 6.2 - Criar área Ações Disponíveis
- [ ] 6.3 - Implementar botão Solicitar Suporte
- [ ] 6.4 - Implementar botões placeholder
- [ ] 6.5 - Implementar ação contextual no card

**Fase 7 - Filtros e Status**:
- [ ] 7.1 - Adicionar novos status aos filtros
- [ ] 7.2 - Adicionar traduções
- [ ] 7.3 - Adicionar estilos CSS badges

**Fase 8 - Finalização**:
- [ ] 8.1 - Revisão geral e ajustes

---

**Data**: 2024
**Status**: 📋 Pronto para execução passo a passo
