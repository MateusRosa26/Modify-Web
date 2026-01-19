# Planejamento: Grid de 4 Produtos por Linha nas Seções do Marketplace

## 📋 Objetivo
Alterar a disposição dos produtos nas seções **"Em Alta"**, **"Novidades"** e **"Promoções"** para exibir exatamente **4 produtos por linha** (similar à Aritzia), mantendo:
- ✅ Botões de navegação lateral (setas esquerda/direita)
- ✅ Link "Ver todos" em cada seção
- ✅ Funcionalidade de carrossel horizontal

---

## 🎯 Escopo da Implementação

### Seções Afetadas:
- ✅ **Em Alta** (`trendingProducts`)
- ✅ **Novidades** (`newProducts`)
- ✅ **Promoções** (`promotionProducts`)

### Seções NÃO Afetadas:
- ❌ Resultados de Busca (mantém grid atual)
- ❌ Explorar Lojas (mantém grid atual)
- ❌ Explorar Produtos (mantém card atual)
- ❌ Banners (sem alteração)

---

## 🔍 Análise da Situação Atual

### Layout Atual:
- **Tipo**: Carrossel horizontal com `display: flex`
- **Comportamento**: Scroll infinito horizontal
- **Cards**: `min-width: 280px`, aparecem conforme scroll
- **Navegação**: Setas aparecem dinamicamente baseado na posição do scroll

### Layout Desejado (Inspirado na Aritzia):
- **Tipo**: Grid de 4 colunas fixas por linha
- **Comportamento**: Carrossel horizontal que mostra 4 produtos por vez
- **Cards**: Largura fixa calculada para caber exatamente 4 por linha
- **Navegação**: Setas que avançam/retrocedem grupos de 4 produtos

---

## 🛠️ Estratégia de Implementação

### Opção 1: Grid com Scroll Horizontal (Recomendada)
**Conceito**: Usar CSS Grid com 4 colunas fixas, mas dentro de um container com scroll horizontal.

**Vantagens**:
- ✅ Layout limpo e organizado
- ✅ Sempre mostra exatamente 4 produtos por linha
- ✅ Fácil de manter responsivo
- ✅ Melhor aproveitamento do espaço

**Desafios**:
- Ajustar cálculo de largura dos cards
- Ajustar scroll para avançar grupos de 4

### Opção 2: Flex com Largura Calculada
**Conceito**: Manter flex, mas calcular largura dos cards para caber exatamente 4 por viewport.

**Vantagens**:
- ✅ Menos mudanças no código atual
- ✅ Funciona bem com scroll horizontal

**Desafios**:
- Cálculo mais complexo de largura
- Pode quebrar em diferentes tamanhos de tela

---

## 📐 Especificações Técnicas

### Breakpoints e Quantidade de Produtos por Linha:

| Tamanho de Tela | Produtos por Linha | Largura do Container |
|-----------------|-------------------|---------------------|
| ≥ 1920px (4K) | 4 | max-width: 1600px |
| ≥ 1280px (Desktop) | 4 | max-width: 1400px |
| 1024px - 1279px | 4 | max-width: 1200px |
| 768px - 1023px (Tablet) | 3 | 100% width |
| < 768px (Mobile) | 2 | 100% width |

### Cálculo de Largura dos Cards:

**Fórmula para Desktop (4 produtos)**:
```
Largura do Card = (Largura do Container - (3 × gap) - (padding lateral × 2)) / 4
```

**Exemplo com container de 1400px**:
- Container: 1400px
- Padding lateral: 1.5rem × 2 = 48px
- Gap entre cards: 1.5rem × 3 = 45px
- Largura útil: 1400 - 48 - 45 = 1307px
- Largura por card: 1307 / 4 = ~327px

---

## 🔧 Mudanças Necessárias

### 1. CSS (`src/pages/home/marketplace/Products.css`)

#### 1.1. Modificar `.products-scroll`
```css
.products-scroll {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1.5rem;
  overflow-x: auto;
  /* ... resto das propriedades */
}
```

#### 1.2. Ajustar `.product-card-marketplace`
```css
.product-card-marketplace {
  width: 100%;
  min-width: 0; /* Remove min-width fixo */
  max-width: 100%;
  /* ... resto das propriedades */
}
```

#### 1.3. Adicionar Media Queries
```css
/* Tablet: 3 produtos */
@media (max-width: 1024px) {
  .products-scroll {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* Mobile: 2 produtos */
@media (max-width: 768px) {
  .products-scroll {
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
  }
}
```

### 2. JavaScript (`src/pages/home/MarketplacePage.tsx`)

#### 2.1. Ajustar Função `scroll` no `ProductsCarousel`
**Atual**: Avança 80% da largura do container
**Novo**: Avança exatamente a largura de 4 cards + gaps

```typescript
const scroll = (direction: 'left' | 'right') => {
  if (!scrollRef.current) return;
  
  // Calcular largura de um grupo de 4 produtos
  const cardWidth = scrollRef.current.clientWidth / 4; // Para desktop
  const gap = 24; // 1.5rem em pixels
  const scrollAmount = (cardWidth * 4) + (gap * 3);
  
  const newScrollLeft = scrollRef.current.scrollLeft + 
    (direction === 'right' ? scrollAmount : -scrollAmount);
  
  scrollRef.current.scrollTo({
    left: newScrollLeft,
    behavior: 'smooth'
  });
};
```

#### 2.2. Ajustar `checkScrollButtons`
Manter lógica atual, mas considerar grupos de 4 produtos.

---

## 📱 Responsividade

### Desktop (≥1280px)
- **4 produtos por linha**
- Cards com largura proporcional ao container
- Gap de 1.5rem entre cards

### Tablet (768px - 1279px)
- **3 produtos por linha** (ou manter 4 se couber)
- Gap reduzido para 1.25rem

### Mobile (< 768px)
- **2 produtos por linha**
- Gap reduzido para 1rem
- Cards menores mas mantendo proporção

---

## ✅ Checklist de Implementação

### Fase 1: Preparação
- [ ] Backup do código atual
- [ ] Revisar breakpoints do container
- [ ] Documentar comportamento atual

### Fase 2: CSS
- [ ] Alterar `.products-scroll` de `flex` para `grid`
- [ ] Definir `grid-template-columns: repeat(4, 1fr)`
- [ ] Remover `min-width` fixo dos cards
- [ ] Ajustar gaps para diferentes breakpoints
- [ ] Adicionar media queries para tablet e mobile
- [ ] Testar em diferentes resoluções

### Fase 3: JavaScript
- [ ] Ajustar função `scroll` para avançar grupos de 4
- [ ] Atualizar cálculo de `scrollAmount`
- [ ] Testar navegação com setas
- [ ] Verificar comportamento do scroll manual (mouse/touch)

### Fase 4: Testes
- [ ] Testar em desktop (1920px, 1600px, 1400px, 1280px)
- [ ] Testar em tablet (1024px, 768px)
- [ ] Testar em mobile (480px, 360px)
- [ ] Verificar se setas aparecem/desaparecem corretamente
- [ ] Verificar se "Ver todos" ainda funciona
- [ ] Testar scroll manual (arrastar com mouse)
- [ ] Testar scroll em touch devices

### Fase 5: Ajustes Finais
- [ ] Ajustar espaçamentos se necessário
- [ ] Verificar alinhamento dos cards
- [ ] Otimizar performance do scroll
- [ ] Documentar mudanças

---

## 🎨 Considerações de Design

### Espaçamento
- **Gap entre cards**: 1.5rem (desktop), 1.25rem (tablet), 1rem (mobile)
- **Padding do container**: Seguir padrão já estabelecido (1rem, 1.5rem, 1.75rem)

### Cards
- Manter proporção de imagem atual (padding-top: 130%)
- Manter informações: nome, marca, preço
- Manter botão de favorito e badge de desconto

### Navegação
- Setas devem aparecer apenas quando há mais de 4 produtos
- Setas devem avançar grupos completos de 4 produtos
- Transição suave ao navegar

---

## ❓ Perguntas para o Cliente

### 1. Comportamento do Scroll
**Pergunta**: Quando o usuário arrasta o carrossel manualmente (com mouse ou touch), você prefere que:
- **A)** O scroll seja livre (pode parar em qualquer posição)
- **B)** O scroll "encaixe" em grupos de 4 produtos (snap scroll)

### 2. Quantidade de Produtos Visíveis
**Pergunta**: Em telas menores (tablet/mobile), você quer:
- **A)** Manter 4 produtos por linha mesmo em telas menores (cards ficam menores)
- **B)** Reduzir para 3 produtos em tablet e 2 em mobile (cards mantêm tamanho razoável)

### 3. Comportamento das Setas
**Pergunta**: As setas devem:
- **A)** Avançar exatamente 4 produtos por vez (mesmo que sobre espaço)
- **B)** Avançar o máximo possível mantendo sempre 4 produtos visíveis

### 4. Produtos Restantes
**Pergunta**: Se houver menos de 4 produtos em uma seção:
- **A)** Mostrar os produtos disponíveis alinhados à esquerda
- **B)** Centralizar os produtos disponíveis

### 5. Transição entre Breakpoints
**Pergunta**: Ao redimensionar a janela, você prefere:
- **A)** Reorganizar automaticamente (4→3→2 produtos)
- **B)** Manter layout fixo até um breakpoint específico

---

## 💡 Sugestões de Melhorias

### 1. Snap Scroll (Opcional)
Implementar `scroll-snap-type: x mandatory` e `scroll-snap-align: start` para que o scroll sempre "encaixe" em grupos de 4 produtos. Isso melhora a experiência em touch devices.

### 2. Indicadores de Posição (Opcional)
Adicionar pequenos dots abaixo do carrossel indicando quantos "grupos de 4" existem e qual está visível. Similar aos dots dos banners.

### 3. Lazy Loading de Imagens
Se houver muitos produtos, considerar carregar imagens apenas quando o grupo estiver próximo de ser visível.

### 4. Animações Suaves
Adicionar transições suaves ao navegar entre grupos de produtos.

### 5. Acessibilidade
- Adicionar `aria-label` descritivo nas setas
- Melhorar navegação por teclado
- Adicionar indicadores de foco visível

---

## 📊 Métricas de Sucesso

Após implementação, verificar:
- ✅ Exatamente 4 produtos visíveis por linha em desktop
- ✅ Setas funcionam corretamente
- ✅ "Ver todos" redireciona corretamente
- ✅ Layout responsivo funciona em todos os breakpoints
- ✅ Performance do scroll está adequada
- ✅ Sem quebras visuais ou bugs

---

## 🚀 Próximos Passos

1. **Aguardar respostas às perguntas** acima
2. **Confirmar estratégia** (Grid vs Flex)
3. **Implementar mudanças** conforme planejamento
4. **Testar** em diferentes dispositivos
5. **Ajustar** conforme feedback

---

## 📝 Notas Técnicas

### Compatibilidade
- CSS Grid é suportado em todos os navegadores modernos
- Fallback pode ser necessário para IE11 (se ainda suportado)

### Performance
- Grid é performático para layouts fixos
- Scroll horizontal pode ser otimizado com `will-change: transform`

### Acessibilidade
- Manter navegação por teclado
- Manter labels descritivos
- Garantir contraste adequado nas setas
