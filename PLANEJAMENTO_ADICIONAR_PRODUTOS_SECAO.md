# Planejamento: Botão para Adicionar Produtos em Seções

## 📋 Objetivo
Implementar um botão na seção que permite visualizar todos os produtos do vendedor e adicionar múltiplos produtos à seção através de seleção múltipla.

## 🎯 Requisitos Funcionais

### 1. Posicionamento do Botão
- **Localização**: À esquerda do botão de ocultar/mostrar seção (ícone de olho)
- **Ícone**: Usar ícone de adicionar (FiPlus ou similar)
- **Visibilidade**: Sempre visível no header da seção

### 2. Modal de Seleção de Produtos
- **Abertura**: Ao clicar no botão, abrir modal com listagem completa de produtos
- **Listagem**: Mostrar todos os produtos do vendedor (independente de status)
- **Filtros**: 
  - Busca por nome
  - Filtro por status (ACTIVE, DRAFT, etc.)
  - Filtro por categoria (opcional)
- **Paginação**: Implementar paginação ou scroll infinito para muitos produtos

### 3. Seleção Múltipla
- **Checkbox**: Cada produto deve ter um checkbox para seleção
- **Seleção em lote**: 
  - Botão "Selecionar todos" / "Desselecionar todos"
  - Selecionar produtos já na seção (mostrar como já selecionados/desabilitados)
- **Contador**: Mostrar quantos produtos estão selecionados
- **Visual**: Destacar produtos já adicionados à seção

### 4. Confirmação e Adição
- **Botão Confirmar**: Adicionar produtos selecionados à seção
- **Validação**: 
  - Verificar se pelo menos um produto foi selecionado
  - Verificar se produto já está na seção (permitir duplicatas? - SIM, conforme requisito)
- **Feedback**: Mostrar notificação de sucesso/erro
- **Atualização**: Atualizar lista de produtos da seção após adição

### 5. Regras de Negócio ✅ DEFINIDAS
- ✅ **Produtos podem aparecer em múltiplas seções** (conforme especificado)
- ✅ Produtos já na seção aparecem com checkbox marcado
- ✅ Permite desmarcar para remover da seção
- ✅ Ao remover produto da última seção: mostrar aviso e desativar automaticamente
- ✅ Badge informativo para produtos sem seção (apenas no modal de adicionar produtos)

## 🏗️ Arquitetura e Componentes

### Componentes a Criar/Modificar

#### 1. `AddProductsToSectionButton` (Novo)
- Botão no header da seção
- Props: `sectionId`, `onClick`
- Estilo: Similar aos outros botões de ação

#### 2. `AddProductsModal` (Novo ou Modificar existente)
- Modal full-screen ou grande
- Lista de produtos com checkboxes
- Barra de busca e filtros
- Botões de ação (Confirmar, Cancelar, Selecionar Todos)

#### 3. `ProductSelectionItem` (Novo)
- Item de produto na lista do modal
- Checkbox de seleção
- Informações do produto (imagem, nome, preço)
- Indicador visual se já está na seção

#### 4. Modificar `SectionWithProducts`
- Adicionar botão "Adicionar Produtos" no header
- Passar função de callback para abrir modal

#### 5. Modificar `useSectionProducts` hook
- Verificar se função `addProduct` já suporta múltiplos produtos
- Se não, criar função `addMultipleProducts`

### Estrutura de Dados

```typescript
interface ProductSelection {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  status: string;
  image?: string;
  isInSection: boolean; // Se já está na seção atual
  isSelected: boolean; // Se está selecionado no modal
}
```

## 🔄 Fluxo de Funcionamento

1. **Usuário clica no botão "Adicionar Produtos"**
   - Abre modal com listagem de produtos
   - Carrega produtos do vendedor (via hook ou query direta)

2. **Usuário navega e seleciona produtos**
   - Pode usar busca para filtrar
   - Marca checkboxes dos produtos desejados
   - Vê contador de selecionados

3. **Usuário confirma seleção**
   - Valida se há produtos selecionados
   - Chama função para adicionar produtos à seção
   - Mostra loading durante processo

4. **Produtos são adicionados**
   - Insere registros na tabela `seller_store_section_products`
   - Atualiza cache/queries
   - Fecha modal
   - Mostra notificação de sucesso
   - Lista de produtos da seção é atualizada

## 🎨 Design e UX

### Botão no Header
- Ícone: `FiPlus` ou ícone de lista
- Texto: "Adicionar Produtos" ou apenas ícone com tooltip
- Posição: Entre drag handle e botão de ocultar
- Estilo: Consistente com outros botões de ação

### Modal
- **Tamanho**: Grande (max-width: 900px) ou full-screen em mobile
- **Header**: 
  - Título: "Adicionar Produtos à Seção [Nome]"
  - Barra de busca
  - Botão fechar (X)
- **Body**:
  - Lista de produtos em grid ou lista
  - Cada item: Checkbox + Imagem + Nome + Preço
  - Scroll para muitos produtos
- **Footer**:
  - Contador: "X produtos selecionados"
  - Botão "Selecionar Todos" / "Desselecionar Todos"
  - Botão "Cancelar"
  - Botão "Adicionar X Produtos" (primário)

### Estados Visuais
- **Produto disponível**: Checkbox habilitado e desmarcado
- **Produto já na seção**: 
  - Badge "Na seção" ou similar
  - Checkbox já marcado (habilitado - pode desmarcar para remover)
- **Produto selecionado**: Checkbox marcado + destaque visual
- **Produto inativo**: Indicador visual (badge ou cor diferente)
- **Produto sem seção**: Badge informativo (implementar em outra parte)
- **Loading**: Skeleton ou spinner durante carregamento

## 🔧 Implementação Técnica

### Queries e Hooks

#### Buscar Produtos Disponíveis
```typescript
// Usar hook existente ou criar novo
const { data: availableProducts, isLoading } = useQuery({
  queryKey: ['available-products-for-section', sectionId, sellerId],
  queryFn: async () => {
    // Buscar todos os produtos do vendedor
    // Opcionalmente filtrar produtos já na seção
  }
});
```

#### Adicionar Múltiplos Produtos
```typescript
const addMultipleProducts = useMutation({
  mutationFn: async (productIds: string[]) => {
    // Buscar maior sort_order atual
    // Criar registros para cada produto
    // Inserir em lote
  },
  onSuccess: () => {
    // Invalidar queries
    // Fechar modal
    // Mostrar notificação
  }
});
```

### Validações

1. **Antes de abrir modal**: Verificar se seção existe e está ativa
2. **Ao selecionar**: Validar se produto existe e pertence ao vendedor
3. **Ao confirmar**: 
   - Validar se há produtos selecionados
   - Validar se produtos não estão duplicados (se regra aplicar)
   - Tratar erros de inserção

### Tratamento de Erros

- **Produto não encontrado**: Remover da seleção e mostrar aviso
- **Erro ao adicionar**: Mostrar erro específico, manter seleção
- **Alguns produtos falharam**: Mostrar lista de produtos que falharam
- **Timeout**: Mostrar erro de conexão, permitir tentar novamente

## ❓ Perguntas para Definir

### 1. Comportamento de Produtos Duplicados ✅ DEFINIDO
**Resposta**: Produto ainda deverá aparecer como opcional, só que com o checkbox já marcado. Caso desmarque o produto será removido daquela seção.
- Checkbox já selecionado (não desabilitado)
- Permite desmarcar para remover da seção

### 2. Filtros no Modal ✅ DEFINIDO
**Resposta**: 
- ✅ Busca por nome (obrigatório)
- ✅ Filtro por status (ACTIVE, INACTIVE)
- ✅ Filtro por categoria
- ✅ Filtro por gênero
- ❌ Filtro por preço (não necessário)

### 3. Ordenação dos Produtos ✅ DEFINIDO
**Resposta**: Ordenação padrão por recenticidade (mais recentes primeiro). Não ter opção de escolher ordenação inicialmente.

### 4. Limite de Produtos ✅ DEFINIDO
**Resposta**: Não há limite de produtos por seção.

### 5. Performance ✅ DEFINIDO
**Resposta**: Normalmente abaixo de 50 produtos, mas eventualmente teremos vendedores com mais de 100. Priorizar performance e experiência do usuário. Implementar paginação/virtualização se necessário para garantir boa performance mesmo com muitos produtos.

### 6. Produtos Desativados ✅ DEFINIDO
**Resposta**: 
- ❌ Não mostrar rascunhos (DRAFT) - produtos não finalizados
- ✅ Mostrar produtos ATIVOS por padrão
- ✅ Ter filtro de status mostrando ATIVOS e INATIVOS
- ✅ Permitir mostrar inativos também através do filtro
- ✅ Indicador visual para produtos inativos

### 7. Feedback Visual ✅ DEFINIDO
**Resposta**: Badge informativo + checkbox já selecionado (NÃO desabilitado). Permite desmarcar para remover da seção.

### 8. Posição dos Produtos Adicionados ✅ DEFINIDO
**Resposta**: Novos produtos adicionados aparecerão no final da seção. Depois o vendedor poderá arrastar para a ordem que quiser usando drag-and-drop.

## 📝 Checklist de Implementação

### Fase 1: Estrutura Base
- [ ] Criar componente `AddProductsToSectionButton`
- [ ] Adicionar botão no header de `SectionWithProducts`
- [ ] Criar estado para controlar abertura do modal
- [ ] Criar componente `AddProductsModal` básico

### Fase 2: Listagem de Produtos
- [ ] Implementar query para buscar produtos do vendedor
- [ ] Criar componente `ProductSelectionItem`
- [ ] Implementar grid/lista de produtos
- [ ] Adicionar loading states

### Fase 3: Seleção Múltipla
- [ ] Implementar checkboxes nos produtos
- [ ] Gerenciar estado de seleção
- [ ] Implementar "Selecionar Todos"
- [ ] Adicionar contador de selecionados

### Fase 4: Busca e Filtros
- [ ] Implementar barra de busca
- [ ] Implementar filtros (status, categoria)
- [ ] Aplicar filtros na listagem

### Fase 5: Adição de Produtos
- [ ] Criar função `addMultipleProducts` no hook
- [ ] Implementar validações
- [ ] Implementar inserção em lote
- [ ] Tratar erros

### Fase 6: UX e Polimento
- [ ] Adicionar indicadores visuais (produtos já na seção)
- [ ] Implementar notificações de sucesso/erro
- [ ] Adicionar animações/transições
- [ ] Testar em diferentes tamanhos de tela
- [ ] Adicionar acessibilidade (ARIA labels, keyboard navigation)

### Fase 7: Testes
- [ ] Testar adição de múltiplos produtos
- [ ] Testar produtos já na seção
- [ ] Testar busca e filtros
- [ ] Testar tratamento de erros
- [ ] Testar performance com muitos produtos

## 🎯 Próximos Passos

1. ✅ **Todas as perguntas foram respondidas** - comportamento definido
2. **Aguardar confirmação** do usuário para iniciar implementação
3. **Criar branch** para feature
4. **Implementar Fase 1** (estrutura base)
5. **Iterar** sobre as fases seguintes
6. **Testar** e ajustar conforme feedback

## 📌 Funcionalidades Adicionais Definidas

### Badge de Produto Sem Seção
- **Quando mostrar**: Quando produto não está em nenhuma seção
- **Onde aplicar**: Em cards de produto em todas as listagens
- **Visual**: Badge informativo claro
- **Implementação**: Criar função helper para verificar se produto está em alguma seção

### Aviso ao Remover da Última Seção
- **Comportamento**: Modal bloqueante com aviso
- **Mensagem**: "Você está deixando um produto sem seção vinculada. Produtos sem seção ficarão inativos."
- **Ações**: Confirmar (remove e desativa) / Cancelar
- **Implementação**: Modificar `handleRemoveProduct` em `StoreSections.tsx`

## 📚 Referências

- Hook existente: `useSectionProducts` em `src/hooks/store/use-section-products.ts`
- Modal existente: Ver `Add Products Modal` em `StoreSections.tsx` (linha ~1080)
- Componente de produto: `SortableProductItem` como referência de layout

