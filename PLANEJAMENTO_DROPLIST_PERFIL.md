# Planejamento: Droplist do Perfil no Marketplace

## 📋 Objetivo
Criar um menu suspenso (droplist) que aparece quando o usuário logado clica no botão "PERFIL" no header do marketplace, seguindo o design de referência fornecido.

## 🔍 Análise da Situação Atual

### Componente Identificado
- **Localização**: `src/components/layout/Header/Header.tsx`
- **Botão Perfil**: Linhas 141-151
- **Comportamento Atual**: Navega diretamente para `/user/profile` quando clicado
- **Estado do Usuário**: Verificado através do hook `useAuth()` (linha 16)

### Páginas do Perfil do Consumidor Identificadas
1. **Perfil Principal**: `/user/profile` - `UserProfile.tsx`
2. **Pedidos**: `/user/orders` - `UserOrders.tsx`
3. **Endereços**: `/user/addresses` - `UserAddresses.tsx`
4. **Dados Pessoais**: `/user/personal-data` - `UserPersonalData.tsx`
5. **Suporte/Ajuda**: `/user/support` - `UserSupport.tsx`
6. **Lista de Desejos**: `/wishlist` - `WishlistPage.tsx` (já tem botão no header, NÃO incluir no menu)

## 📐 Design do Droplist (Atualizado)

### Estrutura do Menu

1. **Cabeçalho**
   - Título: "Olá, [Nome do Usuário]"
   - Formatação: Negrito

2. **Lista de Opções** (com ícones à esquerda usando react-icons/fi)
   - ✅ **Pedidos** (`/user/orders`)
   - ✅ **Endereços** (`/user/addresses`)
   - ✅ **Ajuda** (`/user/support`)
   - ✅ **Guia** (rota a definir - pode ser `/user/guide` ou similar)
   - ✅ **Meus dados** (`/user/personal-data`)
   - ✅ **Sair** (logout)

### Decisões Tomadas
- ❌ **Favoritos**: NÃO incluir (já tem botão no header)
- ❌ **Chats, Cupons, Pagamento, Fidelidade, Segurança**: NÃO incluir (ignorar)
- ✅ **Endereços**: INCLUIR no menu
- ✅ **Guia**: INCLUIR no menu (rota a ser criada ou verificada)
- ✅ **Botão de Notificação**: Mover para o header (ao lado de wishlist e carrinho)

## ✅ Rotas Disponíveis

### Rotas Existentes
- ✅ **Pedidos**: `/user/orders`
- ✅ **Endereços**: `/user/addresses`
- ✅ **Ajuda**: `/user/support`
- ✅ **Meus dados**: `/user/personal-data`
- ✅ **Sair**: Função de logout (`signOut` do supabase)

### Rotas a Verificar/Criar
- ❓ **Guia**: Rota não encontrada para usuário (existe `/seller/guide`, mas não `/user/guide`)

## 🛠️ Passo a Passo Detalhado de Implementação

### **ETAPA 1: Preparação - Estados e Handlers no Header**
**Objetivo**: Adicionar estados necessários e handlers básicos

**Tarefas**:
- [ ] Abrir `src/components/layout/Header/Header.tsx`
- [ ] Importar `useState`, `useRef`, `useEffect` (se não estiverem)
- [ ] Importar `useQuery` do `@tanstack/react-query`
- [ ] Adicionar estado `const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false)`
- [ ] Criar ref para o botão: `const profileButtonRef = useRef<HTMLButtonElement>(null)`
- [ ] Criar ref para o dropdown: `const dropdownRef = useRef<HTMLDivElement>(null)`
- [ ] Modificar o handler do botão "PERFIL" para abrir/fechar o dropdown ao invés de navegar
- [ ] **Checkpoint**: Botão "PERFIL" não navega mais, apenas abre/fecha dropdown (mesmo que ainda não apareça)

**Código esperado**:
```typescript
const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
const profileButtonRef = useRef<HTMLButtonElement>(null);
const dropdownRef = useRef<HTMLDivElement>(null);

const handleProfileClick = () => {
  if (user) {
    setIsProfileDropdownOpen(!isProfileDropdownOpen);
  } else {
    setIsLoginModalOpen(true);
  }
};
```

---

### **ETAPA 2: Buscar Dados do Usuário**
**Objetivo**: Buscar nome do usuário para exibir no cabeçalho do dropdown

**Tarefas**:
- [ ] Importar `supabase` de `@lib/supabase`
- [ ] Adicionar query para buscar dados do usuário:
  ```typescript
  const { data: userData } = useQuery({
    queryKey: ['user-profile-header', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('users')
        .select('first_name, last_name, username')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });
  ```
- [ ] Criar função para formatar nome:
  ```typescript
  const userName = userData?.first_name && userData?.last_name
    ? `${userData.first_name} ${userData.last_name}`
    : userData?.username || 'Usuário';
  ```
- [ ] **Checkpoint**: Verificar no console que `userData` está sendo buscado corretamente

---

### **ETAPA 3: Estrutura HTML do Dropdown**
**Objetivo**: Criar a estrutura HTML básica do dropdown

**Tarefas**:
- [ ] Adicionar estrutura JSX do dropdown após o botão "PERFIL"
- [ ] Adicionar cabeçalho com "Olá, {userName}"
- [ ] Criar lista de itens do menu (estrutura básica, sem navegação ainda)
- [ ] Adicionar ícones usando `react-icons/fi`:
  - Pedidos: `FiShoppingBag` ou `FiPackage`
  - Endereços: `FiMapPin`
  - Ajuda: `FiHelpCircle`
  - Guia: `FiBook` ou `FiBookOpen`
  - Meus dados: `FiUser`
  - Sair: `FiLogOut`
- [ ] **Checkpoint**: Dropdown aparece visualmente (mesmo que sem estilos)

**Estrutura esperada**:
```jsx
{user && isProfileDropdownOpen && (
  <div className="profile-dropdown" ref={dropdownRef}>
    <div className="dropdown-header">
      <h3>Olá, {userName}</h3>
    </div>
    <div className="dropdown-menu">
      {/* Itens do menu */}
    </div>
  </div>
)}
```

---

### **ETAPA 4: Estilização CSS Básica**
**Objetivo**: Adicionar estilos básicos para o dropdown aparecer corretamente

**Tarefas**:
- [ ] Abrir `src/components/layout/Header/Header.css`
- [ ] Adicionar estilos para `.profile-dropdown`:
  - `position: absolute`
  - `top: 100%` (ou usar cálculo baseado no botão)
  - `right: 0` (ou alinhar à direita)
  - `background: white`
  - `border: 1px solid #e5e5e5`
  - `border-radius: 8px`
  - `box-shadow: 0 4px 12px rgba(0,0,0,0.15)`
  - `z-index: 1000`
  - `min-width: 250px`
  - `margin-top: 8px`
- [ ] Adicionar estilos para `.dropdown-header`
- [ ] Adicionar estilos para `.dropdown-menu`
- [ ] Adicionar estilos para itens do menu
- [ ] **Checkpoint**: Dropdown aparece visualmente bem posicionado

---

### **ETAPA 5: Implementar Navegação e Logout**
**Objetivo**: Fazer os itens do menu funcionarem (navegar e logout)

**Tarefas**:
- [ ] Importar `useNavigate` (se não estiver)
- [ ] Importar `ROUTES` de `@constants/routes`
- [ ] Criar handlers de navegação para cada item:
  - Pedidos: `navigate(ROUTES.USER_ORDERS)`
  - Endereços: `navigate(ROUTES.USER_ADDRESSES)`
  - Ajuda: `navigate(ROUTES.USER_SUPPORT)`
  - Guia: `navigate('/user/guide')` (ou rota apropriada)
  - Meus dados: `navigate(ROUTES.USER_PERSONAL_DATA)`
- [ ] Criar handler de logout:
  ```typescript
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsProfileDropdownOpen(false);
    navigate('/');
  };
  ```
- [ ] Adicionar `onClick` em cada item do menu
- [ ] **Checkpoint**: Clicar em cada item navega corretamente

---

### **ETAPA 6: Fechar Dropdown ao Clicar Fora**
**Objetivo**: Fechar o dropdown quando clicar fora dele

**Tarefas**:
- [ ] Adicionar `useEffect` para detectar cliques fora:
  ```typescript
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        profileButtonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !profileButtonRef.current.contains(event.target as Node)
      ) {
        setIsProfileDropdownOpen(false);
      }
    };

    if (isProfileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileDropdownOpen]);
  ```
- [ ] Fechar dropdown ao navegar (adicionar `setIsProfileDropdownOpen(false)` nos handlers de navegação)
- [ ] **Checkpoint**: Dropdown fecha ao clicar fora e ao navegar

---

### **ETAPA 7: Responsividade e Posicionamento Adaptativo**
**Objetivo**: Garantir que o dropdown funcione bem em mobile e desktop

**Tarefas**:
- [ ] Verificar posicionamento no desktop (alinhado à direita)
- [ ] Adicionar media queries para mobile
- [ ] Ajustar largura mínima/máxima conforme necessário
- [ ] Testar em diferentes tamanhos de tela
- [ ] Ajustar z-index se necessário
- [ ] **Checkpoint**: Dropdown funciona bem em mobile e desktop

---

### **ETAPA 8: Mover Botão de Notificação para o Header**
**Objetivo**: Adicionar botão de notificação no header (ao lado de wishlist e carrinho)

**Tarefas**:
- [ ] Verificar onde está o botão de notificação atualmente (provavelmente em `UserProfile.tsx`)
- [ ] Adicionar botão de notificação no `Header.tsx`, na seção `marketplace-auth` (ao lado de wishlist e carrinho)
- [ ] Importar ícone `FiBell` de `react-icons/fi`
- [ ] Adicionar estilos para o botão de notificação (similar aos outros botões)
- [ ] Implementar funcionalidade básica (pode ser placeholder por enquanto)
- [ ] Remover botão de notificação da página `UserProfile.tsx` (se necessário)
- [ ] **Checkpoint**: Botão de notificação aparece no header ao lado de wishlist e carrinho

---

### **ETAPA 9: Refinamentos e Polimento**
**Objetivo**: Adicionar detalhes finais e garantir qualidade

**Tarefas**:
- [ ] Adicionar animações de abertura/fechamento (opcional)
- [ ] Adicionar estados de hover nos itens do menu
- [ ] Adicionar aria-labels para acessibilidade
- [ ] Verificar se todas as rotas funcionam
- [ ] Verificar se o logout funciona corretamente
- [ ] Testar fluxo completo (abrir, navegar, fechar)
- [ ] **Checkpoint**: Tudo funciona corretamente

---

### **ETAPA 10: Item Guia como Placeholder**
**Objetivo**: Adicionar item "Guia" no menu como placeholder (sem funcionalidade)

**Tarefas**:
- [ ] Item "Guia" aparece no menu com ícone
- [ ] Ao clicar, pode não fazer nada ou apenas fechar o dropdown
- [ ] **Checkpoint**: Item "Guia" aparece no menu (como placeholder)

---

## 📝 Decisões Finais do Menu

### Itens do Menu (Ordem Final)
1. **Pedidos** → `/user/orders`
2. **Endereços** → `/user/addresses`
3. **Ajuda** → `/user/support`
4. **Guia** → `/user/guide` (a verificar/criar)
5. **Meus dados** → `/user/personal-data`
6. **Sair** → Logout

### Itens NÃO Incluídos
- ❌ Favoritos (já tem botão no header)
- ❌ Chats
- ❌ Cupons
- ❌ Pagamento
- ❌ Fidelidade
- ❌ Segurança

## 📝 Notas Importantes

1. **Posicionamento**: O droplist deve se adaptar ao espaço disponível (mobile e desktop)
2. **Z-index**: Garantir que o droplist apareça acima de outros elementos (z-index alto)
3. **Fechamento**: Fechar ao clicar fora, ao navegar, ou ao clicar em "Sair"
4. **Performance**: Usar `useQuery` com cache para buscar dados do usuário
5. **Acessibilidade**: Adicionar aria-labels e suporte a teclado
6. **Responsividade**: Garantir que funcione bem em mobile (pode precisar de ajustes)
7. **Botão de Notificação**: Mover para o header (ao lado de wishlist e carrinho)

## ✅ Checklist Final

- [ ] Dropdown abre/fecha corretamente
- [ ] Nome do usuário aparece no cabeçalho
- [ ] Todos os itens do menu navegam corretamente
- [ ] Logout funciona
- [ ] Dropdown fecha ao clicar fora
- [ ] Dropdown fecha ao navegar
- [ ] Responsivo (mobile e desktop)
- [ ] Botão de notificação no header
- [ ] Estilos aplicados corretamente
- [ ] Rota do Guia verificada/criada
