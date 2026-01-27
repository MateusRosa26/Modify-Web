# Problema: Endereço de origem do vendedor não encontrado no Checkout

## ❌ Erro Reportado

```
Erro ao calcular frete: Error: Endereço de origem do vendedor não encontrado
at index-CQ64mu_r.js:1560:8694
```

## 🔍 Causa Raiz

O sistema de checkout precisa calcular o frete usando a API do Melhor Envio, que requer:
1. **CEP de origem** (endereço do vendedor)
2. **CEP de destino** (endereço do cliente)
3. Dimensões e peso do pacote

O erro ocorre quando:
- O vendedor **não possui nenhum endereço cadastrado** na tabela `seller_addresses`
- Ou o endereço existe mas não está marcado como `is_active = true`

## 📊 Diagnóstico

Execute o script SQL em `docs/fix_seller_addresses_checkout.sql` para verificar:
```sql
-- Ver vendedores sem endereço
SELECT 
  sp.id as seller_profile_id,
  sp.brand_name,
  COUNT(p.id) as total_products
FROM seller_profiles sp
LEFT JOIN seller_addresses sa ON sa.seller_id = sp.id AND sa.is_active = true
LEFT JOIN products p ON p.seller_id = sp.id
WHERE sa.id IS NULL
GROUP BY sp.id, sp.brand_name
HAVING COUNT(p.id) > 0;
```

## ✅ Soluções

### Solução 1: Cadastrar endereço para o vendedor

O vendedor precisa cadastrar um endereço de origem válido:

1. **Via Interface Admin** (se disponível):
   - Ir em Configurações → Endereços
   - Adicionar novo endereço
   - Marcar como "Ativo" e "Padrão"

2. **Via SQL direto** (temporário para testes):
   ```sql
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
     is_default
   )
   VALUES (
     'ID_DO_SELLER_PROFILE', -- Pegar de seller_profiles.id
     '01310-100', -- CEP válido
     'Avenida Paulista',
     '1000',
     'Bela Vista',
     'São Paulo',
     'SP',
     'BR',
     true,
     true
   );
   ```

### Solução 2: Melhorias implementadas no código

Já implementei as seguintes melhorias:

1. **Logs detalhados** para debug:
   - Mostra qual seller_id está sendo buscado
   - Mostra se o endereço foi encontrado ou não
   - Indica erros específicos em cada etapa

2. **Mensagem de erro mais clara**:
   ```
   "Vendedor não possui endereço de origem cadastrado. 
    Por favor, entre em contato com o vendedor."
   ```

3. **Fallback com opções simuladas**:
   - Se falhar ao calcular o frete real, o sistema usa valores simulados
   - Permite que o checkout continue funcionando enquanto resolve o problema

## 🧪 Como Testar

1. **Verificar se o vendedor tem endereço**:
   ```sql
   SELECT * FROM seller_addresses 
   WHERE seller_id = 'ID_DO_SELLER' 
   AND is_active = true;
   ```

2. **Adicionar endereço de teste** (se necessário)

3. **Testar o checkout**:
   - Adicionar produto ao carrinho
   - Ir para o checkout
   - Selecionar endereço de entrega
   - Verificar se o cálculo de frete funciona

## 📝 Próximos Passos

1. ✅ **Adicionar validação na criação de conta de vendedor**
   - Obrigar vendedor a cadastrar endereço na configuração inicial

2. ✅ **Adicionar aviso no painel do vendedor**
   - Se não tiver endereço cadastrado, mostrar banner de alerta

3. ✅ **Melhorar UX do checkout**
   - Se vendedor não tiver endereço, mostrar mensagem clara ao cliente
   - Permitir cliente entrar em contato direto com o vendedor

## 🐛 Debug Adicional

Se o problema persistir após cadastrar o endereço, verificar:

1. **Relacionamento correto**:
   ```sql
   -- Verificar se seller_id do produto bate com seller_addresses
   SELECT 
     p.id as product_id,
     p.seller_id,
     sa.id as address_id,
     sa.postal_code
   FROM products p
   LEFT JOIN seller_addresses sa ON sa.seller_id = p.seller_id
   WHERE p.id = 'ID_DO_PRODUTO';
   ```

2. **Console do navegador**:
   - Abrir DevTools (F12)
   - Ir para aba Console
   - Procurar por logs que começam com 🔍, ✅ ou ❌
   - Anotar o `seller_id` que está sendo usado

3. **Network tab**:
   - Ver se há erro 406 ou outros erros de API
   - Verificar payload das requisições ao Supabase

## 📞 Suporte

Se o problema persistir:
1. Execute o script de diagnóstico completo
2. Capture os logs do console do navegador
3. Anote qual produto/vendedor está causando o erro
4. Entre em contato com o desenvolvedor com essas informações
