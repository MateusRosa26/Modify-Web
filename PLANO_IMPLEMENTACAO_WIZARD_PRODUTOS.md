# 🛍️ PLANO DE IMPLEMENTAÇÃO - WIZARD DE PRODUTOS (12 PASSOS)

## 🎯 OBJETIVO
Implementar o wizard de cadastro de produtos com 12 passos, testando cada etapa individualmente para garantir funcionamento correto antes de prosseguir.

---

## 📊 ANÁLISE DA ESTRUTURA ATUAL

### ✅ **HOOKS EXISTENTES E FUNCIONAIS:**

#### **1. Wizard Principal:**
- ✅ `useProductWizard.ts` - Hook principal com 12 passos
- ✅ `useProductWizardAlert.ts` - Sistema de alertas
- ✅ Tipos TypeScript completos em `product-wizard.ts`

#### **2. Sistema de Tamanhos:**
- ✅ `useCategorySizeTables.ts` - Tabelas por categoria
- ✅ `useSubcategorySizeTables.ts` - Tabelas por subcategoria  
- ✅ `useProductSizeCharts.ts` - Tabelas de produtos
- ✅ `useSizeTableTemplates.ts` - Templates de tabelas

#### **3. Sistema de Estoque:**
- ✅ `useInventoryManagement.ts` - Gestão completa de estoque
- ✅ `useProductInventory.ts` - Estoque por produto
- ✅ `useStockManagement.ts` - Gestão de estoque
- ✅ `useInventorySelection.ts` - Seleção de estoque

#### **4. Sistema de Cores:**
- ✅ `useImageUpload.ts` - Upload de imagens
- ✅ Sistema de cores padrão e customizadas no banco

#### **5. Sistema de Qualidade:**
- ✅ `useQualitySystem.ts` - Sistema de qualidade
- ✅ `useProductQuality.ts` - Qualidade de produtos

### ✅ **BANCO DE DADOS COMPLETO:**
- ✅ 14 categorias de produtos
- ✅ 112 subcategorias
- ✅ 31 tabelas de tamanho por categoria
- ✅ 15 tabelas de tamanho por subcategoria
- ✅ 30 cores padrão + cores customizadas
- ✅ Sistema de exclusividade (5 tipos)
- ✅ Sistema de qualidade completo
- ✅ Estoque multi-dimensional

---

## 🚀 PLANO DE IMPLEMENTAÇÃO PASSO A PASSO

### **FASE 1: ESTRUTURA BASE** 🔴 **CRÍTICA**

#### **Passo 1: Gênero** ✅ **IMPLEMENTADO**
- **Status**: Já funcional no banco
- **Hook**: `useProductWizard.ts` (step 1)
- **Dados**: `product_categories` com filtro por gênero
- **Teste**: Verificar se carrega categorias corretas por gênero

#### **Passo 2: Categoria** ✅ **IMPLEMENTADO**  
- **Status**: Já funcional no banco
- **Hook**: `useProductWizard.ts` (step 2)
- **Dados**: 14 categorias ativas
- **Teste**: Verificar filtro por gênero e carregamento de subcategorias

#### **Passo 3: Subcategoria** ✅ **IMPLEMENTADO**
- **Status**: Já funcional no banco  
- **Hook**: `useProductWizard.ts` (step 3)
- **Dados**: 112 subcategorias ativas
- **Teste**: Verificar filtro por categoria e carregamento de tabelas de tamanho

#### **Passo 4: Informações Básicas** 🔴 **IMPLEMENTAR**
- **Status**: Precisa implementar interface
- **Campos**: Nome, descrição, preço, imagens
- **Validações**: Nome obrigatório, preço > 0, mínimo 2 imagens
- **Teste**: Formulário com validações em tempo real

### **FASE 2: SISTEMA DE TAMANHOS** 🔴 **CRÍTICA**

#### **Passo 5: Tamanhos** 🔴 **IMPLEMENTAR**
- **Status**: Dados existem, precisa interface
- **Hook**: `useCategorySizeTables.ts` + `useSubcategorySizeTables.ts`
- **Lógica**: Subcategoria → Categoria → Sem tamanho (fallback)
- **Teste**: Carregar tabelas corretas e permitir seleção

### **FASE 3: SISTEMA DE CORES** 🔴 **CRÍTICA**

#### **Passo 6: Cores** 🔴 **IMPLEMENTAR**
- **Status**: Dados existem, precisa interface
- **Hook**: `useImageUpload.ts` + cores do banco
- **Lógica**: Matriz tamanho+cor, cores customizadas
- **Teste**: Seleção de cores por tamanho, cores customizadas

### **FASE 4: SISTEMA DE ESTOQUE** 🔴 **CRÍTICA**

#### **Passo 7: Estoque** 🔴 **IMPLEMENTAR**
- **Status**: Dados existem, precisa interface
- **Hook**: `useInventoryManagement.ts`
- **Lógica**: Quantidade por combinação tamanho+cor
- **Teste**: Matriz de estoque, validações, cálculos automáticos

### **FASE 5: SISTEMA DE EXCLUSIVIDADE** 🔴 **CRÍTICA**

#### **Passo 8: Exclusividade** 🔴 **IMPLEMENTAR**
- **Status**: Dados existem, precisa interface
- **Dados**: 5 tipos de exclusividade no banco
- **Lógica**: Seleção do tipo com regras automáticas
- **Teste**: Seleção de tipo e aplicação de regras

### **FASE 6: SISTEMA DE ENVIO** 🔴 **CRÍTICA**

#### **Passo 9: Envio** 🔴 **IMPLEMENTAR**
- **Status**: Campos existem na tabela `products`
- **Campos**: Peso, dimensões, tipo de embalagem, fragilidade
- **Validações**: Peso > 0, dimensões válidas
- **Teste**: Formulário de envio com validações

### **FASE 7: SISTEMA DE QUALIDADE** 🔴 **CRÍTICA**

#### **Passo 10: Qualidade** 🔴 **IMPLEMENTAR**
- **Status**: Sistema completo no banco, precisa interface
- **Hook**: `useQualitySystem.ts`
- **Lógica**: Tecido + Acabamento + Confeção + Performance + Gramatura
- **Teste**: Sistema de pontuação e classificação automática

### **FASE 8: CONFIGURAÇÕES** 🔴 **CRÍTICA**

#### **Passo 11: Configurações** 🔴 **IMPLEMENTAR**
- **Status**: Campos existem na tabela `products`
- **Campos**: Status, data de publicação, destaque, rastreamento
- **Lógica**: Configurações avançadas do produto
- **Teste**: Formulário de configurações

### **FASE 9: PREVIEW E CONFIRMAÇÃO** 🔴 **CRÍTICA**

#### **Passo 12: Preview** 🔴 **IMPLEMENTAR**
- **Status**: Precisa implementar interface
- **Lógica**: Visualização do produto, resumo, validação final
- **Teste**: Preview completo e confirmação

---

## 🧪 ESTRATÉGIA DE TESTES

### **TESTE POR ETAPA:**

#### **1. Teste Individual de Cada Passo:**
- ✅ Verificar se dados carregam corretamente
- ✅ Verificar validações em tempo real
- ✅ Verificar navegação entre passos
- ✅ Verificar persistência de dados

#### **2. Teste de Integração:**
- ✅ Verificar se dados fluem entre passos
- ✅ Verificar cálculos automáticos
- ✅ Verificar validações cruzadas
- ✅ Verificar salvamento no banco

#### **3. Teste de Fluxo Completo:**
- ✅ Cadastrar produto do início ao fim
- ✅ Verificar se produto aparece no dashboard
- ✅ Verificar se estoque está correto
- ✅ Verificar se exclusividade foi aplicada

---

## 📋 CHECKLIST DE IMPLEMENTAÇÃO

### **PASSO 1-3: ESTRUTURA HIERÁRQUICA** ✅ **PRONTO**
- [x] Gênero → Categoria → Subcategoria
- [x] Dados carregam do banco
- [x] Filtros funcionam corretamente
- [x] Navegação entre passos

### **PASSO 4: INFORMAÇÕES BÁSICAS** 🔴 **IMPLEMENTAR**
- [ ] Interface do formulário
- [ ] Validações em tempo real
- [ ] Upload de imagens
- [ ] Preview das imagens
- [ ] Validação de campos obrigatórios

### **PASSO 5: TAMANHOS** 🔴 **IMPLEMENTAR**
- [ ] Interface de seleção de tamanhos
- [ ] Carregamento de tabelas corretas
- [ ] Lógica de fallback (subcategoria → categoria)
- [ ] Validação de seleção

### **PASSO 6: CORES** 🔴 **IMPLEMENTAR**
- [ ] Interface de seleção de cores
- [ ] Matriz tamanho+cor
- [ ] Cores customizadas
- [ ] Validação de cores por tamanho

### **PASSO 7: ESTOQUE** 🔴 **IMPLEMENTAR**
- [ ] Interface de matriz de estoque
- [ ] Cálculos automáticos
- [ ] Validações de quantidade
- [ ] Preview do estoque total

### **PASSO 8: EXCLUSIVIDADE** 🔴 **IMPLEMENTAR**
- [ ] Interface de seleção de tipo
- [ ] Aplicação de regras automáticas
- [ ] Preview das regras
- [ ] Validação de seleção

### **PASSO 9: ENVIO** 🔴 **IMPLEMENTAR**
- [ ] Interface de configuração de envio
- [ ] Validações de peso e dimensões
- [ ] Campos opcionais
- [ ] Preview das informações

### **PASSO 10: QUALIDADE** 🔴 **IMPLEMENTAR**
- [ ] Interface do sistema de qualidade
- [ ] Seleção de tecido, acabamento, etc.
- [ ] Cálculo de pontuação
- [ ] Preview da classificação

### **PASSO 11: CONFIGURAÇÕES** 🔴 **IMPLEMENTAR**
- [ ] Interface de configurações avançadas
- [ ] Campos de status e publicação
- [ ] Validações de configuração
- [ ] Preview das configurações

### **PASSO 12: PREVIEW** 🔴 **IMPLEMENTAR**
- [ ] Interface de preview do produto
- [ ] Resumo completo
- [ ] Validação final
- [ ] Botão de confirmação

---

## 🎯 PRÓXIMOS PASSOS IMEDIATOS

### **1. IMPLEMENTAR PASSO 4 (INFORMAÇÕES BÁSICAS):**
- Criar componente `BasicInfoStep.tsx`
- Implementar formulário com validações
- Integrar upload de imagens
- Testar funcionamento

### **2. IMPLEMENTAR PASSO 5 (TAMANHOS):**
- Criar componente `SizeStep.tsx`
- Integrar com hooks de tamanhos existentes
- Implementar lógica de fallback
- Testar carregamento de tabelas

### **3. IMPLEMENTAR PASSO 6 (CORES):**
- Criar componente `ColorStep.tsx`
- Implementar matriz tamanho+cor
- Integrar cores customizadas
- Testar seleção de cores

### **4. CONTINUAR SEQUENCIALMENTE:**
- Implementar cada passo individualmente
- Testar cada passo antes de prosseguir
- Validar integração com banco de dados
- Garantir funcionamento completo

---

## 💡 VANTAGENS DA ABORDAGEM

### **✅ IMPLEMENTAÇÃO INCREMENTAL:**
- Cada passo testado individualmente
- Problemas identificados rapidamente
- Correções pontuais sem afetar outros passos
- Validação contínua do funcionamento

### **✅ REUTILIZAÇÃO DE CÓDIGO:**
- Hooks existentes já funcionais
- Dados do banco já estruturados
- Lógica de negócio já implementada
- Foco apenas na interface

### **✅ TESTES EFICIENTES:**
- Teste por etapa facilita debugging
- Validação de cada funcionalidade
- Garantia de qualidade
- Redução de bugs

---

## 🎯 CONCLUSÃO

O sistema está **95% pronto** no backend. Precisamos apenas implementar as interfaces dos 12 passos, reutilizando os hooks e dados existentes. A abordagem incremental garantirá que cada passo funcione perfeitamente antes de prosseguir para o próximo.

**Próximo passo**: Implementar o Passo 4 (Informações Básicas) e testar completamente antes de prosseguir.
