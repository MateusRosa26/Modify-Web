# 📊 Documentação Completa - Sistema de Insights Modify

**Versão:** 1.0  
**Data:** Janeiro 2025  
**Status:** ✅ Implementado e Funcional

---

## 📋 Índice

1. [Visão Geral do Sistema](#visão-geral-do-sistema)
2. [Informações Gerais](#informações-gerais)
3. [Benchmarks de Mercado](#benchmarks-de-mercado)
4. [Insights por Categoria](#insights-por-categoria)
5. [Sistema de Priorização](#sistema-de-priorização)
6. [Ciclo Semanal e Cooldown](#ciclo-semanal-e-cooldown)
7. [Regras de Geração](#regras-de-geração)

---

## 🎯 Visão Geral do Sistema

O Sistema de Insights é uma funcionalidade estratégica que atua como um **consultor de negócios automatizado** para vendedores da plataforma Modify. Ele analisa os dados de analytics da loja e gera recomendações acionáveis baseadas em benchmarks de mercado e métricas específicas do vendedor.

### Objetivo Principal
Fornecer insights acionáveis que ajudem vendedores a:
- Identificar problemas no funil de vendas
- Melhorar a performance da loja
- Tomar decisões baseadas em dados
- Aumentar conversões e vendas

### Localização
- **Página:** Analytics PRO
- **Posição:** Logo após a seção "Segmentação de Clientes"
- **Componente:** `InsightsSection.tsx`

---

## 📌 Informações Gerais

### Limites e Regras

| Item | Valor | Descrição |
|------|-------|-----------|
| **Máximo de Insights Simultâneos** | 3 | Apenas 3 insights são exibidos por vez |
| **Máximo de Insights Positivos** | 1 | No máximo 1 insight positivo por vez |
| **Ciclo de Reset** | Segunda-feira 7h BRT | Novos insights são gerados toda segunda às 7h (GMT-3) |
| **Cooldown** | 2 semanas | Um insight não reaparece por 2 semanas após ser exibido |
| **Validade do Insight** | 2 semanas | Insights expiram após 2 semanas |
| **Mínimo de Visitas** | 50 | Insights só aparecem se a loja tiver ≥ 50 visitas no período |

### Categorias de Insights

1. **Compound (Compostos)** - Prioridade 0 (mais alta)
   - Cruzam múltiplas métricas
   - Fornecem diagnóstico completo
   - Exemplos: Funil saudável, alta visualização + baixa conversão

2. **Catalog (Catálogo)** - Prioridade 1
   - Ações diretas no catálogo
   - Exemplos: Sistema de Qualidade incompleto, estoque baixo

3. **Temporal (Temporais)** - Prioridade 2
   - Comparação com período anterior
   - Mostram tendências
   - Exemplos: Queda nas visitas, crescimento nas vendas

4. **Funnel (Funil)** - Prioridade 3
   - Análise etapa por etapa do funil
   - Exemplos: Baixa taxa de conversão, abandono de carrinho

### Tipos de Severidade

1. **Critical (Crítico)** - 🔴
   - Problemas graves que precisam de ação imediata
   - Prioridade máxima na exibição

2. **Alert (Alerta)** - 🟡
   - Problemas moderados que merecem atenção
   - Prioridade média na exibição

3. **Positive (Positivo)** - 🟢
   - Feedback positivo sobre performance
   - Máximo de 1 por vez
   - Prioridade mais baixa na exibição

---

## 📊 Benchmarks de Mercado

Os benchmarks são valores de referência baseados em dados de mercado do setor de moda. **IMPORTANTE:** Os benchmarks não são exibidos ao vendedor, apenas os gatilhos (valores atuais) são mostrados.

### Benchmarks por Etapa do Funil

| Etapa do Funil | Benchmark Mínimo | Benchmark Máximo | Descrição |
|----------------|------------------|-----------------|-----------|
| **Visitas → Produtos** | 3% | 5% | Taxa de visitantes que visualizam produtos |
| **Produtos → Carrinho** | 7% | 8% | Taxa de produtos visualizados que são adicionados ao carrinho |
| **Carrinho → Revisão** | 22% | 30% | Taxa de carrinhos que avançam para revisão de pedido |
| **Revisão → Venda** | 45% | 55% | Taxa de revisões que se tornam vendas concluídas |
| **Conversão Total** | 2% | 3.5% | Taxa geral de visitantes que se tornam compradores |

### Como os Benchmarks são Usados

- **Valores abaixo do mínimo:** Geram insights críticos ou de alerta
- **Valores acima do máximo:** Geram insights positivos
- **Valores entre min e max:** Considerados normais (não geram insights)

---

## 🔍 Insights por Categoria

### 1. Insights Compostos (Compound)

Insights que cruzam múltiplas métricas para fornecer diagnóstico completo.

#### `high_views_low_cart` 🔴 **CRÍTICO**
- **Título:** Produtos Atraem mas Não Convertem
- **Descrição:** Seus produtos atraem atenção mas não convencem a compra. Foque em: melhores fotos, guia de medidas detalhado e preencha o Sistema de Qualidade.
- **Gatilho:** Taxa de visualização > 5% E Taxa de adição ao carrinho < 4%
- **Categoria:** compound
- **Severidade:** critical

#### `high_cart_low_review` 🔴 **CRÍTICO**
- **Título:** Carrinho Abandonado
- **Descrição:** Clientes se interessam mas abandonam o carrinho. O frete pode estar pesando. Considere uma campanha de frete grátis.
- **Gatilho:** Taxa de adição ao carrinho > 7% E Taxa de revisão < 20%
- **Categoria:** compound
- **Severidade:** critical

#### `high_review_low_sale` 🔴 **CRÍTICO**
- **Título:** Desistência na Finalização
- **Descrição:** Clientes chegam até a finalização mas desistem. Uma campanha de frete grátis ou cupom de desconto pode fazer a diferença.
- **Gatilho:** Taxa de revisão > 30% E Taxa de conclusão < 40%
- **Categoria:** compound
- **Severidade:** critical

#### `healthy_funnel` 🟢 **POSITIVO**
- **Título:** Funil Saudável
- **Descrição:** Seu funil está saudável. Foque em atrair mais visitantes para escalar suas vendas.
- **Gatilho:** Todas as taxas acima do benchmark máximo
  - Taxa visualização > 5%
  - Taxa adição ao carrinho > 8%
  - Taxa revisão > 30%
  - Taxa conclusão > 55%
  - Conversão total > 3.5%
- **Categoria:** compound
- **Severidade:** positive

---

### 2. Insights de Catálogo (Catalog)

Insights relacionados a problemas ou melhorias no catálogo de produtos.

#### `low_quality_coverage` 🟡 **ALERTA**
- **Título:** Sistema de Qualidade Incompleto
- **Descrição:** Mais da metade dos seus produtos não tem o Sistema de Qualidade preenchido. Complete as especificações para ganhar selos que aumentam a confiança do cliente.
- **Gatilho:** > 50% dos produtos sem Sistema de Qualidade
- **Categoria:** catalog
- **Severidade:** alert

#### `missing_size_guide` 🟡 **ALERTA**
- **Título:** Guia de Medidas Personalizado
- **Descrição:** Você ainda não criou um guia de medidas personalizado para sua marca. Medidas precisas reduzem dúvidas e aumentam a chance de compra.
- **Gatilho:** Vendedor sem guia de medidas personalizado E vende produtos de vestuário
- **Categoria:** catalog
- **Severidade:** alert

#### `low_stock_high_views` 🔴 **CRÍTICO**
- **Título:** Produtos Populares com Estoque Baixo
- **Descrição:** Você tem produtos populares com estoque baixo. Considere repor o estoque para não perder vendas.
- **Gatilho:** Produtos no top 20% mais visualizados (mínimo 5 visualizações) com estoque ≤ 3 unidades
- **Cálculo do Top 20%:**
  - Filtrar produtos com ≥ 5 visualizações
  - Ordenar por visualizações (maior para menor)
  - Pegar os 20% mais visualizados (mínimo 1 produto)
  - Verificar quais têm estoque ≤ 3
- **Categoria:** catalog
- **Severidade:** critical

---

### 3. Insights Temporais (Temporal)

Insights baseados em comparação com o período anterior.

#### `drop_visits` 🔴 **CRÍTICO**
- **Título:** Queda Significativa nas Visitas
- **Descrição:** Queda significativa nas visitas à sua loja. Compartilhe o link da sua loja nas suas redes e com seus clientes para atrair mais visitantes.
- **Gatilho:** Queda > 40% nas visitas (só gera se período anterior tinha dados)
- **Categoria:** temporal
- **Severidade:** critical

#### `drop_product_views_stable_visits` 🟡 **ALERTA**
- **Título:** Visitantes Não Exploram Produtos
- **Descrição:** Visitantes estão chegando mas não explorando seus produtos. Reorganize suas seções e destaque produtos diferentes no início do catálogo.
- **Gatilho:** Queda > 30% na visualização de produtos E visitas estáveis (variação entre -15% e +15%)
- **Categoria:** temporal
- **Severidade:** alert

#### `drop_sales_stable_traffic` 🔴 **CRÍTICO**
- **Título:** Queda nas Vendas com Tráfego Estável
- **Descrição:** Queda nas vendas mesmo com visitantes chegando. Revise seus preços, crie cupons de desconto ou uma campanha de frete grátis.
- **Gatilho:** Queda > 50% nas vendas E visitas estáveis (variação entre -15% e +15%)
- **Categoria:** temporal
- **Severidade:** critical

#### `growth_visits` 🟢 **POSITIVO**
- **Título:** Primeiras Visitas! / Visitas Dobraram!
- **Descrição:** 
  - Se primeira vez: "Suas primeiras visitas! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido."
  - Se crescimento: "Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido."
- **Gatilho:** 
  - Primeira vez com dados (período anterior = 0)
  - OU crescimento > 100% nas visitas
- **Categoria:** temporal
- **Severidade:** positive

#### `growth_sales` 🟢 **POSITIVO**
- **Título:** Primeiras Vendas! / Crescimento Expressivo nas Vendas
- **Descrição:**
  - Se primeira vez: "Suas primeiras vendas! Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes."
  - Se crescimento: "Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes."
- **Gatilho:**
  - Primeira vez com dados (período anterior = 0)
  - OU crescimento > 50% nas vendas
- **Categoria:** temporal
- **Severidade:** positive

---

### 4. Insights de Funil (Funnel)

Insights específicos para cada etapa do funil de vendas.

#### Etapa 1: Visitas → Produtos Visualizados

##### `low_store_to_product` 🔴 **CRÍTICO**
- **Título:** Baixa Exploração de Produtos
- **Descrição:** Poucos visitantes estão explorando seus produtos. Considere revisar as imagens de capa do seu catálogo ou reorganizar a ordem dos produtos para destacar os mais atrativos no início de cada seção.
- **Gatilho:** Taxa de visualização de produtos < 2%
- **Categoria:** funnel
- **Severidade:** critical

##### `drop_store_to_product` 🟡 **ALERTA**
- **Título:** Queda na Visualização de Produtos
- **Descrição:** A taxa de visualização de produtos caiu significativamente. Considere reorganizar suas seções ou atualizar as fotos de capa dos produtos em destaque.
- **Gatilho:** Queda > 30% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** alert

##### `high_store_to_product` 🟢 **POSITIVO**
- **Título:** Excelente Exploração
- **Descrição:** Seu catálogo está atraindo bem a atenção dos visitantes. Bom momento para adicionar novos produtos ou criar novas seções.
- **Gatilho:** Taxa de visualização de produtos > 5%
- **Categoria:** funnel
- **Severidade:** positive

##### `growth_store_to_product` 🟢 **POSITIVO**
- **Título:** Aumento na Exploração
- **Descrição:** A exploração do seu catálogo aumentou. Identifique quais produtos estão gerando mais interesse e considere dar mais destaque a eles nas suas seções.
- **Gatilho:** Crescimento > 30% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** positive

---

#### Etapa 2: Produtos → Carrinho

##### `low_product_to_cart` 🟡 **ALERTA**
- **Título:** Baixa Adição ao Carrinho
- **Descrição:** Visitantes visualizam mas não adicionam ao carrinho. Revise as descrições, fotos e guia de medidas dos seus produtos. Fotos em mais ângulos e medidas detalhadas ajudam o cliente a decidir.
- **Gatilho:** Taxa de adição ao carrinho < 4%
- **Categoria:** funnel
- **Severidade:** alert

##### `low_product_to_cart_no_quality` 🟡 **ALERTA**
- **Título:** Baixa Adição ao Carrinho + Sistema de Qualidade Incompleto
- **Descrição:** Você tem produtos sem o Sistema de Qualidade preenchido. Completar as especificações técnicas gera um selo de qualidade que aumenta a confiança do cliente na compra.
- **Gatilho:** Taxa de adição ao carrinho < 4% E > 50% dos produtos sem Sistema de Qualidade
- **Categoria:** funnel
- **Severidade:** alert

##### `low_product_to_cart_high_ticket` 🟡 **ALERTA**
- **Título:** Baixa Adição ao Carrinho + Ticket Médio Alto
- **Descrição:** Com produtos de ticket mais alto, destaque a qualidade dos materiais completando o Sistema de Qualidade. Considere também criar cupons de desconto para incentivar a primeira compra.
- **Gatilho:** Taxa de adição ao carrinho < 4% E Ticket médio > R$ 200
- **Categoria:** funnel
- **Severidade:** alert

##### `drop_product_to_cart` 🟡 **ALERTA**
- **Título:** Queda na Adição ao Carrinho
- **Descrição:** Menos visitantes estão adicionando produtos ao carrinho. Revise se os preços estão competitivos e se as fotos e descrições estão completas.
- **Gatilho:** Queda > 25% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** alert

##### `high_product_to_cart` 🟢 **POSITIVO**
- **Título:** Excelente Taxa de Interesse
- **Descrição:** Excelente taxa de interesse. Seus produtos estão convertendo bem a atenção em intenção de compra.
- **Gatilho:** Taxa de adição ao carrinho > 10%
- **Categoria:** funnel
- **Severidade:** positive

---

#### Etapa 3: Carrinho → Revisão de Pedido

##### `low_cart_to_review` 🔴 **CRÍTICO**
- **Título:** Alto Abandono de Carrinho
- **Descrição:** Muitos clientes abandonam o carrinho antes de finalizar. O frete pode estar pesando na decisão. Considere criar uma campanha de frete grátis para incentivar a conclusão da compra.
- **Gatilho:** Taxa de revisão de pedidos < 15%
- **Categoria:** funnel
- **Severidade:** critical

##### `medium_cart_to_review` 🟡 **ALERTA**
- **Título:** Abandono de Carrinho
- **Descrição:** Clientes estão abandonando o carrinho. Uma campanha de frete grátis ou cupom de desconto pode ajudar a converter mais vendas.
- **Gatilho:** Taxa de revisão de pedidos entre 15% e 20%
- **Categoria:** funnel
- **Severidade:** alert

##### `drop_cart_to_review` 🟡 **ALERTA**
- **Título:** Queda na Revisão de Pedidos
- **Descrição:** Menos clientes estão avançando do carrinho para a finalização. Uma campanha de frete grátis ou cupom de desconto pode ajudar a reverter essa tendência.
- **Gatilho:** Queda > 20% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** alert

##### `high_cart_to_review` 🟢 **POSITIVO**
- **Título:** Boa Conversão do Carrinho
- **Descrição:** Boa conversão do carrinho para revisão de pedido. Seus clientes estão confiantes para avançar na compra.
- **Gatilho:** Taxa de revisão de pedidos > 35%
- **Categoria:** funnel
- **Severidade:** positive

---

#### Etapa 4: Revisão → Venda Concluída

##### `very_low_review_to_sale` 🔴 **CRÍTICO**
- **Título:** Taxa Crítica de Desistência
- **Descrição:** Taxa crítica de desistência na finalização. Avalie criar um cupom de desconto ou campanha de frete grátis para recuperar essas vendas.
- **Gatilho:** Taxa de conclusão < 30%
- **Categoria:** funnel
- **Severidade:** critical
- **Prioridade no Funil:** 0 (mais urgente)

##### `low_review_to_sale` 🟡 **ALERTA**
- **Título:** Desistência na Finalização
- **Descrição:** Clientes estão desistindo na etapa final. O custo do frete pode ser o fator decisivo. Considere uma campanha de frete grátis para pedidos acima de determinado valor.
- **Gatilho:** Taxa de conclusão entre 30% e 40%
- **Categoria:** funnel
- **Severidade:** alert
- **Prioridade no Funil:** 0 (mais urgente)
- **Nota:** Só aparece se não houver `very_low_review_to_sale` (usa `else if`)

##### `drop_review_to_sale` 🟡 **ALERTA**
- **Título:** Queda na Conclusão de Pedidos
- **Descrição:** A conclusão de pedidos caiu em relação ao período anterior. Uma promoção ou campanha de frete grátis pode ajudar a recuperar o ritmo.
- **Gatilho:** Queda > 20% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** alert

##### `high_review_to_sale` 🟢 **POSITIVO**
- **Título:** Excelente Taxa de Conclusão
- **Descrição:** Excelente taxa de conclusão. Seus clientes estão finalizando as compras com confiança.
- **Gatilho:** Taxa de conclusão > 60%
- **Categoria:** funnel
- **Severidade:** positive

##### `perfect_review_to_sale` 🟢 **POSITIVO**
- **Título:** Conversão Perfeita
- **Descrição:** Todos os clientes que iniciaram a finalização concluíram a compra. Ótimo sinal de que seu catálogo e preços estão bem calibrados.
- **Gatilho:** Taxa de conclusão = 100%
- **Categoria:** funnel
- **Severidade:** positive

---

#### Etapa 5: Conversão Total

##### `low_total_conversion` 🔴 **CRÍTICO**
- **Título:** Conversão Abaixo do Esperado
- **Descrição:** Conversão abaixo do esperado. Analise cada etapa do funil para identificar onde está o maior gargalo e foque nessa etapa primeiro.
- **Gatilho:** Conversão total < 0.5%
- **Categoria:** funnel
- **Severidade:** critical
- **Prioridade no Funil:** 4 (menos urgente)

##### `high_total_conversion` 🟢 **POSITIVO**
- **Título:** Conversão Acima da Média
- **Descrição:** Conversão acima da média do mercado de moda. Continue monitorando para manter esse desempenho.
- **Gatilho:** Conversão total > 3%
- **Categoria:** funnel
- **Severidade:** positive

##### `growth_total_conversion` 🟢 **POSITIVO**
- **Título:** Aumento Expressivo na Conversão
- **Descrição:** Aumento expressivo na conversão. Identifique quais produtos tiveram melhor desempenho para replicar a estratégia.
- **Gatilho:** Crescimento > 50% em relação ao período anterior
- **Categoria:** temporal (gerado em generate-funnel-insights.ts)
- **Severidade:** positive

---

## 🎯 Sistema de Priorização

Quando há múltiplos insights disponíveis, o sistema prioriza seguindo esta ordem:

### 1. Por Severidade (Primeiro Critério)
```
Critical (0) > Alert (1) > Positive (2)
```

### 2. Por Categoria (Segundo Critério)
```
Compound (0) > Catalog (1) > Temporal (2) > Funnel (3)
```

### 3. Por Etapa do Funil (Terceiro Critério - apenas para insights de funil)
Dentro da categoria "funnel", prioriza pela etapa mais avançada (mais próxima da venda):

```
Revisão → Venda (0) > Carrinho → Revisão (1) > Produtos → Carrinho (2) > 
Visitas → Produtos (3) > Conversão Total (4)
```

### Exemplo de Priorização

Se um vendedor tem 5 insights críticos:
1. `very_low_review_to_sale` (critical, funnel, etapa 0) ✅
2. `high_views_low_cart` (critical, compound) ✅
3. `low_stock_high_views` (critical, catalog) ✅
4. `low_cart_to_review` (critical, funnel, etapa 1) ❌ (não cabe nos 3)
5. `low_store_to_product` (critical, funnel, etapa 3) ❌ (não cabe nos 3)

**Resultado:** Os 3 primeiros são exibidos.

---

## ⏰ Ciclo Semanal e Cooldown

### Ciclo Semanal

- **Reset:** Toda segunda-feira às 7h BRT (GMT-3)
- **Comportamento:**
  - Novos insights são gerados na segunda-feira às 7h
  - Durante a semana, os mesmos insights permanecem
  - Se o vendedor resolver um problema (métrica melhora), o insight é atualizado em tempo real
  - Na próxima segunda-feira, novos insights são gerados

### Cooldown

- **Duração:** 2 semanas (14 dias)
- **Comportamento:**
  - Após um insight ser exibido, ele entra em cooldown
  - Durante o cooldown, o mesmo insight não reaparece
  - Após 2 semanas, o insight pode aparecer novamente se a condição ainda existir
  - O cooldown é individual por insight (cada insight tem seu próprio cooldown)

### Cache

- **Armazenamento:** localStorage
- **Validade:** Cache é invalidado automaticamente se:
  - Mais antigo que 2 semanas
  - Gerado antes da última segunda-feira 7h BRT
- **Comportamento:**
  - Cache é usado para evitar regeneração desnecessária
  - Cache é limpo na segunda-feira 7h para gerar novos insights

---

## 📋 Regras de Geração

### Pré-requisitos

1. **Mínimo de Visitas:** Loja deve ter ≥ 50 visitas no período selecionado
2. **Dados Válidos:** Analytics devem estar completos e válidos
3. **Período Selecionado:** Insights são gerados para o período atual (7d, 30d, 60d, 90d)

### Regras Especiais

#### Tratamento de Período Anterior = 0

Quando o período anterior não tem dados (valor = 0):

- **Crescimento:** Se período atual > 0, é tratado como "crescimento infinito" (primeira vez)
- **Queda:** Insights de queda só são gerados se período anterior tinha dados (> 0)
- **Display:** `change_percentage` é normalizado para 100% quando é Infinity

#### Cálculo do Top 20%

Para o insight `low_stock_high_views`:

1. Filtrar produtos com ≥ 5 visualizações
2. Ordenar por visualizações (maior para menor)
3. Calcular top 20%: `Math.max(1, Math.ceil(total * 0.2))`
4. Verificar quais produtos do top 20% têm estoque ≤ 3
5. Limitar a 5 produtos para não sobrecarregar

#### Condição "Funil Saudável"

Todas as taxas devem estar **acima do benchmark máximo**:

- Taxa visualização > 5%
- Taxa adição ao carrinho > 8%
- Taxa revisão > 30%
- Taxa conclusão > 55%
- Conversão total > 3.5%

### Validações

- **Divisão por Zero:** Protegido em todos os cálculos
- **Null/Undefined:** Tratado com fallbacks apropriados
- **Dados Faltantes:** Sistema continua funcionando mesmo se alguns dados não estiverem disponíveis
- **Erros de Query:** Tratados com try-catch, sistema não quebra

---

## 📊 Resumo Estatístico

### Total de Insights

- **Compostos:** 4 insights
- **Catálogo:** 3 insights
- **Temporais:** 5 insights
- **Funil:** 20 insights
- **TOTAL:** 32 insights únicos

### Distribuição por Severidade

- **Críticos:** 11 insights
- **Alertas:** 15 insights
- **Positivos:** 6 insights

### Distribuição por Categoria

- **Compound:** 4 insights
- **Catalog:** 3 insights
- **Temporal:** 5 insights
- **Funnel:** 20 insights

---

## 🔧 Informações Técnicas

### Arquivos Principais

- `src/utils/insights/generate-insights.ts` - Função principal de geração
- `src/utils/insights/generate-funnel-insights.ts` - Insights de funil
- `src/utils/insights/generate-catalog-insights.ts` - Insights de catálogo
- `src/utils/insights/generate-temporal-insights.ts` - Insights temporais
- `src/utils/insights/generate-compound-insights.ts` - Insights compostos
- `src/utils/insights/prioritize.ts` - Sistema de priorização
- `src/utils/insights/cycle.ts` - Gerenciamento de ciclo semanal
- `src/utils/insights/localStorage.ts` - Gerenciamento de cache e histórico
- `src/components/analytics/InsightsSection.tsx` - Componente React

### Dependências

- `@tanstack/react-query` - Cache e gerenciamento de estado
- `localStorage` - Armazenamento local
- `useSellerAnalyticsPro` - Hook de analytics
- Supabase - Queries de dados

---

## 📝 Notas Finais

### Limitações Conhecidas

1. **Timezone:** `getLastMonday()` usa aproximação de 10h UTC para 7h BRT (offset fixo -3h). Pode ter pequena diferença durante horário de verão, mas funciona corretamente para comparação.

2. **Revalidação:** Insights resolvidos não são revalidados automaticamente ainda. Isso será implementado em versão futura.

3. **CTAs:** Por enquanto, insights são apenas textuais. CTAs (Call-to-Action) serão implementados futuramente.

### Melhorias Futuras

- [ ] Implementar revalidação automática de insights resolvidos
- [ ] Adicionar CTAs para cada insight
- [ ] Melhorar precisão de timezone (considerar horário de verão)
- [ ] Adicionar mais insights baseados em novos dados
- [ ] Dashboard de histórico de insights

---

**Documento criado em:** Janeiro 2025  
**Última atualização:** Janeiro 2025  
**Versão do Sistema:** 1.0
