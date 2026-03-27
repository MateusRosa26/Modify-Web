# Reordenacao de Imagens por Cor no Carrossel

**Data:** 2026-03-27
**Status:** Aprovado

## Problema

O vendedor nao consegue controlar a ordem das fotos no carrossel da pagina de produto, nem definir ordens diferentes por cor. Em e-commerces de moda, quando o comprador seleciona uma cor, o carrossel deve priorizar fotos relevantes para aquela cor.

## Design Aprovado

### Fluxo do Vendedor (ImageUploadStep)

Uma unica secao consolidada com pills + area de fotos arrastáveis:

1. **Upload** - area de drag-and-drop para adicionar fotos (2-4 fotos, como hoje)
2. **Pills** - "Padrao" (ativa por default, cor da marca `#e6a57e`) + uma pill por cor selecionada no passo anterior (com bolinha colorida)
3. **Fotos arrastáveis** - thumbnails com badge numerico (1, 2, 3, 4) indicando a posicao. Arrastar para reordenar.
4. Trocar de pill muda a ordem exibida. Cada cor tem sua propria ordem independente.
5. A pill "Padrao" define a ordem geral (usada quando nenhuma cor esta selecionada ou quando a cor nao tem ordem customizada).
6. Configurar ordem por cor e **opcional**. Se o vendedor nao mexer, todas as cores usam a ordem padrao.

### Regras

- Todas as fotos aparecem em todas as cores. Nao ha exclusao de fotos por cor.
- A foto marcada como "Principal" e definida na ordem padrao (posicao 1).
- Cores so aparecem como pills se ja foram selecionadas no passo 6 (ColorStep) do wizard.
- Produtos existentes mantem a ordem atual no campo `order` da tabela `product_images` como ordem padrao. Nenhuma quebra de retrocompatibilidade.

### Estrutura de Dados

**Armazenamento:** campo JSON `color_images` na tabela `products` (ja existe, sem alteracao de schema).

```json
{
  "default": [0, 1, 2, 3],
  "<color_id_1>": [1, 0, 3, 2],
  "<color_id_2>": [2, 0, 1, 3]
}
```

Cada valor e um array de indices referenciando a posicao das imagens na tabela `product_images` (ordenadas pelo campo `order`). O array `default` corresponde a ordem padrao.

**Retrocompatibilidade:** se `color_images` for null/vazio/formato antigo, o carrossel usa a ordem do campo `order` em `product_images` como hoje. Zero impacto em produtos existentes.

### Experiencia do Comprador (ImageGallery)

Quando o comprador seleciona uma cor na pagina do produto:
1. Verificar se `color_images` do produto tem uma entrada para aquela cor
2. Se sim, reordenar o carrossel conforme o array
3. Se nao, manter a ordem padrao (`default` ou `order` do banco)

### Arquivos Afetados

| Arquivo | Mudanca |
|---------|---------|
| `src/pages/seller/products/wizard/steps/ImageUploadStep.tsx` | Refatorar UI: remover logica atual de marcar principal, adicionar pills de cor + drag-and-drop para reordenar |
| `src/pages/seller/products/wizard/steps/ImageUploadStep.module.css` | Estilos para pills, badges numericos, drag states |
| `src/hooks/product-wizard/useProductWizard.ts` | Adicionar `colorImageOrder` ao state do wizard |
| `src/types/product/product-wizard.types.ts` | Adicionar tipo `colorImageOrder` ao WizardData |
| `src/hooks/product/product-creation.ts` | Salvar `colorImageOrder` no campo `color_images` |
| `src/hooks/product/product-update.ts` | Salvar `colorImageOrder` no campo `color_images` na edicao |
| `src/utils/product-image-upload.ts` | Respeitar ordem definida no campo `order` |
| `src/components/product/ImageGallery/ImageGallery.tsx` | Aceitar prop de cor selecionada, reordenar imagens conforme `color_images` |
| `src/hooks/product/use-product-details.ts` | Incluir `color_images` na query do produto |

### Restricoes

- **Sem alteracao de banco de dados.** Usa campos existentes: `product_images.order` e `products.color_images`.
- **Drag-and-drop nativo com HTML5 drag API** (sem dependencia extra como react-dnd). O projeto ja usa esta abordagem em outros componentes.
- **UI em pt-BR** conforme padrao do projeto.
- **Layout elegante** seguindo o design system existente (palette `#e6a57e`, fonte Inter, Tailwind utilities).
