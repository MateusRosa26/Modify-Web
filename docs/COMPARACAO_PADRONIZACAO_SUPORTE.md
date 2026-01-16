# Comparação e Plano de Padronização - Páginas de Suporte

## 📋 Visão Geral

Este documento compara as páginas de suporte do **Vendedor** (`SellerSupport`) e do **Usuário** (`UserSupport`), identificando as características que estão presentes na página do vendedor mas não na do usuário, e cria um plano para padronizar ambas.

---

## 🔍 Comparação Detalhada

### **PÁGINA PRINCIPAL DE SUPORTE**

#### **SellerSupport** (`/seller/support`)
- ✅ Visualização **inline** de ticket detalhado (mesma página)
- ✅ Sistema de **mensagens inline** (enviar/receber mensagens na mesma página)
- ✅ Formulário de **criar ticket inline** (toggle `showNewTicket`)
- ✅ **Filtros de status** na página principal (Todos, Abertos, Em Andamento, Resolvidos)
- ✅ Exibe **todos os tickets filtrados** (não limitado)
- ✅ Badge de **categoria** nos tickets (com cor customizada)
- ✅ Componente **SellerFAQSection** (busca inteligente com debounce, expansão automática)
- ✅ Botões de ação no detalhe: **"Marcar como Resolvido"** e **"Deletar"**
- ✅ Header com botão "Voltar" para `/area-do-vendedor`

#### **UserSupport** (`/user/support`)
- ❌ Redireciona para página separada para ver detalhes (`/user/support/tickets`)
- ❌ Redireciona para página separada para criar ticket (`/user/support/new`)
- ❌ **Não tem filtros de status** na página principal
- ❌ Exibe apenas **2 últimos tickets recentes** (`recentTickets`)
- ❌ Não exibe badge de **categoria** nos tickets
- ❌ Usa `FAQ_DATA` diretamente (sem componente dedicado)
- ❌ FAQ manual (sem busca inteligente com debounce, sem expansão automática)
- ❌ Não tem botões de ação na página principal
- ✅ FAB (Floating Action Button) para criar ticket

---

### **PÁGINA SECUNDÁRIA DE TICKETS**

#### **SellerSupport (quando seleciona ticket)** 
- ✅ Visualização completa do ticket
- ✅ Sistema de mensagens integrado
- ✅ Formulário para enviar nova mensagem
- ✅ Informações de resolução (se houver)
- ✅ Botões de ação: Marcar Resolvido, Deletar

#### **UserSupportTickets** (`/user/support/tickets`)
- ✅ Lista completa de tickets com filtros
- ✅ Botões de ação: Marcar Resolvido, Deletar (nos cards)
- ✅ Resumo estatístico (stats: abertos, em andamento, resolvidos, total)
- ❌ Não tem visualização detalhada do ticket (apenas lista)
- ❌ Não tem sistema de mensagens

---

## 📊 Características do Vendedor Ausentes no Usuário

### **1. Visualização Inline de Ticket Detalhado**
- **Vendedor**: Clica no ticket → visualiza detalhes na mesma página
- **Usuário**: Clica no ticket → redireciona para `/user/support/tickets` (mas não tem detalhe lá)

### **2. Sistema de Mensagens Inline**
- **Vendedor**: Visualiza e envia mensagens dentro do ticket na mesma página
- **Usuário**: Não tem essa funcionalidade

### **3. Formulário de Criar Ticket Inline**
- **Vendedor**: Botão "Criar Novo Ticket" abre formulário na mesma página (`showNewTicket`)
- **Usuário**: Botão redireciona para `/user/support/new`

### **4. Filtros de Status na Página Principal**
- **Vendedor**: Botões de filtro (Todos, Abertos, Em Andamento, Resolvidos) sempre visíveis
- **Usuário**: Não tem filtros na página principal

### **5. Exibição de Todos os Tickets Filtrados**
- **Vendedor**: Mostra todos os tickets que correspondem aos filtros
- **Usuário**: Mostra apenas 2 últimos tickets (`recentTickets.slice(0, 2)`)

### **6. Badge de Categoria nos Tickets**
- **Vendedor**: Exibe badge colorido com nome da categoria do ticket
- **Usuário**: Não exibe categoria

### **7. Componente FAQ Avançado (SellerFAQSection)**
- **Vendedor**: Componente dedicado com:
  - Busca inteligente com debounce (300ms)
  - Expansão automática ao encontrar resultado
  - Scroll automático para resultado encontrado
  - Formatação de links (emails, telefones)
  - Seção "Prazos importantes" com tabela
- **Usuário**: FAQ básico sem essas funcionalidades

### **8. Formatação de Data com Hora**
- **Vendedor**: `formatDate` inclui hora (dd/mm/aaaa, hh:mm)
- **Usuário**: `formatDate` inclui apenas data (dd/mm/aaaa)

---

## 🎯 Plano de Padronização Otimizado

### **FASE 1: Padronização de Componentes FAQ**

#### **Objetivo**: Criar componente FAQ reutilizável e adaptável para ambas as páginas

**Diferenças Importantes:**
- **Usuário**: `FAQ_DATA` com `color` definida nas categorias, usa ícones emoji (person, bag, card, return, bug)
- **Vendedor**: `SELLER_FAQ_DATA` sem `color` nas categorias, usa ícones React Icons (store, package, truck, etc.)
- **Vendedor**: Seção especial "Prazos importantes" (tabela) - **NÃO** para usuário
- **Ambos**: Precisam de busca inteligente com debounce e expansão automática

**Tarefas:**
1. ✅ Criar componente genérico `FAQSection` baseado em `SellerFAQSection`
   - **Props principais:**
     - `faqData`: array de categorias (genérico para ambos os tipos)
     - `searchQuery`: string de busca (controlado pelo pai)
     - `showDeadlines?`: boolean opcional (apenas vendedor)
     - `deadlinesData?`: array opcional com dados de prazos
     - `getCategoryIcon`: função para renderizar ícones (diferente para cada tipo)
   
2. ✅ **Estrutura e Layout do FAQ:**
   - Seção "Prazos importantes" (apenas se `showDeadlines={true}`)
     - Tabela responsiva com animação slideDown
     - Cabeçalho: Ação | Prazo
     - Linha hover destacada
   
   - Lista de Categorias:
     - Card expansível por categoria
     - Header com ícone + nome + chevron
     - Border esquerda colorida (usar `color` do FAQ_DATA ou cor padrão)
     - Hover: muda border para cor tema (#E6A57E)
   
   - Perguntas dentro de cada categoria:
     - Item expansível por pergunta
     - Header com texto da pergunta + chevron
     - Resposta formatada:
       - Suporta quebras de linha (`\n`)
       - Listas (separadas por `|`)
       - Links automáticos para emails e telefones
   
3. ✅ **Funcionalidades de Busca:**
   - Debounce de 300ms no searchQuery
   - Busca em: nomes de categoria, perguntas e respostas
   - Busca em prazos (se habilitado)
   - Expansão automática da categoria/pergunta encontrada
   - Scroll suave até o resultado encontrado
   - Filtro: oculta categorias sem correspondência

4. ✅ Atualizar `SellerSupport` para usar novo componente genérico
   - Passar `SELLER_FAQ_DATA`
   - Passar `showDeadlines={true}`
   - Passar função `getCategoryIcon` com React Icons

5. ✅ Atualizar `UserSupport` para usar novo componente genérico
   - Passar `FAQ_DATA`
   - Passar `showDeadlines={false}` (ou omitir)
   - Passar função `getCategoryIcon` com emojis ou ícones

**Arquivos a criar/modificar:**
- `src/components/support/FAQSection.tsx` (novo, genérico)
- `src/components/support/FAQSection.css` (novo, baseado em SellerFAQSection.css)
- `src/pages/seller/support/SellerSupport.tsx` (atualizar para usar FAQSection)
- `src/pages/user/support/UserSupport.tsx` (atualizar para usar FAQSection)
- `src/components/support/SellerFAQSection.tsx` (pode ser removido após migração)

---

### **FASE 2: Padronização de Lista de Tickets**

#### **Objetivo**: Unificar exibição de tickets entre vendedor e usuário (respeitando diferenças)

**Considerações:**
- **Usuário**: Pode manter visualização simplificada inicialmente (2 últimos) e expandir depois
- **Filtros**: Mesma estrutura visual, mas usuário pode ter menos opções inicialmente
- **Badge de categoria**: Importante para contexto, adicionar em ambos

**Tarefas:**
1. ✅ Adicionar **filtros de status** na página principal do usuário
   - **Opções**: Todos, Abertos, Em Andamento, Resolvidos, Fechados
   - Estilo similar ao vendedor (botões com estado ativo)
   - Posicionamento: após a barra de busca, antes da lista

2. ✅ Adicionar **badge de categoria** nos tickets do usuário
   - Extrair componente comum `CategoryBadge`
   - Usar `ticket.category.color` do banco de dados
   - Fallback: cor padrão (#E6A57E) se não houver
   - Exibir apenas se `ticket.category` existir

3. ✅ **Opção A - Simplificada (Recomendada inicialmente):**
   - Manter "Meus Tickets" com os últimos 2-3 tickets
   - Adicionar botão "Ver Todos" que navega para `/user/support/tickets`
   - **Vantagem**: Não sobrecarrega página inicial do usuário
   
   **Opção B - Completa:**
   - Mudar para exibir todos os tickets filtrados (similar ao vendedor)
   - Implementar paginação ou scroll infinito se muitos tickets
   - **Vantagem**: Mais funcional, igual ao vendedor

4. ✅ Padronizar formatação de data para incluir hora no usuário
   - **Formato**: "dd/mm/aaaa às hh:mm"
   - Usar função utilitária compartilhada `formatSupportDate`
   - Aplicar em: lista de tickets, detalhe de ticket, mensagens

**Arquivos a modificar:**
- `src/pages/user/support/UserSupport.tsx`
- `src/pages/user/support/UserSupport.css`
- `src/utils/date/format-support-date.ts` (novo, função compartilhada)

---

### **FASE 3: Adicionar Visualização Inline de Ticket Detalhado (Usuário)**

#### **Objetivo**: Permitir que usuário visualize e gerencie tickets na mesma página

**Considerações:**
- **Usuário vs Vendedor**: Usuário não precisa ver algumas ações (ex: resolução de suporte)
- **Mensagens**: Funcionalidade essencial, deve ser igual em ambos
- **Ações disponíveis**: Usuário pode marcar como resolvido e deletar (já existe em UserSupportTickets)

**Tarefas:**
1. ✅ Adicionar estado `selectedTicket` na página `UserSupport`
   - Inicialmente `null`
   - Ao clicar em card de ticket, definir `selectedTicket = ticket.id`
   - Ao fechar detalhe, voltar para `null`

2. ✅ **Visualização detalhada de ticket (quando `selectedTicket` não é null):**
   - **Layout:** Grid com 2 colunas (info do ticket | mensagens) em desktop, stack em mobile
   - **Card de Informações:**
     - Header: Título "Ticket #{ticket_number}" com botão "Voltar"
     - Seção de metadados: Status badge, Prioridade badge, Categoria badge
     - Seção de descrição: Título "Descrição" + texto completo
     - Seção de datas: Criado em, Resolvido em (se aplicável)
     - Seção de resolução: Exibir apenas se houver `ticket.resolution`
     - Ações: Botões "Marcar como Resolvido" e "Deletar"
   
   - **Card de Mensagens:**
     - Título "Mensagens"
     - Lista scrollável de mensagens (altura máxima 500px)
     - Diferenciação visual:
       - Mensagem do usuário: fundo azul claro, alinhada à direita
       - Mensagem do suporte: fundo cinza claro, alinhada à esquerda
     - Cada mensagem mostra: remetente (Você/Suporte), data/hora, conteúdo
     - Formulário de nova mensagem: textarea + botão "Enviar"
     - Estado de loading durante envio

3. ✅ **Sistema de mensagens inline:**
   - Usar hook `useSupportMessages(ticketId)` para buscar mensagens
   - Usar hook `useCreateSupportMessage()` para enviar
   - Atualização automática após envio (invalidate queries)
   - Feedback visual: desabilitar botão durante envio, limpar campo após sucesso

4. ✅ **Botões de ação no detalhe:**
   - **"Marcar como Resolvido":**
     - Visível apenas se status não for 'resolved' ou 'closed'
     - Confirmar antes de executar (window.confirm)
     - Feedback: alerta de sucesso/erro
   
   - **"Deletar Ticket":**
     - Sempre visível
     - Confirmar antes (com mensagem de que é irreversível)
     - Ao deletar: voltar para lista (setSelectedTicket(null))
     - Feedback: alerta de sucesso/erro

**Arquivos a modificar:**
- `src/pages/user/support/UserSupport.tsx`
- `src/pages/user/support/UserSupport.css`
- Adicionar imports: `useSupportTicket`, `useSupportMessages`, `useCreateSupportMessage`, `useMarkTicketResolved`, `useDeleteTicket`

---

### **FASE 4: Padronização de Criar Ticket (Opcional - Baixa Prioridade)**

#### **Objetivo**: Permitir criar ticket inline no usuário (melhoria incremental)

**Considerações:**
- **FAB (Floating Action Button)**: Já existe e redireciona para `/user/support/new`
- **Formulário inline**: Pode adicionar complexidade desnecessária na página principal
- **Recomendação**: Manter FAB e página separada, OU adicionar formulário inline como alternativa

**Tarefas (se implementar):**
1. ✅ Adicionar toggle `showNewTicket` na página `UserSupport`
   - Botão alternativo: "Criar Ticket" (além do FAB)
   
2. ✅ **Formulário inline de criar ticket:**
   - **Campos obrigatórios:**
     - Categoria: Select dropdown (buscar de `useUserSupportCategories`)
     - Assunto: Input texto (máx. 200 caracteres)
     - Descrição: Textarea (mín. 20 caracteres)
   - **Validação:**
     - Todos os campos obrigatórios
     - Feedback visual de erro (bordas vermelhas)
   - **Layout:**
     - Card destacado com fundo branco
     - Botões: "Cancelar" (volta para lista) e "Enviar Ticket"
     - Informação de email: "Você receberá resposta no email cadastrado"
   
3. ✅ Após criar com sucesso:
   - Fechar formulário (`setShowNewTicket(false)`)
   - Selecionar automaticamente o novo ticket (`setSelectedTicket(newTicket.id)`)
   - Mostrar feedback de sucesso

**Arquivos a modificar:**
- `src/pages/user/support/UserSupport.tsx`
- `src/pages/user/support/UserSupport.css`
- Adicionar hook: `useCreateSupportTicket`

**Nota**: Esta funcionalidade pode ser adiada. O FAB + página separada já atende bem às necessidades do usuário.

---

### **FASE 5: Padronização de Estilos e Layout**

#### **Objetivo**: Alinhar estilos visuais entre as duas páginas (otimizado)

**Estratégia:**
- Criar variáveis CSS compartilhadas em vez de arquivo CSS comum
- Manter arquivos CSS separados, mas usando mesmas variáveis
- Garantir consistência visual sem duplicação excessiva

**Tarefas:**
1. ✅ **Criar variáveis CSS compartilhadas:**
   - Arquivo: `src/styles/support-variables.css` (novo)
   - **Cores de tema:**
     - `--support-primary: #E6A57E`
     - `--support-primary-hover: #d4945f`
     - `--support-bg: #f8fafc` / `#f7fafc`
     - `--support-card-bg: #ffffff`
     - `--support-border: #e2e8f0`
   
   - **Cores de status** (padronizadas):
     - `--status-open: #3B82F6` (azul)
     - `--status-in-progress: #F59E0B` (amarelo)
     - `--status-waiting: #8B5CF6` (roxo)
     - `--status-resolved: #10B981` (verde)
     - `--status-closed: #6B7280` (cinza)
   
   - **Cores de prioridade** (padronizadas):
     - `--priority-low: #10B981` (verde)
     - `--priority-medium: #F59E0B` (amarelo)
     - `--priority-high: #EF4444` (vermelho)
     - `--priority-urgent: #DC2626` (vermelho escuro)
   
   - **Espaçamentos:**
     - `--support-gap: 16px`
     - `--support-padding: 24px`
     - `--support-padding-small: 16px`
     - `--support-border-radius: 12px`

2. ✅ **Padronizar componentes visuais:**
   - **Cards de ticket:** Mesmo estilo de border, shadow, hover
   - **Badges:** Mesmos tamanhos, paddings, fontes
   - **Formulários:** Mesmos inputs, selects, textareas
   - **Botões:** Mesmos estilos base, variantes por tipo

3. ✅ **Padronizar responsividade:**
   - Breakpoints: 768px (tablet), 480px (mobile)
   - Comportamentos similares em mobile
   - Espaçamentos reduzidos proporcionalmente

**Arquivos a criar/modificar:**
- `src/styles/support-variables.css` (novo)
- `src/pages/seller/support/SellerSupport.css` (importar variáveis, ajustar)
- `src/pages/user/support/UserSupport.css` (importar variáveis, ajustar)
- `src/pages/user/support/UserSupportTickets.css` (importar variáveis, ajustar)

---

### **FASE 6: Melhorias de UX (Opcional - Incremental)**

#### **Objetivo**: Adicionar funcionalidades avançadas ao usuário (quando necessário)

**Considerações:**
- Estas melhorias podem ser adicionadas gradualmente
- Focar primeiro nas funcionalidades core (Fases 1-3)
- Avaliar necessidade real antes de implementar

**Tarefas (quando implementar):**
1. ✅ **Resumo estatístico na página principal:**
   - Card com 4 métricas: Total, Abertos, Em Andamento, Resolvidos
   - Layout: Grid 2x2 em mobile, 4 colunas em desktop
   - Estilo: Similar ao que existe em `UserSupportTickets`
   - Posicionamento: Após FAQ, antes da lista de tickets

2. ✅ **Melhorar feedback visual:**
   - **Loading states:**
     - Spinner consistente (mesmo componente)
     - Mensagens: "Carregando tickets...", "Carregando mensagens..."
   
   - **Empty states:**
     - Card destacado com ícone
     - Mensagem clara
     - Ação sugerida (botão para criar ticket)
   
   - **Mensagens de sucesso/erro:**
     - Substituir `alert()` por toast/notificação (futuro)
     - Mensagens padronizadas em português

3. ✅ **Busca avançada (se necessário):**
   - Atualmente: busca em assunto e número
   - Melhoria: adicionar busca em descrição
   - Usar `filteredTickets` que já busca em múltiplos campos

**Arquivos a modificar (quando implementar):**
- `src/pages/user/support/UserSupport.tsx`
- `src/pages/user/support/UserSupport.css`
- `src/components/ui/Toast.tsx` (novo, futuro)

---

## 📝 Observações Importantes

1. **Header**: Como mencionado, o header pode permanecer diferente entre vendedor e usuário.

2. **Páginas Separadas**: 
   - `/user/support/tickets` pode continuar existindo para compatibilidade
   - `/user/support/new` pode continuar existindo para criar tickets complexos

3. **Funcionalidades Específicas do Vendedor**:
   - Seção "Prazos importantes" no FAQ (específica para vendedores)
   - Dados de FAQ diferentes (`SELLER_FAQ_DATA` vs `FAQ_DATA`)

4. **Funcionalidades Específicas do Usuário**:
   - Resumo estatístico (pode ser adicionado também ao vendedor se fizer sentido)

---

## ✅ Checklist de Implementação (Revisado)

### 🔴 Fase 1: FAQ (Alta Prioridade)
- [ ] Criar interface `FAQSectionProps` genérico
- [ ] Criar componente `FAQSection.tsx` baseado em `SellerFAQSection`
- [ ] Implementar estrutura e layout:
  - [ ] Seção de prazos (condicional com `showDeadlines`)
  - [ ] Lista de categorias expansíveis
  - [ ] Lista de perguntas expansíveis
  - [ ] Formatação de resposta (quebras de linha, listas, links)
- [ ] Implementar busca inteligente:
  - [ ] Debounce 300ms
  - [ ] Busca em categorias, perguntas, respostas
  - [ ] Expansão automática
  - [ ] Scroll até resultado
- [ ] Migrar CSS para `FAQSection.css`
- [ ] Atualizar `SellerSupport` para usar `FAQSection`
- [ ] Atualizar `UserSupport` para usar `FAQSection`
- [ ] Criar função `getCategoryIcon` para cada tipo (emoji para usuário, React Icons para vendedor)

### 🟠 Fase 2: Lista de Tickets (Alta/Média Prioridade)
- [ ] Adicionar filtros de status em `UserSupport`:
  - [ ] Componente visual de botões
  - [ ] Estados: Todos, Abertos, Em Andamento, Resolvidos, Fechados
  - [ ] Lógica de filtro com `useMemo`
- [ ] Adicionar badge de categoria:
  - [ ] Criar componente `CategoryBadge` (opcional, pode ser inline)
  - [ ] Usar `ticket.category.color` ou fallback
  - [ ] Estilo consistente com vendedor
- [ ] **Opção A (Recomendada inicialmente):** Manter 2-3 últimos tickets + botão "Ver Todos"
- [ ] **Opção B:** Mudar para todos os tickets filtrados
- [ ] Criar função utilitária `formatSupportDate`:
  - [ ] Formato: "dd/mm/aaaa às hh:mm"
  - [ ] Aplicar em lista de tickets, detalhe, mensagens

### 🔴 Fase 3: Visualização Inline (Alta Prioridade)
- [ ] Adicionar estado `selectedTicket` em `UserSupport`
- [ ] Implementar visualização detalhada quando `selectedTicket` não é null:
  - [ ] Layout grid (info | mensagens)
  - [ ] Card de informações do ticket
  - [ ] Card de mensagens
  - [ ] Botão "Voltar" para lista
- [ ] Integrar hooks necessários:
  - [ ] `useSupportTicket(selectedTicket)`
  - [ ] `useSupportMessages(selectedTicket)`
  - [ ] `useCreateSupportMessage()`
  - [ ] `useMarkTicketResolved()`
  - [ ] `useDeleteTicket()`
- [ ] Implementar sistema de mensagens:
  - [ ] Lista scrollável de mensagens
  - [ ] Diferenciação visual (usuário vs suporte)
  - [ ] Formulário de nova mensagem
- [ ] Adicionar botões de ação:
  - [ ] "Marcar como Resolvido" (condicional)
  - [ ] "Deletar" ticket
  - [ ] Confirmations antes de executar

### 🟡 Fase 4: Criar Ticket Inline (Opcional - Baixa Prioridade)
- [ ] Adicionar estado `showNewTicket` (opcional)
- [ ] Implementar formulário inline (opcional)
- [ ] Validação de campos (opcional)
- [ ] Feedback de sucesso/erro (opcional)

### 🟠 Fase 5: Estilos (Média Prioridade)
- [ ] Criar arquivo `src/styles/support-variables.css`
- [ ] Definir variáveis CSS:
  - [ ] Cores de tema
  - [ ] Cores de status
  - [ ] Cores de prioridade
  - [ ] Espaçamentos
- [ ] Atualizar CSS de `SellerSupport` para usar variáveis
- [ ] Atualizar CSS de `UserSupport` para usar variáveis
- [ ] Garantir responsividade consistente

### 🟢 Fase 6: Melhorias UX (Opcional - Baixa Prioridade)
- [ ] Adicionar resumo estatístico (quando necessário)
- [ ] Melhorar loading states (quando necessário)
- [ ] Melhorar empty states (quando necessário)
- [ ] Implementar toast/notificações (futuro)
- [ ] Adicionar busca avançada em descrição (se necessário)

---

## 🚀 Priorização Recomendada (Revisada)

1. **Alta Prioridade**: 
   - ✅ **Fase 1**: Componente FAQ genérico (estrutura/layout pronta, textos podem vir depois)
   - ✅ **Fase 3**: Visualização inline de ticket + mensagens (funcionalidade essencial)
   - ✅ **Fase 2** (parcial): Badge de categoria + formatação de data

2. **Média Prioridade**: 
   - ✅ **Fase 2** (completa): Filtros de status + todos os tickets
   - ✅ **Fase 5**: Padronização de estilos e layout

3. **Baixa Prioridade**: 
   - ⏸️ **Fase 4**: Criar ticket inline (FAB já resolve)
   - ⏸️ **Fase 6**: Melhorias incrementais de UX

## 📐 Estrutura e Layout do FAQ (Preparada)

### **Componente FAQSection - Interface Props:**

```typescript
interface FAQSectionProps {
  // Dados do FAQ (genérico para ambos)
  faqData: Array<{
    id: string;
    name: string;
    icon?: string;
    color?: string; // Usuário tem, Vendedor não
    questions: Array<{
      id: string;
      question: string;
      answer: string;
    }>;
  }>;
  
  // Busca (controlado pelo componente pai)
  searchQuery?: string;
  
  // Seção de prazos (apenas vendedor)
  showDeadlines?: boolean;
  deadlinesData?: Array<{
    action: string;
    deadline: string;
  }>;
  
  // Função para renderizar ícones (diferente para cada tipo)
  getCategoryIcon?: (iconName: string) => React.ReactNode;
}
```

### **Layout Visual:**

1. **Seção de Prazos** (se `showDeadlines={true}`):
   - Card expansível com ícone de relógio
   - Tabela responsiva (2 colunas: Ação | Prazo)
   - Animação slideDown ao expandir

2. **Categorias FAQ:**
   - Card branco com border 2px
   - Header clicável: Ícone + Nome + Chevron
   - Border esquerda colorida (4px, usar `color` do FAQ_DATA ou padrão)
   - Hover: border muda para #E6A57E, shadow sutil

3. **Perguntas (dentro de categoria):**
   - Item expansível dentro do card da categoria
   - Background branco quando expandido
   - Header: Texto da pergunta + Chevron
   - Resposta formatada:
     - Suporta quebras de linha
     - Listas (bullets customizados)
     - Links clicáveis (email: mailto, telefone: tel)

4. **Busca Inteligente:**
   - Debounce 300ms
   - Filtra e destaca resultados
   - Expande automaticamente categoria/pergunta encontrada
   - Scroll suave até resultado

### **Estilos Comuns:**
- Cores: #E6A57E (tema), #1a202c (texto escuro), #718096 (texto claro)
- Espaçamentos: 16px gaps padrão, padding 18-24px em headers
- Responsivo: Mobile-first, breakpoints em 768px

---

---

## 📌 Resumo das Otimizações Realizadas

### **1. Adaptação para Necessidades do Usuário**
- ✅ Mantida flexibilidade: usuário pode ter visualização simplificada inicialmente
- ✅ Opções A/B para lista de tickets (simplificada vs completa)
- ✅ Funcionalidades opcionais claramente marcadas

### **2. Estrutura e Layout do FAQ Preparada**
- ✅ Interface TypeScript definida (`FAQSectionProps`)
- ✅ Layout detalhado documentado (seção de prazos, categorias, perguntas)
- ✅ Busca inteligente especificada (debounce, expansão automática)
- ✅ Suporte para diferentes tipos de ícones (emoji vs React Icons)
- ✅ Formatação de resposta especificada (quebras, listas, links)

### **3. Componentização Otimizada**
- ✅ Componente FAQ genérico (reutilizável)
- ✅ Variáveis CSS compartilhadas (em vez de CSS comum)
- ✅ Funções utilitárias compartilhadas (`formatSupportDate`)

### **4. Priorização Revisada**
- ✅ **Alta Prioridade**: FAQ, Visualização Inline, Badges/Categorias
- ✅ **Média Prioridade**: Filtros completos, Estilos
- ✅ **Baixa Prioridade**: Criar ticket inline, Melhorias UX

### **5. Considerações de Diferenças**
- ✅ Vendedor: Seção "Prazos importantes" (específica)
- ✅ Usuário: FAQ_DATA com cores, ícones emoji
- ✅ Vendedor: SELLER_FAQ_DATA sem cores, React Icons
- ✅ Ambos: Funcionalidades core padronizadas

---

**Documento criado em**: 2024  
**Última atualização**: 2024 (Revisado e Otimizado)
