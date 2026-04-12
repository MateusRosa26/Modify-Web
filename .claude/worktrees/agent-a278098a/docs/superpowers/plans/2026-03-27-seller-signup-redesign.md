# Seller Signup Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the seller signup wizard layout for better visual grouping, responsiveness, and UX — without changing any logic.

**Architecture:** Two-file change only: rewrite CSS module + restructure JSX (classes, structure, copy). No new files. All logic (validation, API calls, masks, modals) stays untouched.

**Tech Stack:** React 19 + TypeScript, CSS Modules, react-icons/fi

**Spec:** `docs/superpowers/specs/2026-03-27-seller-signup-redesign-design.md`
**Mockup:** `.superpowers/brainstorm/641-1774643829/content/design-proposal-v2.html`
**Preview route:** `/dev/signup-preview`

---

### Task 1: Rewrite the CSS Module

**Files:**
- Rewrite: `src/pages/auth/seller/signup/styles/SellerSignup.module.css`

This task replaces the entire CSS module. The new CSS must be copied exactly as specified — every color, size, and spacing value comes from the approved mockup.

- [ ] **Step 1: Read the current CSS file to confirm path**

Run: verify the file exists at `src/pages/auth/seller/signup/styles/SellerSignup.module.css`

- [ ] **Step 2: Replace the entire CSS file contents**

Write this exact content to `src/pages/auth/seller/signup/styles/SellerSignup.module.css`:

```css
/* =====================================================
   SELLER SIGNUP WIZARD — REDESIGNED LAYOUT
   Spec: docs/superpowers/specs/2026-03-27-seller-signup-redesign-design.md
   Mockup: .superpowers/brainstorm/641-1774643829/content/design-proposal-v2.html
   ===================================================== */

/* ===== CONTAINER ===== */

.seller-signup-container {
  min-height: 100vh;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  padding: 40px 20px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.seller-signup-content {
  max-width: 720px;
  width: 100%;
  background: white;
  border-radius: 16px;
  padding: 36px 40px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.07), 0 1px 3px rgba(0, 0, 0, 0.04);
}

/* ===== HEADER ===== */

.signup-header {
  text-align: center;
  margin-bottom: 28px;
  position: relative;
  padding-top: 12px;
}

.signup-title-row {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.back-arrow {
  position: absolute;
  left: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #a0aec0;
  background: none;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.back-arrow:hover:not(:disabled) {
  color: #718096;
  background: #f7fafc;
}

.back-arrow:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.back-arrow svg {
  width: 20px;
  height: 20px;
}

.signup-title {
  font-size: 26px;
  font-weight: 700;
  color: #2d3748;
  margin: 0;
}

.signup-subtitle {
  font-size: 14px;
  color: #718096;
  margin-top: 4px;
}

/* ===== TAB BAR STEPPER ===== */

.tab-stepper {
  display: flex;
  align-items: stretch;
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  border: 1px solid #e2e8f0;
  margin-bottom: 32px;
}

.tab-step {
  flex: 1;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-bottom: 3px solid transparent;
  transition: all 0.3s ease;
  cursor: default;
  position: relative;
}

.tab-step + .tab-step::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 1px;
  height: 24px;
  background: #e2e8f0;
}

.tab-step.completed {
  border-bottom-color: #d4b8a0;
  background: #fdfaf7;
}

.tab-step.active {
  border-bottom-color: #e6a57e;
  background: #fffcf9;
}

.tab-step.inactive {
  background: #fafbfc;
}

.tab-step-circle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 12px;
  flex-shrink: 0;
  transition: all 0.3s;
}

.tab-step.completed .tab-step-circle {
  background: #d4b8a0;
  color: white;
}

.tab-step.active .tab-step-circle {
  background: #e6a57e;
  color: white;
}

.tab-step.inactive .tab-step-circle {
  background: #e2e8f0;
  color: #a0aec0;
}

.tab-step-label {
  font-size: 13px;
  font-weight: 600;
  transition: color 0.3s;
}

.tab-step.completed .tab-step-label {
  color: #b8956f;
}

.tab-step.active .tab-step-label {
  color: #c2784a;
}

.tab-step.inactive .tab-step-label {
  color: #a0aec0;
  font-weight: 500;
}

/* ===== STEP CONTENT ===== */

.step-container {
  margin-bottom: 28px;
}

.seller-signup-step {
  display: flex;
  flex-direction: column;
  gap: 24px;
  animation: fadeIn 0.3s ease;
}

.step-title {
  font-size: 22px;
  font-weight: 600;
  color: #2d3748;
  margin: 0 0 4px 0;
}

.step-description {
  font-size: 14px;
  color: #718096;
  margin: 0;
}

/* ===== SECTION CARDS (Step 2) ===== */

.section-card {
  background: #f8fafb;
  border: 1px solid #e8ecf1;
  border-radius: 12px;
  padding: 24px;
  margin-bottom: 20px;
}

.section-card:last-child {
  margin-bottom: 0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #2d3748;
  margin-bottom: 18px;
  padding-bottom: 10px;
  border-bottom: 2px solid #e6a57e;
}

/* ===== FORM GRID ===== */

.form-row {
  display: grid;
  gap: 16px;
  margin-bottom: 16px;
}

.form-row:last-child {
  margin-bottom: 0;
}

.form-row.cols-2 {
  grid-template-columns: 1fr 1fr;
}

.form-row.cols-2-1 {
  grid-template-columns: 2fr 1fr;
}

.form-row.cols-1 {
  grid-template-columns: 1fr;
}

/* ===== FORM INPUTS ===== */

.form-input {
  padding: 10px 14px;
  border: 1px solid #d2d6dc;
  border-radius: 8px;
  font-size: 14px;
  color: #2d3748;
  background: white;
  transition: border-color 0.2s, box-shadow 0.2s;
  width: 100%;
  box-sizing: border-box;
}

.form-input::placeholder {
  color: #a0aec0;
}

.form-input:focus {
  outline: none;
  border-color: #e6a57e;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.1);
}

.form-input.error {
  border-color: #e53e3e;
}

.form-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: #4a5568;
  margin-bottom: 6px;
}

.form-hint {
  font-size: 11px;
  color: #a0aec0;
  margin-top: 4px;
}

.optional {
  color: #a0aec0;
  font-weight: 400;
  font-size: 12px;
}

/* ===== INPUT WITH ICON (password toggle) ===== */

.input-with-icon {
  position: relative;
  display: flex;
  align-items: center;
}

.input-with-icon .form-input {
  padding-right: 48px;
}

.input-icon-btn {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  color: #a0aec0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  transition: color 0.2s ease;
}

.input-icon-btn:hover {
  color: #718096;
}

/* ===== INPUT WITH BUTTON (CEP) ===== */

.input-with-button {
  display: flex;
  gap: 8px;
  align-items: stretch;
}

.input-with-button .form-input {
  flex: 1;
  max-width: 200px;
}

.input-with-button .btn-search {
  padding: 10px 16px;
  background: #e6a57e;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s;
  height: auto;
  min-height: auto;
  box-sizing: border-box;
}

.input-with-button .btn-search:hover {
  background: #d4946e;
}

.input-with-button .btn-search:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ===== INFO BOXES (Step 3) ===== */

.seller-signup-container .info-box {
  padding: 20px;
  border-radius: 12px;
  border: 1px solid;
  text-align: left;
  margin-bottom: 16px;
}

.seller-signup-container .info-primary {
  background: #f0f9ff;
  border-color: #93c5fd;
}

.seller-signup-container .info-success {
  background: #f0fdf4;
  border-color: #86efac;
}

.seller-signup-container .info-warning {
  background: #fffbeb;
  border-color: #fcd34d;
}

.seller-signup-container .info-neutral {
  background: #f9fafb;
  border-color: #e5e7eb;
}

.seller-signup-container .info-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  margin-bottom: 12px;
}

.seller-signup-container .info-icon {
  font-size: 24px;
  flex-shrink: 0;
  margin: 0;
  padding: 0;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.seller-signup-container .info-icon svg {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  display: block;
}

.seller-signup-container .info-primary .info-icon {
  color: #3b82f6;
}

.seller-signup-container .info-success .info-icon {
  color: #10b981;
}

.seller-signup-container .info-warning .info-icon {
  color: #f59e0b;
}

.seller-signup-container .info-neutral .info-icon {
  color: #6b7280;
}

.seller-signup-container .info-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  padding: 0;
  padding-left: 8px;
  line-height: 1.2;
  text-align: left;
}

.seller-signup-container .info-primary .info-title {
  color: #1e40af;
}

.seller-signup-container .info-success .info-title {
  color: #059669;
}

.seller-signup-container .info-warning .info-title {
  color: #d97706;
}

.seller-signup-container .info-neutral .info-title {
  color: #374151;
}

.seller-signup-container .info-text {
  font-size: 14px;
  margin: 0 0 12px 0;
  line-height: 1.5;
}

.seller-signup-container .info-primary .info-text {
  color: #1e3a8a;
}

.seller-signup-container .info-success .info-text {
  color: #065f46;
}

.seller-signup-container .info-warning .info-text {
  color: #92400e;
}

.seller-signup-container .info-neutral .info-text {
  color: #4b5563;
}

.seller-signup-container .info-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.seller-signup-container .info-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.seller-signup-container .check-icon {
  color: #10b981;
  font-size: 16px;
  flex-shrink: 0;
}

/* ===== BUTTONS ===== */

.step-actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin: 28px 0 24px;
  width: 100%;
  box-sizing: border-box;
}

.step-actions .btn-primary {
  padding: 12px 32px;
  background: #e6a57e;
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s;
}

.step-actions .btn-primary:hover:not(:disabled) {
  background: #d4946e;
  transform: translateY(-1px);
}

.step-actions .btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.step-actions .btn-secondary {
  padding: 12px 24px;
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.step-actions .btn-secondary:hover:not(:disabled) {
  background: #e5e7eb;
}

.step-actions .btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ===== FOOTER ===== */

.signup-footer {
  text-align: center;
  padding-top: 20px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.footer-text {
  font-size: 14px;
  color: #718096;
}

.footer-link {
  background: none;
  border: none;
  color: #e6a57e;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  text-decoration: underline;
}

.footer-link:hover {
  color: #d4946e;
}

/* ===== CHECKBOX DE TERMOS ===== */

.terms-checkbox-group {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0;
  margin: 8px 0 4px 0;
  padding: 0;
}

.terms-checkbox-group input[type="checkbox"] {
  margin: 0;
  padding: 0;
  flex-shrink: 0;
  cursor: pointer;
  width: 18px;
  height: 18px;
}

.terms-checkbox-group .terms-text {
  font-size: 13px;
  line-height: 1.5;
  white-space: normal;
  margin: 0;
  padding: 0;
  padding-left: 10px;
  cursor: pointer;
  color: #4a5568;
}

.terms-checkbox-group .terms-link {
  background: none;
  border: none;
  color: #e6a57e;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
  font-size: 13px;
  display: inline;
  margin: 0;
  font-weight: 500;
}

.terms-checkbox-group .terms-link:hover {
  color: #d4946e;
}

/* ===== ANIMATIONS ===== */

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ===== RESPONSIVE: TABLET (≤ 768px) ===== */

@media (max-width: 768px) {
  .seller-signup-container {
    padding: 20px 16px;
  }

  .seller-signup-content {
    padding: 28px 24px;
  }

  .signup-title {
    font-size: 22px;
  }

  .form-row.cols-2,
  .form-row.cols-2-1 {
    grid-template-columns: 1fr;
  }

  .section-card {
    padding: 20px;
  }

  .step-actions {
    flex-direction: column;
  }

  .step-actions .btn-primary,
  .step-actions .btn-secondary {
    width: 100%;
    text-align: center;
  }

  .tab-step-label {
    font-size: 12px;
  }

  .tab-step {
    padding: 12px 10px;
    gap: 6px;
  }

  .tab-step-circle {
    width: 22px;
    height: 22px;
    font-size: 11px;
  }

  .step-title {
    font-size: 20px;
  }

  .terms-checkbox-group .terms-text {
    font-size: 12px;
  }

  .terms-checkbox-group .terms-link {
    font-size: 12px;
  }
}

/* ===== RESPONSIVE: MOBILE (≤ 480px) ===== */

@media (max-width: 480px) {
  .seller-signup-container {
    padding: 12px 8px;
    align-items: flex-start;
  }

  .seller-signup-content {
    padding: 20px 16px;
    border-radius: 12px;
  }

  .signup-title {
    font-size: 20px;
  }

  .section-card {
    padding: 16px;
  }

  .section-title {
    font-size: 14px;
  }

  .form-input {
    font-size: 16px; /* prevents iOS zoom */
  }

  .tab-step {
    padding: 10px 8px;
    gap: 4px;
    flex-direction: column;
  }

  .tab-step-label {
    font-size: 11px;
  }

  .tab-step + .tab-step::before {
    display: none;
  }

  .terms-checkbox-group .terms-text {
    font-size: 11px;
    padding-left: 6px;
  }

  .terms-checkbox-group .terms-link {
    font-size: 11px;
  }
}
```

- [ ] **Step 3: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: no errors (CSS modules are loosely typed)

- [ ] **Step 4: Commit**

```bash
git add src/pages/auth/seller/signup/styles/SellerSignup.module.css
git commit -m "style(seller-signup): rewrite CSS module for redesigned layout"
```

---

### Task 2: Restructure the JSX — Header + Tab Stepper

**Files:**
- Modify: `src/pages/auth/seller/signup/SignupPage.tsx`

This task changes the import (add `FiCheck`), the header JSX, and replaces the circle stepper with the tab bar stepper.

- [ ] **Step 1: Add FiCheck to imports**

In `src/pages/auth/seller/signup/SignupPage.tsx`, change the react-icons import from:

```tsx
import {
  FiEye,
  FiEyeOff,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiCreditCard,
  FiChevronLeft
} from "react-icons/fi";
```

to:

```tsx
import {
  FiEye,
  FiEyeOff,
  FiCheck,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiCreditCard,
  FiChevronLeft
} from "react-icons/fi";
```

- [ ] **Step 2: Replace the header JSX**

In the `return` block (~line 1232), replace this header:

```jsx
        {/* Header */}
        <div className={s['signup-header']}>
          <button
            type="button"
            className={s['signup-header-back']}
            onClick={() => navigate('/')}
            disabled={isRegisterLoading}
          >
            <FiChevronLeft /> Voltar
          </button>
          <h1 className={s['signup-title']}>Criar Conta de Vendedor</h1>
          <p className={s['signup-subtitle']}>Etapa {currentStep} de 3</p>
        </div>
```

with:

```jsx
        {/* Header */}
        <div className={s['signup-header']}>
          <div className={s['signup-title-row']}>
            {currentStep === 1 && (
              <button
                type="button"
                className={s['back-arrow']}
                onClick={() => navigate('/')}
                disabled={isRegisterLoading}
              >
                <FiChevronLeft />
              </button>
            )}
            <h1 className={s['signup-title']}>Criar Conta de Vendedor</h1>
          </div>
          <p className={s['signup-subtitle']}>Etapa {currentStep} de 3</p>
        </div>
```

- [ ] **Step 3: Replace the progress indicator with tab stepper**

Replace this block:

```jsx
        {/* Indicador de Progresso */}
        <div className={s['progress-indicator']}>
          {[1, 2, 3].map((step) => (
            <div key={step} className={s['progress-step-wrapper']}>
              <div className={`${s['progress-step']} ${step <= currentStep ? s['active'] : ''}`}>
                {step}
              </div>
              {step < 3 && (
                <div className={`${s['progress-line']} ${step < currentStep ? s['active'] : ''}`} />
              )}
            </div>
          ))}
        </div>
```

with:

```jsx
        {/* Tab Bar Stepper */}
        <div className={s['tab-stepper']}>
          {[
            { step: 1, label: 'Conta' },
            { step: 2, label: 'Dados' },
            { step: 3, label: 'Pagamento' },
          ].map(({ step, label }) => (
            <div
              key={step}
              className={`${s['tab-step']} ${
                step < currentStep ? s['completed'] :
                step === currentStep ? s['active'] : s['inactive']
              }`}
            >
              <span className={s['tab-step-circle']}>
                {step < currentStep ? <FiCheck size={14} /> : step}
              </span>
              <span className={s['tab-step-label']}>{label}</span>
            </div>
          ))}
        </div>
```

- [ ] **Step 4: Update the navigation buttons to use module classes**

Replace this block:

```jsx
        {/* Botões de Navegação */}
        <div className={s['step-actions']}>
          {currentStep > 1 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>⏳ {currentStep === 1 ? 'Criando Conta' : currentStep === 2 ? 'Atualizando Dados' : 'Conectando Mercado Pago'}...</>
            ) : (
              <>
                {currentStep === 1 ? 'Criar Conta' :
                 currentStep === 2 ? 'Atualizar Dados' :
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>
```

with (note: using `s['btn-primary']` and `s['btn-secondary']` from CSS module since btn-primary/btn-secondary were global classes before):

```jsx
        {/* Botões de Navegação */}
        <div className={s['step-actions']}>
          {currentStep > 1 && (
            <button
              type="button"
              className={s['btn-secondary']}
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}

          <button
            type="button"
            className={s['btn-primary']}
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>Processando...</>
            ) : (
              <>
                {currentStep === 1 ? 'Criar Conta' :
                 currentStep === 2 ? 'Atualizar Dados' :
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>
```

**IMPORTANT:** The buttons previously used global CSS classes `btn-primary` and `btn-secondary`. The new CSS module defines `.step-actions .btn-primary` and `.step-actions .btn-secondary` — but since CSS modules hash class names, we need to reference them as `s['btn-primary']` and `s['btn-secondary']`. However, looking at the CSS we wrote, the selectors are `.step-actions .btn-primary` which means they target children with class `btn-primary` inside `.step-actions`. Since `step-actions` is a module class but `btn-primary` is used as a raw class selector inside it, we should keep `className="btn-primary"` and `className="btn-secondary"` as global classes and NOT prefix with `s[]`.

**Correction:** Revert to using the global class names as before. The CSS module selectors `.step-actions .btn-primary` and `.step-actions .btn-secondary` use descendant combinators that will match global class names inside the scoped parent. Keep the buttons as:

```jsx
        {/* Botões de Navegação */}
        <div className={s['step-actions']}>
          {currentStep > 1 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>Processando...</>
            ) : (
              <>
                {currentStep === 1 ? 'Criar Conta' :
                 currentStep === 2 ? 'Atualizar Dados' :
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>
```

**Wait — CSS modules hash selectors.** `.step-actions` becomes `.step-actions_abc123`, so `.step-actions .btn-primary` won't match because `.btn-primary` is a global class but `.step-actions` is hashed. We need to either: (a) make the button styles standalone classes in the module, or (b) use `:global(.btn-primary)` in the CSS.

**Decision:** The simplest approach is to not nest button styles inside `.step-actions` in the CSS module. Instead, define standalone `.btn-primary` and `.btn-secondary` in the module and reference them as `s['btn-primary']`. Let me update the CSS in Task 1 accordingly — but since Task 1 is already written with the nested approach, I'll note this fix here.

**Fix for Task 1 CSS:** In the BUTTONS section, change the selectors from `.step-actions .btn-primary` to just `.btn-primary` (and same for secondary). The step-actions container styles stay as-is. This way we can reference `s['btn-primary']` in JSX.

With that fix applied, use this JSX:

```jsx
        {/* Botões de Navegação */}
        <div className={s['step-actions']}>
          {currentStep > 1 && (
            <button
              type="button"
              className={s['btn-secondary']}
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}

          <button
            type="button"
            className={s['btn-primary']}
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>Processando...</>
            ) : (
              <>
                {currentStep === 1 ? 'Criar Conta' :
                 currentStep === 2 ? 'Atualizar Dados' :
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>
```

And update the CSS BUTTONS section (Task 1) to use standalone selectors:

```css
.btn-primary {
  padding: 12px 32px;
  background: #e6a57e;
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s;
}
/* ... etc for .btn-primary:hover, .btn-secondary, responsive overrides */
```

And update the responsive overrides from `.step-actions .btn-primary` to just `.btn-primary`.

- [ ] **Step 5: Verify compilation**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add src/pages/auth/seller/signup/SignupPage.tsx
git commit -m "refactor(seller-signup): restructure header and add tab bar stepper"
```

---

### Task 3: Restructure Step 2 JSX — Section Cards with Grid

**Files:**
- Modify: `src/pages/auth/seller/signup/SignupPage.tsx` (the `renderStep2` function, ~line 882)

This is the biggest change. We wrap the step 2 fields into 3 section cards with grid rows.

- [ ] **Step 1: Replace the entire `renderStep2` function**

Find the `renderStep2` function (starts at `const renderStep2 = () => (`) and replace its entire content with:

```tsx
  const renderStep2 = () => (
    <div className={s['seller-signup-step']}>
      <h2 className={s['step-title']}>Dados Completos</h2>
      <p className={s['step-description']}>Agora vamos completar suas informações</p>

      {/* Card: Dados da Empresa */}
      <div className={s['section-card']}>
        <div className={s['section-title']}>Dados da Empresa</div>
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              Razão Social <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.fullName ? s['error'] : ''}`}
              placeholder="Razão social da empresa"
              value={formData.fullName}
              onChange={(e) => handleInputChange('fullName', e.target.value)}
            />
            {errors.fullName && <span className="error-message">{errors.fullName}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']}>
              Nome Fantasia <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              type="text"
              className={s['form-input']}
              placeholder="Nome fantasia"
              value={formData.nomeFantasia}
              onChange={(e) => handleInputChange('nomeFantasia', e.target.value)}
            />
          </div>
        </div>
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              CNPJ <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.cnpj ? s['error'] : ''}`}
              placeholder="00.000.000/0001-00"
              value={formData.cnpj}
              onChange={(e) => handleInputChange('cnpj', e.target.value)}
              maxLength={18}
            />
            {errors.cnpj && <span className="error-message">{errors.cnpj}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']}>
              Inscrição Estadual <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.inscricao_estadual_municipal ? s['error'] : ''}`}
              placeholder="Inscrição estadual"
              value={formData.inscricao_estadual_municipal}
              onChange={(e) => handleInputChange('inscricao_estadual_municipal', e.target.value)}
            />
            {errors.inscricao_estadual_municipal && <span className="error-message">{errors.inscricao_estadual_municipal}</span>}
          </div>
        </div>
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              Instagram da Loja <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              type="text"
              className={s['form-input']}
              placeholder="@nomedalojaaqui"
              value={formData.instagram}
              onChange={(e) => handleInputChange('instagram', e.target.value)}
            />
            <p className={s['form-hint']}>O perfil da sua marca no Instagram</p>
          </div>
        </div>
      </div>

      {/* Card: Responsável pela Loja */}
      <div className={s['section-card']}>
        <div className={s['section-title']}>Responsável pela Loja</div>
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              CPF do Responsável <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.cpfResponsavel ? s['error'] : ''}`}
              placeholder="000.000.000-00"
              value={formData.cpfResponsavel}
              onChange={(e) => handleInputChange('cpfResponsavel', e.target.value)}
              maxLength={14}
            />
            {errors.cpfResponsavel && <span className="error-message">{errors.cpfResponsavel}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']}>
              Telefone Celular <span className="required">*</span>
            </label>
            <input
              type="tel"
              className={`${s['form-input']} ${errors.phone ? s['error'] : ''}`}
              placeholder="(11) 99999-9999"
              value={formData.phone}
              onChange={(e) => handleInputChange('phone', e.target.value)}
              maxLength={15}
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>
        </div>
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              Data de Nascimento <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.birthDate ? s['error'] : ''}`}
              placeholder="DD/MM/AAAA"
              value={formData.birthDate}
              onChange={(e) => handleInputChange('birthDate', e.target.value)}
              maxLength={10}
            />
            {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
            <p className={s['form-hint']}>Você deve ter pelo menos 18 anos</p>
          </div>
          <div className="form-group" style={{ visibility: 'hidden' }} aria-hidden="true">
            {/* Grid spacer */}
          </div>
        </div>
      </div>

      {/* Card: Endereço */}
      <div className={s['section-card']}>
        <div className={s['section-title']}>Endereço</div>
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              CEP <span className="required">*</span>
              {isLoadingCEP && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#666' }}>Buscando...</span>}
            </label>
            <div className={s['input-with-button']}>
              <input
                type="text"
                className={`${s['form-input']} ${errors.cep ? s['error'] : ''}`}
                placeholder="00000-000"
                value={formData.cep}
                onChange={(e) => handleInputChange('cep', e.target.value)}
                onPaste={(e) => {
                  const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').substring(0, 8);
                  const formatted = pasted.length <= 5 ? pasted : `${pasted.slice(0, 5)}-${pasted.slice(5, 8)}`;
                  e.preventDefault();
                  handleInputChange('cep', formatted);
                }}
                maxLength={9}
                disabled={isLoadingCEP}
              />
              <button
                type="button"
                className={s['btn-search']}
                onClick={() => fetchCEP(formData.cep)}
                disabled={isLoadingCEP || formData.cep.replace(/\D/g, '').length !== 8}
              >
                {isLoadingCEP ? 'Buscando...' : 'Buscar'}
              </button>
            </div>
            {errors.cep && <span className="error-message">{errors.cep}</span>}
            {!errors.cep && formData.endereco && (
              <span style={{ fontSize: '12px', color: '#059669', marginTop: '4px', display: 'block' }}>
                Endereço preenchido automaticamente
              </span>
            )}
          </div>
        </div>
        <div className={`${s['form-row']} ${s['cols-2-1']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              Endereço <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.endereco ? s['error'] : ''}`}
              placeholder="Rua, Avenida, etc."
              value={formData.endereco}
              onChange={(e) => handleInputChange('endereco', e.target.value)}
            />
            {errors.endereco && <span className="error-message">{errors.endereco}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']}>
              Número <span className="required">*</span>
            </label>
            <input
              type="text"
              className={`${s['form-input']} ${errors.numero ? s['error'] : ''}`}
              placeholder="123"
              value={formData.numero}
              onChange={(e) => handleInputChange('numero', e.target.value)}
            />
            {errors.numero && <span className="error-message">{errors.numero}</span>}
          </div>
        </div>
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']}>
              Complemento <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              type="text"
              className={s['form-input']}
              placeholder="Apto, Bloco, etc."
              value={formData.complemento}
              onChange={(e) => handleInputChange('complemento', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Termos de Uso e Privacidade */}
      <div className={s['terms-checkbox-group']}>
        <input
          type="checkbox"
          checked={formData.acceptedTerms}
          onChange={(e) => {
            setFormData(prev => ({ ...prev, acceptedTerms: e.target.checked }));
            if (errors.acceptedTerms) {
              setErrors(prev => ({ ...prev, acceptedTerms: '' }));
            }
          }}
          style={{ accentColor: errors.acceptedTerms ? '#ef4444' : '#e6a57e' }}
          required
        />
        <span className={s['terms-text']} onClick={() => setFormData(prev => ({ ...prev, acceptedTerms: !prev.acceptedTerms }))}>
          Eu aceito os{' '}
          <button
            type="button"
            className={s['terms-link']}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowTermsModal(true); }}
          >
            Termos de Uso do Vendedor
          </button>
          {' '}<span className="required">*</span>
        </span>
        {errors.acceptedTerms && <span className="error-message">{errors.acceptedTerms}</span>}
      </div>

      <div className={s['terms-checkbox-group']}>
        <input
          type="checkbox"
          checked={formData.acceptedPrivacy}
          onChange={(e) => {
            setFormData(prev => ({ ...prev, acceptedPrivacy: e.target.checked }));
            if (errors.acceptedPrivacy) {
              setErrors(prev => ({ ...prev, acceptedPrivacy: '' }));
            }
          }}
          style={{ accentColor: errors.acceptedPrivacy ? '#ef4444' : '#e6a57e' }}
          required
        />
        <span className={s['terms-text']} onClick={() => setFormData(prev => ({ ...prev, acceptedPrivacy: !prev.acceptedPrivacy }))}>
          Eu aceito a{' '}
          <button
            type="button"
            className={s['terms-link']}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowPrivacyModal(true); }}
          >
            Política de Privacidade
          </button>
          {' '}<span className="required">*</span>
        </span>
        {errors.acceptedPrivacy && <span className="error-message">{errors.acceptedPrivacy}</span>}
      </div>
    </div>
  );
```

- [ ] **Step 2: Update renderStep1 to use module CSS classes**

Replace `renderStep1` with the same structure but using `s['form-input']`, `s['form-label']`, `s['step-title']`, `s['step-description']` etc. The step 1 content stays the same (email, password, confirm password) — just update the CSS class references to use module classes consistently. Keep the `s['input-with-icon']` and `s['input-icon-btn']` for the password toggle as they are.

The key changes in renderStep1:
- `<h2 className={s['step-title']}>Email e Senha</h2>` (already correct)
- `<p className={s['step-description']}>Vamos começar criando sua conta de vendedor</p>` (change from `className="step-description"` to `className={s['step-description']}`)
- Input classes: keep using `form-input` as global class and `s['error']` for error state (matching current pattern)

- [ ] **Step 3: Verify compilation**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Visual test in browser**

Run: `npm run dev`
Open: `http://localhost:8080/dev/signup-preview`
Check: Step 2 shows 3 section cards, fields in grid layout, checkboxes at bottom

- [ ] **Step 5: Commit**

```bash
git add src/pages/auth/seller/signup/SignupPage.tsx
git commit -m "refactor(seller-signup): restructure step 2 with section cards and grid layout"
```

---

### Task 4: Fix CSS Module Button Selectors

**Files:**
- Modify: `src/pages/auth/seller/signup/styles/SellerSignup.module.css`

CSS modules hash class names, so `.step-actions .btn-primary` won't work if `btn-primary` is a global class. We need standalone module selectors for the buttons.

- [ ] **Step 1: Update the BUTTONS section in the CSS**

In the CSS file, replace the BUTTONS section. Change all instances of `.step-actions .btn-primary` to just `.btn-primary`, and `.step-actions .btn-secondary` to `.btn-secondary`. Also update the responsive overrides.

The `.step-actions` container styles stay unchanged. Only the button selectors need to be un-nested.

Find:
```css
.step-actions .btn-primary {
```
Replace with:
```css
.btn-primary {
```

Find:
```css
.step-actions .btn-primary:hover:not(:disabled) {
```
Replace with:
```css
.btn-primary:hover:not(:disabled) {
```

Find:
```css
.step-actions .btn-primary:disabled {
```
Replace with:
```css
.btn-primary:disabled {
```

Find:
```css
.step-actions .btn-secondary {
```
Replace with:
```css
.btn-secondary {
```

Find:
```css
.step-actions .btn-secondary:hover:not(:disabled) {
```
Replace with:
```css
.btn-secondary:hover:not(:disabled) {
```

Find:
```css
.step-actions .btn-secondary:disabled {
```
Replace with:
```css
.btn-secondary:disabled {
```

In the responsive section, update:
```css
  .step-actions .btn-primary,
  .step-actions .btn-secondary {
```
to:
```css
  .btn-primary,
  .btn-secondary {
```

- [ ] **Step 2: Update JSX button classNames to use module references**

In SignupPage.tsx, update the navigation buttons:
- `className="btn-primary"` → `className={s['btn-primary']}`
- `className="btn-secondary"` → `className={s['btn-secondary']}`

Also update the CEP "Buscar" button if it uses a global class — it should use `className={s['btn-search']}` (already handled in Task 3).

- [ ] **Step 3: Also add btn-search to the CSS if not present**

The `btn-search` class was already added inside `.input-with-button .btn-search` in Task 1. Verify it's there. If the nesting causes the same CSS module issue, extract it as a standalone `.btn-search` class.

- [ ] **Step 4: Verify compilation and visual test**

Run: `npx tsc --noEmit && npm run dev`
Open: `http://localhost:8080/dev/signup-preview`
Check: buttons render correctly with proper styles in all 3 steps

- [ ] **Step 5: Commit**

```bash
git add src/pages/auth/seller/signup/styles/SellerSignup.module.css src/pages/auth/seller/signup/SignupPage.tsx
git commit -m "fix(seller-signup): fix CSS module button selectors for proper scoping"
```

---

### Task 5: Final Visual QA and Responsive Check

**Files:** No file changes expected — this is verification only.

- [ ] **Step 1: Desktop check**

Open: `http://localhost:8080/dev/signup-preview`
Verify for seller signup:
- Step 1: header with seta, email/senha fields, tab stepper shows "Conta" active
- Step 2: 3 section cards (Dados da Empresa, Responsável pela Loja, Endereço), fields in 2-column grid, Instagram in company card with hint
- Step 3: info boxes, tab stepper shows checkmarks on completed steps
- Footer: "Já tem uma conta? Fazer login"

- [ ] **Step 2: Tablet check (resize to ~768px width)**

Verify:
- Form grids collapse to single column
- Buttons stack vertically
- Tab stepper labels shrink
- Section cards padding reduces

- [ ] **Step 3: Mobile check (resize to ~375px width)**

Verify:
- Container nearly full-width
- Tab stepper tabs stack icon above label
- Separators between tabs gone
- Inputs at 16px font size (no iOS zoom)
- Back arrow on step 1 aligned with title

- [ ] **Step 4: Fix any visual issues found**

If any CSS values don't match the mockup, fix them now.

- [ ] **Step 5: Final commit if fixes were needed**

```bash
git add -A
git commit -m "fix(seller-signup): visual QA adjustments"
```
