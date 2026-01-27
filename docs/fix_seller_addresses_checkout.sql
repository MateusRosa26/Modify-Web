-- Script para diagnosticar e corrigir problema de endereços de vendedor no checkout
-- Execute via MCP ou diretamente no Supabase

-- 1. DIAGNÓSTICO: Verificar produtos no banco
SELECT 
  p.id as product_id,
  p.name as product_name,
  p.seller_id,
  sp.user_id as seller_user_id,
  sp.brand_name
FROM products p
LEFT JOIN seller_profiles sp ON sp.id = p.seller_id
LIMIT 10;

-- 2. DIAGNÓSTICO: Verificar endereços de vendedores
SELECT 
  sp.id as seller_profile_id,
  sp.user_id,
  sp.brand_name,
  sa.id as address_id,
  sa.postal_code,
  sa.is_active,
  sa.is_default
FROM seller_profiles sp
LEFT JOIN seller_addresses sa ON sa.seller_id = sp.id AND sa.is_active = true
ORDER BY sp.created_at DESC
LIMIT 20;

-- 3. DIAGNÓSTICO: Encontrar vendedores SEM endereço cadastrado
SELECT 
  sp.id as seller_profile_id,
  sp.user_id,
  sp.brand_name,
  sp.email,
  COUNT(p.id) as total_products
FROM seller_profiles sp
LEFT JOIN seller_addresses sa ON sa.seller_id = sp.id AND sa.is_active = true
LEFT JOIN products p ON p.seller_id = sp.id
WHERE sa.id IS NULL
GROUP BY sp.id, sp.user_id, sp.brand_name, sp.email
HAVING COUNT(p.id) > 0;

-- 4. CORREÇÃO TEMPORÁRIA: Adicionar endereço padrão para vendedores sem endereço
-- ATENÇÃO: Substitua os valores abaixo com dados reais do vendedor!
-- Descomente e execute apenas se necessário:

/*
-- Exemplo para adicionar endereço padrão para um vendedor específico:
INSERT INTO seller_addresses (
  seller_id,
  postal_code,
  street,
  number,
  neighborhood,
  city,
  state,
  country,
  is_active,
  is_default,
  created_at,
  updated_at
)
VALUES (
  'ID_DO_SELLER_PROFILE_AQUI', -- seller_profiles.id
  '01310-100', -- CEP de exemplo (Av. Paulista, SP)
  'Avenida Paulista',
  '1000',
  'Bela Vista',
  'São Paulo',
  'SP',
  'BR',
  true,
  true,
  NOW(),
  NOW()
)
ON CONFLICT DO NOTHING;
*/

-- 5. VERIFICAÇÃO: Contar vendedores com e sem endereço
SELECT 
  'Total de vendedores' as description,
  COUNT(*) as count
FROM seller_profiles
UNION ALL
SELECT 
  'Vendedores com endereço ativo' as description,
  COUNT(DISTINCT sa.seller_id) as count
FROM seller_addresses sa
WHERE sa.is_active = true
UNION ALL
SELECT 
  'Vendedores SEM endereço' as description,
  COUNT(*) as count
FROM seller_profiles sp
LEFT JOIN seller_addresses sa ON sa.seller_id = sp.id AND sa.is_active = true
WHERE sa.id IS NULL;
