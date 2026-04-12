# Barra Lateral do Vendedor - Documentação

## 📋 Visão Geral

Implementação de uma **barra lateral persistente** (sidebar) para a área do vendedor, similar ao layout da Nuvemshop. A sidebar substitui os botões do header e permanece visível em todas as páginas da área do vendedor.

## 🎯 Estrutura Criada

### 1. **SellerSidebar Component**
Localização: `src/components/layout/SellerSidebar/`

**Características:**
- Barra lateral fixa de 260px de largura
- Logo "MODIFY" clicável que retorna ao site
- Navegação organizada em seções:
  - **Principal**: Início, Estatísticas
  - **Gestão**: Pedidos, Produtos, Avaliações
  - **Loja**: Configurações da Loja, Seções da Loja
  - **Suporte**: Dados Pessoais, Suporte
- Botão de logout no rodapé
- Indicador visual da página ativa
- Responsiva (oculta em mobile)

### 2. **SellerLayout Component**
Localização: `src/components/layout/SellerLayout/`

**Características:**
- Wrapper que envolve todas as páginas do vendedor
- Inclui a SellerSidebar
- Gerencia verificações de autenticação:
  - Usuário autenticado
  - Tipo de usuário (SELLER)
  - Email verificado
  - Credenciais de pagamento (Mercado Pago)
- Loading state durante verificações
- Layout flex com sidebar fixa + conteúdo principal

### 3. **Dashboard Atualizado**
Localização: `src/pages/seller/dashboard/SellerDashboard.tsx`

**Mudanças:**
- ❌ Removido: Header com múltiplos botões
- ❌ Removido: Verificações de autenticação (movidas para SellerLayout)
- ✅ Adicionado: Header simples com título + botão "Novo Produto"
- ✅ Simplificado: Código mais limpo e focado

## 🎨 Design

### Cores
- **Background**: `#ffffff` (branco)
- **Borda**: `#e2e8f0` (cinza claro)
- **Texto**: `#475569` (cinza escuro)
- **Ativo**: `#e6a57e` (laranja/terracota)
- **Hover**: `#f8fafc` (cinza muito claro)

### Tipografia
- **Logo**: 24px, peso 800, gradiente
- **Títulos de seção**: 11px, uppercase, peso 700
- **Itens de menu**: 14px, peso 500/600

### Espaçamento
- **Sidebar**: 260px de largura (220px em tablets)
- **Padding interno**: 20px
- **Gap entre itens**: 2px
- **Padding dos itens**: 12px 20px

## 🔄 Fluxo de Navegação

```
SellerProtectedRoute
  └─ SellerLayout
      ├─ SellerSidebar (fixa)
      │   ├─ Logo (volta para /)
      │   ├─ Navegação por seções
      │   └─ Botão Logout
      └─ Conteúdo da Página
          └─ SellerDashboard / MyProducts / etc.
```

## 📱 Responsividade

### Desktop (> 1024px)
- Sidebar: 260px
- Conteúdo: calc(100% - 260px)

### Tablet (768px - 1024px)
- Sidebar: 220px
- Conteúdo: calc(100% - 220px)

### Mobile (< 768px)
- Sidebar: Oculta por padrão (transform: translateX(-100%))
- Conteúdo: 100% da largura
- TODO: Implementar botão de menu hambúrguer

## 🚀 Rotas Atualizadas

Todas as rotas do vendedor agora usam o `SellerLayout`:

```tsx
<Route 
  path="/area-do-vendedor" 
  element={
    <SellerProtectedRoute>
      <SellerLayout>
        <SellerDashboard />
      </SellerLayout>
    </SellerProtectedRoute>
  } 
/>
```

**Rotas incluídas:**
- `/area-do-vendedor` - Dashboard
- `/seller/orders` - Pedidos
- `/seller/products` - Produtos
- `/seller/products/new` - Novo Produto
- `/seller/reviews` - Avaliações
- `/seller/store-settings` - Configurações da Loja
- `/seller/store-sections` - Seções da Loja
- `/seller/personal-data` - Dados Pessoais
- `/seller/analytics-pro` - Analytics (se tiver acesso)
- `/seller/support` - Suporte

## ✅ Benefícios

1. **Navegação Consistente**: Mesma navegação em todas as páginas
2. **Melhor UX**: Usuário sempre sabe onde está e para onde pode ir
3. **Código Limpo**: Lógica de autenticação centralizada no Layout
4. **Manutenibilidade**: Fácil adicionar/remover itens do menu
5. **Performance**: Sidebar renderiza uma vez, não em cada página
6. **Profissional**: Visual moderno e similar a plataformas consolidadas

## 🔮 Próximos Passos

### Melhorias Sugeridas:
1. **Mobile Menu**: Implementar menu hambúrguer para mobile
2. **Badges**: Adicionar contadores (ex: pedidos pendentes)
3. **Submenu**: Expandir seções com subitens
4. **Busca**: Adicionar busca rápida na sidebar
5. **Temas**: Suporte a modo escuro
6. **Animações**: Transições suaves ao trocar de página

## 📝 Notas Técnicas

### Performance
- Verificações de autenticação executam apenas uma vez no Layout
- Hot Module Replacement (HMR) funciona corretamente
- Sem re-renders desnecessários

### Acessibilidade
- Navegação por teclado funcional
- Contraste adequado (WCAG AA)
- Indicadores visuais claros

### Compatibilidade
- Testado em Chrome, Firefox, Safari, Edge
- Funciona em React 18+
- Compatível com Vite HMR

## 🐛 Troubleshooting

### Sidebar não aparece
- Verifique se o componente está importado corretamente
- Confirme que a rota está envolvida com `SellerLayout`

### Página ativa não destaca
- Verifique se o `path` no menu corresponde ao `location.pathname`

### Layout quebrado em mobile
- Confirme que os media queries estão sendo aplicados
- Verifique o viewport meta tag no HTML

## 📚 Referências

- Design inspirado em: Nuvemshop, Shopify Admin
- Ícones: react-icons/fi (Feather Icons)
- Navegação: react-router-dom v6


