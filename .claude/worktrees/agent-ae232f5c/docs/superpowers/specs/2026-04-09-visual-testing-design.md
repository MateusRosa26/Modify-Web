# Visual Testing Skill — Design Spec

**Data:** 2026-04-09
**Tipo:** Skill pessoal (`~/.claude/skills/visual-testing/`)
**Dependencia:** `@playwright/mcp` (Playwright MCP Server)

---

## 1. Objetivo

Skill que automatiza verificacao visual e teste de fluxos no site Modify (marketplace de moda brasileiro). Usa Playwright MCP pra controlar um browser headless, tira screenshots, e analisa visualmente com o modelo de visao do Claude. Dois modos: check rapido (screenshot + analise) e flow test completo (navegacao step-by-step + report).

## 2. Prerequisitos

### 2.1 Instalar browser do Playwright

```bash
npx playwright install chromium
```

Verificar que `chromium-1217` (ou versao compativel com Playwright 1.59.1) existe em `~/.cache/ms-playwright/`.

### 2.2 Configurar Playwright MCP

Adicionar em `~/.claude/settings.json` na secao `mcpServers`:

```json
"playwright": {
  "command": "npx",
  "args": ["@playwright/mcp", "--headless"]
}
```

**CRITICO:** O flag `--headless` e obrigatorio. Sem ele, o MCP tenta abrir browser em modo headed, que crasha no WSL2 sem display server (X11/Wayland).

### 2.3 Criar arquivo de credenciais

Criar `~/.claude/test-credentials.json` (NUNCA commitado):

```json
{
  "buyer": {
    "email": "teste-buyer@exemplo.com",
    "password": "senha-teste"
  },
  "seller": {
    "email": "teste-seller@exemplo.com",
    "password": "senha-teste"
  },
  "admin": {
    "email": "teste-admin@exemplo.com",
    "password": "senha-teste"
  }
}
```

**IMPORTANTE:** Usar APENAS contas descartaveis de teste. NUNCA contas de producao. As credenciais aparecem no contexto da conversa quando o agent le o arquivo.

## 3. Arquitetura

### 3.1 Cadeia de ferramentas (screenshot → visao)

O fluxo exato de como o agent "ve" o site:

```
1. Agent chama tool MCP: browser_screenshot
2. Playwright MCP retorna imagem base64 inline na resposta da tool
3. Claude processa a imagem inline (capacidade multimodal nativa)
4. Agent analisa o conteudo visual e emite avaliacao
```

**Fallback:** Se o MCP salvar screenshot em arquivo em vez de retornar inline:
```
1. Agent chama browser_screenshot → salva em /tmp/visual-tests/...
2. Agent usa Read tool no path do PNG
3. Read tool apresenta a imagem visualmente ao Claude
4. Agent analisa e emite avaliacao
```

O agent deve tentar o fluxo inline primeiro. Se a resposta nao contiver imagem, usar o fallback via Read.

### 3.2 Estrategia de wait para SPA

O site e um React 19 SPA com client-side routing. Apos QUALQUER navegacao ou clique que muda de pagina, o agent DEVE:

1. Esperar que a URL mude (se aplicavel)
2. Chamar `browser_snapshot` (accessibility tree) pra confirmar que o conteudo renderizou
3. SO ENTAO tirar o screenshot

**Heuristica de espera:** Apos `browser_click` ou `browser_navigate`, esperar 2 segundos antes do screenshot. Se o snapshot ainda mostrar spinner/loading, esperar mais 3 segundos e tentar novamente. Maximo 3 tentativas (total 11 segundos) antes de marcar como FAIL com nota "pagina nao carregou".

**Nunca tirar screenshot imediatamente apos navegacao.** Sempre verificar que o conteudo renderizou.

### 3.3 Autenticacao

Para flows que exigem login, o agent autentica via UI:

1. `browser_navigate` → pagina de login (`/login`)
2. `browser_type` → email do perfil (de test-credentials.json)
3. `browser_type` → senha
4. `browser_click` → botao de login
5. Esperar redirect pra pagina logada (URL muda pra `/dashboard`, `/seller`, etc.)
6. Verificar via `browser_snapshot` que o usuario esta logado

**Se o login falhar** (credenciais expiradas, conta bloqueada): marcar como BLOCKED e reportar. Nao tentar bypass de auth — credenciais invalidas invalidam todo o flow.

**Alternativa rapida (quando suportado):** Se o agent tem acesso ao Supabase MCP, pode gerar um session token diretamente e injetar via `browser_evaluate` no localStorage. Mais rapido mas menos realista como teste.

### 3.4 Dev Server Management

**Quando testar em localhost:**

1. Verificar se `localhost:8080` ja responde: `browser_navigate` → se carrega, ok
2. Se nao responde, rodar `npm run dev` em background via Bash
3. Polling: tentar `browser_navigate` a cada 3 segundos, timeout de 30 segundos
4. Se timeout: FAIL com "dev server nao subiu"
5. Nao matar o server ao final

**Em worktrees:** Antes de subir dev server, rodar `npm install` na worktree (node_modules nao e copiado).

**Conflito de porta:** Testes visuais rodam SERIALMENTE, nunca em paralelo. Se a swarm tem 3 worktrees, o visual test roda em uma de cada vez. Isso simplifica muito e evita conflitos de porta 8080.

Razao: paralelizar testes visuais requer porta dinamica + mudancas no vite.config. Complexidade alta, ganho marginal. Sequencial e suficiente.

## 4. Modos de Operacao

### 4.1 Visual Check (rapido)

**Trigger:** "confere o promobar", "verifica a homepage", "como ta o layout do footer"

**Processo:**
1. Resolver URL (localhost ou prod — ver secao 5)
2. Autenticar se necessario
3. `browser_navigate` → URL
4. Esperar renderizacao (secao 3.2)
5. Para cada viewport (mobile, tablet, desktop):
   a. Configurar viewport no browser
   b. `browser_screenshot`
   c. Analisar contra criterios de avaliacao (secao 6)
6. Retornar avaliacao inline — sem report formal

**Output:** Resposta direta ao usuario com observacoes por viewport.

### 4.2 Flow Test (completo)

**Trigger:** "testa o fluxo de cadastro de vendedor", "testa o checkout completo"

**Processo:**
1. Carregar credenciais de `test-credentials.json`
2. Resolver URL
3. Planejar steps do flow antes de executar
4. Autenticar se necessario (secao 3.3)
5. Para cada step:
   a. Executar acao (`browser_navigate`, `browser_type`, `browser_click`)
   b. Esperar renderizacao (secao 3.2)
   c. `browser_screenshot` no viewport desktop
   d. Avaliar step contra criterios
   e. Classificar: PASS / FAIL / BYPASS / NEEDS_HUMAN
   f. Se FAIL: retry 1x apos 5 segundos. Se falhar de novo, marcar como FAIL definitivo
6. Para steps que envolvem mudanca de UI: repetir screenshot em mobile e tablet
7. Gerar report MD

**Bypass heuristics:** O agent marca como BYPASS quando:
- Campo requer upload de arquivo (documento, foto)
- Campo requer integracao externa ativa (pagamento, SMS, OAuth terceiro)
- Campo requer dado que so existe em producao (numero de pedido real)

Nesses casos, o agent preenche com dado ficticio quando possivel (ex: nome ficticio num campo de texto) ou pula o step quando nao da (ex: upload de arquivo).

**Output:** Report MD em `docs/reports/visual/`.

### 4.3 Report Format (Flow Test)

```markdown
# Visual Test Report — <flow name>

**Data:** YYYY-MM-DD
**Ambiente:** localhost:8080 | www.modifybr.com.br
**Flow:** <nome do flow>
**Perfil:** buyer | seller | admin

## Resultado: X/Y steps passaram | Z bypass | W requer teste humano

## Steps testados
| # | Step | Status | Viewport | Observacao |
|---|------|--------|----------|-----------|
| 1 | Abrir cadastro | PASS | all | Layout OK, responsivo |
| 2 | Preencher dados | PASS | desktop | Campos validam corretamente |
| 3 | Upload documento | BYPASS | - | Sem documento real, pulado |
| 4 | Pagamento | NEEDS_HUMAN | - | Requer cartao real |

## Falhas encontradas
| # | Step | Viewport | Problema |
|---|------|----------|---------|
| 5 | Confirmacao | mobile | Botao "Confirmar" cortado na tela |

## Screenshots
- Step 1 desktop: /tmp/visual-tests/2026-04-09/flow-seller-register-01-desktop.png
- Step 1 mobile: /tmp/visual-tests/2026-04-09/flow-seller-register-01-mobile.png
- Step 1 tablet: /tmp/visual-tests/2026-04-09/flow-seller-register-01-tablet.png

## Requer teste humano
- Step 3: Upload de documento — testar com PDF real de CNPJ
- Step 4: Pagamento — testar com cartao de teste do Mercado Pago

## Notas
- <observacoes gerais, decisoes tomadas, bugs adjacentes encontrados>
```

## 5. Resolucao de Ambiente

| Contexto | URL | Razao |
|----------|-----|-------|
| Dentro de worktree/branch | `localhost:8080` | Testando mudancas locais |
| Pedido explicito "testa em prod" | `www.modifybr.com.br` | Regression check |
| Flow que precisa de chaves reais | `www.modifybr.com.br` | Integracoes ativas |
| Sem contexto especifico | Pergunta ao usuario | Nao assume |

## 6. Criterios de Avaliacao

### 6.1 Visual Check (layout/UI)

| Criterio | O que verifica |
|----------|---------------|
| **Consistencia** | Componente segue o design system? Cores, fontes, espacamentos consistentes? |
| **Completude** | Todos os elementos esperados visiveis? Nada cortado, escondido, faltando? |
| **Responsividade** | OBRIGATORIO pra UI/UX. 3 viewports: mobile (375x812), tablet (768x1024), desktop (1440x900) |
| **Textos** | Strings em pt-BR? Sem lorem ipsum, placeholder, truncamento? |
| **Hierarquia visual** | CTA principal destaca? Info importante acima do fold? Contraste adequado? |
| **Estado vazio/erro** | Se aplicavel: como fica sem dados? Em estado de erro? |

### 6.2 Flow Test (funcionalidade)

| Criterio | O que verifica |
|----------|---------------|
| **Navegacao** | Clique levou pro lugar certo? URL mudou? |
| **Validacao** | Campos obrigatorios rejeitam vazio? Email valida formato? |
| **Feedback** | Acoes mostram loading/sucesso/erro? Toast/modal aparece? |
| **Persistencia** | Dados preenchidos persistem ao navegar e voltar? |
| **Edge cases** | Caracteres especiais, campos longos, duplo clique em submit |

### 6.3 Regra de ouro

O agent NAO julga estetica subjetiva ("essa cor e bonita?"). Julga funcionalidade e consistencia ("esse componente esta alinhado com o restante do site? Os elementos estao todos visiveis e funcionais?").

## 7. Retry e Error Recovery

| Situacao | Acao |
|----------|------|
| Step falha (elemento nao encontrado, timeout) | Retry 1x apos 5 segundos. Se falhar de novo → FAIL |
| Pagina nao carrega apos navegacao | 3 tentativas com espera progressiva (2s, 5s, 4s). Apos 11s total → FAIL |
| Login falha | BLOCKED — nao retry (credenciais provavelmente erradas) |
| Browser MCP desconecta | FAIL no flow inteiro. Report parcial com steps completados ate o crash |
| Dev server nao sobe | FAIL com "dev server nao iniciou em 30s" |
| Screenshot retorna vazio/erro | Retry 1x. Se falhar → FAIL com "screenshot indisponivel" |

## 8. Estrutura de Arquivos

```
~/.claude/skills/visual-testing/
  SKILL.md                        # Entry point (~200 palavras): decide modo, resolve URL
  visual-check-prompt.md          # Template agent: screenshot + analise visual
  flow-tester-prompt.md           # Template agent: navegacao step-by-step + report
  evaluation-criteria.md          # Criterios de avaliacao (referencia compartilhada)

~/.claude/test-credentials.json   # Credenciais de teste por perfil (NUNCA commitado)

docs/reports/visual/              # Reports persistentes (commitados)
/tmp/visual-tests/                # Screenshots temporarias (nao commitadas)
```

## 9. Integracao

### 9.1 Standalone
Invocada diretamente: "testa a homepage", "roda o flow de checkout". Nao depende de nenhuma outra skill.

### 9.2 Com swarm skill
O verifier agent da swarm pode invocar `visual-testing` como skill quando a task envolve UI. O verifier ja tem acesso a skills — nao precisa de mudanca na swarm.

### 9.3 Com dispatching-parallel-agents
Qualquer agent despachado em paralelo pode invocar visual-testing pra verificar seu trabalho. Porem, testes visuais rodam serialmente (secao 3.4).

## 10. Limites e Riscos

| Risco | Mitigacao |
|-------|-----------|
| WSL2 sem display server | Flag `--headless` obrigatorio na config do MCP |
| Screenshot captura loading state | Estrategia de wait obrigatoria antes de todo screenshot (secao 3.2) |
| Conflito de porta 8080 | Testes visuais rodam serialmente, nunca em paralelo |
| Credenciais no contexto | Usar apenas contas descartaveis de teste |
| Flow muito longo (15+ steps) | Timeout de 10 min por agent. Flows longos devem ser divididos em sub-flows |
| Conteudo dinamico (produtos, imagens) | Agent avalia consistencia/layout, nao conteudo especifico |
| Reports acumulam | Limpeza manual periodica de `docs/reports/visual/` |
| node_modules em worktree | `npm install` obrigatorio antes de `npm run dev` em worktrees |
