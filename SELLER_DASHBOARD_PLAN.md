# 📋 PLANO DE DESENVOLVIMENTO - DASHBOARD DO VENDEDOR

## 🎯 **OBJETIVO**
Desenvolver um dashboard completo para vendedores do marketplace Modify, começando com uma versão "crua" e expandindo para funcionalidades avançadas.

## 📊 **ANÁLISE DO BANCO DE DADOS**

### **Tabelas Identificadas:**
- `users` - Usuários do sistema (com `user_type: 'SELLER'`)
- `seller_profiles` - Perfis específicos dos vendedores
- `products` - Produtos cadastrados pelos vendedores
- `orders` - Pedidos realizados
- `order_items` - Itens dos pedidos
- `analytics_events` - Eventos de analytics
- `analytics_daily_metrics` - Métricas diárias
- `analytics_product_metrics` - Métricas por produto
- `analytics_insights` - Insights avançados
- `subscriptions` - Assinaturas dos vendedores
- `addresses` - Endereços dos vendedores

### **Relacionamentos Principais:**
- `users.id` → `seller_profiles.user_id`
- `seller_profiles.id` → `products.seller_id`
- `seller_profiles.id` → `orders.seller_id`
- `products.id` → `order_items.product_id`

## 🔧 **HOOKS EXISTENTES ANALISADOS**

### **✅ Hooks Funcionais:**
1. **`use-seller-dashboard.ts`** - Hook principal do dashboard
   - ✅ Busca estatísticas básicas (vendas, pedidos, produtos)
   - ✅ Busca pedidos recentes
   - ✅ Busca produtos do vendedor
   - ✅ Função para upgrade para vendedor
   - ⚠️ **Problema**: Usa `user.id` diretamente, mas deveria usar `seller_profiles.id`

2. **`use-seller-orders.ts`** - Gestão de pedidos
   - ✅ Interface completa para pedidos
   - ✅ Busca pedidos com relacionamentos
   - ✅ Mutations para atualizar status
   - ⚠️ **Problema**: Usa `seller_profiles.id` mas busca por `seller_id`

3. **`use-seller-profile.ts`** - Perfil do vendedor
   - ✅ Interface para dados do vendedor
   - ✅ Mutations para atualizar perfil

4. **`use-seller-analytics-pro.ts`** - Analytics avançadas
   - ✅ Interface complexa com métricas avançadas
   - ✅ Busca dados de analytics_events
   - ⚠️ **Problema**: Muito complexo para versão inicial

### **⚠️ Hooks que Precisam de Análise:**
- `use-seller-analytics.ts` - Analytics básicas
- `use-seller-store-optimized.ts` - Otimização da loja
- `use-seller-dashboard-reviews.ts` - Avaliações
- `use-subscription-management.ts` - Gestão de assinaturas
- `use-subscription-plans.ts` - Planos de assinatura

## 🎨 **REFERÊNCIA VISUAL (APP MÓVEL)**

### **Estrutura do Dashboard:**
1. **Header**: "Olá, seller!" + descrição
2. **Saldo a Receber**: Card com valor pendente
3. **Pedidos Recentes**: Lista dos últimos pedidos
4. **Mais Ações**: Grid com 5 botões de ação
5. **Navegação Inferior**: 5 tabs principais

### **Áreas de Funcionalidade:**
- **Dashboard** (Home)
- **Produtos** (Cadastro/Gestão)
- **Planos** (Assinatura/Pagamento)
- **Guia** (Ajuda/Documentação)
- **Analytics** (Métricas)

## 📋 **FASES DE DESENVOLVIMENTO**

### **FASE 1: DASHBOARD BÁSICO (CRU)**
**Objetivo**: Criar a estrutura visual e funcionalidades essenciais

#### **1.1 Estrutura Base**
- [ ] Criar `src/pages/SellerDashboard.tsx`
- [ ] Implementar layout responsivo
- [ ] Configurar roteamento (`/seller-dashboard`)
- [ ] Proteger rota (apenas vendedores autenticados)

#### **1.2 Componentes Principais**
- [ ] `BalanceCard` - Saldo a receber
- [ ] `RecentOrdersList` - Lista de pedidos recentes
- [ ] `OrderCard` - Card individual de pedido
- [ ] `ActionButtonsGrid` - Grid de ações rápidas
- [ ] `SellerNavbar` - Navegação inferior

#### **1.3 Integração de Dados**
- [ ] Refatorar `use-seller-dashboard.ts` para usar `seller_profiles.id`
- [ ] Implementar busca de saldo pendente
- [ ] Implementar lista de pedidos recentes
- [ ] Implementar estatísticas básicas

#### **1.4 Navegação**
- [ ] Configurar rotas para cada seção
- [ ] Implementar navegação entre seções
- [ ] Adicionar estados ativos na navegação

### **FASE 2: CADASTRO DE PRODUTOS**
**Objetivo**: Sistema completo de gestão de produtos

#### **2.1 Formulário de Produto**
- [ ] Criar `src/pages/ProductManagement.tsx`
- [ ] Implementar formulário multi-etapas
- [ ] Campos: nome, descrição, preço, categorias, imagens
- [ ] Validação com `src/utils/validation.ts`

#### **2.2 Upload de Imagens**
- [ ] Integrar com Supabase Storage
- [ ] Implementar compressão de imagens
- [ ] Múltiplas imagens por produto
- [ ] Imagem de capa

#### **2.3 Gestão de Produtos**
- [ ] Lista de produtos existentes
- [ ] Edição de produtos
- [ ] Ativação/desativação
- [ ] Controle de estoque

### **FASE 3: ANALYTICS (FREE E PRO)**
**Objetivo**: Sistema de métricas e insights

#### **3.1 Analytics Free**
- [ ] Criar `src/pages/AnalyticsFree.tsx`
- [ ] Métricas básicas: vendas, receita, pedidos
- [ ] Gráficos simples
- [ ] Filtros de período (7, 30, 60 dias)

#### **3.2 Analytics Pro**
- [ ] Criar `src/pages/AnalyticsPro.tsx`
- [ ] Refatorar `use-seller-analytics-pro.ts`
- [ ] Métricas avançadas: funil de vendas, top produtos
- [ ] Gráficos complexos
- [ ] Insights personalizados

#### **3.3 Diferenciação de Planos**
- [ ] Verificar plano do vendedor
- [ ] Mostrar/ocultar funcionalidades baseado no plano
- [ ] Upsell para plano Pro

### **FASE 4: CONFIGURAÇÕES DA LOJA**
**Objetivo**: Gestão completa das informações da loja

#### **4.1 Informações Básicas**
- [ ] Nome da loja, descrição, logo
- [ ] Informações de contato
- [ ] Redes sociais
- [ ] Políticas da loja

#### **4.2 Endereço e Entrega**
- [ ] Endereço da loja
- [ ] Configurações de entrega
- [ ] Prazos de produção
- [ ] Áreas de atendimento

#### **4.3 Configurações Avançadas**
- [ ] Horários de funcionamento
- [ ] Disponibilidade para pedidos
- [ ] Configurações de notificação

### **FASE 5: PAGAMENTO DE SUBSCRIPTION**
**Objetivo**: Sistema completo de assinaturas

#### **5.1 Visualização do Plano**
- [ ] Plano atual
- [ ] Data de renovação
- [ ] Status da assinatura
- [ ] Histórico de pagamentos

#### **5.2 Gestão de Assinatura**
- [ ] Upgrade/Downgrade
- [ ] Cancelamento
- [ ] Renovação automática
- [ ] Métodos de pagamento

#### **5.3 Integração com Gateway**
- [ ] Configurar gateway de pagamento
- [ ] Webhooks de confirmação
- [ ] Tratamento de erros
- [ ] Recuperação de falhas

## 🚀 **PRÓXIMOS PASSOS IMEDIATOS**

### **1. Análise Detalhada dos Hooks**
- [ ] Ler `use-seller-analytics.ts` completo
- [ ] Analisar `use-subscription-management.ts`
- [ ] Verificar `use-subscription-plans.ts`
- [ ] Identificar dependências entre hooks

### **2. Mapeamento do Banco de Dados**
- [ ] Listar todas as tabelas relevantes
- [ ] Mapear relacionamentos
- [ ] Verificar políticas RLS
- [ ] Identificar campos obrigatórios

### **3. Estrutura de Arquivos**
- [ ] Criar estrutura de pastas
- [ ] Definir convenções de nomenclatura
- [ ] Configurar imports/exports
- [ ] Documentar arquitetura

### **4. Prototipagem Visual**
- [ ] Criar mockups das telas
- [ ] Definir sistema de design
- [ ] Escolher biblioteca de componentes
- [ ] Configurar tema e cores

## 📝 **NOTAS IMPORTANTES**

### **Observações:**
1. **IDs diferentes funcionam**: `user.id` e `seller_profiles.id` são compatíveis
2. **Analytics Pro**: Hook complexo, mas funcional
3. **Dependências**: Hooks existentes são independentes

### **Estratégia:**
1. **Usar hooks existentes** como estão
2. **Implementar dashboard básico** primeiro
3. **Expandir funcionalidades** gradualmente

## 🎯 **CRITÉRIOS DE SUCESSO**

### **Fase 1 (Dashboard Básico):**
- ✅ Dashboard carrega sem erros
- ✅ Dados reais são exibidos
- ✅ Navegação funciona
- ✅ Responsivo em mobile

### **Fase 2 (Produtos):**
- ✅ Cadastro de produto funciona
- ✅ Upload de imagens funciona
- ✅ Lista de produtos funciona
- ✅ Edição de produtos funciona

### **Fase 3 (Analytics):**
- ✅ Métricas básicas funcionam
- ✅ Gráficos são exibidos
- ✅ Filtros de período funcionam
- ✅ Diferenciação de planos funciona

### **Fase 4 (Configurações):**
- ✅ Edição de perfil funciona
- ✅ Upload de logo funciona
- ✅ Configurações são salvas
- ✅ Validações funcionam

### **Fase 5 (Pagamento):**
- ✅ Plano atual é exibido
- ✅ Upgrade/Downgrade funciona
- ✅ Pagamentos são processados
- ✅ Webhooks funcionam

---

**Status**: 📋 Planejamento Inicial
**Última Atualização**: 11/10/2025
**Próxima Revisão**: Após análise dos hooks restantes
