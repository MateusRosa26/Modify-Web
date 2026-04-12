# Redesign do Layout de Cadastro de Vendedor

**Data:** 2026-03-27
**Escopo:** Apenas layout/CSS/copy — nenhuma alteração de lógica, validação ou fluxo de dados.
**Mockup de referência:** `.superpowers/brainstorm/641-1774643829/content/design-proposal-v2.html`
**Preview dev:** `/dev/signup-preview` (já criado)

## Contexto

A página de cadastro de vendedor (`/seller/signup`) usa um wizard de 3 steps. O layout atual tem problemas: step 2 com 13+ campos empilhados sem agrupamento, container estreito (600px), sem aproveitamento de grid para campos lado a lado, responsividade limitada.

## Princípio

Visual limpo e profissional, sem decoração pesada. Melhorar espaçamento, tipografia, agrupamento e responsividade. Manter a paleta neutra existente com acentos peach (#e6a57e).

## Arquivos afetados

| Arquivo | Tipo de alteração |
|---------|-------------------|
| `src/pages/auth/seller/signup/styles/SellerSignup.module.css` | Reescrever CSS |
| `src/pages/auth/seller/signup/SignupPage.tsx` | Alterar JSX (estrutura, classes, copy) |

**Nenhum arquivo novo será criado.** Todas as alterações são nos arquivos existentes.

---

## 1. Container Principal

**Antes:** `max-width: 600px`, `padding: 32px`
**Depois:**

```css
.seller-signup-container {
  min-height: 100vh;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); /* mantém */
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
  box-shadow: 0 4px 6px rgba(0,0,0,0.07), 0 1px 3px rgba(0,0,0,0.04);
}
```

### Breakpoints responsivos:

- **≤ 768px (tablet):** `padding: 28px 24px`
- **≤ 480px (mobile):** `padding: 20px 16px`, `border-radius: 12px`

---

## 2. Header

**Antes:** Botão "Voltar" com texto, `position: absolute`, sobrepõe título no mobile.
**Depois:** Título e seta na mesma linha via flexbox. Seta visível apenas no step 1.

### Estrutura JSX:

```jsx
<div className={s['signup-header']}>
  <div className={s['signup-title-row']}>
    {currentStep === 1 && (
      <button className={s['back-arrow']} onClick={() => navigate('/')}>
        <FiChevronLeft />
      </button>
    )}
    <h1 className={s['signup-title']}>Criar Conta de Vendedor</h1>
  </div>
  <p className={s['signup-subtitle']}>Etapa {currentStep} de 3</p>
</div>
```

### CSS:

```css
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

.back-arrow:hover {
  color: #718096;
  background: #f7fafc;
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
```

**A seta NÃO aparece nos steps 2 e 3.** Nesses steps, o botão "Anterior" na área de ações é suficiente.

---

## 3. Tab Bar Stepper

**Antes:** Círculos com linhas (progress-indicator).
**Depois:** Tab bar com 3 tabs lado a lado dentro de um card com borda.

### Estrutura JSX:

```jsx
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

### CSS (valores exatos):

```css
.tab-stepper {
  display: flex;
  align-items: stretch;
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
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

/* Separadores verticais */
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

/* Estados */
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

/* Círculos */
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
.tab-step.completed .tab-step-circle { background: #d4b8a0; color: white; }
.tab-step.active .tab-step-circle { background: #e6a57e; color: white; }
.tab-step.inactive .tab-step-circle { background: #e2e8f0; color: #a0aec0; }

/* Labels */
.tab-step-label {
  font-size: 13px;
  font-weight: 600;
  transition: color 0.3s;
}
.tab-step.completed .tab-step-label { color: #b8956f; }
.tab-step.active .tab-step-label { color: #c2784a; }
.tab-step.inactive .tab-step-label { color: #a0aec0; font-weight: 500; }
```

### Responsividade do tab stepper:

- **≤ 768px:** `font-size: 12px` no label, circle `22px`, padding `12px 10px`
- **≤ 480px:** `flex-direction: column` nos tabs (ícone em cima do label), `font-size: 11px`, separadores `::before` removidos

---

## 4. Step 2: Section Cards com campos lado a lado

**Antes:** 13+ campos empilhados verticalmente sem agrupamento.
**Depois:** 3 section cards separados com grid 2 colunas.

### Cards e agrupamento de campos:

#### Card 1: "Dados da Empresa"
| Row | Coluna 1 | Coluna 2 |
|-----|----------|----------|
| 1 | Razão Social * | Nome Fantasia (Opcional) |
| 2 | CNPJ * | Inscrição Estadual (Opcional) |
| 3 | Instagram da Loja (Opcional) — coluna única, com hint "O perfil da sua marca no Instagram" |

#### Card 2: "Responsável pela Loja"
| Row | Coluna 1 | Coluna 2 |
|-----|----------|----------|
| 1 | CPF do Responsável * | Telefone Celular * |
| 2 | Data de Nascimento * (com hint) | — (vazio, manter grid) |

#### Card 3: "Endereço"
| Row | Coluna 1 | Coluna 2 |
|-----|----------|----------|
| 1 | CEP * (com botão "Buscar") — coluna única |
| 2 | Endereço * (2fr) | Número * (1fr) |
| 3 | Complemento (Opcional) — coluna única |

#### Após os cards: Checkboxes de Termos e Privacidade (fora dos cards)

### CSS dos section cards:

```css
.section-card {
  background: #f8fafb;
  border: 1px solid #e8ecf1;
  border-radius: 12px;
  padding: 24px;
  margin-bottom: 20px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #2d3748;
  margin-bottom: 18px;
  padding-bottom: 10px;
  border-bottom: 2px solid #e6a57e;
}
```

### CSS do form grid:

```css
.form-row { display: grid; gap: 16px; margin-bottom: 16px; }
.form-row:last-child { margin-bottom: 0; }
.form-row.cols-2 { grid-template-columns: 1fr 1fr; }
.form-row.cols-2-1 { grid-template-columns: 2fr 1fr; }
.form-row.cols-1 { grid-template-columns: 1fr; }

/* Mobile: tudo em coluna única */
@media (max-width: 768px) {
  .form-row.cols-2,
  .form-row.cols-2-1 { grid-template-columns: 1fr; }
}
```

### CSS dos inputs:

```css
.form-label {
  font-size: 13px;
  font-weight: 500;
  color: #4a5568;
  margin-bottom: 6px;
}

.form-input {
  padding: 10px 14px;
  border: 1px solid #d2d6dc;
  border-radius: 8px;
  font-size: 14px;
  color: #2d3748;
  background: white;
  transition: border-color 0.2s, box-shadow 0.2s;
  width: 100%;
}

.form-input:focus {
  outline: none;
  border-color: #e6a57e;
  box-shadow: 0 0 0 3px rgba(230,165,126,0.1);
}

.form-hint {
  font-size: 11px;
  color: #a0aec0;
  margin-top: 4px;
}
```

---

## 5. Mudanças de copy

| Campo/Seção | Antes | Depois |
|-------------|-------|--------|
| Título seção 2 card 2 | "Responsável Legal" | "Responsável pela Loja" |
| Label Instagram | "Instagram (Opcional - uso interno)" | "Instagram da Loja (Opcional)" |
| Placeholder Instagram | "@seuusuario" | "@nomedalojaaqui" |
| Hint Instagram | (não existia) | "O perfil da sua marca no Instagram" |
| Localização Instagram | Dentro do card Responsável | Dentro do card Dados da Empresa |

---

## 6. Botões de ação

**Step 1:** Apenas botão primário "Criar Conta" (centralizado). Seta no header para voltar.
**Steps 2 e 3:** Botão "← Anterior" (secundário) + botão primário. Sem seta no header.

```css
.actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin: 28px 0 24px;
}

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

.btn-primary:hover {
  background: #d4946e;
  transform: translateY(-1px);
}

.btn-secondary {
  padding: 12px 24px;
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 500;
}
```

### Mobile (≤ 768px):
```css
.actions { flex-direction: column; }
.actions .btn-primary,
.actions .btn-secondary { width: 100%; text-align: center; }
```

---

## 7. Responsividade completa

### ≤ 768px (tablet)
- Container: `padding: 20px 16px`
- Content: `padding: 28px 24px`
- Título: `font-size: 22px`
- Form grids: `grid-template-columns: 1fr` (coluna única)
- Section cards: `padding: 20px`
- Botões: empilhados verticalmente, `width: 100%`
- Tab stepper: labels `12px`, circles `22px`, padding `12px 10px`

### ≤ 480px (mobile)
- Container: `padding: 12px 8px`, `align-items: flex-start`
- Content: `padding: 20px 16px`, `border-radius: 12px`
- Título: `font-size: 20px`
- Section cards: `padding: 16px`
- Section titles: `font-size: 14px`
- Inputs: `font-size: 16px` (evita zoom no iOS)
- Tab stepper: `flex-direction: column` nos tabs, labels `11px`, separadores `::before` removidos

---

## 8. O que NÃO muda

- Nenhuma lógica de validação
- Nenhuma chamada de API
- Nenhum campo adicionado ou removido
- Nenhuma rota alterada
- Step 1 e Step 3: apenas refinamento visual (inputs, espaçamento, tipografia), sem mudança estrutural
- Modais de termos/privacidade permanecem iguais
- Funcionalidade do CEP automático permanece igual
- Máscaras de input permanecem iguais
