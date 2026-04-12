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

**Também extrair:** `SignupSuccessScreen.tsx` — tela exibida logo após o cadastro (redireciona para pending na próxima visita)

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
- **Linha principal:** URL monospace (fundo rgba branco 15%) + botão "Copiar" (borda branca 50%) + botão "Compartilhar" (fundo branco 20%) — tudo na mesma linha, alinhado
- **Hint:** "Compartilhe e ganhe comissão a cada compra!" (opacidade 0.75)
- **Mobile:** URL em linha própria, botões abaixo em row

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
- Badges de status: Pendente (#f0f4f8/#475569), Disponível (#f0fdf4/#15803d), Pago (#eff6ff/#1e60a8), Cancelado (#f9fafb/#6b7280)
- Empty state centralizado
- Mobile: tabela vira cards com data-label (manter pattern atual)

### Responsividade
- **≤768px:** Share card — URL em linha própria, botões abaixo em flex row
- **≤768px:** Stats grid 2x2 mantém (já funciona)
- **≤480px:** Stats grid 1 coluna, share buttons viram coluna

---

## 6. Tela 4: Settings (configurações)

**Arquivo:** `src/pages/user/affiliate/AffiliateSettingsPage.tsx` + `AffiliateSettingsPage.module.css` (NOVO)

**Migração obrigatória:** Converter todo Tailwind inline + `style={}` para CSS Modules.

**Layout (manter estrutura atual, melhorar visual):**

### Header
- Título "Configurações" + link "← Voltar ao painel"

### Seção PIX
- Card branco (border-radius 16px como os outros)
- Input + botão "Salvar" na mesma linha
- Warning de PIX não configurado: migrar de inline style para CSS Module (fundo amber, borda amber)

### Seção Saques
- Card com saldo disponível + botão "Solicitar saque"
- Tabela de histórico de saques (manter colunas: Data, Valor, PIX, Status)
- Status badges com cores consistentes com o dashboard
- Modal de saque: manter funcionalidade, migrar styling para CSS Module

### Seção Nível
- Card com badge do tier atual + barra de progresso
- **Nota:** Essa info agora também aparece no dashboard (card de nível com barra). Manter aqui com mais detalhe (texto do tier máximo, etc.)

### Responsividade
- max-width: 768px (3xl no Tailwind atual → manter equivalente)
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

## 8. O que NÃO muda

- Hooks (`use-affiliate-profile`, `use-affiliate-dashboard-stats`, `use-affiliate-commissions`, `use-affiliate-withdrawals`) — sem alterações
- Rotas — mesmos paths
- Funcionalidade — mesma lógica de signup, copy, share, withdrawal
- Dados — mesmas queries e mutations
- Admin pages — fora do escopo
- Landing page pública — fora do escopo
