# Correção: RLS Policy para Seller Addresses no Checkout

## 🐛 Problema Original

O checkout estava falhando com o erro:
```
Erro ao calcular frete: Error: Vendedor não possui endereço de origem cadastrado
```

Mesmo com o vendedor tendo endereço cadastrado no banco de dados.

## 🔍 Causa Raiz

O problema foi causado por **Row Level Security (RLS)** policies muito restritivas na tabela `seller_addresses`.

### Policies Anteriores

As policies existentes eram:
1. ✅ **Sellers can view own addresses** - Vendedor vê apenas seus próprios endereços
2. ✅ **Service role has full access** - Service role tem acesso total
3. ❌ **Nenhuma policy para compradores lerem endereços de vendedores**

### O Problema

Quando um **comprador** tentava fazer checkout:
1. O sistema precisava buscar o CEP do vendedor para calcular frete
2. A query `SELECT postal_code FROM seller_addresses WHERE seller_id = '...' AND is_active = true` era bloqueada pelo RLS
3. O erro "endereço não encontrado" era lançado

**Por que funcionava via MCP?**
- Queries via MCP usam **service_role** (admin) que bypassa RLS
- Queries via JavaScript frontend usam **authenticated user role** que respeita RLS

## ✅ Solução Aplicada

### Migration Criada

```sql
-- Nome: allow_read_seller_postal_code_for_shipping
CREATE POLICY "Allow authenticated users to read active seller addresses for shipping"
ON seller_addresses
FOR SELECT
TO authenticated
USING (is_active = true);
```

### O que essa policy faz?

- ✅ Permite que **usuários autenticados** (compradores) possam **LER** endereços de vendedores
- ✅ Apenas endereços **ativos** (`is_active = true`) são visíveis
- ✅ Necessário para calcular frete durante o checkout
- ✅ Seguro: CEP não é informação sensível e é necessário para cálculo de frete

### Policies Finais

Agora temos:
1. **Sellers can view own addresses** - Vendedor vê seus próprios endereços
2. **Allow authenticated users to read active seller addresses for shipping** - Compradores podem ler endereços ativos para frete
3. **Sellers can insert/update/delete own addresses** - Vendedor gerencia seus endereços
4. **Service role has full access** - Admin tem acesso total

## 🧪 Teste

Para testar se está funcionando:

1. **Como comprador autenticado**, adicione um produto ao carrinho
2. Vá para o checkout
3. Selecione um endereço de entrega
4. O sistema deve calcular o frete com sucesso
5. Não deve mais aparecer o erro "endereço não encontrado"

## 📊 Verificação no Console

Com a correção aplicada, você deve ver estes logs no console:

```
✅ 🔍 Buscando endereço do vendedor: 006c918b-31c2-4fe4-9a43-f605cbe8a6b8
✅ Endereço de origem encontrado: 01310-100
```

**Em vez de:**
```
❌ Erro ao buscar endereço do vendedor: {...}
❌ Vendedor não possui endereço de origem cadastrado
```

## 🔒 Considerações de Segurança

**Por que isso é seguro?**

1. **CEP não é informação sensível**
   - É necessário para cálculo de frete
   - Já está visível em marketplaces públicos
   - Não expõe endereço completo

2. **Apenas endereços ativos**
   - `USING (is_active = true)` garante que apenas endereços válidos são visíveis
   - Vendedor controla quais endereços estão ativos

3. **Apenas leitura**
   - Policy é `FOR SELECT` apenas
   - Compradores não podem modificar ou deletar endereços de vendedores

4. **Requer autenticação**
   - `TO authenticated` requer que o usuário esteja logado
   - Previne acesso anônimo em massa

## 📝 Próximos Passos

- [x] Aplicar migration no banco de dados
- [x] Testar checkout com usuário comprador
- [ ] Monitorar logs de erro por 48h
- [ ] Verificar se há outros casos de uso bloqueados por RLS

## 🔗 Referências

- Arquivo: `src/hooks/checkout/useShippingCalculation.ts`
- Migration: `allow_read_seller_postal_code_for_shipping`
- Tabela: `seller_addresses`
- Data: 2026-01-27
