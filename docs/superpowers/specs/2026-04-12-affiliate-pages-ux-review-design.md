# Affiliate Pages UX Review — Design Spec

**Date:** 2026-04-12
**Branch:** revisaoux13
**Scope:** Revisão visual/UX das 4 telas de afiliados. Sem features novas.

---

## 1. Visão Geral

Refatorar as 4 telas do fluxo de afiliados para melhorar hierarquia visual, consistência de styling (tudo CSS Modules) e experiência do usuário. Extrair sub-componentes monolíticos para arquivos individuais.

### Telas afetadas
1. **Signup** — Não é afiliado, CTA para se cadastrar
2. **Status screens** — Pending, Rejected, Suspended
3. **Dashboard** — Painel do afiliado aprovado
4. **Settings** — Configurações (PIX, saques, nível)

---

## 2. Componente compartilhado: Timeline de Progresso

Todas as telas de status (signup, pending, rejected, suspended) ganham uma **barra de progresso horizontal** no topo com 4 steps:

| Step | Label | Estado por tela |
|------|-------|-----------------|
| 1 | Cadastro | ativo na Signup, completo nas demais |
| 2 | Análise | ativo na Pending, completo se aprovado, erro se rejected/suspended |
| 3 | Aprovação | ativo quando aprovado, erro se rejected/suspended |
| 4 | Ativo | ativo apenas no dashboard |

**Visual:**
- Step completo: círculo preenchido brand (#e6a57e) com check, label brand
- Step ativo: círculo com borda brand, número interno, label brand
- Step futuro: círculo cinza (#f1f5f9), número cinza (#a0aec0), label cinza
- Step erro (rejected/suspended): círculo vermelho/amber com X
- Linhas conectoras: brand se conectando steps completos, cinza (#e2e8f0) para futuros

**Componente:** `src/components/affiliate/AffiliateTimeline.tsx` + `AffiliateTimeline.module.css`

**Props:**
```typescript
interface AffiliateTimelineProps {
  currentStep: 1 | 2 | 3 | 4;
  status?: 'active' | 'error';
}
```

---

## 3. Tela 1: Signup (não é afiliado)

**Arquivo:** `src/components/affiliate/SignupScreen.tsx` + `SignupScreen.module.css`

**Layout:**
- Timeline no topo com step 1 (Cadastro) ativo
- Título: "Programa de Afiliados"
- Descrição curta
- Card branco com:
  - 3 feature items (icones em grid 3-col desktop, stack vertical mobile)
  - Tabela de tiers/níveis de comissão
  - Botão CTA "Quero ser afiliado" (background brand)
  - Hint sobre PIX ser pedido após aprovação
- Manter mesma funcionalidade e dados (tiers, signup handler, error state)

**Mudanças visuais vs atual:**
- Adição da timeline no topo
- Melhor spacing e hierarquia (o card atual já é bom, refinar)
- Sem mudanças funcionais

---

## 4. Tela 2: Status Screens (Pending, Rejected, Suspended)

**Arquivos:**
- `src/components/affiliate/PendingScreen.tsx` + `PendingScreen.module.css`
- `src/components/affiliate/RejectedScreen.tsx` + `RejectedScreen.module.css`
- `src/components/affiliate/SuspendedScreen.tsx` + `SuspendedScreen.module.css`

### Pending
- Timeline: step 1 completo, step 2 (Análise) ativo
- Card central com: badge "Em análise", detalhes (status, data cadastro, prazo 48h)
- CTA: "Explorar marketplace" (link para /)
- Hint text

### Rejected
- Timeline: step 1 completo, step 2 com estado erro (icone X, cor vermelha)
- Card com badge "Não aprovado"
- CTA: "Falar com suporte" (link /user/support/new)

### Suspended
- Timeline: step 1-3 completos, step 4 com estado erro
- Card com badge "Suspensa"
- CTA: "Falar com suporte"

**Também extrair:** `SignupSuccessScreen.tsx` + `SignupSuccessScreen.module.css`
- Tela exibida logo após o cadastro (`justSignedUp === true`)
- Icone de relógio + título "Cadastro enviado!" + descrição
- **Link:** "Voltar para minha conta" → `/user/personal-data` (preservar destino exato)
- Na próxima visita o usuário verá PendingScreen (estado `justSignedUp` não persiste)

---

## 5. Tela 3: Dashboard (afiliado aprovado)

**Arquivo:** `src/pages/user/affiliate/AffiliateDashboardPage.tsx` (refatorado) + `AffiliateDashboardPage.module.css` (reescrito)

**Layout novo (de cima para baixo):**

### Header
- Título "Painel do Afiliado" + link "Configurações" alinhado à direita (mesmo que hoje)

### Share Card (destaque principal)
- **Background:** gradient brand `linear-gradient(135deg, #e6a57e, #d4926a)`
- **Cor do texto:** branco
- **Label:** "Seu link de afiliado" (uppercase, opacidade 0.85)
- **Linha principal:** URL monospace (fundo rgba branco 15%) + botão "Copiar código" (borda branca 50%) + botão "Compartilhar" (fundo branco 20%) — tudo na mesma linha, alinhado
- **Comportamento dos botões (preservar exato):**
  - "Copiar código" → `navigator.clipboard.writeText(referralCode)` — copia só o CÓDIGO, não o link. Feedback "Copiado!" por 2s via state `copied`
  - "Compartilhar" → tenta `navigator.share({ title, text, url: referralLink })` com fallback para `navigator.clipboard.writeText(referralLink)`. Se não tem share API, copia o LINK completo + seta `copied=true`
- **Hint:** "Compartilhe e ganhe comissão a cada compra!" (opacidade 0.75)
- **Código do afiliado:** exibir abaixo do hint: "Código: {referralCode}" (monospace, cinza)
- **Mobile (≤768px):** URL em linha própria, botões abaixo em flex row
- **Mobile (≤480px):** botões viram coluna

### Stats Grid (2x2)
- **Grid:** 2 colunas, gap 0.75rem
- **Cards:** fundo branco, borda #e2e8f0, border-radius 10px
- **Card 1 — Saldo disponível:** valor em verde (#16a34a)
- **Card 2 — Saldo pendente:** valor em brand (#e6a57e)
- **Card 3 — Vendas este mês:** valor em dark (#1a202c)
- **Card 4 — Nível:** nome do tier + % comissão no canto + barra de progresso para próximo tier
  - Barra: altura 4px, fundo #f1f5f9, preenchimento brand
  - Texto: "X / Y vendas para [NextTier]" + percentual
  - Se tier máximo: "Você está no tier máximo!" em brand

### Tabela de Comissões Recentes
- Card branco com header "Comissões recentes"
- Table header em #f7fafc, uppercase, letter-spacing
- Colunas: Pedido, Data, Valor base, Comissão (com %), Status
- **Pedido fallback:** `c.order_number ?? c.order_id.slice(0, 8).toUpperCase()` — preservar fallback exato para quando order_number é null
- Badges de status: Pendente (#f0f4f8/#475569), Disponível (#f0fdf4/#15803d), Pago (#eff6ff/#1e60a8), Cancelado (#f9fafb/#6b7280)
- **Skeleton loading:** 4x skeleton bars enquanto `commissionsLoading`
- Empty state centralizado com texto + subtexto
- Mobile: tabela vira cards com `data-label` attributes (manter pattern atual)

### Responsividade
- **≤768px:** Share card — URL em linha própria, botões abaixo em flex row
- **≤768px:** Stats grid 2x2 mantém (já funciona)
- **≤480px:** Stats grid 1 coluna, share buttons viram coluna

---

## 6. Tela 4: Settings (configurações)

**Arquivo:** `src/pages/user/affiliate/AffiliateSettingsPage.tsx` + `AffiliateSettingsPage.module.css` (NOVO)

**Migração obrigatória:** Converter todo Tailwind inline + `style={}` para CSS Modules.

**Guard (preservar):** `useEffect` redireciona para `/user/affiliate/signup` se `!isLoading && !isApproved`. Early return `null` se não aprovado.

**Layout (manter estrutura atual, melhorar visual):**

### Header
- Título "Configurações" + link "← Voltar ao painel" → `/user/affiliate`

### Seção PIX
- Card branco (border-radius 16px como os outros)
- Input + botão "Salvar" na mesma linha
- Warning de PIX não configurado: migrar de inline style para CSS Module (fundo amber, borda amber)

### Seção Saques
- Card com saldo disponível + botão "Solicitar saque"
- Tabela de histórico de saques (manter colunas: Data, Valor, PIX, Status)
- Status badges com cores consistentes com o dashboard. Migrar `statusConfig` de Tailwind classes para CSS Module classes
- **Modal de saque (preservar toda funcionalidade):**
  - Overlay com backdrop-blur, click no overlay fecha modal
  - Input de valor: aceita vírgula e ponto como separador decimal
  - Validação em cascata: `isNaN` → `< MIN_WITHDRAWAL (R$50)` → `> balance` → `!pixKey`
  - PIX key readonly (pre-filled do profile)
  - Exibe `withdrawError` local OU `requestError` do hook
  - Botão confirmar: disabled se `isRequesting || !pixKey`
  - Botão cancelar: disabled se `isRequesting`
  - Pre-fill do valor: `balance.toFixed(2).replace('.', ',')`

### Seção Nível
- Card com badge do tier atual + barra de progresso
- **Nota:** Essa info agora também aparece no dashboard (card de nível com barra). Manter aqui com mais detalhe (texto do tier máximo, etc.)
- **Cálculo do progresso (preservar exato):** `Math.min(100, Math.round((totalSalesCount / nextTierMinSales) * 100))` — mesma fórmula no dashboard e settings
- **PIX key input:** `useState(profile?.pix_key ?? '')` — inicializa com valor do profile no primeiro render. Comportamento existente preservado

### Responsividade
- max-width equivalente ao `max-w-3xl` atual (48rem / 768px)
- Seções empilhadas verticalmente

---

## 7. Estrutura de Arquivos (resultado final)

```
src/
├── components/
│   └── affiliate/
│       ├── AffiliateTimeline.tsx          (NOVO)
│       ├── AffiliateTimeline.module.css   (NOVO)
│       ├── SignupScreen.tsx               (extraído)
│       ├── SignupScreen.module.css        (extraído)
│       ├── SignupSuccessScreen.tsx        (extraído)
│       ├── SignupSuccessScreen.module.css (extraído)
│       ├── PendingScreen.tsx             (extraído)
│       ├── PendingScreen.module.css      (extraído)
│       ├── RejectedScreen.tsx            (extraído)
│       ├── RejectedScreen.module.css     (extraído)
│       ├── SuspendedScreen.tsx           (extraído)
│       └── SuspendedScreen.module.css    (extraído)
├── pages/
│   └── user/
│       └── affiliate/
│           ├── AffiliateDashboardPage.tsx         (refatorado — importa sub-componentes)
│           ├── AffiliateDashboardPage.module.css  (reescrito)
│           ├── AffiliateSettingsPage.tsx           (migrado para CSS Modules)
│           └── AffiliateSettingsPage.module.css    (NOVO)
```

---

## 8. Arquivos NÃO alterados (preservar intactos)

- **Hooks:** `use-affiliate-profile`, `use-affiliate-dashboard-stats`, `use-affiliate-commissions`, `use-affiliate-withdrawals` — sem alterações
- **Rotas:** mesmos paths, mesmos componentes nas rotas
- **AffiliateSignupPage.tsx:** redirect-only page (`navigate('/user/affiliate', { replace: true })`). Não mexer.
- **Funcionalidade:** mesma lógica de signup, copy, share, withdrawal. Todos os handlers preservados com comportamento idêntico
- **Dados:** mesmas queries, mutations e cache invalidations
- **Admin pages:** fora do escopo
- **Landing page pública:** fora do escopo

## 9. Checklist de verificação pós-implementação

- [ ] Signup: botão "Quero ser afiliado" chama `signup({})` e exibe erros
- [ ] Signup: tabela de tiers renderiza quando `tiers.length > 0`
- [ ] SignupSuccess: link "Voltar para minha conta" aponta para `/user/personal-data`
- [ ] Pending: exibe `createdAt` formatado quando disponível
- [ ] Rejected/Suspended: link "Falar com suporte" aponta para `/user/support/new`
- [ ] Dashboard: "Copiar código" copia `referralCode` (não o link inteiro)
- [ ] Dashboard: "Compartilhar" usa `navigator.share()` com fallback clipboard
- [ ] Dashboard: comissão exibe `order_number ?? order_id.slice(0,8).toUpperCase()`
- [ ] Dashboard: skeleton loaders em stats e comissões separadamente
- [ ] Dashboard: stats grid 2x2 com barra de progresso no card de nível
- [ ] Dashboard: empty state de comissões com texto + subtexto
- [ ] Settings: redirect guard para não-aprovados funciona
- [ ] Settings: PIX warning aparece quando `!pixKey`
- [ ] Settings: modal de saque com validação em cascata completa
- [ ] Settings: overlay click fecha modal
- [ ] Settings: rejection_reason exibido para saques rejeitados
- [ ] Settings: barra de progresso usa mesma fórmula do dashboard
- [ ] Responsividade: ≤768px share card empilha, tabela vira cards
- [ ] Responsividade: ≤480px stats grid 1 coluna
- [ ] Todos os arquivos usam CSS Modules (zero Tailwind, zero inline styles)
