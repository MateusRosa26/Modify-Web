# ⚠️ IMPORTANTE: Desabilitar Cron Job que Deleta Dados Brutos

**Data:** 2026-01-19  
**Status:** ⚠️ **REQUER EXECUÇÃO MANUAL**

---

## 🚨 Problema

O cron job **jobid = 15** (`analytics-cleanup-direct`) está **ATIVO** e deleta:
- `analytics_events` após **7 dias** ❌
- `analytics_daily_metrics` após **2 anos** ✅ (OK)
- `analytics_product_metrics` após **2 anos** ✅ (OK)

**Isso causa perda de dados brutos** que são necessários para:
- Análises detalhadas
- Fallback quando `analytics_product_metrics` não tem dados
- Eventos muito recentes (últimas horas)

---

## ✅ Solução

### Executar Migration Manualmente

**Arquivo:** `docs/migrations/009_disable_analytics_cleanup_cron.sql`

**Comando SQL:**
```sql
-- Desabilitar o cron job (jobid = 15)
UPDATE cron.job
SET active = false
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';
```

**Como executar:**
1. Acessar o Supabase Dashboard
2. Ir em **SQL Editor**
3. Executar o comando acima
4. Verificar se foi desabilitado:
   ```sql
   SELECT jobid, jobname, active 
   FROM cron.job 
   WHERE jobid = 15;
   ```

---

## 📊 Status Atual

- **Cron Job ID:** 15
- **Nome:** `analytics-cleanup-direct`
- **Status:** ✅ **ATIVO** (precisa ser desabilitado)
- **Schedule:** `0 3 * * *` (diariamente às 3h)
- **Comando:** Deleta `analytics_events` após 7 dias

---

## 🔄 Rollback

Se precisar reabilitar o cron job:

**Arquivo:** `docs/migrations/009_rollback_disable_analytics_cleanup_cron.sql`

```sql
UPDATE cron.job
SET active = true
WHERE jobid = 15;
```

---

## ✅ Benefícios de Desabilitar

1. **Preservação de dados brutos** - Eventos não são deletados
2. **Análises históricas** - Dados disponíveis para sempre
3. **Fallback confiável** - Sempre há dados brutos disponíveis
4. **Eventos recentes** - Dados das últimas horas sempre disponíveis

---

## ⚠️ Considerações

### Espaço de Armazenamento

- `analytics_events` pode crescer significativamente
- Monitorar uso de espaço
- Considerar arquivamento periódico se necessário

### Performance

- Índices adequados devem estar configurados
- Queries devem usar filtros de data para performance

---

**Última atualização:** 2026-01-19
