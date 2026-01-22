# 📊 Guia de Dados Mockados - Analytics PRO

## 📋 Visão Geral

Este documento explica como os dados mockados foram implementados na página de Analytics PRO para fins de demonstração e material de marketing/comercial.

**⚠️ IMPORTANTE:** Esta implementação é temporária e será removida após a criação do material. Esta branch será deletada após o uso.

---

## 🎯 Objetivo

Simular uma loja de **moda feminina fitness** com **1 ano de operação** na plataforma Modify, mostrando dados realistas e variáveis conforme o período selecionado (7d, 30d, 60d, 90d).

---

## 📁 Arquivos Modificados

### 1. `src/hooks/analytics/mock-analytics-data.ts`
Arquivo criado com todos os dados mockados. Contém:
- Função `getMockAnalyticsData(period)` que retorna dados baseados no período
- Produtos simulados com imagens reais do Unsplash
- Todas as métricas calculadas de forma realista

### 2. `src/hooks/analytics/use-seller-analytics-pro.ts`
Hook modificado para sempre retornar dados mockados quando `USE_MOCK_DATA = true`.

---

## 🔧 Como Funciona

### Ativação dos Dados Mockados

No arquivo `use-seller-analytics-pro.ts`, há uma constante no topo:

```typescript
const USE_MOCK_DATA = true; // SEMPRE TRUE nesta branch
```

Quando `true`, o hook retorna dados mockados imediatamente, sem consultar o banco de dados.

### Variação por Período

Os dados são multiplicados proporcionalmente conforme o período:

- **7 dias**: Multiplicador base (1x)
- **30 dias**: ~4.2x (aproximadamente 4 semanas)
- **60 dias**: ~8.5x (aproximadamente 8 semanas)
- **90 dias**: ~12.8x (aproximadamente 13 semanas)

---

## 📊 Valores Exibidos por Seção

### 1. Visão Geral - KPIs Principais (Sempre 30 dias fixos)

| Métrica | Valor (30 dias) | Descrição |
|---------|----------------|-----------|
| **Receita** | R$ 203.700,00 | Receita total do período |
| **Vendas** | 1.344 pedidos | Total de pedidos realizados |
| **Visualizações** | 52.500 | Visualizações de produtos |
| **Conversão** | 2,80% | Taxa de conversão |

**Crescimento vs período anterior:** +22% (simulando crescimento saudável)

---

### 2. Evolução do Período

Comparação entre período atual e anterior com crescimento de 15-25%:

| Métrica | Período Anterior | Período Atual | Crescimento |
|---------|------------------|---------------|-------------|
| **Receita Total** | R$ 159.000,00 | R$ 203.700,00 | +28% |
| **Total de Vendas** | 1.075 | 1.344 | +25% |
| **Ticket Médio** | R$ 145,00 | R$ 151,50 | +4,5% |
| **Visualizações** | 43.050 | 52.500 | +22% |
| **Taxa de Conversão** | 2,50% | 2,80% | +0,3pp |
| **Avaliação Média** | 4,6 | 4,7 | +0,1 |

---

### 3. Analytics Avançadas

#### Valor em Estoque
- **Valor:** R$ 125.000,00 - R$ 150.000,00 (aleatório)
- **Descrição:** Valor total dos produtos ativos em estoque, considerando descontos ativos

#### Receita de Clientes Recorrentes
- **Valor:** ~65% da receita total
- **30 dias:** R$ 132.405,00
- **Percentual:** 27,3% da receita total desde abertura

#### Clientes Recorrentes
- **Percentual:** 40% dos clientes
- **Quantidade:** 1.428 de 3.570 clientes totais (30 dias)
- **Descrição:** Clientes que compraram 2+ vezes

#### Abandono de Carrinho
- **Percentual:** ~78% (varia conforme período)
- **Quantidade:** ~1.134 carrinhos abandonados (30 dias)
- **Descrição:** Carrinhos iniciados que não viraram compra

#### Pedidos Cancelados
- **Quantidade:** ~9-10 pedidos (30 dias)
- **Percentual:** 2,5% do total de pedidos
- **Descrição:** Pedidos cancelados desde a abertura da loja

#### Devoluções
- **Quantidade:** ~5-6 devoluções (30 dias)
- **Percentual:** 1,5% das vendas entregues
- **Descrição:** Devoluções desde a abertura da loja

---

### 4. Funil de Vendas

| Etapa | Quantidade (30 dias) | Taxa de Conversão |
|-------|---------------------|-------------------|
| **Visitas à loja** | 77.700 | 100% |
| **Produtos visualizados** | 52.500 | 67,6% |
| **Adicionados ao carrinho** | 23.625 | 45,0% |
| **Revisões de pedidos** | 14.700 | 62,0% |
| **Vendas concluídas** | 1.344 | 75,0% |

---

### 5. Segmentação de Clientes

| Segmento | Quantidade (30 dias) | Percentual | Faixa de Dias |
|----------|---------------------|------------|---------------|
| **Ativos** | 1.176 | 32,9% | 0-30 dias |
| **Esfriando** | 819 | 22,9% | 31-60 dias |
| **Em Risco** | 630 | 17,6% | 61-90 dias |
| **Dormentes** | 525 | 14,7% | 91-180 dias |
| **Inativos** | 420 | 11,8% | 181+ dias |

**Total de clientes:** 3.570 (30 dias)

---

### 6. Análise por Categoria

| Categoria | Receita (30 dias) | Vendas | Ticket Médio | Visualizações |
|-----------|-------------------|--------|--------------|---------------|
| **Camisetas e Tops** | R$ 84.630,00 | 571 | R$ 148,00 | 13.188 |
| **Calças** | R$ 76.356,00 | 500 | R$ 152,50 | 13.734 |
| **Conjuntos** | R$ 40.362,00 | 260 | R$ 155,00 | 6.090 |
| **Shorts e Bermudas** | R$ 41.958,00 | 289 | R$ 145,00 | 7.266 |

---

### 7. Produtos Mais Vendidos

Top 10 produtos com imagens reais do Unsplash:

1. **Conjunto Fitness 2 Peças** - 260 vendas - R$ 39.432,00
2. **Top Esportivo Sem Alça** - 218 vendas - R$ 33.088,00
3. **Legging Fitness Alta Compressão** - 189 vendas - R$ 28.634,00
4. **Shorts Fitness Cintura Alta** - 160 vendas - R$ 24.180,00
5. **Regata Esportiva Dry Fit** - 147 vendas - R$ 22.260,00
6. **Calça Legging Com Bolsos** - 176 vendas - R$ 26.725,00
7. **Top Esportivo Com Alça** - 168 vendas - R$ 25.452,00
8. **Top Esportivo Cropped** - 172 vendas - R$ 26.088,00
9. **Legging Fitness Transpirável** - 139 vendas - R$ 20.978,00
10. **Shorts Fitness Com Cintura Elástica** - 118 vendas - R$ 17.816,00

**Imagens:** Todas as imagens são do Unsplash, mostrando produtos de moda fitness feminina real.

---

### 8. Horários de Pico

**Horários de maior movimento:**
- **17h-20h:** Pico principal (280-340 visualizações/hora)
- **12h-14h:** Almoço (220-270 visualizações/hora)
- **7h-9h:** Manhã (180-220 visualizações/hora)

**Horários de baixa:**
- **0h-6h:** Madrugada (50-80 visualizações/hora)
- **22h-23h:** Final do dia (60-90 visualizações/hora)

---

### 9. Insights Automáticos

O sistema gera 3 insights baseados nos dados:

1. **Oportunidade de crescimento** (Média prioridade)
   - Taxa de conversão acima da média
   - Sugestão de aumentar investimento em marketing

2. **Otimize seus horários de pico** (Baixa prioridade)
   - Horários de maior movimento identificados
   - Sugestão de lançar promoções nesses horários

3. **Excelente retenção de clientes** (Baixa prioridade)
   - 40% dos clientes são recorrentes
   - Parabéns pela fidelização

---

## 📈 Variação por Período

### 7 Dias
- Receita: ~R$ 48.500,00
- Vendas: ~320 pedidos
- Visualizações: ~12.500

### 30 Dias
- Receita: ~R$ 203.700,00
- Vendas: ~1.344 pedidos
- Visualizações: ~52.500

### 60 Dias
- Receita: ~R$ 412.250,00
- Vendas: ~2.720 pedidos
- Visualizações: ~106.250

### 90 Dias
- Receita: ~R$ 620.800,00
- Vendas: ~4.096 pedidos
- Visualizações: ~160.000

---

## 🖼️ Imagens dos Produtos

Todas as imagens são do **Unsplash** (banco de imagens gratuito) e mostram produtos reais de moda fitness feminina:

- Leggings fitness
- Tops esportivos
- Shorts fitness
- Conjuntos 2 peças

**URLs das imagens:**
- `https://images.unsplash.com/photo-1594736797933-d0c0b4e0b8e0?w=400&h=400&fit=crop`
- `https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop`
- `https://images.unsplash.com/photo-1544966503-7cc5ac882d5f?w=400&h=400&fit=crop`

---

## 🔄 Como Reverter

Para voltar ao modo normal (dados reais do banco):

1. Abra `src/hooks/analytics/use-seller-analytics-pro.ts`
2. Altere `const USE_MOCK_DATA = true;` para `const USE_MOCK_DATA = false;`
3. Ou simplesmente remova a verificação `if (USE_MOCK_DATA)` e todo o código relacionado

---

## ✅ Checklist de Verificação

Antes de fazer o print/gravação, verifique:

- [ ] Todos os 6 cards de Analytics Avançadas estão visíveis
- [ ] Os valores variam conforme o período selecionado
- [ ] As imagens dos produtos estão carregando
- [ ] O gráfico de horários de pico está exibindo dados
- [ ] A segmentação de clientes mostra o gráfico de pizza
- [ ] Os insights automáticos estão aparecendo
- [ ] O funil de vendas está completo
- [ ] A análise por categoria está funcionando

---

## 📝 Notas Finais

- Os dados são **realistas** mas **fictícios**
- Todos os cálculos seguem **proporções lógicas** de uma loja real
- O crescimento simulado é **saudável e sustentável** (15-25% entre períodos)
- As métricas de conversão, abandono e retenção estão dentro de **faixas normais** do mercado

---

**Última atualização:** Data da criação deste documento
**Branch:** `demo/mock-analytics` (será deletada após uso)
