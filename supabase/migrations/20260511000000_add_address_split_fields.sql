-- Adiciona colunas para separar número (predial) e bairro nos endereços.
-- O número fica em coluna própria (em vez de concatenado em street_address)
-- e o bairro passa a existir (não existia em produção, apesar de coletado no form do seller).
-- A migration órfã 20260417000000 (que adicionava só neighborhood) foi removida do repo
-- nesta branch — esta migration consolida tudo. Mantém IF NOT EXISTS por idempotência.

ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);

ALTER TABLE public.seller_addresses
  ADD COLUMN IF NOT EXISTS number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);

COMMENT ON COLUMN public.addresses.number IS 'Número predial separado de street_address. Endereços antigos podem ter o número embutido em street_address e este campo NULL — código consumidor deve fazer fallback.';
COMMENT ON COLUMN public.addresses.neighborhood IS 'Bairro. NULL para endereços antigos que não coletavam este campo.';
COMMENT ON COLUMN public.seller_addresses.number IS 'Número predial separado de street_address. Endereços antigos podem ter o número embutido em street_address e este campo NULL — código consumidor deve fazer fallback.';
COMMENT ON COLUMN public.seller_addresses.neighborhood IS 'Bairro. NULL para endereços antigos que não coletavam este campo.';
