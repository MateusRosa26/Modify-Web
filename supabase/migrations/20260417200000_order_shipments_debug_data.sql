-- Coluna de debug para capturar respostas cruas do Melhor Envio quando há anomalia
-- durante a compra da etiqueta (p.ex. meLabelUrl não-URL, labelId null, etc.).
-- Uso exclusivo de diagnóstico — não altera lógica de UI nem de pagamento.

ALTER TABLE public.order_shipments
  ADD COLUMN IF NOT EXISTS me_debug_data JSONB;

COMMENT ON COLUMN public.order_shipments.me_debug_data IS
  'Debug de anomalias na compra da etiqueta (ME). Inclui respostas cruas de /checkout e /print. Nullable.';
