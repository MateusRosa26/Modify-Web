# Componentes da Página "Tabelas de Tamanho"

## 📋 Visão Geral
Página localizada em: `src/pages/seller/size-tables/SizeTablesManagement.tsx`

Esta página permite ao vendedor gerenciar suas tabelas de tamanho para categorias e subcategorias de produtos.

---

## 🎨 Componentes Principais

### 1. **Header da Página** (`.page-header`)
- **Botão Voltar** (`.btn-back`)
  - Ícone: `FiArrowLeft`
  - Texto: "Voltar"
  - Navega para: `/area-do-vendedor`
  
- **Conteúdo Central** (`.header-content`)
  - Título: "Tabelas de Tamanho"
  - Subtítulo: "Gerencie suas tabelas de medidas para categorias e subcategorias"
  
- **Ações do Header** (`.header-actions`)
  - Botão "Nova Tabela" (`.btn-primary`)
    - Ícone: `FiPlus`
    - Ação: Abre modal de criação de tabela

---

### 2. **Seção de Estatísticas** (`.stats-section`)
Exibe 4 cards de estatísticas (`.stat-card`):

1. **Total de Tabelas**
   - Valor: `tables.length`
   - Label: "Total de Tabelas"

2. **Tabelas Ativas**
   - Valor: `tables.filter(t => t.is_active).length`
   - Label: "Tabelas Ativas"

3. **Tabelas de Categoria**
   - Valor: `tables.filter(t => t.table_type === 'category').length`
   - Label: "Tabelas de Categoria"

4. **Tabelas de Subcategoria**
   - Valor: `tables.filter(t => t.table_type === 'subcategory').length`
   - Label: "Tabelas de Subcategoria"

---

### 3. **Seção de Filtros** (`.filters-section`)
Contém um grid de filtros (`.filters-grid`) com os seguintes campos:

#### 3.1. **Campo de Busca** (`.filter-group`)
- Input de busca (`.search-input`)
  - Ícone de busca: `FiSearch`
  - Placeholder: "Nome, descrição, categoria..."
  - Busca em: nome, descrição, categoria, subcategoria

#### 3.2. **Filtro de Status** (`.filter-group`)
- Select (`.filter-select`)
  - Opções:
    - "Todos" (all)
    - "Ativas" (active)
    - "Inativas" (inactive)

#### 3.3. **Filtro de Gênero** (`.filter-group`)
- Select (`.filter-select`)
  - Opções:
    - "Todos" (all)
    - "Masculino" (MASCULINO)
    - "Feminino" (FEMININO)
    - "Unissex" (UNISEX)

#### 3.4. **Filtro de Categoria** (`.filter-group`)
- Select (`.filter-select`)
  - Opções: Lista de categorias que têm produtos
  - Ao mudar: Reseta o filtro de subcategoria

#### 3.5. **Filtro de Subcategoria** (`.filter-group`)
- Select (`.filter-select`)
  - Opções: Lista de subcategorias da categoria selecionada
  - Desabilitado quando nenhuma categoria está selecionada

---

### 4. **Seção de Lista de Tabelas** (`.tables-section`)

#### 4.1. **Estado Vazio** (`.empty-state`)
Exibido quando não há tabelas ou quando os filtros não retornam resultados:
- Mensagem condicional:
  - Se não há tabelas: "Você ainda não criou nenhuma tabela de tamanho."
  - Se há filtros aplicados: "Nenhuma tabela encontrada com os filtros aplicados."
- Botão "Criar Primeira Tabela" (apenas quando não há tabelas)

#### 4.2. **Grid de Cards** (`.tables-grid`)
Grid responsivo com cards de tabelas (`.table-card`):

**Estrutura do Card:**
- **Header do Card** (`.table-card-header`)
  - Título (`.table-card-header h3`)
    - Nome da tabela
    - Limitado a 2 linhas com ellipsis
  - **Ações do Card** (`.table-actions`)
    - Botão Editar (`.btn-icon`)
      - Ícone: `FiEdit2`
      - Ação: Abre modal de edição
    - Botão Deletar (`.btn-icon .btn-danger`)
      - Ícone: `FiTrash2`
      - Ação: Abre modal de confirmação de exclusão
      - Estado de loading durante exclusão

- **Informações da Tabela** (`.table-info`)
  - Linha de informação (`.info-row`)
    - Label (`.info-label`): "Tipo de tabela:"
    - Valor (`.info-value`): "Categoria" ou "Subcategoria"
  - Linha de informação (`.info-row`)
    - Label: "Categoria:"
    - Valor: Nome da categoria
  - Linha de informação (`.info-row`) - Condicional
    - Label: "Subcategoria:"
    - Valor: Nome da subcategoria (apenas se existir)
  - Linha de informação (`.info-row`)
    - Label: "Tamanhos:"
    - Valor: Quantidade de tamanhos

- **Preview dos Tamanhos** (`.table-sizes-preview`) - Condicional
  - Header (`.sizes-preview-header`)
    - Texto: "Tamanhos:"
    - Contador (`.sizes-count`): Quantidade total
  - Lista de Tamanhos (`.sizes-list`)
    - Tags de tamanho (`.size-tag`): Primeiros 5 tamanhos
    - Tag "Mais" (`.size-tag-more`): "+X" para tamanhos restantes (se houver mais de 5)

**Estados do Card:**
- Classe `.inactive`: Aplicada quando `!table.is_active`
  - Reduz opacidade e muda cor da borda

---

### 5. **Modais**

#### 5.1. **Modal de Criação/Edição** (`CreateSizeTableModal`)
- Componente externo: `@components/product-wizard/CreateSizeTableModal`
- Props:
  - `isOpen`: Controla visibilidade
  - `onClose`: Callback ao fechar
  - `onTableCreated`: Callback após criação/edição
  - `sellerId`: ID do vendedor
  - `categoryId`: ID da categoria (para pré-seleção)
  - `subcategoryId`: ID da subcategoria (para pré-seleção)
  - `gender`: Gênero padrão
  - `templateTable`: Dados da tabela sendo editada (se houver)
  - `editingTableId`: ID da tabela sendo editada
  - `editingTableType`: Tipo da tabela sendo editada

#### 5.2. **Modal de Confirmação de Exclusão** (`.modal-overlay`)
- Estrutura:
  - Overlay (`.modal-overlay`)
  - Conteúdo (`.modal-content`)
  - Header (`.modal-header`)
    - Título: "Confirmar Exclusão"
    - Botão Fechar (`.modal-close`): "×"
  - Body (`.modal-body`)
    - Mensagem: "Tem certeza que deseja deletar a tabela "{nome}"? Esta ação não pode ser desfeita."
  - Ações (`.modal-actions`)
    - Botão Cancelar (`.btn-outline`)
    - Botão Deletar (`.btn-danger`)
      - Texto dinâmico: "Deletando..." durante processo

#### 5.3. **Modal de Erro/Aviso** (`.modal-overlay .modal-warning`)
- Estrutura:
  - Overlay (`.modal-overlay`)
  - Conteúdo (`.modal-content .modal-warning`)
    - Borda esquerda laranja (4px solid #F59E0B)
  - Header (`.modal-header`)
    - Ícone: `FiAlertCircle` (cor laranja)
    - Título: "Aviso"
    - Botão Fechar (`.modal-close`): "×"
  - Body (`.modal-body`)
    - Mensagem de erro dinâmica
  - Ações (`.modal-actions`)
    - Botão "Entendi" (`.btn-primary`)

---

### 6. **Estados de Carregamento e Erro**

#### 6.1. **Estado de Carregamento** (`.loading-container`)
- Spinner (`.loading-spinner`)
- Mensagem: "Carregando tabelas de tamanho..."

#### 6.2. **Estado de Erro** (`.error-container`)
- Mensagem de erro
- Botão "Tentar novamente" (`.btn-primary`)

---

## 🔧 Hooks e Funcionalidades

### Hooks Utilizados:
- `useSellerSizeTables()`: Gerencia tabelas do vendedor
- `useQuery()`: Busca categorias e subcategorias com produtos
- `useNavigate()`: Navegação entre páginas
- `useState()`: Estados locais (filtros, modais, etc.)
- `useMemo()`: Filtragem otimizada das tabelas

### Funcionalidades:
- **Filtragem em tempo real**: Busca, status, gênero, categoria, subcategoria
- **Criação de tabelas**: Modal com formulário completo
- **Edição de tabelas**: Modal pré-preenchido com dados existentes
- **Exclusão de tabelas**: Modal de confirmação com validação
- **Validação de exclusão**: Verifica se tabela está em uso antes de deletar
- **Estatísticas dinâmicas**: Atualizadas automaticamente

---

## 📁 Arquivos Relacionados

- **Componente Principal**: `src/pages/seller/size-tables/SizeTablesManagement.tsx`
- **Estilos**: `src/pages/seller/size-tables/SizeTablesManagement.css`
- **Hook de Dados**: `src/hooks/size-tables/useSellerSizeTables.ts`
- **Modal de Criação**: `src/components/product-wizard/CreateSizeTableModal.tsx`

---

## 🎯 Fluxo de Interação

1. **Visualização**: Usuário vê lista de tabelas com filtros e estatísticas
2. **Criação**: Clica em "Nova Tabela" → Modal abre → Preenche dados → Salva
3. **Edição**: Clica no ícone de editar → Modal abre com dados → Modifica → Salva
4. **Exclusão**: Clica no ícone de deletar → Modal de confirmação → Confirma → Validação → Exclui ou mostra erro
5. **Filtragem**: Usuário aplica filtros → Lista atualiza em tempo real

---

## 🔍 Observações Importantes

- Categorias ocultas: "Infantil" e "Moda Pet" não aparecem nos filtros
- Subcategorias só aparecem quando uma categoria está selecionada
- Subcategoria "Outros" sempre aparece por último na lista
- Tabelas inativas têm visual diferenciado (opacidade reduzida)
- Preview de tamanhos mostra apenas os 5 primeiros + contador
- Validação de exclusão verifica se há produtos usando a tabela
