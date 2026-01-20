# Análise: Informações do Cliente nos Pedidos para Vendedores

## 📋 Resumo Executivo

Este documento analisa como as informações do cliente estão sendo passadas para o vendedor quando um pedido é feito, identificando informações faltantes necessárias para envio de produtos e emissão de NF-e.

---

## 🔍 Situação Atual

### O que está sendo passado atualmente:

1. **Tabela `orders`:**
   - `user_id` (UUID) - ID do cliente
   - `seller_id` (UUID) - ID do vendedor
   - `billing_address_id` (UUID, FK → addresses.id) - Endereço de cobrança
   - Campos financeiros e de status

2. **Query atual em `use-seller-orders.ts`:**
   - Busca apenas `user_id` do pedido
   - Não faz join com tabela `users` para obter dados do cliente
   - Não busca endereço de entrega (`shipping_address`)
   - Não busca informações pessoais (nome, email, CPF, telefone)

3. **Componente `OrderDetailsModal`:**
   - Exibe apenas informações do pedido (status, valores, itens)
   - **NÃO exibe informações do cliente**
   - **NÃO exibe endereço de entrega**

---

## ❌ Informações Faltantes

### Para Envio do Produto:
1. ✅ **Nome completo do destinatário** - FALTANDO
2. ✅ **Endereço de entrega completo** - FALTANDO
   - Logradouro (Rua/Avenida)
   - Número
   - Complemento (apto, bloco, etc.)
   - Bairro
   - Cidade
   - Estado (UF)
   - CEP
3. ✅ **Telefone de contato** - FALTANDO (essencial para transportadoras)

### Para Emissão de NF-e:
1. ✅ **Nome completo** - FALTANDO
2. ✅ **CPF** - FALTANDO (obrigatório para NF-e)
3. ✅ **Email** - FALTANDO (obrigatório para envio do XML e DANFE)
4. ✅ **Endereço completo** - FALTANDO
5. ✅ **Telefone** - FALTANDO
6. ⚠️ **Inscrição Estadual (IE)** - Opcional (apenas se for Pessoa Jurídica)

---

## 📊 Informações Disponíveis no Banco de Dados

### Tabela `users`:
- `id` (UUID)
- `first_name` (string)
- `last_name` (string)
- `email` (string)
- `phone` (string)
- `cpf` (string)

### Tabela `addresses`:
- `id` (UUID)
- `user_id` (UUID, FK → users.id)
- `address_type` (enum: HOME, WORK, BILLING, SHIPPING, OTHER)
- `street_address` (string)
- `address_line_2` (string, nullable) - Complemento
- `city` (string)
- `state` (string)
- `postal_code` (string) - CEP
- `country` (string, default: 'Brasil')
- `recipient_name` (string, nullable) - Nome do destinatário

### Tabela `orders`:
- `billing_address_id` (UUID, FK → addresses.id) - Endereço de cobrança
- ⚠️ **PROBLEMA**: Não há campo `shipping_address_id` na tabela `orders`
- ⚠️ **PROBLEMA**: Não há campos para armazenar informações do cliente diretamente no pedido

---

## 🎯 Solução Proposta

### Opção 1: Buscar informações via JOIN (Recomendada - Sem mudanças no banco)

**Vantagens:**
- Não requer migration
- Dados sempre atualizados
- Implementação rápida

**Desvantagens:**
- Se o usuário mudar dados, o histórico do pedido pode ficar inconsistente
- Requer joins complexos

**Implementação:**
1. Modificar `use-seller-orders.ts` para fazer JOIN com:
   - `users` (para nome, email, CPF, telefone)
   - `addresses` (para endereço de entrega - usar `billing_address_id` ou buscar endereço padrão do usuário)

### Opção 2: Armazenar snapshot no pedido (Recomendada para produção)

**Vantagens:**
- Dados históricos preservados
- Não depende de dados que podem mudar
- Melhor para auditoria e NF-e

**Desvantagens:**
- Requer migration para adicionar campos na tabela `orders`
- Mais complexo de implementar

**Campos a adicionar na tabela `orders`:**
```sql
ALTER TABLE orders ADD COLUMN customer_name VARCHAR(255);
ALTER TABLE orders ADD COLUMN customer_email VARCHAR(255);
ALTER TABLE orders ADD COLUMN customer_cpf VARCHAR(14);
ALTER TABLE orders ADD COLUMN customer_phone VARCHAR(20);
ALTER TABLE orders ADD COLUMN shipping_address_id UUID REFERENCES addresses(id);
```

---

## 📝 Informações Necessárias para NF-e (Baseado em pesquisa)

### Dados Obrigatórios do Destinatário:
1. **Nome completo** ✅
2. **CPF** ✅ (ou CNPJ se for Pessoa Jurídica)
3. **Email** ✅ (para envio do XML e DANFE)
4. **Endereço completo** ✅:
   - Logradouro
   - Número
   - Complemento (opcional mas recomendado)
   - Bairro
   - Município
   - UF (Estado)
   - CEP
5. **Telefone** ✅ (com DDD)

### Dados Opcionais:
- **Inscrição Estadual (IE)** - Apenas se for Pessoa Jurídica contribuinte de ICMS

### Dados Fiscais do Produto (já devem estar no sistema):
- NCM (Nomenclatura Comum do Mercosul)
- CFOP (Código Fiscal de Operações)
- Dados de pagamento (meio de pagamento, código de autorização)

---

## ✅ Plano de Implementação

### Fase 1: Implementação Rápida (Opção 1)
1. ✅ Atualizar interface `SellerOrder` para incluir dados do cliente
2. ✅ Modificar query em `use-seller-orders.ts` para buscar:
   - Dados do usuário (nome, email, CPF, telefone)
   - Endereço de entrega (via `billing_address_id` ou endereço padrão)
3. ✅ Atualizar `OrderDetailsModal` para exibir:
   - Seção "Informações do Cliente" com nome, email, CPF, telefone
   - Seção "Endereço de Entrega" com endereço completo

### Fase 2: Melhorias Futuras (Opcional)
1. Adicionar campo `shipping_address_id` na tabela `orders`
2. Criar migration para adicionar campos de snapshot do cliente
3. Atualizar processo de criação de pedido para salvar snapshot

---

## 🔗 Referências

- [NFE.io - Conceitos sobre NF-e](https://nfe.io/docs/documentacao/nota-fiscal-produto-eletronica/conceitos)
- [Mercado Livre - Carregar NF-e](https://developers.mercadolivre.com.br/pt_br/carregar-nf)
- [Senior Sistemas - Notas Técnicas NF-e](https://documentacao.senior.com.br/gestaoempresarialerp/5.10.3/integracoes/nf-e/notas-tecnicas-nfe-nfce.htm)
