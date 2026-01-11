# Plano de Padronização de Headers - Painel do Vendedor

## 📋 Objetivo

Padronizar os headers e o layout visual de todas as páginas (abas) do painel de vendedor, garantindo consistência visual e melhor aproveitamento do espaço lateral após a adição da sidebar.

---

## ✅ Padrão Definido e Validado

### Estrutura HTML Obrigatória

```tsx
import { FiArrowLeft } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

<div className="page-header">
  <button className="btn-back" onClick={() => navigate('/area-do-vendedor')}>
    <FiArrowLeft /> Voltar
  </button>
  <div className="header-content">
    <div className="header-title-group">
      <h1>Título da Página</h1>
      {/* Subtítulo apenas no Analytics PRO */}
      {showSubtitle && <p>Subtítulo opcional</p>}
    </div>
  </div>
  <div className="header-actions">
    {/* Stats, botões, controles, etc. */}
  </div>
</div>
```

**⚠️ IMPORTANTE**: Sempre usar `.header-title-group`, mesmo sem subtítulo!

---

## 🎨 CSS Padrão (Testado e Funcionando)

### Container da Página

```css
.page-container {
  min-height: 100vh;
  background: #f8fafc;
  padding: 32px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}
```

### Header (Grid com 3 colunas)

```css
.page-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: baseline; /* ⚠️ CRÍTICO: baseline para alinhamento vertical */
  margin-bottom: 32px;
  padding: 28px 36px;
  background: #FFFFFF;
  border-radius: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.1);
  gap: 24px;
  border: 1px solid #E5E5E5;
}
```

### Botão Voltar

```css
.btn-back {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #F5F5F5;
  border: 1px solid #E5E5E5;
  padding: 8px 18px;
  border-radius: 12px;
  cursor: pointer;
  color: #404040;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  white-space: nowrap;
  justify-self: flex-start;
  align-self: baseline; /* ⚠️ CRÍTICO: baseline para alinhamento vertical */
  line-height: 1.5;
  margin: 0;
}

.btn-back:hover {
  background: #E5E5E5;
  border-color: #D4D4D4;
  transform: translateX(-2px);
  color: #171717;
}
```

### Conteúdo do Header (Título Centralizado)

```css
.header-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-width: 200px;
  width: 100%; /* ⚠️ CRÍTICO: Necessário para centralização funcionar! */
  align-self: baseline; /* ⚠️ CRÍTICO: baseline para alinhamento vertical */
}

.header-title-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.header-content h1 {
  font-size: 32px;
  font-weight: 700;
  color: #171717;
  margin: 0;
  letter-spacing: -0.8px;
  line-height: 1.2;
}

.header-content p {
  font-size: 15px;
  color: #737373;
  margin: 0;
  font-weight: 400;
}
```

### Elementos Laterais (Stats, Ações, Controles)

```css
.header-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: nowrap; /* ⚠️ IMPORTANTE: Mantém elementos lado a lado */
  align-self: baseline; /* ⚠️ CRÍTICO: baseline para alinhamento vertical */
}

.header-actions span {
  background: #F5F5F5;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid #E5E5E5;
  font-size: 14px;
  font-weight: 500;
  color: #404040;
  white-space: nowrap;
}
```

---

## 🔧 Soluções Validadas

### ✅ Centralização do Título

**Problema**: Título não centralizava no header.

**Solução**:
1. Usar `.header-title-group` sempre (mesmo sem subtítulo)
2. `.header-content { width: 100%; }` - **ESSENCIAL**
3. Grid: `grid-template-columns: 1fr auto 1fr`

### ✅ Alinhamento Vertical

**Problema**: Botão, título e stats não ficavam na mesma linha vertical.

**Solução**:
1. Grid: `align-items: baseline` (não `center`)
2. Todos os elementos: `align-self: baseline`
3. Botão: `padding: 8px 18px` (igual às badges)
4. Botão: `line-height: 1.5`

### ✅ Stats/Ações Lado a Lado

**Problema**: Stats quebravam linha.

**Solução**:
- `flex-wrap: nowrap` no container dos stats/ações

---

## 📋 Checklist de Implementação

Para cada página, seguir este checklist:

### 1. Estrutura HTML
- [ ] Header usa classe `.page-header` (ou específica como `.orders-header`)
- [ ] Botão voltar com `FiArrowLeft` + texto "Voltar"
- [ ] `.header-content` contém `.header-title-group`
- [ ] `.header-title-group` contém `h1` (e `p` apenas se tiver subtítulo)
- [ ] Elementos laterais (stats/ações) em container separado

### 2. CSS do Header
- [ ] Grid: `display: grid; grid-template-columns: 1fr auto 1fr;`
- [ ] Grid: `align-items: baseline;`
- [ ] Padding: `padding: 28px 36px;`
- [ ] Background: `background: #FFFFFF;`
- [ ] Border-radius: `border-radius: 20px;`
- [ ] Box-shadow e border conforme padrão

### 3. CSS do Botão
- [ ] `justify-self: flex-start;`
- [ ] `align-self: baseline;`
- [ ] `padding: 8px 18px;`
- [ ] `line-height: 1.5;`

### 4. CSS do Conteúdo
- [ ] `.header-content { width: 100%; }` - **OBRIGATÓRIO**
- [ ] `.header-content { align-self: baseline; }`
- [ ] `.header-title-group` com `align-items: center` e `text-align: center`

### 5. CSS dos Elementos Laterais
- [ ] `align-self: baseline;`
- [ ] `flex-wrap: nowrap;` (se for container de múltiplos elementos)

### 6. Container da Página
- [ ] `padding: 32px;`
- [ ] `background: #f8fafc;`
- [ ] `width: 100%; max-width: 100%;`

---

## 📊 Status de Implementação

### ✅ Pedidos (`OrdersManagement`) - **CONCLUÍDO**
- Header padronizado
- Título centralizado
- Stats lado a lado
- Alinhamento vertical correto

### ⏳ Próximas Páginas
- [ ] Produtos (`MyProducts`) - **CRÍTICO**: Falta botão de voltar
- [ ] Avaliações (`ProductReviews`)
- [ ] Analytics Pro (`SellerAnalyticsPro`) - Já está quase correto
- [ ] Configurações da Loja (`StoreSettings`)
- [ ] Seções da Loja (`StoreSections`)
- [ ] Dados Pessoais (`PersonalDataSettings`)
- [ ] Suporte (`SellerSupport`)
- [ ] Planos (`PricingPage`)

---

## 🚨 Problemas Conhecidos

### Produtos (`MyProducts`)
- ❌ **Falta botão de voltar** - Adicionar conforme padrão
- ⚠️ Tem botões de ação que devem ser mantidos no header

---

## 📝 Notas Importantes

1. **Dashboard**: Não será alterado (conforme solicitação)
2. **Analytics PRO**: Pode manter subtítulo (única página que faz sentido)
3. **Páginas com Header Laranja**: Avaliar se devem seguir o padrão branco ou manter estilo próprio
4. **Responsividade**: Ajustar para mobile conforme necessário (grid vira coluna única)

---

**Última atualização**: 2024
**Status**: ✅ Padrão Validado - Pronto para Implementação
**Implementação**: ✅ Pedidos concluído com sucesso
