-- 20260503000009_nuvemshop_rate_limit_state.sql
-- Cache de rate limit headers da NS por integração para o worker decidir back-pressure.

CREATE TABLE IF NOT EXISTS nuvemshop_rate_limit_state (
  integration_id uuid PRIMARY KEY REFERENCES seller_integrations(id) ON DELETE CASCADE,
  remaining int,
  reset_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
