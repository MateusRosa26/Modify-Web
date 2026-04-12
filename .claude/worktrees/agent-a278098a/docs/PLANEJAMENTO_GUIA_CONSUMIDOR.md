# Planejamento: Implementação do Guia do Consumidor

## 📋 Sumário Executivo

Este documento descreve o planejamento completo para implementar o **Guia do Consumidor** na plataforma Modify, adaptando a estrutura já existente do **Guia do Vendedor** para a visão e necessidades dos consumidores.

**Status:** Estrutura preparada - Aguardando conteúdo para preenchimento

---

## 🔍 Análise da Estrutura Atual

### Estrutura do Guia do Vendedor (Referência)

#### 1. **Arquivos e Componentes**
```
src/
├── pages/
│   └── seller/
│       └── guide/
│           ├── SellerGuide.tsx          # Página principal
│           └── SellerGuide.css          # Estilos da página
├── components/
│   └── guide/
│       ├── SellerGuideSection.tsx       # Componente de conteúdo
│       ├── SellerGuideSection.css       # Estilos do componente
│       └── index.ts                     # Exportações
├── data/
│   └── seller-guide-data.ts             # Dados estruturados do guia
└── app/
    └── routes/
        └── seller.routes.tsx            # Rota /seller/guide
```

#### 2. **Estrutura de Dados**
```typescript
interface GuideTopic {
  id: string;
  title: string;
  icon: string;
  sections: GuideSection[];
  tip?: string;
}

interface GuideSection {
  id: string;
  title: string;
  content: string;
  subsections?: GuideSubsection[];
  note?: string;
}

interface GuideSubsection {
  id: string;
  title: string;
  content: string;
  icon?: string;
}
```

#### 3. **Funcionalidades do Componente**
- ✅ Busca por tópicos, seções e conteúdo
- ✅ Tópicos expansíveis/colapsáveis
- ✅ Seções expansíveis/colapsáveis
- ✅ Subseções expansíveis/colapsáveis
- ✅ Formatação avançada de conteúdo:
  - Listas simples (`|`)
  - Listas numeradas (`1. Título`)
  - Sub-bullets (`→`)
  - Dicas com ícone (`[TIP]` ou `[LAMP]`)
  - Alertas (`[ALERT]`)
  - Títulos com `:`
  - Links automáticos (email e telefone)
- ✅ Ícones por tópico
- ✅ Notas de seção/tópico

---

## 🎯 Objetivo do Guia do Consumidor

Criar um guia completo e intuitivo para **consumidores** da plataforma Modify, cobrindo:

- Como comprar na plataforma
- Entender guias de medidas
- Sistema de qualidade dos produtos
- Processo de pedidos e entregas
- Trocas e devoluções
- Como avaliar produtos
- Suporte e atendimento
- Dúvidas frequentes
- E outros tópicos relevantes para consumidores

---

## 📁 Estrutura de Arquivos Proposta

### 1. **Página Principal**
```
src/pages/user/guide/
├── UserGuide.tsx              # Componente principal da página
└── UserGuide.css              # Estilos específicos da página
```

### 2. **Componente de Seção** (Reutilizável)
```
src/components/guide/
├── UserGuideSection.tsx       # Componente de conteúdo (similar ao SellerGuideSection)
├── UserGuideSection.css       # Estilos do componente (pode herdar do SellerGuideSection)
└── index.ts                   # Atualizar exportações
```

**Decisão de Arquitetura:**
- Opção 1: Criar `UserGuideSection.tsx` separado (recomendado para futuras customizações)
- Opção 2: Tornar `SellerGuideSection.tsx` genérico (mais DRY, mas menos flexível)

**Recomendação:** Opção 1 - Criar componente separado mantendo interface similar

### 3. **Dados do Guia**
```
src/data/
└── user-guide-data.ts         # Estrutura de dados para o guia do consumidor
```

### 4. **Rotas**
```
src/app/routes/
└── user.routes.tsx            # Adicionar rota /user/guide
```

### 5. **Constantes**
```
src/constants/
└── routes.ts                  # Adicionar ROUTES.USER_GUIDE
```

### 6. **Atualização do Header**
```
src/components/layout/Header/
└── Header.tsx                 # Atualizar handleNavigateToGuide para navegar para /user/guide
```

---

## 🏗️ Estrutura de Implementação

### **ETAPA 1: Criar Estrutura de Dados**

#### Arquivo: `src/data/user-guide-data.ts`

```typescript
// Dados do Guia do Consumidor
export interface GuideTopic {
  id: string;
  title: string;
  icon: string;
  sections: GuideSection[];
  tip?: string;
}

export interface GuideSection {
  id: string;
  title: string;
  content: string;
  subsections?: GuideSubsection[];
  note?: string;
}

export interface GuideSubsection {
  id: string;
  title: string;
  content: string;
  icon?: string;
}

// Dados completos do Guia do Consumidor
// CONTEÚDO A SER PREENCHIDO POSTERIORMENTE
export const USER_GUIDE_DATA: GuideTopic[] = [
  // Tópicos serão adicionados aqui
];
```

**Status:** ✅ Estrutura definida - ⏳ Aguardando conteúdo

---

### **ETAPA 2: Criar Componente de Seção**

#### Arquivo: `src/components/guide/UserGuideSection.tsx`

**Estrutura baseada em `SellerGuideSection.tsx`:**

```typescript
import React, { useState } from 'react';
import { 
  // Ícones necessários do react-icons/fi
  FiChevronDown,
  FiChevronUp,
  FiAlertOctagon,
  // ... outros ícones conforme necessário
} from 'react-icons/fi';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import { USER_GUIDE_DATA } from '@/data/user-guide-data';
import './UserGuideSection.css';

interface UserGuideSectionProps {
  searchQuery?: string;
}

export const UserGuideSection: React.FC<UserGuideSectionProps> = ({ searchQuery = '' }) => {
  // Estados para controlar expansão
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [expandedSubsections, setExpandedSubsections] = useState<Set<string>>(new Set());

  // Funções toggle (similar ao SellerGuideSection)
  
  // Função getTopicIcon para mapear ícones
  
  // Funções formatContent e formatTextWithLinks (reutilizar lógica do SellerGuideSection)
  
  // Filtro de busca
  
  // Renderização do conteúdo
  
  return (
    <div className="user-guide-section">
      {/* Renderização dos tópicos */}
    </div>
  );
};
```

**Funcionalidades a implementar:**
- ✅ Sistema de expansão/colapso de tópicos, seções e subseções
- ✅ Busca por tópicos, seções e conteúdo
- ✅ Formatação de conteúdo (igual ao SellerGuideSection)
- ✅ Mapeamento de ícones por tópico
- ✅ Renderização de listas, dicas, alertas, etc.

**Status:** ⏳ Aguardando implementação

---

#### Arquivo: `src/components/guide/UserGuideSection.css`

**Opções:**
1. Criar CSS específico baseado em `SellerGuideSection.css`
2. Criar classes CSS compartilhadas e específicas

**Recomendação:** Criar CSS específico para consumidor, mas manter padrões visuais consistentes

**Classes principais:**
- `.user-guide-section`
- `.guide-topic`, `.guide-topic-header`, `.guide-topic-title`
- `.guide-sections`, `.guide-section-item`, `.guide-section-header`
- `.guide-subsections`, `.guide-subsection-item`
- `.guide-tip-with-icon`, `.guide-alert-title`
- `.guide-forbidden-list`, `.guide-positive-list`
- `.guide-nested-list`
- `.guide-empty-message`

**Status:** ⏳ Aguardando implementação

---

### **ETAPA 3: Criar Página Principal**

#### Arquivo: `src/pages/user/guide/UserGuide.tsx`

**⚠️ Nota Importante sobre Layout:**
- O `UserLayout` já inclui automaticamente `<Header />` e `<Footer />`
- A página `UserGuide` será renderizada dentro de `<UserLayout>` via rota
- Não é necessário adicionar Header/Footer manualmente na página
- O conteúdo da página vai dentro de `<main className="user-layout-content">` do UserLayout

```typescript
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { UserGuideSection } from '@components/guide/UserGuideSection';
import './UserGuide.css';

export const UserGuide: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="user-guide">
      <div className="user-guide-container">
        {/* Header interno da página (diferente do Header global) */}
        <div className="guide-header">
          <button className="btn-back" onClick={() => navigate('/user/profile')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Guia do Consumidor</h1>
            </div>
          </div>
        </div>

        {/* Barra de busca */}
        <div className="guide-search">
          <div className="search-input-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Buscar no guia..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Conteúdo do guia */}
        <div className="guide-content">
          <UserGuideSection searchQuery={searchQuery} />
        </div>

        {/* Rodapé informativo (diferente do Footer global) */}
        <div className="guide-footer-note">
          <div className="guide-footer-content">
            <p>
              Este guia cobre o essencial para comprar na Modify. Para mais detalhes, consulte nossos Termos de Uso. Qualquer dúvida, estamos aqui para ajudar!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
```

**Status:** ⏳ Aguardando implementação

---

#### Arquivo: `src/pages/user/guide/UserGuide.css`

**Estrutura baseada no padrão visual das páginas de usuário (UserProfile.css):**

```css
/* Container principal - seguindo padrão UserProfile */
.user-guide {
  background: #f7fafc;  /* Mesmo background das outras páginas de usuário */
  padding: 24px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  max-width: 1200px;    /* Mesmo max-width do UserProfile */
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
  min-height: calc(100vh - 200px); /* Ajustar conforme Header/Footer */
}

.user-guide-container {
  width: 100%;
}

/* Header com título - adaptado do padrão UserProfile */
.guide-header {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 32px;
  padding-bottom: 24px;
  border-bottom: 1px solid #e2e8f0; /* Mesma borda do UserProfile */
}

.btn-back {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  padding: 10px 20px;
  border-radius: 8px;
  cursor: pointer;
  color: #4a5568;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.2s;
}

.btn-back:hover {
  background: #f7fafc;
  border-color: #cbd5e0;
  color: #1a202c;
}

.user-guide h1 {
  font-size: 28px;
  font-weight: 700;
  color: #1a202c;  /* Mesmo padrão do UserProfile */
  margin: 0;
}

/* Busca - seguindo padrão visual do Header */
.guide-search {
  margin-bottom: 32px;
}

.search-input-wrapper {
  position: relative;
  width: 100%;
  max-width: 700px;
}

.search-icon {
  position: absolute;
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  color: #e6a57e;  /* Cor primária da marca */
  font-size: 20px;
  pointer-events: none;
  z-index: 2;
}

.search-input {
  width: 100%;
  padding: 14px 20px 14px 56px;
  border: 2px solid #e6a57e;
  border-radius: 12px;
  font-size: 16px;
  color: #1a202c;
  background: #ffffff;
  transition: all 0.2s;
  font-weight: 500;
}

.search-input:hover {
  border-color: #d4946b;
  box-shadow: 0 2px 8px rgba(230, 165, 126, 0.15);
}

.search-input:focus {
  outline: none;
  border-color: #d4946b;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.2);
}

.search-input::placeholder {
  color: #a0aec0;
  font-weight: 400;
}

.guide-content {
  width: 100%;
}

/* Rodapé informativo - estilo discreto */
.guide-footer-note {
  margin-top: 48px;
  padding-top: 32px;
  border-top: 1px solid #e2e8f0;
}

.guide-footer-content {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.guide-footer-content p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #718096;
}

/* Responsivo */
@media (max-width: 768px) {
  .user-guide {
    padding: 16px;
  }

  .guide-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .user-guide h1 {
    font-size: 24px;
  }
}
```

**Observações importantes:**
- ✅ Usa `background: #f7fafc` (mesmo do UserProfile)
- ✅ Usa `max-width: 1200px` (padrão das páginas de usuário)
- ✅ Usa `padding: 24px` (padrão das páginas de usuário)
- ✅ Cores consistentes: `#e6a57e` (primária), `#1a202c` (texto), `#e2e8f0` (bordas)
- ✅ UserLayout já inclui Header e Footer automaticamente - não precisa adicionar

**Status:** ⏳ Aguardando implementação

---

### **ETAPA 4: Configurar Rotas**

#### Atualizar: `src/app/routes/user.routes.tsx`

**⚠️ Nota sobre UserLayout:**
- O `UserLayout` envolve automaticamente a página com `<Header />` e `<Footer />`
- O conteúdo de `UserGuide` será renderizado dentro de `<main className="user-layout-content">`
- Não é necessário adicionar Header/Footer na página ou na rota

```typescript
import { UserGuide } from '@pages/user/guide/UserGuide';

// Dentro do componente UserRoutes, adicionar:
<Route 
  path="/user/guide" 
  element={
    <UserProtectedRoute>
      <UserLayout>
        <UserGuide />
      </UserLayout>
    </UserProtectedRoute>
  } 
/>
```

**Estrutura de renderização:**
```
UserLayout
  ├── Header (global da plataforma)
  ├── main.user-layout-content
  │   └── UserGuide
  │       └── user-guide-container
  │           ├── guide-header (botão voltar + título)
  │           ├── guide-search
  │           ├── guide-content
  │           └── guide-footer-note (rodapé informativo da página)
  └── Footer (global da plataforma)
```

**Status:** ⏳ Aguardando implementação

---

### **ETAPA 5: Atualizar Constantes de Rotas**

#### Atualizar: `src/constants/routes.ts`

```typescript
export const ROUTES = {
  // ... rotas existentes
  
  // Rotas protegidas do usuário
  USER_PROFILE: '/user/profile',
  USER_ORDERS: '/user/orders',
  USER_ADDRESSES: '/user/addresses',
  USER_ADDRESS_NEW: '/user/addresses/new',
  USER_ADDRESS_EDIT: '/user/addresses/edit/:id',
  USER_PERSONAL_DATA: '/user/personal-data',
  USER_SUPPORT: '/user/support',
  USER_SUPPORT_TICKETS: '/user/support/tickets',
  USER_SUPPORT_NEW: '/user/support/new',
  USER_GUIDE: '/user/guide',  // ← NOVA ROTA
  CHECKOUT: '/checkout',
} as const;
```

**Status:** ⏳ Aguardando implementação

---

### **ETAPA 6: Atualizar Header para Navegação**

#### Atualizar: `src/components/layout/Header/Header.tsx`

**Alterar função `handleNavigateToGuide`:**

```typescript
// ANTES (placeholder):
const handleNavigateToGuide = () => {
  setIsProfileDropdownOpen(false);
  // Placeholder - não navega para lugar nenhum
};

// DEPOIS:
const handleNavigateToGuide = () => {
  navigate(ROUTES.USER_GUIDE);
  setIsProfileDropdownOpen(false);
};
```

**Importar ROUTES se necessário:**

```typescript
import { ROUTES } from '@constants/routes';
```

**Status:** ⏳ Aguardando implementação

---

### **ETAPA 7: Atualizar Exportações**

#### Atualizar: `src/components/guide/index.ts`

```typescript
export { SellerGuideSection } from './SellerGuideSection';
export { UserGuideSection } from './UserGuideSection';  // ← NOVO
```

**Status:** ⏳ Aguardando implementação

---

## 📝 Estrutura de Conteúdo (A Preencher)

### **Tópicos Sugeridos para o Guia do Consumidor**

**Foco:** Orientar consumidores sobre como usar a plataforma para **comprar** e ter a melhor experiência possível.

1. **Começando na Modify**
   - Como criar sua conta
   - Fazer login e recuperar senha
   - Configurar perfil pessoal
   - Como navegar pela plataforma

2. **Como Comprar**
   - Buscar produtos por categoria, estilo ou loja
   - Entender a página de detalhes do produto
   - Como ler e usar o guia de medidas
   - Entender o sistema de qualidade (selos e ficha técnica)
   - Adicionar produtos ao carrinho e lista de desejos
   - Finalizar compra (checkout)

3. **Pedidos e Entregas**
   - Como acompanhar seus pedidos
   - Entender o rastreamento de entrega
   - O que fazer quando receber o produto
   - Prazos de entrega

4. **Trocas e Devoluções**
   - Quando e como solicitar troca/devolução
   - Prazos para arrependimento (7 dias)
   - Processo de devolução passo a passo
   - Quem paga o frete de devolução

5. **Avaliações de Produtos**
   - Como avaliar um produto recebido
   - O que considerar na avaliação (caimento, qualidade, satisfação)
   - Como anexar fotos na avaliação

6. **Guia de Medidas**
   - Como medir seu corpo corretamente
   - Entender tabelas de medidas padrão e personalizadas
   - Dicas para escolher o tamanho certo

7. **Sistema de Qualidade**
   - O que significam os selos (Básico, Qualidade, Premium, etc.)
   - Como ler a ficha técnica de qualidade
   - Materiais e acabamentos explicados

8. **Pagamentos e Segurança**
   - Formas de pagamento aceitas
   - Segurança dos dados
   - Nota fiscal e comprovantes

9. **Dúvidas Frequentes**
   - Perguntas mais comuns dos consumidores
   - Solução rápida de problemas

10. **Suporte**
    - Como entrar em contato
    - Canais de atendimento (email, WhatsApp)
    - Abrir ticket de suporte

**Nota:** O conteúdo específico será fornecido posteriormente para preenchimento em `user-guide-data.ts`

---

## ✅ Checklist de Implementação

### Fase 1: Estrutura Base
- [ ] Criar arquivo `src/data/user-guide-data.ts` com interfaces e array vazio
- [ ] Criar arquivo `src/components/guide/UserGuideSection.tsx`
- [ ] Criar arquivo `src/components/guide/UserGuideSection.css`
- [ ] Criar arquivo `src/pages/user/guide/UserGuide.tsx`
- [ ] Criar arquivo `src/pages/user/guide/UserGuide.css`

### Fase 2: Integração
- [ ] Adicionar rota `/user/guide` em `user.routes.tsx`
- [ ] Adicionar `ROUTES.USER_GUIDE` em `routes.ts`
- [ ] Atualizar `handleNavigateToGuide` no `Header.tsx`
- [ ] Atualizar `src/components/guide/index.ts`

### Fase 3: Testes Básicos
- [ ] Verificar rota acessível via `/user/guide`
- [ ] Verificar navegação a partir do dropdown do Header
- [ ] Verificar renderização básica (com array vazio)
- [ ] Verificar estilos e layout

### Fase 4: Preenchimento de Conteúdo
- [ ] Receber conteúdo do guia
- [ ] Preencher `USER_GUIDE_DATA` em `user-guide-data.ts`
- [ ] Validar formatação de conteúdo
- [ ] Testar busca e filtros
- [ ] Testar expansão/colapso

### Fase 5: Polimento
- [ ] Ajustar estilos conforme necessário
- [ ] Testar responsividade
- [ ] Validar acessibilidade
- [ ] Revisar textos e mensagens

---

## 🎨 Considerações de Design

### Layout e Estrutura
- **UserLayout**: O componente `UserLayout` já inclui automaticamente `<Header />` e `<Footer />` - não é necessário adicionar manualmente
- **Background padrão**: `#f7fafc` (mesmo das outras páginas de usuário como UserProfile)
- **Container**: `max-width: 1200px`, `padding: 24px`, `margin: 0 auto` (seguindo padrão UserProfile)
- **Responsivo**: Adaptar para mobile seguindo o padrão das outras páginas (`padding: 16px` em mobile)

### Estilos e Padrões Visuais
- **Cores principais**:
  - Primária: `#e6a57e` (botões, links, ícones)
  - Texto principal: `#1a202c`
  - Texto secundário: `#718096`
  - Bordas: `#e2e8f0`
  - Background cards: `#ffffff`
- **Tipografia**: Mesma fonte das páginas de usuário (`'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`)
- **Bordas**: `1px solid #e2e8f0` (padrão das seções do UserProfile)
- **Botões**: Estilo consistente com outras páginas (hover com `#d4946b`)
- **Componente de seção**: Reutilizar padrões do `SellerGuideSection.css`, mas adaptar cores para o tema de consumidor

### UX e Interação
- Busca rápida e intuitiva (mesmo padrão visual do Header da plataforma)
- Navegação clara entre tópicos com feedback visual
- Expansão/colapso suave e intuitivo
- Links e contatos (email/telefone) destacados e clicáveis
- Mensagem de estado vazio clara quando não houver conteúdo

### Acessibilidade
- Contraste adequado entre texto e background
- Navegação por teclado funcional
- Estados de hover e focus visíveis
- ARIA labels onde necessário

---

## 🔄 Diferenças Clave: Vendedor vs Consumidor

| Aspecto | Guia do Vendedor | Guia do Consumidor |
|---------|------------------|-------------------|
| **Layout** | SellerLayout (com sidebar lateral) | UserLayout (Header + Footer, sem sidebar) |
| **Rota** | `/seller/guide` | `/user/guide` |
| **Rota Voltar** | `/area-do-vendedor` | `/user/profile` |
| **Proteção** | `SellerProtectedRoute` | `UserProtectedRoute` |
| **Background** | `#f8fafc` | `#f7fafc` (padrão das páginas de usuário) |
| **Container** | `max-width: 100%`, `padding: 32px` | `max-width: 1200px`, `padding: 24px` (padrão UserProfile) |
| **Conteúdo** | Focado em vender, cadastrar produtos, gerenciar loja | Focado em comprar, entender medidas, pedidos, trocas |
| **Menu** | SellerSidebar (menu lateral fixo) | Header dropdown (menu no topo) |
| **Estilo** | Layout com sidebar (mais espaço horizontal) | Layout centrado (foco no conteúdo) |

---

## 📚 Referências

### Arquivos de Referência
- `src/pages/seller/guide/SellerGuide.tsx`
- `src/components/guide/SellerGuideSection.tsx`
- `src/data/seller-guide-data.ts`
- `src/app/routes/seller.routes.tsx`

### Componentes Reutilizáveis
- Sistema de expansão/colapso
- Formatação de conteúdo (formatContent, formatTextWithLinks)
- Sistema de busca

---

## 🚀 Próximos Passos

1. **Implementar estrutura base** (Etapas 1-7)
2. **Aguardar conteúdo** do guia do consumidor
3. **Preencher dados** em `user-guide-data.ts`
4. **Testar e validar** funcionalidades
5. **Polir e finalizar** para produção

---

## ⚠️ Pontos de Atenção Importantes

### **Layout e Estrutura**
- ✅ **UserLayout** já inclui **Header** e **Footer** automaticamente - não adicionar manualmente
- ✅ Background padrão: `#f7fafc` (mesmo das outras páginas de usuário)
- ✅ Container: `max-width: 1200px`, `padding: 24px` (padrão UserProfile)
- ✅ O conteúdo da página é renderizado dentro de `<main className="user-layout-content">`

### **Consistência Visual**
- ✅ Seguir padrões visuais do `UserProfile.css`
- ✅ Cores consistentes: `#e6a57e` (primária), `#1a202c` (texto), `#e2e8f0` (bordas)
- ✅ Tipografia: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- ✅ Botões seguem o mesmo padrão das outras páginas de usuário

### **Foco no Consumidor**
- ✅ Conteúdo focado em **comprar** e **usar** a plataforma
- ✅ Linguagem clara e orientada ao consumidor final
- ✅ Explicações sobre medidas, qualidade, pedidos, trocas, etc.

---

**Documento criado em:** 2025-01-27  
**Última atualização:** 2025-01-27  
**Status:** ✅ Estrutura planejada e revisada - ⏳ Aguardando implementação e conteúdo
