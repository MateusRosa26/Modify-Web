# Avaliação de Dificuldade - Implementação Página de Pedidos

## 📊 Categorização Geral

- ✅ **Fácil** - Implementável sem problemas (estrutura pronta, só integrar)
- 🟡 **Média** - Possível mas requer trabalho adicional (adaptações necessárias)
- 🔴 **Difícil/Alto** - Requer mudanças significativas ou backend
- ⚪ **Placeholder** - Apenas UI, sem funcionalidade real
- ❌ **Não Implementável** - Falta estrutura/backend, não fazer agora

---

## 📋 Checklist de Implementação - Avaliação Detalhada

### Fase 1: Estrutura Básica

#### 1. Migrar para usar hook `useSellerOrders`
**Dificuldade**: ✅ **Fácil**
- **Status**: Hook já existe e está completo
- **O que fazer**: Substituir `useQuery` direto por `useSellerOrders()`
- **Benefício**: Já busca `items` e `product` relacionado automaticamente
- **Observação**: Interface `SellerOrder` já está melhor estruturada que `Order` local

#### 2. Atualizar interface `SellerOrder` com status existentes (sem modificar banco)
**Dificuldade**: ✅ **Fácil** 
- **Status**: Interface existe, apenas consultar status do banco
- **O que fazer**: 
  - Aceitar status que já existem no banco (incluindo `LABEL_GENERATED`, `LABEL_EXPIRED` se existirem)
  - Não criar/enumerar novos status no banco
  - Remover/ignorar: `IN_PRODUCTION`, `READY_TO_SHIP`, `DELIVERED`, `IN_TRANSIT`
- **Observação**: **NÃO modificar banco de dados** - apenas consultar e exibir

#### 3. Extrair componente `OrderCard`
**Dificuldade**: ✅ **Fácil**
- **Status**: Card já existe no código, só extrair para componente separado
- **O que fazer**: Criar componente `OrderCard.tsx` na pasta `components/orders/`
- **Observação**: Melhora organização e reutilização

#### 4. Extrair componente `OrderDetailsModal`
**Dificuldade**: ✅ **Fácil**
- **Status**: Modal básico já existe, só extrair
- **O que fazer**: Criar componente `OrderDetailsModal.tsx`
- **Observação**: Modal atual é básico, precisa ser expandido conforme especificação

#### 5. Corrigir nomenclatura (`designer_notes` → `seller_notes`)
**Dificuldade**: ✅ **Fácil**
- **Status**: Interface local usa `designer_notes`, mas `useSellerOrders` já usa `seller_notes`
- **O que fazer**: Ao migrar para `useSellerOrders`, já estará correto automaticamente
- **Observação**: Remover referências a `designer_notes` do código local

---

### Fase 2: Card do Pedido

#### 6. Adicionar quantidade de itens
**Dificuldade**: ✅ **Fácil**
- **Status**: `useSellerOrders` já retorna `items` array
- **O que fazer**: `order.items.length` para contar
- **Observação**: Formato "3 itens" ou "1 item" (singular/plural)

#### 7. Implementar ação contextual rápida (Ver Detalhes + ação contextual + Anexar NF-e)
**Dificuldade**: 🟡 **Média**
- **Ver Detalhes**: ✅ Fácil (já existe)
- **Ação Contextual**: 🟡 Média (lógica condicional baseada no status)
  - Verificar status e mostrar ação mais relevante (ex: "Gerar Etiqueta" se disponível)
  - Esta é a ação destacada no card (diferente das "Ações Disponíveis" do modal)
- **Anexar NF-e**: ⚪ **Placeholder** (ver abaixo)
- **Observação**: Mapear ação contextual por status conforme matriz

#### 8. Reorganizar layout do card
**Dificuldade**: ✅ **Fácil**
- **Status**: CSS já existe, só reorganizar HTML
- **O que fazer**: Ajustar estrutura do card para acomodar novas informações
- **Observação**: Manter responsividade

---

### Fase 3: Modal - Seções

#### 9. Seção "Informações do Pedido" (usar `updated_at`)
**Dificuldade**: ✅ **Fácil**
- **Status**: Dados já estão disponíveis
- **O que fazer**: 
  - Exibir `updated_at` como "Última Atualização"
  - Não criar histórico detalhado (conforme especificação)
- **Observação**: Formatar data/hora completa (dd/mm/aaaa HH:mm)

#### 10. Seção "Itens do Pedido" (sem imagens)
**Dificuldade**: ✅ **Fácil**
- **Status**: Dados já disponíveis no `useSellerOrders`
- **O que fazer**:
  - Listar itens sem thumbnails
  - Exibir: Nome, Variações, Quantidade, Preço Unitário, Subtotal
  - Criar layout para lista de itens
- **Observação**: **Não implementar imagens dos itens** conforme especificação

#### 11. Seção "Resumo Financeiro" com cálculo de comissão
**Dificuldade**: 🟡 **Média**
- **Status**: Dados financeiros existem (`subtotal`, `discount_amount`, etc.)
- **O que fazer**:
  - Integrar `useSellerSubscription` para buscar plano
  - Calcular comissão: `(subtotal - discount_amount) * taxa_comissao`
  - Exibir: Subtotal, Frete, Desconto, Taxa Modify (%), Comissão (valor), Total
- **Observação**: Precisa integrar hook de subscription

#### 12. Área de "Ações Disponíveis" com botões contextuais
**Dificuldade**: 🟡 **Média**
- **Status**: Modal já existe, precisa adicionar área de ações
- **O que fazer**:
  - Criar seção de botões no rodapé do modal
  - **Diferença**: "Ações Disponíveis" (modal) = painel completo com todas as ações
  - "Ação Contextual" (card) = apenas uma ação destacada
  - Implementar lógica de visibilidade por status (matriz)
  - Placeholders para NF-e, Gerar Etiqueta e Cancelar
- **Observação**: Ver ações detalhadas abaixo

---

### Fase 4: Funcionalidades

#### 13. Calcular comissão (subtotal após desconto × taxa do plano)
**Dificuldade**: ✅ **Fácil**
- **Status**: Fórmula definida, dados disponíveis
- **O que fazer**: 
  - `const commission = (order.subtotal - order.discount_amount) * rate`
  - Taxas: FREE 15%, PLUS 12%, PRO 10%
- **Observação**: Usar `useSellerSubscription` para pegar plano

#### 14. Implementar ações contextuais (matriz de status × ações)
**Dificuldade**: 🟡 **Média**
- **Status**: Lógica condicional baseada em status
- **O que fazer**:
  - Criar função helper para determinar ações disponíveis por status
  - Implementar handlers (alguns são placeholders, ver abaixo)
- **Observação**: Ver detalhamento de ações abaixo

#### 15. Sistema de placeholders (NF-e, Melhor Envio, Cancelar)
**Dificuldade**: ✅ **Fácil**
- **Status**: Apenas UI, sem funcionalidade real
- **O que fazer**:
  - Criar botões desabilitados ou com `onClick` que mostra toast "Em breve"
  - Estilo visual adequado (secundário/terciário)
- **Observação**: Manter visíveis mas não funcionais

#### 16. Integrar hook `useSellerSubscription` para buscar plano
**Dificuldade**: ✅ **Fácil**
- **Status**: Hook já existe e funciona
- **O que fazer**: Chamar `useSellerSubscription()` e usar `subscriptionPlan`
- **Observação**: Já retorna 'FREE' como padrão se não encontrar

#### 17. Implementar redirecionamento para suporte
**Dificuldade**: ✅ **Fácil**
- **Status**: Rota `/seller/support` existe
- **O que fazer**: `navigate('/seller/support', { state: { orderId: order.id } })`
- **Observação**: Rota confirmada no código

---

### Fase 5: Filtros e Status

#### 18. Atualizar filtros com status existentes (consultar apenas)
**Dificuldade**: ✅ **Fácil**
- **Status**: Filtros já existem, só adicionar/remover opções
- **O que fazer**:
  - Adicionar status que podem existir no banco: `LABEL_GENERATED`, `LABEL_EXPIRED`, `COMPLETED`, `REFUNDED`, `DISPUTED`
  - Remover/ignorar: `IN_PRODUCTION`, `READY_TO_SHIP`, `DELIVERED`, `IN_TRANSIT`
  - Filtrar `PENDING_PAYMENT` (não mostrar na lista, mas pode manter no filtro)
- **Observação**: Atualizar `statusOptions` e `statusLabels` - **não modificar banco**

#### 19. Adicionar traduções para status
**Dificuldade**: ✅ **Fácil**
- **Status**: Sistema de labels já existe
- **O que fazer**: Adicionar ao objeto `statusLabels`
- **Traduções**:
  - `LABEL_GENERATED`: "Etiqueta Gerada" (se existir no banco)
  - `LABEL_EXPIRED`: "Etiqueta Expirada" (se existir no banco)
  - `COMPLETED`: "Concluído"
  - `REFUNDED`: "Reembolsado"
  - `DISPUTED`: "Em Disputa"

#### 20. Criar badges de status com cores apropriadas
**Dificuldade**: ✅ **Fácil**
- **Status**: CSS de status já existe, só adicionar classes
- **O que fazer**: Adicionar classes CSS para status que podem existir
- **Observação**: Manter padrão de cores existente

---

## ⚙️ Ações Detalhadas - Avaliação

### 1. Gerar Etiqueta de Envio
**Status**: ⚪ **Placeholder**
- **Dificuldade UI**: ✅ Fácil (botão desabilitado/toast)
- **Dificuldade Funcional**: 🔴 **Difícil/Alto** (requer integração Melhor Envio API)
- **O que fazer agora**: 
  - Botão visível até `SHIPPED`
  - Desabilitado ou com toast "Em breve - Integração Melhor Envio"
- **Implementação futura**: Requer:
  - Autenticação Melhor Envio
  - API para gerar etiquetas
  - Armazenamento de dados da etiqueta
  - Webhooks de atualização

### 2. Anexar Nota Fiscal
**Status**: ⚪ **Placeholder**
- **Dificuldade UI**: ✅ Fácil (botão desabilitado/toast)
- **Dificuldade Funcional**: 🔴 **Difícil/Alto** (requer sistema de upload/anexos)
- **O que fazer agora**:
  - Botão sempre visível
  - Desabilitado ou com toast "Em breve - Sistema de NF-e"
- **Implementação futura**: Requer:
  - Sistema de upload de arquivos (Supabase Storage?)
  - Tabela para armazenar anexos
  - Download de arquivos
  - Validação de formato (PDF, XML)

### 3. Cancelar Pedido
**Status**: ⚪ **Placeholder** (mudado de implementável)
- **Dificuldade UI**: ✅ Fácil (botão desabilitado/toast)
- **Dificuldade Funcional**: 🟡 Média (mutation existe, mas deixar placeholder por enquanto)
- **O que fazer agora**:
  - Botão visível apenas entre `PAYMENT_CONFIRMED` e `SHIPPED`
  - Desabilitado ou com toast "Em breve - Cancelamento de pedidos"
- **Observação**: Mutation já existe no hook, mas deixar como placeholder conforme especificação

### 4. Solicitar Suporte
**Status**: ✅ **Fácil**
- **Dificuldade**: ✅ **Fácil**
- **O que fazer**:
  - Botão sempre visível
  - `navigate('/seller/support', { state: { orderId: order.id } })`
- **Observação**: Rota confirmada no código

---

## 📊 Resumo por Categoria

### ✅ Fácil - Implementável sem problemas (15 itens)
1. Migrar para `useSellerOrders`
2. Atualizar interface `SellerOrder` (consultar apenas)
3. Extrair componente `OrderCard`
4. Extrair componente `OrderDetailsModal`
5. Corrigir nomenclatura
6. Adicionar quantidade de itens
7. Reorganizar layout do card
8. Seção "Informações do Pedido"
9. Seção "Itens do Pedido" (sem imagens)
10. Calcular comissão
11. Sistema de placeholders (UI)
12. Integrar `useSellerSubscription`
13. Implementar redirecionamento para suporte
14. Atualizar filtros (consultar apenas)
15. Adicionar traduções
16. Criar badges de status

### 🟡 Média - Possível mas requer trabalho (5 itens)
1. Ação contextual rápida no card (lógica condicional)
2. Seção "Resumo Financeiro" (integração de hooks)
3. Área de "Ações Disponíveis" (lógica condicional)
4. Implementar ações contextuais (matriz)

### ⚪ Placeholder - Apenas UI (3 itens)
1. Gerar Etiqueta de Envio (UI fácil, funcional difícil)
2. Anexar Nota Fiscal (UI fácil, funcional difícil)
3. Cancelar Pedido (UI fácil, funcional média - mas deixar placeholder)

### ❌ Não Implementável Agora (conforme planejamento)
1. Endereço de Entrega (não encontrado no código)
2. Histórico de Status Detalhado (usar apenas `updated_at`)
3. Cálculo "Você Recebe" (tem taxas do Mercado Pago)
4. Tempo entre Confirmação e Postagem
5. Rastreamento do Pedido
6. Sistema Completo de NF-e (apenas placeholder)
7. Integração Melhor Envio completa (apenas placeholder)
8. Imprimir Pedido
9. Imagens dos itens no modal
10. Modificar status `LABEL_GENERATED` e `LABEL_EXPIRED` (apenas consulta)
11. Webhooks automáticos
12. Status `IN_TRANSIT` (não utilizar)

---

## 🎯 Recomendações de Prioridade

### Fase 1 - Fundação (Implementar Primeiro)
1. ✅ Migrar para `useSellerOrders` (base para tudo)
2. ✅ Atualizar interface com status existentes (consultar apenas)
3. ✅ Extrair componentes (`OrderCard`, `OrderDetailsModal`)
4. ✅ Corrigir nomenclatura

### Fase 2 - Card (Visual Principal)
1. ✅ Adicionar quantidade de itens
2. 🟡 Ação contextual (começar simples)
3. ✅ Reorganizar layout

### Fase 3 - Modal (Detalhes)
1. ✅ Informações do Pedido
2. ✅ Itens do Pedido (sem imagens)
3. 🟡 Resumo Financeiro (integração subscription)
4. 🟡 Ações Disponíveis

### Fase 4 - Funcionalidades
1. ✅ Calcular comissão
2. 🟡 Ações contextuais
3. ⚪ Placeholders (NF-e, Melhor Envio, Cancelar)
4. ✅ Integrar subscription
5. ✅ Redirecionamento suporte

### Fase 5 - Polish
1. ✅ Filtros e status (consultar apenas)
2. ✅ Traduções
3. ✅ Badges de status

---

## ⚠️ Observações Importantes

1. **Status de Label**: `LABEL_GENERATED` e `LABEL_EXPIRED` são apenas para consulta/exibição. Se existirem no banco, mostrar. **Não criar funcionalidade para gerar/modificar esses status**.

2. **Não modificar banco**: Não criar/enumerar novos status no banco de dados. Apenas consultar e exibir o que já existe.

3. **Status IN_TRANSIT**: Não utilizar. Usar apenas `SHIPPED` como equivalente a "postado".

4. **Diferença de Ações**:
   - **Ação Contextual** (Card): Uma ação rápida destacada baseada no status (ex: "Gerar Etiqueta")
   - **Ações Disponíveis** (Modal): Painel completo com todas as ações possíveis

5. **Rota de Suporte**: Rota `/seller/support` existe e está confirmada.

6. **Placeholders**: Manter visíveis mas claramente marcados como "Em breve" para UX adequada.

7. **Imagens**: Não implementar imagens dos itens no modal conforme especificação.

8. **Cancelar**: Deixar como placeholder por enquanto, mesmo tendo mutation disponível.

---

**Data**: 2024
**Status**: ✅ Avaliação completa - Revisada conforme especificações
