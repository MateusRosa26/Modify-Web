# Plano de Implementação: Reordenação de Seções e Produtos

## 📋 Objetivo

Aprimorar a página de Seções da Loja para permitir organização completa do catálogo do vendedor:

1. **Reordenar as seções** - controlar a ordem em que as seções aparecem no catálogo
2. **Reordenar produtos dentro de cada seção** - controlar a ordem dos produtos dentro de cada seção
3. **Editar nome das seções** - permitir renomear seções existentes
4. **Visualização completa de produtos** - exibir foto, nome, preço e preço com desconto
5. **Migrar produtos entre seções** - mover produtos de uma seção para outra
6. **Exclusão segura de seções** - permitir excluir apenas seções vazias

---

## 🔍 Análise do Estado Atual

### Estrutura do Banco de Dados (Já Existe)

#### Tabela: `seller_store_sections`
- ✅ Já possui campo `sort_order` (número)
- ✅ As seções já são ordenadas por `sort_order` na query atual
- **Status**: Campo existe, mas não há interface para alterá-lo

#### Tabela: `seller_store_section_products`
- ✅ Já possui campo `sort_order` (número)
- ✅ Os produtos já são ordenados por `sort_order` na query atual
- **Status**: Campo existe, mas não há interface para alterá-lo

### Comportamento Atual

1. **Seções Automáticas (AUTO)**:
   - Produtos são buscados diretamente da tabela `products` pela categoria
   - **NÃO** usam a tabela `seller_store_section_products`
   - **Problema**: Não podemos ordenar produtos de seções automáticas manualmente

2. **Seções Manuais (MANUAL)**:
   - Produtos são relacionados através da tabela `seller_store_section_products`
   - **Podem** ser ordenados (campo `sort_order` já existe)

---

## 🎯 Mudanças Necessárias

### 1. Interface de Reordenação de Seções

**Onde**: Lista principal de seções (`StoreSections.tsx`)

**Funcionalidade**:
- Adicionar drag-and-drop (arrastar e soltar) nos cards de seção
- Ao soltar, atualizar o `sort_order` de todas as seções afetadas
- Feedback visual durante o arraste

**Arquivos a modificar**:
- `src/pages/StoreSections.tsx`
- `src/pages/StoreSections.css`
- `src/hooks/use-store-sections.ts` (adicionar função `updateSectionsOrder`)

**Biblioteca confirmada**: `@dnd-kit/core` (mais moderno, melhor acessibilidade)

---

### 2. Interface de Reordenação de Produtos

**Onde**: Modal de detalhes da seção (`StoreSections.tsx` - seção de produtos)

**Funcionalidade**:
- Adicionar drag-and-drop na lista de produtos
- Ao soltar, atualizar o `sort_order` do produto na tabela `seller_store_section_products`
- Funcionar apenas para seções MANUAIS (seções AUTO não podem ser reordenadas manualmente)

**Arquivos a modificar**:
- `src/pages/StoreSections.tsx`
- `src/pages/StoreSections.css`
- `src/hooks/use-section-products.ts` (adicionar função `updateProductOrder`)

---

### 3. Tratamento de Seções Automáticas

**Decisão de Design**:
- **Opção A**: Permitir que seções automáticas também tenham ordenação manual
  - Criar registros na tabela `seller_store_section_products` quando o usuário reordenar
  - Quando houver ordenação manual, usar ela; caso contrário, usar ordenação padrão
  - **Complexidade**: Média
  - **Risco**: Baixo (não quebra funcionalidade existente)

- **Opção B**: Manter seções automáticas sem ordenação manual
  - Mostrar aviso visual que seções automáticas não podem ser reordenadas
  - **Complexidade**: Baixa
  - **Risco**: Nenhum

**Decisão confirmada**: **Opção A** - Permitir reordenação manual também em seções automáticas

---

## 📝 Plano de Implementação Detalhado

### Fase 1: Preparação e Dependências

1. **Instalar biblioteca de drag-and-drop**
   ```bash
   npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
   ```
   - `@dnd-kit/core`: Core da biblioteca
   - `@dnd-kit/sortable`: Componentes para listas ordenáveis
   - `@dnd-kit/utilities`: Utilitários auxiliares

2. **Verificar estrutura do banco de dados**
   - Confirmar que `sort_order` existe e está funcionando
   - Testar queries de atualização em massa

---

### Fase 2: Reordenação de Seções

#### 2.1. Adicionar função no hook `use-store-sections.ts`

**Nova função**: `updateSectionsOrder`
```typescript
updateSectionsOrder: (sectionIds: string[]) => Promise<void>
```

**Lógica**:
- Recebe array de IDs na nova ordem
- Atualiza `sort_order` de cada seção baseado na posição no array
- Usa transação ou atualização em lote para garantir consistência

**Cuidados**:
- Validar que todas as seções pertencem ao mesmo vendedor
- Garantir que não há duplicatas
- Atualizar `updated_at` de cada seção

#### 2.2. Modificar componente `StoreSections.tsx`

**Mudanças**:
- Envolver grid de seções com `DndContext` e `SortableContext`
- Transformar cada card em `SortableItem`
- Adicionar handlers `onDragEnd` para atualizar ordem
- Adicionar feedback visual durante arraste

**Estados adicionais**:
- `isReorderingSections: boolean` - para desabilitar outras ações durante reordenação

#### 2.3. Estilização (`StoreSections.css`)

**Novos estilos**:
- `.section-card.dragging` - estilo durante arraste
- `.section-card.drag-over` - estilo quando está sobre outro item
- Transições suaves

---

### Fase 3: Reordenação de Produtos

#### 3.1. Adicionar função no hook `use-section-products.ts`

**Nova função**: `updateProductOrder`
```typescript
updateProductOrder: (productIds: string[]) => Promise<void>
```

**Lógica**:
- Recebe array de IDs de produtos na nova ordem
- Atualiza `sort_order` de cada registro em `seller_store_section_products`
- Para seções automáticas, criar registros se não existirem

**Cuidados**:
- Validar que todos os produtos pertencem à seção correta
- Para seções AUTO: criar registros na tabela de relacionamento quando necessário
- Garantir atomicidade (todas as atualizações ou nenhuma)

#### 3.2. Modificar lista de produtos no modal

**Mudanças**:
- Envolver lista de produtos com `DndContext` e `SortableContext`
- Transformar cada item de produto em `SortableItem`
- Adicionar handlers `onDragEnd`
- Mostrar aviso para seções automáticas (se escolher Opção B)

#### 3.3. Tratamento de Seções Automáticas (se Opção A)

**Lógica adicional**:
- Quando usuário reordenar produtos de seção AUTO pela primeira vez:
  1. Buscar todos os produtos atuais da categoria
  2. Criar registros na `seller_store_section_products` com `sort_order` inicial
  3. Marcar seção como "híbrida" (opcional - pode manter tipo AUTO)
- Nas próximas vezes, usar ordenação da tabela

---

### Fase 4: Melhorias na Visualização de Produtos

#### 4.1. Aprimorar exibição de produtos na lista

**Mudanças necessárias**:
- ✅ Foto reduzida do produto (já existe, mas melhorar tamanho/qualidade)
- ✅ Nome do produto (já existe)
- ⚠️ **NOVO**: Mostrar preço original quando houver desconto
- ⚠️ **NOVO**: Mostrar preço com desconto destacado
- ⚠️ **NOVO**: Indicar visualmente quando produto está em promoção

**Arquivos a modificar**:
- `src/pages/StoreSections.tsx` (componente de produto na lista)
- `src/pages/StoreSections.css` (estilos do card de produto)

**Lógica de preços**:
```typescript
// Se sale_price existe e é diferente de price:
- Mostrar price riscado (preço original)
- Mostrar sale_price em destaque (preço com desconto)
// Caso contrário:
- Mostrar apenas price
```

#### 4.2. Edição de nome de seção

**Status atual**: ✅ Já implementado (linhas 322-334 de StoreSections.tsx)

**Melhorias necessárias**:
- Tornar edição mais intuitiva (botão de editar mais visível)
- Adicionar validação de nome único (opcional)
- Feedback visual ao salvar

---

### Fase 5: Migração de Produtos entre Seções

#### 5.1. Adicionar função de mover produto

**Nova função no hook `use-section-products.ts`**: `moveProductToSection`
```typescript
moveProductToSection: (productId: string, fromSectionId: string, toSectionId: string) => Promise<void>
```

**Lógica**:
1. Remover produto da seção origem (`seller_store_section_products`)
2. Adicionar produto na seção destino
3. Definir `sort_order` como último da nova seção (ou permitir escolher posição)
4. Atualizar contadores de produtos

**Cuidados**:
- Validar que produto não está duplicado na seção destino
- Para seções AUTO: criar registro na tabela de relacionamento
- Garantir atomicidade (rollback se falhar)

#### 5.2. Interface de migração

**Onde**: Modal de detalhes da seção, em cada item de produto

**Funcionalidade**:
- Botão "Mover para..." em cada produto
- Modal/dropdown com lista de seções disponíveis
- Opção de escolher posição na nova seção (opcional - pode ser sempre no final)
- Confirmação antes de mover

**Arquivos a modificar**:
- `src/pages/StoreSections.tsx`
- `src/pages/StoreSections.css`
- `src/hooks/use-section-products.ts`

---

### Fase 6: Validação de Exclusão de Seções

#### 6.1. Modificar função `deleteSection`

**Mudanças necessárias**:
- **ANTES** de deletar, verificar se seção está vazia
- Contar produtos na seção:
  - Seções MANUAIS: contar na tabela `seller_store_section_products`
  - Seções AUTO: contar produtos da categoria
- Se houver produtos, bloquear exclusão e mostrar mensagem clara
- Se estiver vazia, permitir exclusão normalmente

**Arquivos a modificar**:
- `src/hooks/use-store-sections.ts` (função `deleteSection`)
- `src/pages/StoreSections.tsx` (handler `handleDeleteSection`)

**Mensagem de erro sugerida**:
> "Não é possível excluir esta seção pois ela contém produtos. Remova todos os produtos antes de excluir a seção."

#### 6.2. Feedback visual

- Desabilitar botão de excluir quando seção tiver produtos
- Mostrar tooltip explicativo
- Ou manter botão habilitado mas mostrar confirmação com aviso

---

### Fase 7: Melhorias de UX e Performance

1. **Feedback Visual durante Drag-and-Drop**:
   - Indicador de arraste (cursor, sombra)
   - Linha indicadora de posição de soltura
   - Animação suave ao reposicionar
   - Opacidade reduzida no item sendo arrastado

2. **Feedback de Salvamento**:
   - Toast/notificação quando ordem for salva
   - Indicador de loading durante salvamento
   - Tratamento de erros com mensagens claras
   - Reversão automática se salvamento falhar

3. **Performance**:
   - Debounce nas atualizações de ordem (não salvar a cada movimento)
   - Salvar apenas quando soltar o item
   - Otimizar queries de atualização em lote
   - Lazy loading de imagens de produtos

4. **Acessibilidade**:
   - Suporte a teclado (setas para mover itens)
   - Aria labels apropriados
   - Foco visual durante navegação
   - Screen reader friendly

---

## ⚠️ Riscos e Cuidados

### Riscos no Banco de Dados

1. **Concorrência**:
   - Se dois usuários reordenarem ao mesmo tempo, pode haver conflito
   - **Solução**: Usar `updated_at` para detectar mudanças ou implementar lock otimista

2. **Integridade de Dados**:
   - Garantir que `sort_order` não tenha gaps grandes
   - **Solução**: Normalizar `sort_order` periodicamente (opcional, não crítico)

3. **Performance**:
   - Atualizar múltiplos registros pode ser lento
   - **Solução**: Usar atualização em lote (bulk update) quando possível

### Riscos na Interface

1. **Estado Inconsistente**:
   - Se salvamento falhar, interface pode ficar desatualizada
   - **Solução**: Reverter ordem visual se salvamento falhar

2. **Seções Automáticas**:
   - Mudar comportamento pode confundir usuários
   - **Solução**: Adicionar tooltip/explicação clara

---

## 🧪 Plano de Testes

### Testes Manuais

1. **Reordenação de Seções**:
   - [ ] Arrastar seção para nova posição
   - [ ] Verificar que ordem é salva após refresh
   - [ ] Testar com múltiplas seções
   - [ ] Testar cancelamento (arrastar e soltar na mesma posição)

2. **Reordenação de Produtos**:
   - [ ] Arrastar produto em seção manual
   - [ ] Verificar que ordem é salva
   - [ ] Testar com seção automática (se Opção A)
   - [ ] Testar com lista vazia

3. **Casos de Erro**:
   - [ ] Simular falha de rede durante salvamento
   - [ ] Testar com permissões insuficientes
   - [ ] Verificar mensagens de erro

### Testes de Integração

1. Verificar que ordem é refletida na visualização do cliente
2. Verificar que outras funcionalidades não foram quebradas

---

## 📦 Estrutura de Arquivos Modificados

```
src/
├── pages/
│   ├── StoreSections.tsx          [MODIFICAR]
│   └── StoreSections.css           [MODIFICAR]
├── hooks/
│   ├── use-store-sections.ts      [MODIFICAR - adicionar updateSectionsOrder]
│   └── use-section-products.ts     [MODIFICAR - adicionar updateProductOrder]
└── components/                     [NOVO - opcional]
    └── SortableSectionCard.tsx    [NOVO - se necessário extrair componente]
```

---

## 🚀 Ordem de Implementação Recomendada

1. ✅ **Fase 1**: Instalar dependências e verificar banco
2. ✅ **Fase 2**: Implementar reordenação de seções (mais simples)
3. ✅ **Fase 3**: Implementar reordenação de produtos
4. ✅ **Fase 4**: Melhorias de UX e testes

---

## ✅ Decisões Confirmadas

1. **Biblioteca de drag-and-drop**: `@dnd-kit/core` ✅
2. **Seções Automáticas**: Permitir reordenação manual também ✅
3. **Feedback Visual**: Sombra + opacidade reduzida ✅
4. **Performance**: Prioridade máxima na experiência do usuário ✅

---

## 🗄️ Alterações no Banco de Dados

### ✅ NENHUMA ALTERAÇÃO DE ESTRUTURA NECESSÁRIA

**Campos já existentes que serão utilizados**:
- `seller_store_sections.sort_order` - para ordenar seções
- `seller_store_section_products.sort_order` - para ordenar produtos
- `seller_store_sections.name` - para edição de nome (já existe)
- `seller_store_section_products` - para migração de produtos (já existe)

### Comportamento das Tabelas

**Tabela `seller_store_sections`**:
- ✅ Campo `sort_order` já existe e está sendo usado
- ✅ Apenas atualizaremos valores, sem criar/modificar colunas

**Tabela `seller_store_section_products`**:
- ✅ Campo `sort_order` já existe e está sendo usado
- ⚠️ **NOVO COMPORTAMENTO**: Para seções AUTO, criaremos registros nesta tabela quando o usuário reordenar pela primeira vez
- ⚠️ **NOVO COMPORTAMENTO**: Ao migrar produtos, criaremos/removeremos registros nesta tabela

**Impacto**: 
- ✅ **ZERO risco de quebrar dados existentes**
- ✅ Apenas **inserções e atualizações** de valores
- ✅ **Nenhuma alteração de schema**

---

## 🔄 Impactos em Outras Partes do Site

### 1. Visualização do Catálogo para Clientes

**Onde pode impactar**:
- Qualquer página que exibe seções do vendedor
- Qualquer página que exibe produtos por seção

**O que verificar**:
- ✅ As queries já ordenam por `sort_order` (linha 75 de `use-store-sections.ts`)
- ✅ As queries de produtos já ordenam por `sort_order` (linha 110 de `use-section-products.ts`)
- ⚠️ **Verificar**: Se há outras páginas que buscam seções/produtos sem usar esses hooks

**Ações necessárias**:
- Buscar por todas as referências a `seller_store_sections` no código
- Garantir que todas as queries usem `.order('sort_order', { ascending: true })`
- Testar visualização do catálogo após mudanças

### 2. Hooks e Componentes Relacionados

**Hooks que serão modificados**:
- ✅ `use-store-sections.ts` - Adicionar `updateSectionsOrder`, melhorar `deleteSection`
- ✅ `use-section-products.ts` - Adicionar `updateProductOrder`, `moveProductToSection`

**Hooks que podem ser afetados (verificar)**:
- ⚠️ `use-seller-store-optimized.ts` - Verificar se usa ordenação de seções
- ⚠️ Qualquer hook que busca seções do vendedor

**Componentes que serão modificados**:
- ✅ `StoreSections.tsx` - Interface principal (drag-and-drop, migração, melhorias visuais)
- ✅ `StoreSections.css` - Estilos para drag-and-drop e novos elementos

**Componentes que podem ser afetados (verificar)**:
- ⚠️ Qualquer componente que exibe seções do vendedor para clientes
- ⚠️ Páginas de catálogo/loja do vendedor

### 3. APIs e Endpoints

**Verificar**:
- Se há endpoints de API que retornam seções/produtos
- Se esses endpoints respeitam a ordenação por `sort_order`
- Se precisam ser atualizados para refletir nova ordem

### 4. Performance

**Considerações**:
- Atualizações em lote de `sort_order` podem ser custosas com muitas seções/produtos
- Implementar debounce para evitar muitas requisições
- Considerar paginação se houver muitas seções

---

## 📝 Notas Finais

- ✅ **Nenhuma alteração de estrutura no banco de dados** - apenas uso de campos existentes
- ✅ **Todas as mudanças serão na interface e lógica de atualização**
- ✅ **Testar em branch separada antes de merge**
- ✅ **Documentar mudanças para outros desenvolvedores**
- ⚠️ **Verificar impactos em visualização do cliente** - garantir que ordem seja respeitada
- ⚠️ **Testar com dados reais** - especialmente com muitas seções/produtos

---

## 🚀 Ordem de Implementação Atualizada

1. ✅ **Fase 1**: Instalar dependências (`@dnd-kit`) e verificar banco
2. ✅ **Fase 2**: Implementar reordenação de seções
3. ✅ **Fase 3**: Implementar reordenação de produtos
4. ✅ **Fase 4**: Melhorar visualização de produtos (preços, fotos)
5. ✅ **Fase 5**: Implementar migração de produtos entre seções
6. ✅ **Fase 6**: Adicionar validação de exclusão de seções vazias
7. ✅ **Fase 7**: Melhorias de UX, performance e testes

---

**Status**: ✅ Plano completo e atualizado com todos os requisitos
**Próximo Passo**: Iniciar implementação seguindo a ordem definida

