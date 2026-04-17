-- Adiciona coluna neighborhood (bairro) em addresses e seller_addresses.
-- Campo exibido no formulário de endereço do vendedor (PersonalDataSettings)
-- e autopreenchido via ViaCEP, mas até então não persistia no banco.

ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);

ALTER TABLE public.seller_addresses
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);
