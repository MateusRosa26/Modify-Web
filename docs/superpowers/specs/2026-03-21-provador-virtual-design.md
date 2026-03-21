# Provador Virtual — Design Spec

**Data:** 2026-03-21
**Branch:** `provadorvirtual`
**Status:** Aprovado

## Resumo

Sistema de recomendação de tamanho que cruza as medidas corporais do usuário (busto, cintura, quadril) com as tabelas de tamanho do produto para recomendar o tamanho ideal, considerando a preferência de caimento (justo, regular, folgado).

## Motivação

- Reduzir devoluções por tamanho errado (25-40% no e-commerce de moda brasileiro)
- Aumentar conversão ao eliminar a incerteza do "qual tamanho escolher?"
- Custo zero — usa dados que o sistema já possui

## Dados existentes

**Usuário** (tabela `users`):
- `busto_cm` (numeric, 30-250)
- `cintura_cm` (numeric, 30-250)
- `quadril_cm` (numeric, 30-250)
- `altura_cm` (numeric, 50-300)
- `peso_kg` (numeric, 10-500)

**Produto** (tabelas `category_size_tables` / `subcategory_size_tables`):
- Cada tamanho (P, M, G...) possui ranges: `bust_min/max`, `waist_min/max`, `hips_min/max`

## Novo campo no banco

- `fit_preference` na tabela `users` — coluna `text` com `CHECK (fit_preference IN ('justo', 'regular', 'folgado'))`, default `'regular'`
- RLS: coberto pelas policies existentes da tabela `users` (usuário lê/escreve seus próprios dados)

## Arquitetura

### Hook: `useVirtualFitting`

**Localização:** `src/hooks/fitting/useVirtualFitting.ts`

**Input:**
- Medidas do usuário: `{ busto_cm, cintura_cm, quadril_cm }`
- Tabela de tamanho do produto: `SizeData[]`
- Preferência de caimento: `'justo' | 'regular' | 'folgado'`

**Nota:** Este hook é de computação pura (não faz fetch). Recebe os dados como parâmetro. A tabela de tamanho do produto vem do hook `useProductSizeCharts` (em `src/hooks/size-tables/useProductSizeCharts.ts`), via `getPrimaryTable().sizes`.

**Lógica de matching:**
1. Para cada tamanho na tabela, calcular score de fit (0 a 3):
   - Se `busto_cm` está entre `bust_min` e `bust_max` → +1
   - Se `cintura_cm` está entre `waist_min` e `waist_max` → +1
   - Se `quadril_cm` está entre `hips_min` e `hips_max` → +1
2. Aplicar offset nas medidas do usuário conforme preferência de caimento (simula corpo "maior" para tender ao tamanho maior):
   - Justo: medidas como estão
   - Regular: +1cm nas medidas do usuário antes de comparar
   - Folgado: +2cm nas medidas do usuário antes de comparar
3. Desempate entre tamanhos com mesmo score:
   - Justo → recomenda o menor
   - Regular/Folgado → recomenda o maior

**Output:**
```typescript
interface FitResult {
  recommendedSize: string | null;
  fitDetails: Array<{
    size: string;
    score: number;
    bustFit: 'ok' | 'tight' | 'loose' | 'no-data';
    waistFit: 'ok' | 'tight' | 'loose' | 'no-data';
    hipsFit: 'ok' | 'tight' | 'loose' | 'no-data';
  }>;
  hasUserMeasurements: boolean;
  needsMeasurements: string[];
}
```

### Componente: `VirtualFittingModal`

**Localização:** `src/components/fitting/VirtualFittingModal.tsx` + `.css`

**Usuário não logado:**
- O link "Qual meu tamanho?" aparece normalmente
- O modal mostra o formulário sem o checkbox "Salvar no meu perfil"
- A recomendação funciona apenas para a sessão atual (sem persistência)

**Estado 1 — Sem medidas (formulário inline):**
- Seletor de preferência de caimento: 3 botões (Justo, Regular, Folgado)
- 3 campos numéricos: Busto, Cintura, Quadril (em cm)
- Cada campo com ícone ⓘ que exibe mini-ilustração de onde medir
- Checkbox "Salvar no meu perfil" (marcado por padrão) — só aparece se logado
- Botão "Ver meu tamanho ideal"

**Estado 2 — Com resultado:**
- Tamanho recomendado em destaque com score de compatibilidade (ex: "Compatibilidade: 3/3")
- Preferência de caimento selecionada
- Detalhamento por medida: valor do usuário vs range do tamanho, com indicador visual (✅ OK)
- Botões "Alterar medidas" e "Fechar"

### Alteração na ProductDetailsPage

**Link "Qual meu tamanho?":**
- Posicionado ao lado do link "Guia de tamanhos" existente
- Abre o `VirtualFittingModal`

**Badge nos botões de tamanho:**
- Quando o usuário tem medidas salvas, o hook roda automaticamente ao carregar a página
- O tamanho recomendado recebe:
  - Borda na cor da marca (`#e6a57e`)
  - Texto "Ideal" em fonte pequena abaixo do botão — o botão será envolvido em um wrapper `<div>` para acomodar o label sem quebrar o grid existente (ajustar `minmax(45px, 1fr)` para `minmax(50px, 1fr)`)
- Sem alteração nos demais tamanhos

### Persistência

- Medidas corporais: campos existentes na tabela `users`
- Preferência de caimento: novo campo `fit_preference` (migration necessária)
- Nenhuma tabela nova

## Arquivos

| Arquivo | Ação |
|---------|------|
| `src/hooks/fitting/useVirtualFitting.ts` | Criar |
| `src/components/fitting/VirtualFittingModal.tsx` | Criar |
| `src/components/fitting/VirtualFittingModal.css` | Criar |
| `src/pages/product/ProductDetailsPage.tsx` | Editar — link + badge |
| `src/pages/product/ProductDetailsPage.css` | Editar — estilos do badge |
| `src/hooks/user/use-user-personal-data.ts` | Editar — adicionar `fit_preference` à interface `UserPersonalData`, `UpdateUserPersonalData` e ao `.select()` da query |
| `supabase/migrations/2026XXXX_fit_preference.sql` | Criar |
| `src/hooks/fitting/__tests__/useVirtualFitting.test.ts` | Criar — testes do algoritmo de matching |

## Casos especiais

- **Produto sem tabela de tamanho:** link "Qual meu tamanho?" não aparece
- **Tabela sem ranges numéricos:** exibe mensagem "Este produto não possui medidas detalhadas para recomendação"
- **Usuário preenche só 1 ou 2 medidas:** calcula com as disponíveis (score máximo reduzido)
- **Nenhum tamanho faz match:** exibe "Nenhum tamanho corresponde às suas medidas. Consulte a tabela de tamanhos completa."
- **Salvamento via modal:** ao salvar medidas, invalidar a query key `["user-personal-data", userId]` via `useUserPersonalData().updatePersonalData`

## Fora de escopo

- Try-on visual (AR/IA generativa) — possível fase 2
- Recomendação baseada em histórico de compras
- Recomendação cross-product ("Nesta marca você é M")
