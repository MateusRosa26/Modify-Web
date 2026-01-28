# Estrutura de Fontes do Projeto Modify

## 📋 Visão Geral

O projeto utiliza **CSS tradicional** como padrão principal de estilização, com Tailwind configurado mas não amplamente utilizado.

## 🎨 Sistema de Fontes Atual

### Fonte Principal: **Inter**
- **Origem**: Google Fonts
- **Pesos disponíveis**: 400, 500, 600, 700, 800
- **Importação**: `index.html` (linha 41)

### Separação de Fontes

#### 📝 **Fonte de Texto (Body)**
- **Família**: `Inter` com fallbacks do sistema
- **Peso padrão**: 400 (regular)
- **Aplicação**: Textos corridos, parágrafos, labels, inputs, etc.
- **Definição**: `body` no `App.css`

#### 📰 **Fonte de Títulos**
- **Família**: `Inter` (mesma família do texto)
- **Pesos**:
  - `h1`: 700 (bold)
  - `h2-h6`: 600 (semi-bold)
- **Características**:
  - `line-height: 1.2` (mais compacto)
  - `letter-spacing` negativo para melhor legibilidade
- **Aplicação**: Todos os elementos `h1` a `h6`

#### 💻 **Fonte Monospace**
- **Família**: `Courier New`, `Courier`, `monospace`
- **Aplicação**: Códigos, dados técnicos, números de pedido

## 📁 Estrutura de Arquivos

```
src/
├── app/
│   └── App.css          # Estilos globais e sistema de fontes
├── styles/
│   └── index.css        # Reset básico (importado em main.tsx)
└── [componentes]/
    └── *.css             # Estilos específicos de cada componente
```

## 🔧 Configuração Atual

### App.css (Global)
```css
body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', ...;
}

h1, h2, h3, h4, h5, h6 {
  font-family: 'Inter', ...;
  font-weight: 600; /* h1 usa 700 */
}
```

### Tailwind.config.js (Para uso futuro)
```js
fontFamily: {
  'body': ['Inter', ...],
  'heading': ['Inter', ...],
  'mono': ['Courier New', 'Courier', 'monospace'],
}
```

## 📊 Padrão de Uso no Projeto

### ✅ **Padrão Dominante: CSS Tradicional**
- Cada componente/página tem seu próprio arquivo `.css`
- Exemplo: `ProductDetailsPage.tsx` → `ProductDetailsPage.css`
- Classes CSS customizadas são usadas extensivamente

### ⚠️ **Tailwind: Configurado mas Não Utilizado**
- `tailwind.config.js` existe e está configurado
- Não há diretivas `@tailwind` nos arquivos CSS
- Poucas classes Tailwind nos componentes

## 🎯 Recomendações de Uso

### Para Novos Componentes
1. **Use CSS tradicional** (padrão do projeto)
2. **Herde as fontes** do `body` usando `font-family: inherit`
3. **Para títulos**, use elementos semânticos (`h1`, `h2`, etc.) que já têm estilos aplicados

### Exemplo de Uso Correto
```tsx
// Componente
<div className="meu-componente">
  <h1>Título Principal</h1> {/* Usa fonte de título automaticamente */}
  <p>Texto corrido aqui</p> {/* Usa fonte de texto automaticamente */}
</div>
```

```css
/* CSS do componente */
.meu-componente {
  font-family: inherit; /* Herda Inter do body */
}

.meu-componente h1 {
  /* Não precisa definir font-family, já herda de h1 global */
  font-size: 2rem;
}
```

## 🔄 Migração Futura (Opcional)

Se decidirem migrar para Tailwind no futuro:

### Classes Disponíveis
- `font-body` → Fonte de texto
- `font-heading` → Fonte de título
- `font-mono` → Fonte monospace

### Exemplo com Tailwind
```tsx
<h1 className="font-heading font-bold">Título</h1>
<p className="font-body">Texto</p>
<code className="font-mono">código</code>
```

## 📝 Notas Importantes

1. **Inter está importada** mas antes estava sendo sobrescrita por `SF Pro Display` no body
2. **Agora Inter é a fonte padrão** em todo o projeto
3. **Componentes individuais** que definiam `font-family: 'Inter'` explicitamente podem usar `inherit` para manter consistência
4. **Separação clara** entre títulos e texto através de elementos semânticos HTML

## 🐛 Problemas Resolvidos

- ✅ Inter agora é aplicada globalmente via `body`
- ✅ Separação clara entre fontes de título e texto
- ✅ Sistema consistente e escalável
- ✅ Configuração Tailwind pronta para uso futuro
