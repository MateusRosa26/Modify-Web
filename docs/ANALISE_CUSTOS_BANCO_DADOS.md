# Análise de Custos - Banco de Dados Analytics

**Data:** 2026-01-19  
**Projeto:** Modify (Supabase)

---

## 📊 Dados Atuais (Reais)

### **Situação Atual:**
- **Total de eventos:** 110 eventos
- **Tamanho total:** 792 kB (com índices)
- **Tamanho por evento:** ~7.3 KB (com índices e overhead)
- **Dados puros por evento:** ~346 bytes
- **Eventos/dia (média últimos 7 dias):** ~15 eventos/dia
- **Pico:** 34 eventos/dia

---

## 💰 Projeção de Custos

### **Cenário 1: Manter Eventos Brutos Indefinidamente**

#### **Crescimento Mensal:**
- 15 eventos/dia × 30 dias = **450 eventos/mês**
- 450 eventos × 7.3 KB = **~3.3 MB/mês**

#### **Crescimento Anual:**
- 450 eventos/mês × 12 = **5.400 eventos/ano**
- 5.400 eventos × 7.3 KB = **~39 MB/ano**

#### **Custo de Armazenamento (Supabase):**
- Supabase Free: 500 MB incluído
- Supabase Pro: $25/mês + $0.125/GB adicional
- **39 MB/ano = ~0.04 GB/ano = ~$0.005/mês** (praticamente grátis)

**Conclusão:** ✅ **Custo NEGLIGÍVEL** para o volume atual

---

### **Cenário 2: Crescimento Realista (100 eventos/dia)**

#### **Crescimento Mensal:**
- 100 eventos/dia × 30 dias = **3.000 eventos/mês**
- 3.000 eventos × 7.3 KB = **~22 MB/mês**

#### **Crescimento Anual:**
- 3.000 eventos/mês × 12 = **36.000 eventos/ano**
- 36.000 eventos × 7.3 KB = **~263 MB/ano**

#### **Custo de Armazenamento:**
- **263 MB/ano = ~0.26 GB/ano = ~$0.03/mês** (praticamente grátis)

**Conclusão:** ✅ **Custo NEGLIGÍVEL** mesmo com 6x mais eventos

---

### **Cenário 3: Crescimento Alto (1.000 eventos/dia)**

#### **Crescimento Mensal:**
- 1.000 eventos/dia × 30 dias = **30.000 eventos/mês**
- 30.000 eventos × 7.3 KB = **~219 MB/mês**

#### **Crescimento Anual:**
- 30.000 eventos/mês × 12 = **360.000 eventos/ano**
- 360.000 eventos × 7.3 KB = **~2.6 GB/ano**

#### **Custo de Armazenamento:**
- **2.6 GB/ano = ~$0.33/mês** (ainda muito barato)

**Conclusão:** ✅ **Custo BAIXO** mesmo com crescimento alto

---

### **Cenário 4: Crescimento Muito Alto (10.000 eventos/dia)**

#### **Crescimento Mensal:**
- 10.000 eventos/dia × 30 dias = **300.000 eventos/mês**
- 300.000 eventos × 7.3 KB = **~2.2 GB/mês**

#### **Crescimento Anual:**
- 300.000 eventos/mês × 12 = **3.600.000 eventos/ano**
- 3.600.000 eventos × 7.3 KB = **~26 GB/ano**

#### **Custo de Armazenamento:**
- **26 GB/ano = ~$3.25/mês** (ainda razoável)

**Conclusão:** ⚠️ **Custo MODERADO** - começa a pesar, mas ainda gerenciável

---

## 📈 Comparação: Brutos vs Agregados

### **Tamanho por Registro:**
- **analytics_events:** ~7.3 KB/evento (com índices)
- **analytics_product_metrics:** ~8.8 KB/registro (com índices)
- **Redução:** ~20% menor (mas agregado = menos registros)

### **Exemplo Prático:**
**100 eventos/dia de product_view para 1 produto:**

**Opção A: Só eventos brutos**
- 100 eventos/dia × 7.3 KB = **730 KB/dia**
- 730 KB/dia × 365 dias = **~267 MB/ano**

**Opção B: Eventos brutos + analytics_product_metrics**
- Eventos brutos: 267 MB/ano
- Agregados: 1 registro/dia × 8.8 KB × 365 = **~3.2 MB/ano**
- **Total: ~270 MB/ano** (praticamente igual)

**Conclusão:** A diferença de tamanho é **NEGLIGÍVEL** porque:
- Eventos brutos têm muitos registros pequenos
- Agregados têm poucos registros maiores
- O total é similar

---

## 💡 Impacto Real nos Custos

### **Custos de Supabase:**

#### **Plano Free:**
- ✅ 500 MB de banco incluído
- ✅ Atual: 792 kB (0.1% do limite)
- ✅ Com 1.000 eventos/dia por 1 ano: ~2.6 GB (ainda dentro do limite se não houver outros dados)

#### **Plano Pro ($25/mês):**
- ✅ 8 GB incluído
- ✅ $0.125/GB adicional
- ✅ Com 10.000 eventos/dia por 1 ano: ~26 GB = **$2.25/mês adicional**

---

## 🎯 Recomendação Final

### **✅ SIM, vale a pena manter eventos brutos porque:**

1. **Custo é NEGLIGÍVEL** para volumes realistas
   - Atual: ~$0.005/mês
   - 100 eventos/dia: ~$0.03/mês
   - 1.000 eventos/dia: ~$0.33/mês

2. **Benefícios superam custos:**
   - ✅ Análises detalhadas retroativas
   - ✅ Debug de problemas
   - ✅ Novas métricas sem perder histórico
   - ✅ Flexibilidade para análises futuras

3. **Custo só fica relevante com:**
   - ⚠️ 10.000+ eventos/dia (crescimento muito alto)
   - ⚠️ Múltiplos vendedores gerando muitos eventos
   - ⚠️ Eventos com `event_data` muito grandes

### **📊 Estratégia Recomendada:**

1. **Desativar cron que deleta eventos** ✅
   - Custo é baixo mesmo mantendo indefinidamente

2. **Usar `analytics_product_metrics` como fonte principal** ✅
   - Evita dados inflados
   - Queries mais rápidas
   - Histórico preservado

3. **Eventos brutos como backup/detalhamento** ✅
   - Para períodos recentes (< 30 dias)
   - Para análises específicas
   - Para debug

4. **Monitorar crescimento** ⚠️
   - Se passar de 1.000 eventos/dia, revisar
   - Se passar de 10 GB, considerar particionamento

---

## 📋 Conclusão

**Resposta direta:** **NÃO, não vai aumentar muito os custos.**

Para o volume atual e projeções realistas, o custo adicional é **praticamente zero** (< $1/mês).

Só começa a pesar se você tiver:
- 10.000+ eventos/dia
- Múltiplos vendedores ativos simultaneamente
- Eventos com dados muito grandes

**Recomendação:** ✅ **Proceder com a solução proposta** (manter eventos brutos + usar agregados)

---

**Última atualização:** 2026-01-19
