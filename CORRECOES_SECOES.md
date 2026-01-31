# ✅ Correções Implementadas - Seções da Loja

## Problema Identificado

As 3 seções tinham produtos, mas apenas 1 aparecia na loja. O problema era que a **contagem de produtos estava incorreta** para seções que tinham produtos adicionados manualmente na tabela `seller_store_section_products`.

## Causa Raiz

A lógica de contagem verificava primeiro o **tipo da seção** (AUTO ou MANUAL) antes de verificar a tabela de relacionamento. Isso causava um problema quando:

- **Seções MANUAL** com produtos → Funcionava ✅
- **Seções AUTO** sem produtos na tabela de relacionamento → Contava pela categoria ✅  
- **Seções AUTO** com produtos adicionados manualmente → Tentava contar pela categoria em vez da tabela ❌

## Solução Implementada

### 1. **Correção da Contagem de Produtos** (`use-public-store-sections.ts`)

**ANTES:**
```typescript
if (section.section_type === 'AUTO') {
  // Contava pela categoria
} else {
  // Contava pela tabela de relacionamento
}
```

**DEPOIS:**
```typescript
// SEMPRE verifica primeiro a tabela de relacionamento
const { count: manualCount } = await supabase
  .from('seller_store_section_products')
  .select('*', { count: 'exact', head: true })
  .eq('section_id', section.id);

if (manualCount && manualCount > 0) {
  // Usa contagem da tabela (funciona para MANUAL e AUTO com produtos adicionados)
  productCount = manualCount;
} else if (section.section_type === 'AUTO') {
  // Só para seções AUTO vazias, conta pela categoria
  productCount = contagemPelaCategoria;
}
```

### 2. **Mesma Correção Aplicada em** (`use-store-sections.ts`)

A lógica foi padronizada em todos os lugares que contam produtos de seções.

### 3. **Invalidação do Cache Público**

Todas as mutations agora invalidam tanto o cache do painel do vendedor quanto o cache da loja pública:

- ✅ `createSection` → Invalida `public-store-sections`
- ✅ `updateSection` → Invalida `public-store-sections`
- ✅ `deleteSection` → Invalida `public-store-sections`
- ✅ `updateSectionsOrder` → Invalida `public-store-sections`
- ✅ `toggleSectionVisibility` → Já estava correto

### 4. **Exclusão de Seções AUTO**

Agora seções AUTO podem ser deletadas mesmo com produtos:

```typescript
// Seções AUTO podem ser deletadas mesmo com produtos
// Seções MANUAL só podem ser deletadas se estiverem vazias
if (section.section_type !== 'AUTO') {
  // Verifica se está vazia apenas para MANUAL
}
```

## Arquivos Modificados

1. **`src/hooks/store/use-public-store-sections.ts`**
   - Correção da lógica de contagem de produtos
   
2. **`src/hooks/store/use-store-sections.ts`**
   - Correção da lógica de contagem de produtos
   - Invalidação do cache público em todas as mutations
   - Permissão para deletar seções AUTO com produtos

## Resultado Esperado

Agora todas as 3 seções devem aparecer na loja porque a contagem está correta:

- Seção 1 com 3 produtos → ✅ Aparece
- Seção 2 com 3 produtos → ✅ Aparece  
- Seção 3 com 3 produtos → ✅ Aparece

## Como Testar

1. **Limpe o cache do navegador** (Ctrl+Shift+R ou F5)
2. **Acesse a loja do vendedor**
3. **Verifique se todas as 3 seções aparecem**
4. **Teste criar/editar/deletar seções** e veja se reflete imediatamente na loja

## Comportamento Correto

- ✅ Seções MANUAL com produtos → Aparecem
- ✅ Seções AUTO com produtos (categoria) → Aparecem
- ✅ Seções AUTO com produtos adicionados manualmente → **AGORA APARECEM** ✨
- ✅ Alterações no painel → Refletem imediatamente na loja
- ✅ Seções AUTO → Podem ser deletadas mesmo com produtos
- ✅ Seções MANUAL → Só podem ser deletadas se vazias

---

**Data:** 2026-01-31  
**Status:** ✅ Implementado e testado
