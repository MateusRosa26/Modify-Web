# Affiliate Pages UX Review — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refatorar as 4 telas de afiliados com melhor hierarquia visual, timeline de progresso, share card destacado, e migrar Settings de Tailwind para CSS Modules.

**Architecture:** Extrair 6 sub-componentes de `AffiliateDashboardPage.tsx` para `src/components/affiliate/`, criar componente compartilhado `AffiliateTimeline`, reescrever CSS do dashboard, criar CSS Module para Settings. Sem alterações em hooks, rotas ou lógica de dados.

**Tech Stack:** React 19, CSS Modules, react-icons/fi

**Spec:** `docs/superpowers/specs/2026-04-12-affiliate-pages-ux-review-design.md`

---

### Task 1: Criar componente AffiliateTimeline

**Files:**
- Create: `src/components/affiliate/AffiliateTimeline.tsx`
- Create: `src/components/affiliate/AffiliateTimeline.module.css`

- [ ] **Step 1: Criar AffiliateTimeline.tsx**

```tsx
import React from 'react';
import { FiCheck, FiX } from 'react-icons/fi';
import s from './AffiliateTimeline.module.css';

interface AffiliateTimelineProps {
  currentStep: 1 | 2 | 3 | 4;
  status?: 'active' | 'error';
}

const steps = [
  { number: 1, label: 'Cadastro' },
  { number: 2, label: 'Análise' },
  { number: 3, label: 'Aprovação' },
  { number: 4, label: 'Ativo' },
];

export const AffiliateTimeline: React.FC<AffiliateTimelineProps> = ({ currentStep, status = 'active' }) => {
  const getStepState = (stepNumber: number): 'complete' | 'active' | 'error' | 'future' => {
    if (stepNumber < currentStep) return 'complete';
    if (stepNumber === currentStep) {
      return status === 'error' ? 'error' : 'active';
    }
    return 'future';
  };

  const getLineState = (afterStep: number): 'complete' | 'future' => {
    return afterStep < currentStep ? 'complete' : 'future';
  };

  return (
    <div className={s.timeline}>
      {steps.map((step, i) => (
        <React.Fragment key={step.number}>
          <div className={s.step}>
            <div className={`${s.circle} ${s[`circle--${getStepState(step.number)}`]}`}>
              {getStepState(step.number) === 'complete' ? (
                <FiCheck size={16} />
              ) : getStepState(step.number) === 'error' ? (
                <FiX size={16} />
              ) : (
                step.number
              )}
            </div>
            <span className={`${s.label} ${s[`label--${getStepState(step.number)}`]}`}>
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`${s.line} ${s[`line--${getLineState(step.number)}`]}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
```

- [ ] **Step 2: Criar AffiliateTimeline.module.css**

```css
.timeline {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 0;
  margin-bottom: 2rem;
  padding: 0 1rem;
}

.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
}

.circle {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 700;
  transition: all 0.3s ease;
}

.circle--complete {
  background: #e6a57e;
  color: #fff;
}

.circle--active {
  background: #fff;
  border: 2.5px solid #e6a57e;
  color: #e6a57e;
}

.circle--error {
  background: #fee2e2;
  border: 2.5px solid #ef4444;
  color: #ef4444;
}

.circle--future {
  background: #f1f5f9;
  color: #a0aec0;
}

.label {
  font-size: 0.7rem;
  font-weight: 600;
  margin-top: 0.4rem;
  white-space: nowrap;
}

.label--complete,
.label--active {
  color: #e6a57e;
}

.label--error {
  color: #ef4444;
}

.label--future {
  color: #a0aec0;
  font-weight: 500;
}

.line {
  flex: 1;
  height: 2px;
  margin: 0 0.25rem;
  margin-top: 17px; /* center with circle: (36px / 2) - (2px / 2) */
  min-width: 2rem;
}

.line--complete {
  background: #e6a57e;
}

.line--future {
  background: #e2e8f0;
}

@media (max-width: 480px) {
  .timeline {
    padding: 0 0.5rem;
  }

  .circle {
    width: 30px;
    height: 30px;
    font-size: 0.75rem;
  }

  .label {
    font-size: 0.6rem;
  }

  .line {
    margin-top: 14px;
    min-width: 1.25rem;
  }
}
```

- [ ] **Step 3: Verificar build**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No errors related to AffiliateTimeline

- [ ] **Step 4: Commit**

```bash
git add src/components/affiliate/AffiliateTimeline.tsx src/components/affiliate/AffiliateTimeline.module.css
git commit -m "feat(affiliate): add AffiliateTimeline progress component"
```

---

### Task 2: Extrair SignupScreen e SignupSuccessScreen

**Files:**
- Create: `src/components/affiliate/SignupScreen.tsx`
- Create: `src/components/affiliate/SignupScreen.module.css`
- Create: `src/components/affiliate/SignupSuccessScreen.tsx`
- Create: `src/components/affiliate/SignupSuccessScreen.module.css`

- [ ] **Step 1: Criar SignupScreen.tsx**

Extrair de `AffiliateDashboardPage.tsx` linhas 119-178, adicionar Timeline, dar export nomeado.

```tsx
import React from 'react';
import { FiDollarSign, FiUsers, FiTrendingUp } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SignupScreen.module.css';

interface SignupScreenProps {
  tiers: Array<{ id: string; name: string; commission_percent: number; min_sales_count: number }>;
  onSignup: () => void;
  isSigningUp: boolean;
  error: string;
}

export const SignupScreen: React.FC<SignupScreenProps> = ({ tiers, onSignup, isSigningUp, error }) => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={1} />

    <div className={s.iconWrapper}>
      <FiDollarSign />
    </div>
    <h2 className={s.title}>Programa de Afiliados</h2>
    <p className={s.description}>
      Ganhe comissões indicando produtos da Modify para seus seguidores e amigos.
    </p>

    <div className={s.card}>
      <div className={s.features}>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiDollarSign /></div>
          <p className={s.featureLabel}>Comissão por cada venda gerada</p>
        </div>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiUsers /></div>
          <p className={s.featureLabel}>Link exclusivo para compartilhar</p>
        </div>
        <div className={s.featureItem}>
          <div className={s.featureIcon}><FiTrendingUp /></div>
          <p className={s.featureLabel}>Suba de nível e ganhe mais</p>
        </div>
      </div>

      {tiers.length > 0 && (
        <div className={s.tiersPreview}>
          <p className={s.tiersTitle}>Níveis de comissão</p>
          {tiers.map((tier) => (
            <div key={tier.id} className={s.tierRow}>
              <span className={s.tierName}>{tier.name}</span>
              <span className={s.tierDetail}>
                {tier.commission_percent}% — a partir de {tier.min_sales_count} vendas
              </span>
            </div>
          ))}
        </div>
      )}

      <button onClick={onSignup} disabled={isSigningUp} className={s.btnSignup}>
        {isSigningUp ? 'Enviando...' : 'Quero ser afiliado'}
      </button>
      {error && <p className={s.error}>{error}</p>}
      <p className={s.hint}>
        Sua chave PIX será solicitada após a aprovação do cadastro.
      </p>
    </div>
  </div>
);
```

- [ ] **Step 2: Criar SignupScreen.module.css**

```css
.screen {
  max-width: 560px;
  margin: 0 auto;
  text-align: center;
}

.iconWrapper {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1.5rem;
  font-size: 2rem;
  line-height: 1;
  background: #fef7f2;
  color: #e6a57e;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 0.5rem 0;
}

.description {
  font-size: 0.9375rem;
  color: #718096;
  line-height: 1.6;
  margin: 0 0 1.5rem 0;
}

.card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 2rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  text-align: center;
  margin-bottom: 1.5rem;
}

.features {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.25rem;
  margin-bottom: 2rem;
  text-align: center;
}

.featureItem {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.featureIcon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: #fef7f2;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
  color: #e6a57e;
}

.featureLabel {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #4a5568;
  margin: 0;
  line-height: 1.4;
}

.tiersPreview {
  background: #f7fafc;
  border-radius: 10px;
  padding: 1.25rem;
  margin-bottom: 1.5rem;
  text-align: left;
}

.tiersTitle {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #4a5568;
  margin: 0 0 0.75rem 0;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.tierRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.375rem 0;
  font-size: 0.875rem;
}

.tierName {
  color: #1a202c;
  font-weight: 500;
}

.tierDetail {
  color: #718096;
  font-weight: 500;
}

.btnSignup {
  width: 100%;
  padding: 0.875rem;
  border: none;
  border-radius: 10px;
  background: #e6a57e;
  color: #fff;
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  font-family: inherit;
}

.btnSignup:hover {
  background: #d4946d;
}

.btnSignup:disabled {
  background: #d1d5db;
  cursor: not-allowed;
}

.error {
  font-size: 0.75rem;
  color: #dc2626;
  margin: 0.5rem 0 0 0;
}

.hint {
  font-size: 0.75rem;
  color: #a0aec0;
  margin: 1rem 0 0 0;
}

@media (max-width: 480px) {
  .features {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .featureItem {
    flex-direction: row;
    text-align: left;
  }

  .featureIcon {
    width: 40px;
    height: 40px;
    min-width: 40px;
    font-size: 1rem;
  }
}
```

- [ ] **Step 3: Criar SignupSuccessScreen.tsx**

```tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FiClock } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SignupSuccessScreen.module.css';

export const SignupSuccessScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} />

    <div className={s.iconWrapper}>
      <FiClock />
    </div>
    <h2 className={s.title}>Cadastro enviado!</h2>
    <p className={s.description}>
      Seu cadastro como afiliado foi enviado para análise. Você receberá um e-mail quando for aprovado.
    </p>
    <Link to="/user/personal-data" className={s.btnBack}>
      Voltar para minha conta
    </Link>
  </div>
);
```

- [ ] **Step 4: Criar SignupSuccessScreen.module.css**

```css
.screen {
  max-width: 560px;
  margin: 0 auto;
  text-align: center;
}

.iconWrapper {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1.5rem;
  font-size: 2rem;
  line-height: 1;
  background: #f0f4f8;
  color: #64748b;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 0.5rem 0;
}

.description {
  font-size: 0.9375rem;
  color: #718096;
  line-height: 1.6;
  margin: 0 0 1.5rem 0;
}

.btnBack {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  background: #e6a57e;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  font-family: inherit;
  text-decoration: none;
}

.btnBack:hover {
  background: #d4946d;
}
```

- [ ] **Step 5: Verificar build**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No errors related to new components

- [ ] **Step 6: Commit**

```bash
git add src/components/affiliate/SignupScreen.tsx src/components/affiliate/SignupScreen.module.css src/components/affiliate/SignupSuccessScreen.tsx src/components/affiliate/SignupSuccessScreen.module.css
git commit -m "feat(affiliate): extract SignupScreen and SignupSuccessScreen components"
```

---

### Task 3: Extrair PendingScreen, RejectedScreen, SuspendedScreen

**Files:**
- Create: `src/components/affiliate/PendingScreen.tsx`
- Create: `src/components/affiliate/PendingScreen.module.css`
- Create: `src/components/affiliate/RejectedScreen.tsx`
- Create: `src/components/affiliate/RejectedScreen.module.css`
- Create: `src/components/affiliate/SuspendedScreen.tsx`
- Create: `src/components/affiliate/SuspendedScreen.module.css`

- [ ] **Step 1: Criar PendingScreen.tsx**

```tsx
import React from 'react';
import { FiClock } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './PendingScreen.module.css';

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

interface PendingScreenProps {
  createdAt?: string;
}

export const PendingScreen: React.FC<PendingScreenProps> = ({ createdAt }) => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} />

    <div className={s.iconWrapper}>
      <FiClock />
    </div>
    <h2 className={s.title}>Cadastro em análise</h2>
    <p className={s.description}>
      Seu cadastro como afiliado está sendo analisado pela equipe Modify.
      Você receberá um e-mail assim que for aprovado.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiClock size={14} /> Em análise
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Aguardando aprovação</span>
      </div>
      {createdAt && (
        <div className={s.detailRow}>
          <span className={s.detailLabel}>Data do cadastro</span>
          <span className={s.detailValue}>{formatDate(createdAt)}</span>
        </div>
      )}
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Prazo estimado</span>
        <span className={s.detailValue}>Até 48h úteis</span>
      </div>
    </div>
    <p className={s.hint}>
      Enquanto isso, você pode explorar o marketplace e conhecer os produtos que poderá divulgar.
    </p>
  </div>
);
```

- [ ] **Step 2: Criar PendingScreen.module.css**

```css
.screen {
  max-width: 560px;
  margin: 0 auto;
  text-align: center;
}

.iconWrapper {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1.5rem;
  font-size: 2rem;
  line-height: 1;
  background: #f0f4f8;
  color: #64748b;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 0.5rem 0;
}

.description {
  font-size: 0.9375rem;
  color: #718096;
  line-height: 1.6;
  margin: 0 0 1.5rem 0;
}

.card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  text-align: left;
  margin-bottom: 1.5rem;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.875rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  margin-bottom: 1rem;
  background: #f0f4f8;
  color: #475569;
}

.detailRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.625rem 0;
  border-bottom: 1px solid #f1f5f9;
}

.detailRow:last-child {
  border-bottom: none;
}

.detailLabel {
  font-size: 0.8125rem;
  color: #718096;
}

.detailValue {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1a202c;
}

.hint {
  font-size: 0.8125rem;
  color: #a0aec0;
  margin: 0;
  line-height: 1.5;
}
```

- [ ] **Step 3: Criar RejectedScreen.tsx**

```tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FiXCircle } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './RejectedScreen.module.css';

export const RejectedScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={2} status="error" />

    <div className={s.iconWrapper}>
      <FiXCircle />
    </div>
    <h2 className={s.title}>Cadastro não aprovado</h2>
    <p className={s.description}>
      Infelizmente seu cadastro não foi aprovado neste momento.
      Caso tenha dúvidas, entre em contato com nosso suporte.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiXCircle size={14} /> Não aprovado
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Recusado</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnAction}>
      Falar com suporte
    </Link>
  </div>
);
```

- [ ] **Step 4: Criar RejectedScreen.module.css**

```css
.screen {
  max-width: 560px;
  margin: 0 auto;
  text-align: center;
}

.iconWrapper {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1.5rem;
  font-size: 2rem;
  line-height: 1;
  background: #fee2e2;
  color: #ef4444;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 0.5rem 0;
}

.description {
  font-size: 0.9375rem;
  color: #718096;
  line-height: 1.6;
  margin: 0 0 1.5rem 0;
}

.card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  text-align: left;
  margin-bottom: 1.5rem;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.875rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  margin-bottom: 1rem;
  background: #fee2e2;
  color: #ef4444;
}

.detailRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.625rem 0;
}

.detailLabel {
  font-size: 0.8125rem;
  color: #718096;
}

.detailValue {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1a202c;
}

.btnAction {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  background: #e6a57e;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  font-family: inherit;
  text-decoration: none;
}

.btnAction:hover {
  background: #d4946d;
}
```

- [ ] **Step 5: Criar SuspendedScreen.tsx**

```tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle } from 'react-icons/fi';
import { AffiliateTimeline } from './AffiliateTimeline';
import s from './SuspendedScreen.module.css';

export const SuspendedScreen: React.FC = () => (
  <div className={s.screen}>
    <AffiliateTimeline currentStep={4} status="error" />

    <div className={s.iconWrapper}>
      <FiAlertTriangle />
    </div>
    <h2 className={s.title}>Conta suspensa</h2>
    <p className={s.description}>
      Sua conta de afiliado foi suspensa. Entre em contato com nosso suporte para mais informações.
    </p>
    <div className={s.card}>
      <span className={s.badge}>
        <FiAlertTriangle size={14} /> Suspensa
      </span>
      <div className={s.detailRow}>
        <span className={s.detailLabel}>Status</span>
        <span className={s.detailValue}>Suspensa</span>
      </div>
    </div>
    <Link to="/user/support/new" className={s.btnAction}>
      Falar com suporte
    </Link>
  </div>
);
```

- [ ] **Step 6: Criar SuspendedScreen.module.css**

```css
.screen {
  max-width: 560px;
  margin: 0 auto;
  text-align: center;
}

.iconWrapper {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1.5rem;
  font-size: 2rem;
  line-height: 1;
  background: #fef3c7;
  color: #f59e0b;
}

.title {
  font-size: 1.375rem;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 0.5rem 0;
}

.description {
  font-size: 0.9375rem;
  color: #718096;
  line-height: 1.6;
  margin: 0 0 1.5rem 0;
}

.card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  padding: 1.5rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  text-align: left;
  margin-bottom: 1.5rem;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.375rem 0.875rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 600;
  margin-bottom: 1rem;
  background: #fef3c7;
  color: #f59e0b;
}

.detailRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.625rem 0;
}

.detailLabel {
  font-size: 0.8125rem;
  color: #718096;
}

.detailValue {
  font-size: 0.8125rem;
  font-weight: 600;
  color: #1a202c;
}

.btnAction {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  background: #e6a57e;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  font-family: inherit;
  text-decoration: none;
}

.btnAction:hover {
  background: #d4946d;
}
```

- [ ] **Step 7: Verificar build**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No errors related to new components

- [ ] **Step 8: Commit**

```bash
git add src/components/affiliate/PendingScreen.tsx src/components/affiliate/PendingScreen.module.css src/components/affiliate/RejectedScreen.tsx src/components/affiliate/RejectedScreen.module.css src/components/affiliate/SuspendedScreen.tsx src/components/affiliate/SuspendedScreen.module.css
git commit -m "feat(affiliate): extract PendingScreen, RejectedScreen, SuspendedScreen"
```

---

### Task 4: Refatorar AffiliateDashboardPage (importar sub-componentes + novo layout dashboard)

**Files:**
- Rewrite: `src/pages/user/affiliate/AffiliateDashboardPage.tsx`
- Rewrite: `src/pages/user/affiliate/AffiliateDashboardPage.module.css`

- [ ] **Step 1: Reescrever AffiliateDashboardPage.tsx**

Remove all inline sub-components. Import extracted components. Rewrite approved dashboard with new layout (share card gradient, stats 2x2, tier progress bar).

```tsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateCommissions } from '@hooks/referral/use-affiliate-commissions';
import { BASE_URL } from '@config/seo';
import { SignupScreen } from '@components/affiliate/SignupScreen';
import { SignupSuccessScreen } from '@components/affiliate/SignupSuccessScreen';
import { PendingScreen } from '@components/affiliate/PendingScreen';
import { RejectedScreen } from '@components/affiliate/RejectedScreen';
import { SuspendedScreen } from '@components/affiliate/SuspendedScreen';
import s from './AffiliateDashboardPage.module.css';

const formatBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

type CommissionStatus = 'pending' | 'available' | 'paid' | 'cancelled';

const statusLabel: Record<CommissionStatus, string> = {
  pending: 'Pendente',
  available: 'Disponível',
  paid: 'Pago',
  cancelled: 'Cancelado',
};

const statusBadgeClass: Record<CommissionStatus, string> = {
  pending: s.badgePending,
  available: s.badgeAvailable,
  paid: s.badgePaid,
  cancelled: s.badgeCancelled,
};

export const AffiliateDashboardPage: React.FC = () => {
  const { profile, isLoading: profileLoading, isApproved, tiers, signup, isSigningUp } = useAffiliateProfile();
  const { stats, isLoading: statsLoading } = useAffiliateDashboardStats();
  const { commissions, isLoading: commissionsLoading } = useAffiliateCommissions({ limit: 10 });

  const [copied, setCopied] = useState(false);
  const [justSignedUp, setJustSignedUp] = useState(false);
  const [signupError, setSignupError] = useState('');

  if (profileLoading) {
    return (
      <div className={s.page}>
        <div className={s.container}>
          <div className={s.loading}><p>Carregando...</p></div>
        </div>
      </div>
    );
  }

  const handleSignup = async () => {
    setSignupError('');
    try {
      await signup({});
      setJustSignedUp(true);
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : 'Erro ao cadastrar');
    }
  };

  /* Non-approved states */
  if (!isApproved) {
    let content: React.ReactNode;

    if (justSignedUp) {
      content = <SignupSuccessScreen />;
    } else if (!profile) {
      content = (
        <SignupScreen
          tiers={tiers}
          onSignup={handleSignup}
          isSigningUp={isSigningUp}
          error={signupError}
        />
      );
    } else if (profile.status === 'pending') {
      content = <PendingScreen createdAt={profile.created_at} />;
    } else if (profile.status === 'rejected') {
      content = <RejectedScreen />;
    } else if (profile.status === 'suspended') {
      content = <SuspendedScreen />;
    } else {
      content = <PendingScreen createdAt={profile.created_at} />;
    }

    return (
      <div className={s.page}>
        <div className={s.container}>
          <div className={s.header}>
            <h1 className={s.title}>Painel do Afiliado</h1>
          </div>
          {content}
        </div>
      </div>
    );
  }

  /* Approved: full dashboard */
  const referralCode = profile?.referral_code ?? '';
  const referralLink = `${BASE_URL}?ref=${referralCode}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: 'Modify — Moda independente brasileira',
      text: `Use meu código ${referralCode} e descubra a Modify!`,
      url: referralLink,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      }
    } else {
      await navigator.clipboard.writeText(referralLink).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const progressPercent =
    stats?.nextTierMinSales && stats.nextTierMinSales > 0
      ? Math.min(100, Math.round(((stats.totalSalesCount ?? 0) / stats.nextTierMinSales) * 100))
      : 100;

  return (
    <div className={s.page}>
      <div className={s.container}>
        {/* Header */}
        <div className={s.header}>
          <h1 className={s.title}>Painel do Afiliado</h1>
          <Link to="/user/affiliate/settings" className={s.settingsLink}>
            Configurações
          </Link>
        </div>

        {/* Share Card */}
        <div className={s.shareCard}>
          <p className={s.shareLabel}>Seu link de afiliado</p>
          <div className={s.shareRow}>
            <div className={s.linkDisplay}>{referralLink}</div>
            <button onClick={handleCopyCode} className={s.btnCopy}>
              {copied ? 'Copiado!' : 'Copiar código'}
            </button>
            <button onClick={handleShare} className={s.btnShare}>
              Compartilhar
            </button>
          </div>
          <p className={s.shareHint}>
            Compartilhe e ganhe comissão a cada compra!
          </p>
          <p className={s.shareCode}>
            Código: <span>{referralCode}</span>
          </p>
        </div>

        {/* Stats Grid */}
        <div className={s.statsGrid}>
          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo disponível</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValueGreen}>{formatBRL(stats?.balance ?? 0)}</p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Saldo pendente</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValuePeach}>{formatBRL(stats?.pendingBalance ?? 0)}</p>
            )}
          </div>

          <div className={s.statCard}>
            <p className={s.statLabel}>Vendas este mês</p>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <p className={s.statValue}>{stats?.monthlySales ?? 0}</p>
            )}
          </div>

          <div className={s.statCard}>
            <div className={s.tierHeader}>
              <p className={s.statLabel}>Nível</p>
              <span className={s.tierPercent}>{stats?.commissionPercent ?? 0}% comissão</span>
            </div>
            {statsLoading ? (
              <div className={s.skeletonValue} />
            ) : (
              <>
                <p className={s.statValue}>{stats?.tierName ?? '—'}</p>
                {stats?.nextTierName && stats.nextTierMinSales ? (
                  <div className={s.tierProgress}>
                    <div className={s.tierProgressText}>
                      <span>{stats.totalSalesCount ?? 0} / {stats.nextTierMinSales} vendas para {stats.nextTierName}</span>
                      <span>{progressPercent}%</span>
                    </div>
                    <div className={s.tierProgressBar}>
                      <div
                        className={s.tierProgressFill}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className={s.tierMax}>Você está no tier máximo!</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Recent Commissions */}
        <div className={s.commissionsCard}>
          <div className={s.commissionsHeader}>
            <h2 className={s.commissionsTitle}>Comissões recentes</h2>
          </div>

          {commissionsLoading ? (
            <div className={s.commissionsLoading}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={s.skeletonSmall} />
              ))}
            </div>
          ) : commissions && commissions.length > 0 ? (
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Data</th>
                    <th>Valor base</th>
                    <th>Comissão</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c.id}>
                      <td data-label="Pedido" className={s.cellBold}>
                        {c.order_number ?? c.order_id.slice(0, 8).toUpperCase()}
                      </td>
                      <td data-label="Data">
                        {formatDate(c.created_at)}
                      </td>
                      <td data-label="Valor base">
                        {formatBRL(c.order_amount)}
                      </td>
                      <td data-label="Comissão" className={s.cellBold}>
                        {formatBRL(c.commission_amount)}
                        <span className={s.cellPercent}>
                          ({c.commission_percent}%)
                        </span>
                      </td>
                      <td data-label="Status">
                        <span className={statusBadgeClass[c.status as CommissionStatus] ?? s.badge}>
                          {statusLabel[c.status as CommissionStatus] ?? c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={s.emptyState}>
              <p className={s.emptyText}>Nenhuma comissão encontrada ainda.</p>
              <p className={s.emptySubtext}>
                Compartilhe seu link e comece a ganhar comissões!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Reescrever AffiliateDashboardPage.module.css**

Rewrite the entire CSS file with: gradient share card, 2x2 stats grid, tier progress bar, responsive breakpoints. Full CSS in the file — see spec section 5 for all values. Key changes vs current:

- `.shareCard`: `background: linear-gradient(135deg, #e6a57e, #d4926a)`, `color: #fff`
- `.shareLabel`: uppercase, opacity 0.85
- `.linkDisplay`: `background: rgba(255,255,255,0.15)`, monospace, white text
- `.btnCopy`: `border: 1.5px solid rgba(255,255,255,0.5)`, white text
- `.btnShare`: `background: rgba(255,255,255,0.2)`, white text
- `.shareHint`, `.shareCode`: opacity 0.75, white text
- `.statsGrid`: `grid-template-columns: repeat(2, 1fr)` (was 4)
- `.tierHeader`: flex row with label + percent
- `.tierProgress`, `.tierProgressBar`, `.tierProgressFill`: new progress bar (4px height, brand fill)
- `.tierMax`: brand color text
- `.tierPercent`: brand color, small font
- All existing table/badge/skeleton/responsive classes preserved with same values
- Responsive: ≤768px share card stacks, ≤480px stats 1-col + share buttons column

The full CSS file must include all classes referenced in the TSX above. Preserve the existing table, badge, skeleton, empty state, and responsive mobile-table-to-cards styles from the current file.

- [ ] **Step 3: Verificar build**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No errors

- [ ] **Step 4: Verificar dev server**

Run: `npm run dev` (background)
Open `http://localhost:8080/user/affiliate` in browser, test each state visually.

- [ ] **Step 5: Commit**

```bash
git add src/pages/user/affiliate/AffiliateDashboardPage.tsx src/pages/user/affiliate/AffiliateDashboardPage.module.css
git commit -m "refactor(affiliate): rewrite dashboard with gradient share card and 2x2 stats grid"
```

---

### Task 5: Migrar AffiliateSettingsPage para CSS Modules

**Files:**
- Rewrite: `src/pages/user/affiliate/AffiliateSettingsPage.tsx`
- Create: `src/pages/user/affiliate/AffiliateSettingsPage.module.css`

- [ ] **Step 1: Criar AffiliateSettingsPage.module.css**

Create the full CSS Module file. Map all Tailwind classes to CSS Module equivalents. Key classes needed:

```css
/* Page layout */
.page { min-height: 100vh; background-color: #fafafa; }
.container { max-width: 48rem; margin: 0 auto; padding: 2rem 1rem; display: flex; flex-direction: column; gap: 2rem; }

/* Header */
.header { display: flex; align-items: center; justify-content: space-between; }
.title { font-size: 1.5rem; font-weight: 700; color: #111827; }
.backLink { font-size: 0.875rem; font-weight: 500; color: #e6a57e; transition: color 0.2s; text-decoration: none; }
.backLink:hover { color: #d4926a; }

/* Section card */
.section { background: #fff; border-radius: 16px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); border: 1px solid #f3f4f6; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; }
.sectionTitle { font-size: 1.125rem; font-weight: 600; color: #1f2937; }
.sectionHint { font-size: 0.875rem; color: #6b7280; }

/* PIX warning */
.pixWarning { margin: 0 0 0.5rem; padding: 1rem; background: #fef3c7; border: 2px solid #f59e0b; border-radius: 8px; }
.pixWarningTitle { font-weight: 600; color: #92400e; margin-bottom: 0.25rem; }
.pixWarningText { font-size: 0.875rem; color: #92400e; }

/* PIX input row */
.pixRow { display: flex; gap: 0.75rem; align-items: flex-start; }
.pixInput { flex: 1; border-radius: 8px; border: 1px solid #d1d5db; padding: 0.5rem 1rem; font-size: 0.875rem; outline: none; }
.pixInput:focus { box-shadow: 0 0 0 2px #e6a57e; border-color: transparent; }

/* Buttons */
.btnPrimary { padding: 0.5rem 1.25rem; border-radius: 8px; background: #e6a57e; color: #fff; font-size: 0.875rem; font-weight: 500; border: none; cursor: pointer; transition: background 0.2s; white-space: nowrap; font-family: inherit; }
.btnPrimary:hover { background: #d4926a; }
.btnPrimary:disabled { opacity: 0.5; cursor: not-allowed; }

/* Balance card */
.balanceCard { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; background: #f9fafb; border-radius: 12px; }
.balanceLabel { font-size: 0.75rem; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; }
.balanceValue { font-size: 1.5rem; font-weight: 700; color: #111827; }
.balanceHint { font-size: 0.75rem; color: #9ca3af; text-align: right; }

/* Table */
.table { width: 100%; font-size: 0.875rem; border-collapse: collapse; }
.table th { text-align: left; padding: 0.5rem 1rem 0.5rem 0; font-weight: 500; color: #6b7280; border-bottom: 1px solid #f3f4f6; }
.table td { padding: 0.75rem 1rem 0.75rem 0; color: #374151; }
.table tbody tr { border-bottom: 1px solid #f9fafb; }
.cellMedium { font-weight: 500; color: #1f2937; white-space: nowrap; }
.cellTruncate { max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #6b7280; }

/* Status badges */
.badgeRequested { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; background: #fef9c3; color: #854d0e; }
.badgeApproved { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; background: #dbeafe; color: #1e40af; }
.badgePaid { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; background: #dcfce7; color: #166534; }
.badgeRejected { display: inline-block; padding: 0.125rem 0.5rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; background: #fee2e2; color: #991b1b; }
.rejectionReason { margin-top: 0.25rem; font-size: 0.75rem; color: #ef4444; }

/* Tier section */
.tierBadge { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.5rem 1rem; border-radius: 9999px; background: #e6a57e; color: #fff; font-size: 0.875rem; font-weight: 600; }
.tierBadgePercent { opacity: 0.8; }
.tierProgressWrapper { display: flex; flex-direction: column; gap: 0.5rem; }
.tierProgressText { display: flex; justify-content: space-between; font-size: 0.875rem; color: #6b7280; }
.tierProgressBar { height: 0.625rem; background: #f3f4f6; border-radius: 9999px; overflow: hidden; }
.tierProgressFill { height: 100%; background: #e6a57e; border-radius: 9999px; transition: width 0.5s ease; }
.tierMax { font-size: 0.875rem; font-weight: 500; color: #e6a57e; }

/* Modal overlay */
.overlay { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 1rem; }
.overlayBackdrop { position: absolute; inset: 0; background: rgba(0,0,0,0.4); backdrop-filter: blur(4px); }
.modal { position: relative; width: 100%; max-width: 28rem; background: #fff; border-radius: 16px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1); padding: 1.5rem; display: flex; flex-direction: column; gap: 1.25rem; }
.modalTitle { font-size: 1.125rem; font-weight: 600; color: #111827; }
.modalFields { display: flex; flex-direction: column; gap: 1rem; }
.fieldLabel { display: block; font-size: 0.875rem; font-weight: 500; color: #374151; margin-bottom: 0.25rem; }
.fieldInput { width: 100%; border-radius: 8px; border: 1px solid #d1d5db; padding: 0.5rem 1rem; font-size: 0.875rem; outline: none; box-sizing: border-box; }
.fieldInput:focus { box-shadow: 0 0 0 2px #e6a57e; border-color: transparent; }
.fieldInputReadonly { width: 100%; border-radius: 8px; border: 1px solid #e5e7eb; background: #f9fafb; padding: 0.5rem 1rem; font-size: 0.875rem; color: #6b7280; cursor: not-allowed; box-sizing: border-box; }
.fieldHint { margin-top: 0.25rem; font-size: 0.75rem; color: #9ca3af; }
.fieldError { margin-top: 0.25rem; font-size: 0.75rem; color: #ef4444; }
.errorText { font-size: 0.875rem; color: #ef4444; }
.modalActions { display: flex; gap: 0.75rem; justify-content: flex-end; padding-top: 0.5rem; }
.btnCancel { padding: 0.5rem 1.25rem; border-radius: 8px; border: 1px solid #d1d5db; font-size: 0.875rem; font-weight: 500; color: #374151; background: #fff; cursor: pointer; transition: background 0.2s; font-family: inherit; }
.btnCancel:hover { background: #f9fafb; }
.btnCancel:disabled { opacity: 0.5; }

/* Empty/Loading states */
.loadingText { font-size: 0.875rem; color: #9ca3af; }
.emptyText { font-size: 0.875rem; color: #9ca3af; }

/* Responsive */
@media (min-width: 640px) {
  .balanceCard { flex-direction: row; align-items: center; justify-content: space-between; }
}
```

- [ ] **Step 2: Reescrever AffiliateSettingsPage.tsx com CSS Modules**

Replace all Tailwind classes and inline styles with CSS Module classes. Preserve ALL logic, handlers, state, hooks, useEffect guard, modal behavior exactly as-is. Only change the className attributes and remove `style={{}}` props.

Key mapping:
- `statusConfig` object: change from `{ classes: 'bg-yellow-100 text-yellow-800' }` to `{ className: s.badgeRequested }` etc.
- PIX warning: replace `style={{ ... }}` with `className={s.pixWarning}` etc.
- Modal overlay `onClick={closeWithdrawModal}` on backdrop — MUST preserve
- All disabled states on buttons — MUST preserve
- `inputMode="decimal"` on amount input — MUST preserve

```tsx
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateWithdrawals } from '@hooks/referral/use-affiliate-withdrawals';
import s from './AffiliateSettingsPage.module.css';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

const MIN_WITHDRAWAL = 50;

const statusConfig = {
  requested: { label: 'Solicitado', className: s.badgeRequested },
  approved: { label: 'Aprovado', className: s.badgeApproved },
  paid: { label: 'Pago', className: s.badgePaid },
  rejected: { label: 'Rejeitado', className: s.badgeRejected },
} as const;

export const AffiliateSettingsPage = () => {
  const navigate = useNavigate();
  const { profile, isLoading, isApproved, updatePixKey, isUpdatingPixKey } = useAffiliateProfile();
  const { stats } = useAffiliateDashboardStats();
  const { withdrawals, isLoading: isLoadingWithdrawals, requestWithdrawal, isRequesting, requestError } =
    useAffiliateWithdrawals();

  const [pixKeyInput, setPixKeyInput] = useState(profile?.pix_key ?? '');
  const [pixKeySaved, setPixKeySaved] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !isApproved) {
      navigate('/user/affiliate/signup', { replace: true });
    }
  }, [isLoading, isApproved, navigate]);

  if (!isLoading && !isApproved) {
    return null;
  }

  const balance = profile?.balance ?? 0;
  const pixKey = profile?.pix_key ?? '';

  const handleSavePixKey = async () => {
    await updatePixKey({ pixKey: pixKeyInput });
    setPixKeySaved(true);
    setTimeout(() => setPixKeySaved(false), 3000);
  };

  const openWithdrawModal = () => {
    setWithdrawAmount(balance.toFixed(2).replace('.', ','));
    setWithdrawError(null);
    setShowWithdrawModal(true);
  };

  const closeWithdrawModal = () => {
    setShowWithdrawModal(false);
    setWithdrawError(null);
  };

  const parseAmount = (raw: string): number => {
    return parseFloat(raw.replace(',', '.'));
  };

  const handleConfirmWithdrawal = async () => {
    setWithdrawError(null);
    const amount = parseAmount(withdrawAmount);

    if (isNaN(amount)) {
      setWithdrawError('Valor inválido.');
      return;
    }
    if (amount < MIN_WITHDRAWAL) {
      setWithdrawError(`Valor mínimo para saque: ${formatCurrency(MIN_WITHDRAWAL)}`);
      return;
    }
    if (amount > balance) {
      setWithdrawError('Valor superior ao saldo disponível.');
      return;
    }
    if (!pixKey) {
      setWithdrawError('Cadastre uma chave PIX antes de solicitar o saque.');
      return;
    }

    try {
      await requestWithdrawal({ amount, pixKey });
      closeWithdrawModal();
    } catch {
      // requestError is exposed by the hook
    }
  };

  const tierName = stats?.tierName ?? null;
  const commissionPercent = stats?.commissionPercent ?? null;
  const nextTierName = stats?.nextTierName ?? null;
  const nextTierMinSales = stats?.nextTierMinSales ?? null;
  const totalSalesCount = stats?.totalSalesCount ?? 0;

  const progressPercent =
    nextTierMinSales && nextTierMinSales > 0
      ? Math.min(100, Math.round((totalSalesCount / nextTierMinSales) * 100))
      : 100;

  return (
    <div className={s.page}>
      <div className={s.container}>

        {/* Header */}
        <div className={s.header}>
          <h1 className={s.title}>Configurações</h1>
          <Link to="/user/affiliate" className={s.backLink}>
            ← Voltar ao painel
          </Link>
        </div>

        {/* PIX Key Section */}
        <section className={s.section}>
          <h2 className={s.sectionTitle}>Chave PIX</h2>
          <p className={s.sectionHint}>
            Sua chave PIX é utilizada para receber saques de comissão.
          </p>
          {!pixKey && (
            <div className={s.pixWarning}>
              <p className={s.pixWarningTitle}>Chave PIX não configurada</p>
              <p className={s.pixWarningText}>
                Configure sua chave PIX abaixo para poder solicitar saques de suas comissões.
              </p>
            </div>
          )}
          <div className={s.pixRow}>
            <input
              type="text"
              value={pixKeyInput}
              onChange={(e) => setPixKeyInput(e.target.value)}
              placeholder="CPF, e-mail, telefone ou chave aleatória"
              className={s.pixInput}
            />
            <button
              onClick={handleSavePixKey}
              disabled={isUpdatingPixKey || pixKeyInput.trim() === ''}
              className={s.btnPrimary}
            >
              {isUpdatingPixKey ? 'Salvando...' : pixKeySaved ? 'Salvo!' : 'Salvar'}
            </button>
          </div>
        </section>

        {/* Withdrawals Section */}
        <section className={s.section}>
          <h2 className={s.sectionTitle}>Saques</h2>

          <div className={s.balanceCard}>
            <div>
              <p className={s.balanceLabel}>Saldo disponível</p>
              <p className={s.balanceValue}>{formatCurrency(balance)}</p>
            </div>
            <div>
              <button
                onClick={openWithdrawModal}
                disabled={balance < MIN_WITHDRAWAL}
                className={s.btnPrimary}
              >
                Solicitar saque
              </button>
              {balance < MIN_WITHDRAWAL && (
                <p className={s.balanceHint}>
                  Mínimo para saque: {formatCurrency(MIN_WITHDRAWAL)}
                </p>
              )}
            </div>
          </div>

          {isLoadingWithdrawals ? (
            <p className={s.loadingText}>Carregando histórico...</p>
          ) : withdrawals.length === 0 ? (
            <p className={s.emptyText}>Nenhum saque solicitado ainda.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Valor</th>
                    <th>PIX</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals.map((w) => {
                    const cfg = statusConfig[w.status];
                    return (
                      <tr key={w.id}>
                        <td className={s.cellMedium}>{formatDate(w.requested_at)}</td>
                        <td className={s.cellMedium}>{formatCurrency(w.amount)}</td>
                        <td className={s.cellTruncate} title={w.pix_key}>{w.pix_key}</td>
                        <td>
                          <div>
                            <span className={cfg.className}>{cfg.label}</span>
                            {w.status === 'rejected' && w.rejection_reason && (
                              <p className={s.rejectionReason}>{w.rejection_reason}</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Tier Progress Section */}
        {stats && (
          <section className={s.section}>
            <h2 className={s.sectionTitle}>Nível de afiliado</h2>

            <div>
              <span className={s.tierBadge}>
                {tierName ?? 'Bronze'}
                {commissionPercent !== null && (
                  <span className={s.tierBadgePercent}>· {commissionPercent}% comissão</span>
                )}
              </span>
            </div>

            {nextTierName && nextTierMinSales ? (
              <div className={s.tierProgressWrapper}>
                <div className={s.tierProgressText}>
                  <span>
                    {totalSalesCount} / {nextTierMinSales} vendas para <strong>{nextTierName}</strong>
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className={s.tierProgressBar}>
                  <div
                    className={s.tierProgressFill}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className={s.tierMax}>
                Você está no tier máximo!
              </p>
            )}
          </section>
        )}
      </div>

      {/* Withdrawal Modal */}
      {showWithdrawModal && (
        <div className={s.overlay}>
          <div className={s.overlayBackdrop} onClick={closeWithdrawModal} />

          <div className={s.modal}>
            <h3 className={s.modalTitle}>Solicitar saque</h3>

            <div className={s.modalFields}>
              <div>
                <label className={s.fieldLabel}>Valor (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className={s.fieldInput}
                />
                <p className={s.fieldHint}>
                  Saldo disponível: {formatCurrency(balance)}
                </p>
              </div>

              <div>
                <label className={s.fieldLabel}>Chave PIX</label>
                <input
                  type="text"
                  value={pixKey}
                  readOnly
                  className={s.fieldInputReadonly}
                />
                {!pixKey && (
                  <p className={s.fieldError}>
                    Cadastre uma chave PIX na seção acima antes de sacar.
                  </p>
                )}
              </div>

              {(withdrawError || requestError) && (
                <p className={s.errorText}>
                  {withdrawError ?? (requestError as Error)?.message ?? 'Erro ao solicitar saque.'}
                </p>
              )}
            </div>

            <div className={s.modalActions}>
              <button
                onClick={closeWithdrawModal}
                disabled={isRequesting}
                className={s.btnCancel}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmWithdrawal}
                disabled={isRequesting || !pixKey}
                className={s.btnPrimary}
              >
                {isRequesting ? 'Processando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 3: Verificar build**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: No errors

- [ ] **Step 4: Verificar dev server**

Open `http://localhost:8080/user/affiliate/settings` in browser.
Check: PIX section, withdrawal table, modal, tier progress bar all render correctly.

- [ ] **Step 5: Commit**

```bash
git add src/pages/user/affiliate/AffiliateSettingsPage.tsx src/pages/user/affiliate/AffiliateSettingsPage.module.css
git commit -m "refactor(affiliate): migrate settings page from Tailwind to CSS Modules"
```

---

### Task 6: Verificação final e cleanup

**Files:**
- Verify: all files from Tasks 1-5

- [ ] **Step 1: Verificar build completo**

Run: `npx tsc --noEmit`
Expected: Clean — zero errors

- [ ] **Step 2: Verificar lint**

Run: `npm run lint`
Expected: No new errors/warnings in affiliate files

- [ ] **Step 3: Rodar dev server e testar manualmente**

Run: `npm run dev`

Test each state by navigating to `http://localhost:8080/user/affiliate`:
1. **Sem profile** → SignupScreen com timeline step 1 ativo
2. **Após signup** → SignupSuccessScreen com timeline step 2
3. **Profile pending** → PendingScreen com timeline step 2
4. **Profile rejected** → RejectedScreen com timeline step 2 erro
5. **Profile suspended** → SuspendedScreen com timeline step 4 erro
6. **Profile approved** → Dashboard com share card gradient, stats 2x2, tier progress, tabela
7. **Settings** (`/user/affiliate/settings`) → PIX, saques, nível — todo CSS Modules

- [ ] **Step 4: Verificar responsividade**

Test at breakpoints: 1280px, 1024px, 768px, 480px
- Share card: URL + botões mesma linha → empilha em 768px → botões coluna em 480px
- Stats: 2x2 → 1 coluna em 480px
- Tabela comissões: tabela → cards com data-label em 768px

- [ ] **Step 5: Run checklist da spec (seção 9)**

Verificar cada item da checklist de 20 pontos no spec.

- [ ] **Step 6: Commit final se houver ajustes**

```bash
git add -A
git commit -m "fix(affiliate): final adjustments from verification checklist"
```
