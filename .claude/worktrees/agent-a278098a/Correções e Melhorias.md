# Correções e Melhorias – Modify-Web

Documento gerado a partir da varredura de análise do projeto. Objetivo: centralizar erros, bugs e hipóteses de correção para priorização.

---

## 0. Correções já realizadas

| Item | Arquivo(s) | Status |
|------|------------|--------|
| Código morto `if (false)` | StockStep.tsx | ✅ Corrigido |
| Escapes desnecessários em regex (`no-useless-escape`) | PasswordStrengthIndicator, PricingPage, validation.ts | ✅ Corrigido |
| `hasOwnProperty` → `Object.hasOwn` | ProductFilters.tsx | ✅ Corrigido |
| Declarações em `case` (`no-case-declarations`) | ProductFilters, useProductWizard, InventoryManagement | ✅ Corrigido |
| `.catch(() => {})` → log de erro | use-public-store-sections, product-creation, product-update | ✅ Corrigido |
| ESLint `--fix` (prefer-const, etc.) | Vários arquivos | ✅ Aplicado |
| Hooks condicionais (CategoryStep) | CategoryStep.tsx | ✅ Corrigido |
| `no-unused-vars` (parâmetros/catch) | LoginForm, UserSignupForm, CartDrawer, use-analytics-consent | ✅ Corrigido (parcial) |

---

## 1. Resumo das Ferramentas

| Ferramenta | Resultado |
|-----------|-----------|
| **ESLint** | 711 problemas (674 erros, 37 warnings). 19 erros e 3 warnings potencialmente corrigíveis com `--fix`. |
| **TypeScript (`tsc --noEmit`)** | OK — sem erros de tipo. |
| **Linter do IDE** | Nenhum erro reportado em `src`. |

Conclusão: a base compila e tipa; há muitos pontos de estilo/regras ESLint e alguns padrões que podem esconder bugs ou riscos.

---

## 2. Bugs e Riscos Críticos

### 2.1 Hooks chamados condicionalmente (CategoryStep.tsx) — ✅ CORRIGIDO

**Arquivo:** `src/pages/seller/products/wizard/steps/CategoryStep.tsx`.

**Problema:**  
Hooks eram chamados depois de um `return` condicional, violando as regras do React.

**Correção aplicada:**  
`useProductCategories` e `useCallback` foram movidos para o topo do componente; o early return `if (!data.gender)` permanece após os hooks.

---

### 2.2 Conteúdo do blog e sanitização (BlogPostPage + markdown-to-html)

**Arquivos:** `src/pages/blog/BlogPostPage.tsx` (linha 193), `src/utils/blog/markdown-to-html.ts`.

**Problema:**  
`post.content` é renderizado com `dangerouslySetInnerHTML`. Em `markdown-to-html.ts`, a sanitização com DOMPurify só roda quando `typeof window !== 'undefined'`.

**Hipótese:**  
Se em algum momento o HTML for gerado ou usado em contexto sem `window` (SSR, pré-render, testes em Node), o HTML pode ser injetado sem sanitização, abrindo espaço para XSS se o conteúdo vier de fonte não confiável.

**Sugestão de correção:**  
Garantir que todo caminho que produz `post.content` passe por sanitização (ex.: usar DOMPurify em ambiente Node com `jsdom`, ou garantir que o conteúdo só seja gerado no cliente onde DOMPurify já roda).

---

### 2.3 Uso de `eval` em blog-dependencies (risco de segurança e manutenção)

**Arquivo:** `src/utils/blog/blog-dependencies.ts` (linhas 23, 44, 77).

**Problema:**  
Uso de `eval('import("...")')` para import dinâmico (comentário: evitar análise estática do Vite).

**Hipótese:**  
Risco de segurança se em algum momento a string passada a `eval` deixar de ser literal; além disso, código frágil. O `import()` dinâmico normal costuma ser suficiente para o Vite não incluir o módulo no bundle principal.

**Sugestão de correção:**  
Substituir por `import('gray-matter')`, `import('marked')`, `import('dompurify')` dinâmicos (sem `eval`) e, se necessário, ajustar configuração do Vite para não quebrar o build.

---

### 2.4 Condição constante e código morto (StockStep.tsx) — ✅ CORRIGIDO

**Arquivo:** `src/pages/seller/products/wizard/steps/StockStep.tsx`.

**Problema:**  
Bloco `if (false) { ... }` inacessível.

**Correção aplicada:**  
Bloco removido.

---

## 3. Erros que Podem Indicar Bugs em Tempo de Execução

### 3.1 Declarações lexicais em `case` (switch) — ✅ CORRIGIDO

**Arquivos:** ProductFilters.tsx, useProductWizard.ts, InventoryManagement.tsx.

**Correção aplicada:**  
Corpo dos `case` com declarações lexicais envolvido em `{ ... }`.

---

### 3.2 Uso de `obj.hasOwnProperty` — ✅ CORRIGIDO

**Arquivo:** `src/components/product/ProductFilters.tsx`.

**Correção aplicada:**  
Substituído por `Object.hasOwn(nameToIndex, aName)` e `Object.hasOwn(nameToIndex, bName)`.

---

### 3.3 Promessas com `.catch(() => {})` — ✅ CORRIGIDO

**Arquivos:** use-public-store-sections.ts, product-creation.ts, product-update.ts.

**Correção aplicada:**  
`catch` passou a registrar o erro com `console.error('[ensureAutoSections] ...', err)`.

---

## 4. Categorias de Problemas ESLint (Resumo)

| Categoria | Quantidade (aprox.) | Risco |
|-----------|---------------------|--------|
| `@typescript-eslint/no-explicit-any` | ~400+ | Tipos fracos, bugs mais difíceis de rastrear |
| `react-refresh/only-export-components` | Vários arquivos de rotas/contextos | Fast refresh pode falhar; não quebra app |
| `react-hooks/exhaustive-deps` | ~25+ | Possível stale closure ou re-renders desnecessários |
| `@typescript-eslint/no-unused-vars` | ~30+ | Código morto, parâmetros não usados |
| `prefer-const` | ~20+ | Estilo; `let` desnecessário |
| `no-case-declarations` | 3 arquivos | Possível bug de escopo (ver 3.1) |
| `no-prototype-builtins` | 2 ocorrências | Risco em objetos não confiáveis (ver 3.2) |
| `no-useless-escape` | 3 arquivos | Apenas estilo em regex |
| `no-constant-condition` | StockStep | Código morto (ver 2.4) |
| **react-hooks/rules-of-hooks** | **CategoryStep** | **Crash / comportamento incorreto (ver 2.1)** |

---

## 5. Priorização Sugerida

1. **Corrigir primeiro:** CategoryStep.tsx — hooks condicionais (evitar crash e estado errado).
2. **Em seguida:**  
   - Garantir sanitização do conteúdo do blog em todos os contextos (incl. sem `window`).  
   - Remover `eval` em blog-dependencies ou substituir por import dinâmico seguro.  
   - Corrigir `no-case-declarations` e `no-prototype-builtins` nos arquivos citados.
3. **Depois:**  
   - Tratar `.catch(() => {})` em `ensureAutoSectionsFromProductCategories` (log/feedback).  
   - Remover código morto (StockStep `if (false)`).  
   - Reduzir `any` e dependências de hooks aos poucos, por módulo.

---

## 6. Observação

Este documento foi atualizado conforme as correções foram aplicadas. Itens marcados com ✅ CORRIGIDO já foram implementados; os demais permanecem como referência para próximas melhorias.
