# Correções e Melhorias – Modify-Web

Documento gerado a partir da varredura de análise do projeto (sem modificações no código). Objetivo: centralizar erros, bugs e hipóteses de correção para priorização.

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

### 2.1 Hooks chamados condicionalmente (CategoryStep.tsx)

**Arquivo:** `src/pages/seller/products/wizard/steps/CategoryStep.tsx` (linhas ~168–170).

**Problema:**  
Existe um `return` antecipado quando `!data.gender` (linhas ~150–165). **Depois** desse `return` são chamados `useProductCategories(data.gender)` e `React.useCallback(...)`. Isso viola as regras dos Hooks (sempre na mesma ordem e no top level).

**Hipótese:**  
Em fluxos onde o usuário volta do passo de categoria para o de gênero e altera o gênero, a ordem ou quantidade de chamadas de hooks pode mudar entre renders, levando a crash (“Rendered more/fewer hooks than expected”) ou estado incorreto.

**Sugestão de correção:**  
Mover todas as chamadas de hooks para o início do componente, antes de qualquer `return`. Para `useProductCategories`, chamar sempre (ex.: com `data.gender ?? null` ou valor default) e no JSX apenas decidir se mostra “selecione um gênero” ou o conteúdo do step.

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

### 2.4 Condição constante e código morto (StockStep.tsx)

**Arquivo:** `src/pages/seller/products/wizard/steps/StockStep.tsx` (linhas 262–269).

**Problema:**  
`if (false) { ... return (... loading ...) }` — bloco inacessível (ESLint: `no-constant-condition`).

**Hipótese:**  
Código morto deixado após remoção do parâmetro `isLoading`. Não é bug de lógica direto, mas confunde leitura e pode esconder que o loading em algum momento deveria ser tratado ali.

**Sugestão de correção:**  
Remover o bloco `if (false) { ... }` ou, se o loading for necessário, reintroduzir a condição de forma real (ex.: com um estado `isLoading`).

---

## 3. Erros que Podem Indicar Bugs em Tempo de Execução

### 3.1 Declarações lexicais em `case` (switch)

**Arquivos:** `ProductFilters.tsx` (linha 938), `useProductWizard.ts` (linha 205), `InventoryManagement.tsx` (linhas 143–154).

**Problema:**  
Uso de `const`/`let` diretamente no bloco de um `case` sem envolver em `{}` (ESLint: `no-case-declarations`).

**Hipótese:**  
Em modo estrito pode causar erro de “lexical declaration in case block”; em outros casos, escopo incorreto e reutilização acidental de variáveis entre cases.

**Sugestão de correção:**  
Envolver o corpo de cada `case` em um bloco `{ ... }` e declarar `const`/`let` dentro dele.

---

### 3.2 Uso de `obj.hasOwnProperty`

**Arquivo:** `src/components/product/ProductFilters.tsx` (linhas 1625, 1641).

**Problema:**  
Chamada direta a `nameToIndex.hasOwnProperty(...)` (ESLint: `no-prototype-builtins`).

**Hipótese:**  
Se `nameToIndex` tiver uma propriedade `hasOwnProperty` sobrescrita ou vier de objeto não confiável, o comportamento pode ser inesperado.

**Sugestão de correção:**  
Usar `Object.prototype.hasOwnProperty.call(nameToIndex, aName)` ou `Object.hasOwn(nameToIndex, aName)` (quando suportado).

---

### 3.3 Promessas com `.catch(() => {})`

**Arquivos:** `use-public-store-sections.ts`, `product-creation.ts`, `product-update.ts`.

**Problema:**  
`ensureAutoSectionsFromProductCategories(...).catch(() => {})` — erro ignorado silenciosamente.

**Hipótese:**  
Falhas ao criar/atualizar seções automáticas não são logadas nem tratadas; o usuário pode achar que tudo correu bem quando não correu.

**Sugestão de correção:**  
Pelo menos registrar o erro (ex.: `console.error` ou sistema de logging) e, se fizer sentido, mostrar feedback ao usuário ou retry.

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

Nenhum arquivo do projeto foi modificado nesta análise. Este documento serve como referência para planejamento e implementação das correções e melhorias.
