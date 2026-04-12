# Orchestrating Worktree Swarm — Design Spec

**Data:** 2026-04-09
**Tipo:** Skill pessoal (`~/.claude/skills/orchestrating-worktree-swarm/`)
**Abordagem:** B (Pipeline de Skills Compostas) com migração futura para C (Agent Teams)

---

## 1. Objetivo

Skill que orquestra execução paralela de tasks de programação em worktrees isoladas. Recebe tasks de fontes mistas (input manual + Microsoft To-Do), classifica, agrupa por independência, despacha agentes em worktrees paralelas, verifica com agentes independentes, e coordena merge sequencial com aprovação humana.

## 2. Princípio Central

**1 task = 1 branch = 1 worktree.** Paralelismo automático quando independente, checkpoint humano na ambiguidade e no merge.

## 3. Pipeline

```
COLETA → ANÁLISE → TRIAGEM → EXECUÇÃO → VERIFICAÇÃO → CONSOLIDAÇÃO → INTEGRAÇÃO → MERGE
                      │
                      └─ Tasks descartadas → lista de clarificação
```

### 3.1 COLETA

**Responsável:** `task-collector-prompt.md`

**Inputs aceitos:**
- Lista manual de tasks passada pelo usuário
- Microsoft To-Do via MCP (filtra por lista e/ou tag)
- Combinação de ambos (deduplicação automática)

**Comportamento com To-Do:**
- Filtra por lista(s) e tag(s) especificadas pelo usuário
- Se tag "dev" ou "code" presente, usa como filtro primário
- LLM classifica tasks como "programação" ou "não-programação" usando título + descrição
- Tasks já completadas (status `completed`) são ignoradas

**Output:** Lista unificada e deduplicada de tasks candidatas.

### 3.2 ANÁLISE

**Responsável:** `dependency-analyzer-prompt.md`

**O que faz:**
1. Para cada task, busca no codebase (grep por termos relacionados ao título/descrição) para mapear quais arquivos/diretórios seriam impactados
2. Identifica áreas de overlap entre tasks (mesmo arquivo, mesmo diretório, CSS compartilhado)
3. Agrupa tasks independentes em batches que podem rodar em paralelo
4. Gera branch name para cada task (padrão: `fix/` ou `feature/` + slug da task)

**Regra de ambiguidade:** Se não consegue determinar com confiança se duas tasks são independentes, pergunta ao usuário antes de agrupar.

**Output:** Batches de tasks com branch names, ordenados por independência.

### 3.3 TRIAGEM

**Responsável:** Skill orquestradora (inline, sem subagent)

Classifica cada task por clareza e complexidade:

| Classificação | Critério | Pipeline |
|---|---|---|
| **Clara + Low** | Escopo óbvio, 1-2 arquivos, mudança pontual | Executa → self-verify → marca done no To-Do |
| **Clara + Medium** | Escopo definido, múltiplos arquivos | Executa → verificador → report curto → marca done no To-Do |
| **Clara + High** | Feature nova, impacto amplo, múltiplos componentes | Executa → verificador → testes in-depth → report completo → checklist no To-Do |
| **Descartada** | Título/descrição insuficiente para mapear ação concreta no código | Lista de clarificação com sugestão de reescrita |

**Critérios para descartar:**
- Não é possível identificar quais arquivos seriam afetados
- Descrição ambígua que poderia significar coisas completamente diferentes
- Falta informação essencial (qual componente? qual bug? qual comportamento esperado?)

### 3.4 EXECUÇÃO

**Responsável:** `worker-agent-prompt.md` (1 por task, em paralelo por batch)

**Configuração:**
- Cada agent roda com `Agent` tool + `isolation: "worktree"`
- Max concurrency configurável (default: 3, recomendado para WSL2)
- Cada agent recebe: task completa, contexto do codebase, branch name, complexidade

**Autonomia dos agents:**
- Podem invocar qualquer skill relevante (TDD, systematic-debugging, etc.)
- Fazem commit(s) na sua branch
- Geram report em `docs/reports/YYYY-MM-DD-<task-slug>.md`

**Report gerado pelo worker (template em `report-template.md`):**

```markdown
# Report: <Task Name>
**Branch:** <branch-name>
**Data:** <YYYY-MM-DD>
**Complexidade:** low | medium | high

## O que foi feito
- <lista de mudanças>

## Arquivos alterados
- <paths>

## Como testar no site
1. <passo a passo para validação manual>

## Testes automatizados
- <testes criados/modificados>
- <resultado da execução>

## Notas
- <observações, decisões tomadas, débitos técnicos identificados>
```

### 3.5 VERIFICACAO

**Responsável:** `verifier-agent-prompt.md` (1 por task, agente diferente do implementador)

**Só executa para tasks Medium e High.** Tasks Low fazem self-verify no worker.

**O que o verificador faz:**
1. Lê os commits e o report do implementador (olhar fresco, sem viés)
2. Analisa o código implementado
3. Gera testes in-depth específicos para a feature:
   - **Unitários:** funções/hooks isolados
   - **Integração:** fluxo completo do componente
   - **Edge cases:** inputs inválidos, estados limites, erros de rede
4. Roda TODOS os testes (novos + suite existente)
5. Se falhar → devolve pro implementador com contexto do erro (loop até passar)
6. Se passar → marca task como verificada
7. Atualiza report com seção de cobertura de testes

**Para tasks High adicionalmente:**
- Verifica se não há regressões em áreas adjacentes
- Testa responsividade se houver mudança de UI
- Valida que strings estão em pt-BR

### 3.6 CONSOLIDACAO

**Responsável:** Skill orquestradora + `merge-coordinator-prompt.md`

1. Coleta status de todos os agents (sucesso/falha/bloqueado)
2. Para cada branch com sucesso, roda lint + testes uma última vez
3. Calcula ordem ótima de merge:
   - Tasks que tocam menos arquivos primeiro
   - Tasks que tocam áreas isoladas antes de áreas compartilhadas
   - Tasks de conteúdo/docs antes de tasks de lógica
4. Gera relatório consolidado para o usuário
5. Atualiza Microsoft To-Do:
   - **Low/Medium completas:** marca como done
   - **High completas:** adiciona checklist items de progresso → marca done
   - **Descartadas:** não toca

**Relatório consolidado:**

```markdown
# Relatório de Execução — <Data>

## Resumo
- Total de tasks: X
- Executadas com sucesso: Y
- Descartadas (precisam clarificação): Z
- Falharam: W

## Tasks completadas (ordem de merge sugerida)
1. <task> — branch: <branch> — report: <link>
2. ...

## Tasks que precisam de clarificação
| Task | Motivo | Sugestão de reescrita |
|------|--------|----------------------|
| ... | ... | ... |

## Tasks que falharam
| Task | Branch | Erro | Ação sugerida |
|------|--------|------|---------------|
| ... | ... | ... | ... |
```

### 3.7 INTEGRACAO (Smoke Test Cross-Branch)

**Responsável:** Agente dedicado de integração (agente fresco, sem participação nas fases anteriores)

**Objetivo:** Detectar regressões e conflitos que só aparecem quando as branches são combinadas — problemas invisíveis quando cada branch é testada isoladamente.

**Processo:**
1. Cria branch temporária `integration-test/YYYY-MM-DD` a partir de `main`
2. Merge sequencial de todas as branches aprovadas na verificação (na ordem calculada pela consolidação)
3. Se houver conflito de merge em alguma branch:
   - Registra quais branches conflitam
   - Continua o merge das demais (pra detectar o máximo de problemas)
   - Reporta todos os conflitos de uma vez
4. Após todos os merges, roda na branch de integração:
   - `npm run build` (verifica que o build compila)
   - `npm run lint` (sem erros de lint introduzidos)
   - `npm run test` (suite completa de testes)
   - Verifica que não há imports quebrados ou dependências circulares
5. Se tudo passar → branch de integração é descartada, prossegue pro merge real
6. Se falhar → gera relatório de incompatibilidades:

```markdown
## Relatório de Integração

### Status: FALHA

### Conflitos de merge
| Branch A | Branch B | Arquivo(s) | Tipo |
|----------|----------|------------|------|
| fix/pixel-tracking | fix/seo-pagespeed | src/utils/analytics.ts | Ambas editaram a mesma função |

### Testes que quebraram
| Teste | Branch responsável | Erro |
|-------|-------------------|------|
| cart-sync.test.ts | fix/multi-product-shipping | Expected 3, received 2 |

### Recomendação
- Resolver conflito entre branch A e B manualmente antes do merge
- Branch X precisa de ajuste no teste Y
```

**Importante:** Esta fase NÃO substitui os testes individuais por branch. É uma camada adicional que pega exclusivamente problemas de interação entre branches.

### 3.8 MERGE

**Responsável:** `merge-coordinator-prompt.md` (após aval do usuário)

1. Usuário revisa reports individuais e relatório consolidado
2. Usuário dá aval (pode excluir tasks específicas do merge)
3. Merge sequencial na ordem calculada:
   - Merge branch N → main
   - Roda testes completos
   - Se passar → próximo merge
   - Se falhar → para, reporta conflito, espera instrução
4. Limpeza de worktrees após merge bem-sucedido

## 4. Estrutura de Arquivos da Skill

```
~/.claude/skills/orchestrating-worktree-swarm/
  SKILL.md                         # Orquestrador principal (~300 palavras)
  task-collector-prompt.md         # Coleta To-Do + manual + classificação LLM
  dependency-analyzer-prompt.md    # Mapeia áreas do código + agrupa batches
  worker-agent-prompt.md           # Template pro agent implementador
  verifier-agent-prompt.md         # Template pro agent verificador
  integration-tester-prompt.md     # Template pro agent de smoke test cross-branch
  report-template.md               # Estrutura padrão do report MD
  merge-coordinator-prompt.md      # Ordem de merge + execução
```

## 5. Configuração

Valores default configuráveis no prompt de invocação:

| Config | Default | Descrição |
|--------|---------|-----------|
| `max_concurrency` | 3 | Máximo de worktrees simultâneas |
| `todo_list` | null | ID ou nome da lista do To-Do (null = só input manual) |
| `todo_tags` | ["dev", "code"] | Tags para filtrar no To-Do |
| `reports_dir` | `docs/reports/` | Diretório dos reports |
| `base_branch` | `main` | Branch base para criar worktrees |
| `auto_skills` | true | Agents podem invocar skills automaticamente |
| `agent_timeout` | 600000 | Timeout por agent em ms (10 min default) |

## 6. Integração com Skills Existentes

**A skill orquestradora usa:**
- `superpowers:using-git-worktrees` — setup de cada worktree
- `superpowers:verification-before-completion` — antes de marcar task como done

**Agents worker podem usar:**
- `superpowers:test-driven-development` — para implementação
- `superpowers:systematic-debugging` — se encontrar bugs
- Qualquer outra skill relevante ao contexto

**Após merge completo:**
- `superpowers:finishing-a-development-branch` — limpeza final

## 7. Migração Futura (B → C)

Quando `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` se tornar estável:
- Os prompt templates se tornam agent definitions (`.claude/agents/`)
- Comunicação muda de "via orquestrador" para "direta entre agents"
- Task list compartilhada substitui o relatório consolidado
- O SKILL.md principal se simplifica (agents se auto-coordenam)
- Reports e merge coordination se mantêm iguais

## 8. Limites e Riscos

| Risco | Mitigação |
|-------|-----------|
| Alto custo de tokens (2+ agents por task) | Triagem por complexidade — Low pula verificador |
| I/O pesado no WSL2 com muitas worktrees | Max concurrency default: 3 |
| Análise de dependência falha (agrupa tasks conflitantes) | Busca real no codebase (grep) + checkpoint humano na ambiguidade |
| Agent implementador trava/falha | Timeout por agent + relatório de falha no consolidado |
| Conflito de merge | Merge sequencial com testes entre cada, para no primeiro conflito |
| Task ambígua executada errado | Triagem descarta tasks sem clareza suficiente |
