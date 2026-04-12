# Verificação de Tasks — Batch 5 (Fev/2026)

> Guia de testes para as 5 tasks implementadas na sessão de 26/02/2026 (lista: Inicial - Teste geral).

---

## T1 — Campo de Busca: Procurar por Nome de Categoria/Subcategoria

### O que foi feito
- `use-product-search.ts` agora faz duas buscas adicionais além do nome/descrição do produto:
  1. Busca em `product_categories.name` → retorna produtos da categoria encontrada
  2. Busca em `product_subcategories.name` → retorna produtos da subcategoria encontrada
- Duplicatas são removidas por ID

### Passo a passo para testar

1. Acessar a página inicial do marketplace
2. No campo de busca, digitar o nome de uma **categoria** existente (ex.: "Camisetas", "Vestidos", "Calças")
3. ✅ **Verificar** que produtos dessa categoria aparecem nos resultados, mesmo sem a palavra estar no nome ou descrição do produto
4. Limpar a busca e digitar o nome de uma **subcategoria** (ex.: "Legging", "Cropped", "Bomber jacket")
5. ✅ **Verificar** que produtos dessa subcategoria aparecem nos resultados

#### O que NÃO deve acontecer
- Busca por "Vestidos" retornar zero produtos quando existem produtos na categoria Vestidos

---

## T2 — Wishlist: Modal de Login para Usuário Não Logado

### O que foi feito
- `WishlistContext.tsx`: o `alert()` nativo foi substituído por `LoginModal`
- Ao tentar favoritar sem estar autenticado, o `LoginModal` abre com as opções de login, criar conta e cadastrar como vendedor

### Passo a passo para testar

1. Fazer **logout** (ou acessar em aba anônima)
2. Acessar qualquer página de produto ou o marketplace
3. Clicar no ícone de **coração** (favoritar) em qualquer produto
4. ✅ **Verificar** que um **modal de login** aparece (e NÃO um `alert` do navegador)
5. ✅ **Verificar** que o modal tem as opções: entrar com e-mail, criar conta de comprador, cadastrar como vendedor
6. Fechar o modal (clicar no X ou fora dele)
7. ✅ **Verificar** que o modal fecha normalmente e nada muda nos favoritos

#### Variação: produto na página de detalhes
8. Acessar a página de detalhe de um produto (`/product/<slug>`)
9. Clicar no coração de favoritar
10. ✅ **Verificar** que o mesmo modal de login aparece

---

## T3 — Filtros de Preço: Deselecionar e Exclusão Mútua com Input Manual

### O que foi feito
- **Deselect de faixa predefinida:** clicar na mesma faixa selecionada desmarca (agora usa `onClick` no label em vez de `onChange` no radio, que não suporta deselect nativo)
- **Faixa predefinida limpa inputs manuais:** ao selecionar "Até R$ 99" por exemplo, os campos de preço mínimo e máximo são zerados
- **Input manual limpa faixa predefinida:** ao digitar um valor no campo "Mínimo" ou "Máximo", a faixa predefinida selecionada é desmarcada

### Passo a passo para testar

#### Deselect de faixa predefinida
1. Abrir os filtros de preço
2. Clicar em uma faixa (ex.: "R$ 100 - R$ 199") — deve ficar selecionada
3. Clicar **novamente na mesma faixa**
4. ✅ **Verificar** que a faixa é desmarcada (nenhuma faixa selecionada)

#### Faixa predefinida limpa inputs manuais
5. Digitar "50" no campo "Mínimo" e "300" no campo "Máximo"
6. Clicar em uma faixa predefinida (ex.: "Até R$ 99")
7. ✅ **Verificar** que os campos Mínimo e Máximo são **zerados**
8. ✅ **Verificar** que apenas a faixa predefinida está ativa

#### Input manual limpa faixa predefinida
9. Selecionar a faixa "R$ 200 - R$ 499"
10. Digitar um valor no campo "Mínimo" (ex.: "100")
11. ✅ **Verificar** que a faixa predefinida é **desmarcada** automaticamente
12. ✅ **Verificar** que só o filtro manual de preço está ativo (aparece chip "Mín: R$ 100")

---

## T4 — Filtros na Página da Loja: Exibir Apenas Categorias/Tamanhos da Loja

### O que foi feito
- `ProductFilters` recebeu nova prop `sellerId?: string`
- Quando `sellerId` é passado, todas as queries de filtro (categorias, subcategorias, tamanhos, cores, tecidos) adicionam `.eq('seller_id', sellerId)` → apenas opções presentes nos produtos daquela loja específica são exibidas
- `StorePage.tsx` passa `sellerId={store?.id}` ao `<ProductFilters />`
- `queryKey` de todas as queries inclui `sellerId` → caches separados por loja

### Passo a passo para testar

1. Acessar a página pública de uma loja que vende **apenas um tipo de produto** (ex.: só camisetas pretas P/M/G)
2. Abrir o painel de filtros
3. ✅ **Verificar** que em **Categorias** aparece apenas "Camisetas e Tops" (não todas as categorias do site)
4. ✅ **Verificar** que em **Tamanhos** aparecem apenas P, M e G (não GG, PP, etc.)
5. ✅ **Verificar** que em **Cores** aparece apenas "Preto"
6. Acessar a página de outra loja com produtos diferentes
7. ✅ **Verificar** que os filtros mudam para refletir o catálogo dessa segunda loja

#### Comparação com o Marketplace global
8. Acessar o Explorar Produtos (sem `sellerId`)
9. ✅ **Verificar** que os filtros continuam mostrando todas as categorias do site

---

## T5 — Especificações do Produto: Tooltips em "Escovado/Peletizado" e similares

### O que foi feito
- `spec-tooltips.ts`: a função `normalize()` agora remove espaços em torno de `/` antes de comparar
  - `"Escovado / Peletizado"` → normaliza para `"escovado/peletizado"` → encontra o tooltip corretamente
- Isso corrige qualquer inconsistência de formatação do display_name vindo do banco (ex.: `"X / Y"` vs `"X/Y"`)

### Passo a passo para testar

1. Fazer login como **vendedor**
2. Editar um produto e na etapa de Qualidade marcar **"Escovado/Peletizado"** como acabamento
3. Acessar a página pública do produto (`/product/<slug>`)
4. Ir à seção **Especificações** (accordion)
5. Passar o mouse sobre "Escovado/Peletizado" no campo Acabamento
6. ✅ **Verificar** que o tooltip aparece com o texto: *"Confere toque aveludado e macio (como em moletons e flanelas), melhorando o conforto."*

#### Verificar outros termos com barra
7. Testar com outros itens que tenham `/` no nome (se houver) — todos devem exibir tooltip
8. ✅ **Verificar** que termos sem `/` continuam funcionando normalmente (ex.: "Mercerizado", "Poliéster")

#### O que NÃO deve acontecer
- Tooltip não aparecer para "Escovado/Peletizado" mesmo com o item cadastrado no produto

---

## Resumo Rápido

| Task | Onde testar | Status esperado |
|------|-------------|-----------------|
| T1 — Busca por categoria | Campo de busca → digitar "Vestidos" | Produtos da categoria aparecem |
| T2 — Wishlist sem login | Clicar no coração sem estar logado | Modal de login (não alert) |
| T3 — Filtro preço deselect | Painel de filtros → seção Preço | Preset desmarca, exclusão mútua funciona |
| T4 — Filtros da loja | `/store/<id>` → filtros | Apenas categorias/tamanhos da loja |
| T5 — Tooltip especificações | Produto com "Escovado/Peletizado" | Tooltip visível ao hover |
