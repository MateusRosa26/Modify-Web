# 📊 Documentação do Sistema de Insights - Modify

**Versão:** 1.0  
**Data:** Janeiro 2025  
**Autor:** Sistema de Insights Modify

---

## 📋 Sumário

1. [Visão Geral](#visão-geral)
2. [Como Funciona o Sistema](#como-funciona-o-sistema)
3. [Informações Gerais](#informações-gerais)
4. [Categorias de Insights](#categorias-de-insights)
5. [Insights do Funil de Vendas](#insights-do-funil-de-vendas)
6. [Insights de Catálogo](#insights-de-catálogo)
7. [Insights Compostos](#insights-compostos)
8. [Insights Temporais](#insights-temporais)
9. [Benchmarks de Mercado](#benchmarks-de-mercado)
10. [Glossário](#glossário)

---

## 🎯 Visão Geral

O **Sistema de Insights** é uma funcionalidade estratégica da plataforma Modify que atua como um consultor de negócios automatizado. Ele analisa os dados da loja do vendedor e fornece recomendações acionáveis baseadas em benchmarks de mercado e nas métricas específicas da loja.

### Objetivo

Fornecer ao vendedor insights práticos e acionáveis que o ajudem a:
- Identificar gargalos no funil de vendas
- Melhorar a conversão de visitantes em clientes
- Otimizar o catálogo de produtos
- Tomar decisões baseadas em dados

### Características Principais

- ✅ **Automático:** Geração automática de insights baseada em dados reais
- ✅ **Inteligente:** Priorização por severidade (Crítico > Alerta > Positivo)
- ✅ **Personalizado:** Insights específicos para cada loja
- ✅ **Acionável:** Recomendações práticas e implementáveis
- ✅ **Atualizado:** Reavaliação semanal dos insights

---

## ⚙️ Como Funciona o Sistema

### Ciclo de Geração

O sistema funciona em um **ciclo semanal**:

1. **Segunda-feira às 7h BRT (GMT-3):**
   - Novos insights são gerados automaticamente
   - O sistema analisa todos os dados disponíveis
   - Insights são priorizados e filtrados

2. **Durante a Semana:**
   - Os mesmos insights permanecem ativos
   - Insights são armazenados em cache (localStorage)
   - Recarregar a página não gera novos insights

3. **Revalidação em Tempo Real:**
   - Se o vendedor resolver um problema (ex: completar Sistema de Qualidade), o insight pode desaparecer na próxima avaliação
   - O sistema verifica automaticamente se as condições ainda se aplicam

### Sistema de Cache

- **Armazenamento:** localStorage do navegador
- **Validade:** 2 semanas
- **Escopo:** Por vendedor e período selecionado
- **Benefício:** Performance otimizada e consistência dos insights

### Cooldown de Insights

- **Período:** 2 semanas (14 dias)
- **Regra:** Um insight não reaparece por 2 semanas após ser exibido
- **Exceção:** Se o problema piorar significativamente, o insight pode reaparecer

---

## 📌 Informações Gerais

### Limite de Exibição

- **Máximo de 3 insights simultâneos**
- **Máximo de 1 insight positivo** por vez
- **Prioridade:** Crítico > Alerta > Positivo

### Requisitos Mínimos

- **Mínimo de 50 visitas à loja** para exibir insights
- Se a loja tiver menos de 50 visitas, nenhum insight será exibido

### Reset Semanal

- **Quando:** Toda segunda-feira às 7h BRT (GMT-3)
- **O que acontece:**
  - Novos insights são gerados
  - Cache antigo é limpo
  - Sistema reavalia todas as condições
  - Insights são priorizados novamente

### Hierarquia de Severidade

Quando um insight tem múltiplas condições, **prevalece a severidade mais grave**:

- **Crítico** (🔴): Problemas urgentes que precisam de ação imediata
- **Alerta** (🟡): Situações que merecem atenção, mas não são críticas
- **Positivo** (🟢): Reconhecimento de bom desempenho

### Exibição para o Vendedor

- ✅ **Gatilho:** O vendedor vê qual métrica/condição disparou o insight
- ❌ **Benchmark:** O vendedor NÃO vê os benchmarks de mercado (uso interno apenas)

---

## 📂 Categorias de Insights

O sistema gera insights em **4 categorias principais**:

1. **Funil de Vendas** (`funnel`): Análise de cada etapa do funil de conversão
2. **Catálogo** (`catalog`): Análise do catálogo de produtos
3. **Compostos** (`compound`): Cruzamento de múltiplas métricas
4. **Temporais** (`temporal`): Comparação com período anterior

---

## 🔄 Insights do Funil de Vendas

### Etapa 1: Visitas → Produtos Visualizados

**Benchmark:** 3-5% (média e-commerce)

#### 🔴 Baixa Exploração de Produtos (Crítico)
- **Gatilho:** Taxa de visualização de produtos < 2%
- **Descrição:** Poucos visitantes estão explorando seus produtos. Considere revisar as imagens de capa do seu catálogo ou reorganizar a ordem dos produtos para destacar os mais atrativos no início de cada seção.

#### 🔴 Queda na Visualização de Produtos (Crítico)
- **Gatilho:** Queda > 30% em relação ao período anterior
- **Descrição:** A taxa de visualização de produtos caiu significativamente. Considere reorganizar suas seções ou atualizar as fotos de capa dos produtos em destaque.

#### 🟢 Excelente Exploração (Positivo)
- **Gatilho:** Taxa de visualização de produtos > 5%
- **Descrição:** Seu catálogo está atraindo bem a atenção dos visitantes. Bom momento para adicionar novos produtos ou criar novas seções.

#### 🟢 Aumento na Exploração (Positivo)
- **Gatilho:** Crescimento > 30% em relação ao período anterior
- **Descrição:** A exploração do seu catálogo aumentou. Identifique quais produtos estão gerando mais interesse e considere dar mais destaque a eles nas suas seções.

---

### Etapa 2: Produtos → Carrinho

**Benchmark:** 7-8% (fashion ~7.12%)

#### 🟡 Baixa Adição ao Carrinho (Alerta)
- **Gatilho:** Taxa de adição ao carrinho < 4%
- **Descrição:** Visitantes visualizam mas não adicionam ao carrinho. Revise as descrições, fotos e guia de medidas dos seus produtos. Fotos em mais ângulos e medidas detalhadas ajudam o cliente a decidir.

#### 🟡 Queda na Adição ao Carrinho (Alerta)
- **Gatilho:** Queda > 25% em relação ao período anterior
- **Descrição:** Menos visitantes estão adicionando produtos ao carrinho. Revise se os preços estão competitivos e se as fotos e descrições estão completas.

#### 🟢 Excelente Taxa de Interesse (Positivo)
- **Gatilho:** Taxa de adição ao carrinho > 10%
- **Descrição:** Excelente taxa de interesse. Seus produtos estão convertendo bem a atenção em intenção de compra.

---

### Etapa 3: Carrinho → Revisão

**Benchmark:** 22-30% (inverso do abandono ~77%)

#### 🔴 Alto Abandono de Carrinho (Crítico)
- **Gatilho:** Taxa de revisão de pedidos < 20%
- **Descrição:** Muitos clientes abandonam o carrinho antes de finalizar. O frete pode estar pesando na decisão. Considere criar uma campanha de frete grátis para incentivar a conclusão da compra.

#### 🟡 Queda na Revisão de Pedidos (Alerta)
- **Gatilho:** Queda > 20% em relação ao período anterior
- **Descrição:** Menos clientes estão avançando do carrinho para a finalização. Uma campanha de frete grátis ou cupom de desconto pode ajudar a reverter essa tendência.

#### 🟢 Boa Conversão do Carrinho (Positivo)
- **Gatilho:** Taxa de revisão de pedidos > 35%
- **Descrição:** Boa conversão do carrinho para revisão de pedido. Seus clientes estão confiantes para avançar na compra.

---

### Etapa 4: Revisão → Venda

**Benchmark:** 45-55% (checkout completion rate)

#### 🔴 Taxa Crítica de Desistência (Crítico)
- **Gatilho:** Taxa de conclusão < 30%
- **Descrição:** Taxa crítica de desistência na finalização. Avalie criar um cupom de desconto ou campanha de frete grátis para recuperar essas vendas.

#### 🔴 Desistência na Finalização (Crítico)
- **Gatilho:** Taxa de conclusão entre 30% e 40%
- **Descrição:** Clientes estão desistindo na etapa final. O custo do frete pode ser o fator decisivo. Considere uma campanha de frete grátis para pedidos acima de determinado valor.

#### 🟡 Queda na Conclusão de Pedidos (Alerta)
- **Gatilho:** Queda > 20% em relação ao período anterior
- **Descrição:** A conclusão de pedidos caiu em relação ao período anterior. Uma promoção ou campanha de frete grátis pode ajudar a recuperar o ritmo.

#### 🟢 Excelente Taxa de Conclusão (Positivo)
- **Gatilho:** Taxa de conclusão > 60%
- **Descrição:** Excelente taxa de conclusão. Seus clientes estão finalizando as compras com confiança.

#### 🟢 Conversão Perfeita (Positivo)
- **Gatilho:** Taxa de conclusão = 100%
- **Descrição:** Todos os clientes que iniciaram a finalização concluíram a compra. Ótimo sinal de que seu catálogo e preços estão bem calibrados.

---

### Etapa 5: Conversão Total

**Benchmark:** 2-3.5% (fashion 2.9-3.3%)

#### 🔴 Conversão Abaixo do Esperado (Crítico)
- **Gatilho:** Conversão total < 0.5%
- **Descrição:** Conversão abaixo do esperado. Analise cada etapa do funil para identificar onde está o maior gargalo e foque nessa etapa primeiro.

#### 🟡 Conversão Dentro da Faixa Comum (Alerta)
- **Gatilho:** Conversão total entre 0.5% e 2%
- **Descrição:** Conversão dentro da faixa comum para moda independente, mas há espaço para otimização. Revise fotos, descrições e complete o Sistema de Qualidade dos seus produtos.

#### 🟢 Conversão Acima da Média (Positivo)
- **Gatilho:** Conversão total > 3%
- **Descrição:** Conversão acima da média do mercado de moda. Continue monitorando para manter esse desempenho.

#### 🟢 Aumento Expressivo na Conversão (Positivo)
- **Gatilho:** Crescimento > 50% em relação ao período anterior
- **Descrição:** Aumento expressivo na conversão. Identifique quais produtos tiveram melhor desempenho para replicar a estratégia.

---

## 📦 Insights de Catálogo

### 🔴 Sistema de Qualidade Incompleto (Crítico)
- **Gatilho:** Mais de 50% dos produtos sem Sistema de Qualidade preenchido
- **Descrição:** Mais da metade dos seus produtos não tem o Sistema de Qualidade preenchido. Complete as especificações para ganhar selos que aumentam a confiança do cliente.
- **Detalhes:** O sistema verifica se os produtos têm pelo menos o tecido (fabric_matrix) selecionado no Sistema de Qualidade.

### 🟡 Guia de Medidas Personalizado (Alerta)
- **Gatilho:** Vendedor não criou guia de medidas personalizado E vende produtos de vestuário
- **Descrição:** Você ainda não criou um guia de medidas personalizado para sua marca. Medidas precisas reduzem dúvidas e aumentam a chance de compra.
- **Detalhes:** 
  - Verifica se o vendedor criou pelo menos uma tabela de medidas personalizada (category_size_tables ou subcategory_size_tables)
  - Aplica apenas para vendedores que têm produtos de vestuário (exclui "Bolsas e Acessórios" e "Calçados")

### 🔴 Produtos Populares com Estoque Baixo (Crítico)
- **Gatilho:** Produtos no top 20% mais visualizados com estoque ≤ 3 unidades
- **Descrição:** Você tem produtos populares com estoque baixo. Considere repor o estoque para não perder vendas.
- **Detalhes:**
  - Identifica os produtos mais visualizados (top 20%)
  - Verifica se têm estoque disponível ≤ 3 unidades
  - Mostra até 3 nomes de produtos no gatilho

---

## 🔗 Insights Compostos

Insights que analisam o cruzamento de múltiplas métricas do funil.

### 🔴 Produtos Atraem mas Não Convertem (Crítico)
- **Gatilho:** Taxa de visualização > 5% E Taxa de adição ao carrinho < 4%
- **Descrição:** Seus produtos atraem atenção mas não convencem a compra. Foque em: melhores fotos, guia de medidas detalhado e preencha o Sistema de Qualidade.
- **Análise:** Alta exploração mas baixa intenção de compra indica problema na apresentação dos produtos.

### 🔴 Carrinho Abandonado (Crítico)
- **Gatilho:** Taxa de adição ao carrinho > 7% E Taxa de revisão < 20%
- **Descrição:** Clientes se interessam mas abandonam o carrinho. O frete pode estar pesando. Considere uma campanha de frete grátis.
- **Análise:** Interesse alto mas abandono no carrinho sugere problema de preço/frete.

### 🔴 Desistência na Finalização (Crítico)
- **Gatilho:** Taxa de revisão > 30% E Taxa de conclusão < 40%
- **Descrição:** Clientes chegam até a finalização mas desistem. Uma campanha de frete grátis ou cupom de desconto pode fazer a diferença.
- **Análise:** Clientes avançam mas desistem na última etapa indica problema no checkout.

---

## 📈 Insights Temporais

Insights que comparam o período atual com o período anterior.

### 🔴 Queda Significativa nas Visitas (Crítico)
- **Gatilho:** Queda > 40% nas visitas em relação ao período anterior
- **Descrição:** Queda significativa nas visitas à sua loja. Compartilhe o link da sua loja nas suas redes e com seus clientes para atrair mais visitantes.

### 🟡 Visitantes Não Exploram Produtos (Alerta)
- **Gatilho:** Queda > 30% na visualização de produtos E visitas estáveis (variação entre -15% e +15%)
- **Descrição:** Visitantes estão chegando mas não explorando seus produtos. Reorganize suas seções e destaque produtos diferentes no início do catálogo.
- **Análise:** Tráfego estável mas exploração caindo indica problema na apresentação do catálogo.

### 🔴 Queda nas Vendas com Tráfego Estável (Crítico)
- **Gatilho:** Queda > 50% nas vendas E visitas estáveis (variação entre -15% e +15%)
- **Descrição:** Queda nas vendas mesmo com visitantes chegando. Revise seus preços, crie cupons de desconto ou uma campanha de frete grátis.
- **Análise:** Tráfego mantido mas vendas caindo indica problema de conversão.

### 🟢 Visitas Dobraram! (Positivo)
- **Gatilho:** Crescimento > 100% nas visitas em relação ao período anterior
- **Descrição:** Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.

### 🟢 Crescimento Expressivo nas Vendas (Positivo)
- **Gatilho:** Crescimento > 50% nas vendas em relação ao período anterior
- **Descrição:** Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.

---

## 📊 Benchmarks de Mercado

**IMPORTANTE:** Estes valores são usados apenas internamente para comparação. **NÃO são exibidos ao vendedor.**

| Etapa do Funil | Benchmark | Fonte |
|----------------|-----------|-------|
| Visitas → Produtos visualizados | 3-5% | Média e-commerce |
| Produtos visualizados → Adicionados ao carrinho | 7-8% | Fashion ~7.12% (Oberlo/Dynamic Yield) |
| Adicionados ao carrinho → Revisões de pedidos | 22-30% | Inverso do abandono ~77% |
| Revisões de pedidos → Vendas concluídas | 45-55% | Checkout completion rate |
| **Conversão Total** (Visitas → Vendas) | **2-3.5%** | Fashion 2.9-3.3% (ECDB) |

### Como os Benchmarks São Usados

1. **Crítico:** Taxa < 50% do benchmark mínimo
2. **Alerta:** Taxa < benchmark mínimo mas > 50% dele
3. **Positivo:** Taxa > benchmark máximo

**Exemplo:**
- Benchmark: 7-8%
- Crítico: < 3.5% (50% de 7%)
- Alerta: 3.5% - 7%
- Positivo: > 8%

---

## 📚 Glossário

### Termos Técnicos

- **Funil de Vendas:** Sequência de etapas que um visitante percorre até se tornar cliente
- **Taxa de Conversão:** Percentual de visitantes que completam uma ação específica
- **Benchmark:** Valor de referência baseado em dados de mercado
- **Cooldown:** Período de espera antes que um insight possa reaparecer
- **Cache:** Armazenamento temporário para melhorar performance

### Métricas do Funil

- **Store Views:** Número de visitas à loja
- **Product Views:** Número de visualizações de produtos
- **Cart Adds:** Número de adições ao carrinho
- **Order Reviews:** Número de revisões de pedidos iniciadas
- **Sales Completed:** Número de vendas concluídas

### Categorias de Insights

- **Funnel:** Análise de cada etapa do funil de conversão
- **Catalog:** Análise do catálogo de produtos
- **Compound:** Cruzamento de múltiplas métricas
- **Temporal:** Comparação com período anterior

---

## 📝 Resumo Executivo

### Total de Insights Mapeados

- **Funil de Vendas:** 20 insights
- **Catálogo:** 3 insights
- **Compostos:** 3 insights
- **Temporais:** 5 insights
- **TOTAL:** **31 insights diferentes**

### Distribuição por Severidade

- **Crítico (🔴):** 15 insights
- **Alerta (🟡):** 8 insights
- **Positivo (🟢):** 8 insights

### Regras de Exibição

1. ✅ Máximo de 3 insights simultâneos
2. ✅ Máximo de 1 insight positivo por vez
3. ✅ Prioridade: Crítico > Alerta > Positivo
4. ✅ Cooldown de 2 semanas entre exibições
5. ✅ Reset semanal (segunda-feira 7h BRT)
6. ✅ Mínimo de 50 visitas para exibir insights

---

## 🔄 Atualizações Futuras

### Funcionalidades Planejadas

- [ ] **CTAs nos Insights:** Botões de ação direta para resolver problemas
- [ ] **Revalidação em Tempo Real:** Insights desaparecem automaticamente quando resolvidos
- [ ] **Histórico de Insights:** Dashboard com histórico de insights exibidos
- [ ] **Métricas de Eficácia:** Acompanhamento de quantos insights foram resolvidos

---

**Documento gerado automaticamente pelo Sistema de Insights Modify**  
**Última atualização:** Janeiro 2025
