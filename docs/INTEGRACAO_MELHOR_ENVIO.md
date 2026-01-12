# Integração com Melhor Envio

## 📋 Visão Geral

A integração com Melhor Envio permite calcular cotações de frete em tempo real durante o checkout. A implementação está pronta e funcional, mas requer configuração do token de autenticação.

## 🔧 Configuração

### 1. Obter Token do Melhor Envio

1. Acesse [Melhor Envio](https://melhorenvio.com.br)
2. Crie uma conta ou faça login
3. Vá em **Configurações** > **API**
4. Gere um token de integração
5. Copie o token gerado

### 2. Configurar Token no Projeto

#### Opção A: Variável de Ambiente (Recomendado)

Crie ou edite o arquivo `.env` na raiz do projeto:

```env
VITE_MELHOR_ENVIO_TOKEN=seu_token_aqui
VITE_MELHOR_ENVIO_ENV=production
```

Para ambiente de testes (sandbox):
```env
VITE_MELHOR_ENVIO_TOKEN=seu_token_sandbox_aqui
VITE_MELHOR_ENVIO_ENV=sandbox
```

#### Opção B: Configuração por Vendedor (Futuro)

A implementação futura permitirá que cada vendedor configure seu próprio token do Melhor Envio na tabela `seller_payment_credentials` ou uma nova tabela `seller_shipping_credentials`.

## 📦 Estrutura da Integração

### Arquivos Criados

1. **`src/utils/shipping/melhor-envio-api.ts`**
   - Funções para chamar a API do Melhor Envio
   - `calculateShippingQuotes()` - Calcula cotações
   - `validateToken()` - Valida token
   - `formatQuotesForCheckout()` - Formata resposta

2. **`src/hooks/checkout/useShippingCalculation.ts`**
   - Hook React para calcular frete
   - Busca endereço de origem do vendedor
   - Calcula dimensões e peso dos produtos
   - Chama API do Melhor Envio
   - Retorna opções de frete formatadas

### Fluxo de Funcionamento

1. **Usuário seleciona endereço de entrega**
   - `CheckoutAddressSection` dispara seleção
   - `useShippingCalculation` detecta mudança

2. **Busca endereço de origem**
   - Busca `seller_addresses` do vendedor
   - Obtém CEP de origem

3. **Calcula dimensões e peso**
   - Soma peso de todos os itens do carrinho
   - Usa dimensões padrão (ou busca do banco)

4. **Chama API do Melhor Envio**
   - POST `/api/v2/me/shipment/calculate`
   - Envia: origem, destino, dimensões, peso

5. **Exibe opções de frete**
   - `CheckoutShippingSection` renderiza opções
   - Usuário seleciona opção desejada

## 🔄 Fallback

Se o token não estiver configurado ou houver erro na API, o sistema usa valores simulados:
- Entrega Padrão: R$ 15,90 (7 dias)
- Entrega Expressa: R$ 29,90 (3 dias)

Isso garante que o checkout continue funcionando mesmo sem a integração completa.

## 📝 Melhorias Futuras

### 1. Token por Vendedor
- Cada vendedor configura seu próprio token
- Armazenar em `seller_shipping_credentials` ou similar

### 2. Dimensões Reais dos Produtos
- Buscar dimensões cadastradas no banco
- Calcular volume total corretamente

### 3. Cache de Cotações
- Cachear cotações por endereço
- Evitar chamadas desnecessárias à API

### 4. Múltiplos Pacotes
- Suportar múltiplos pacotes quando necessário
- Calcular frete separado por vendedor (multi-vendedor)

### 5. Seguro e Aviso de Recebimento
- Permitir adicionar seguro ao frete
- Opção de aviso de recebimento

## 🧪 Testes

### Ambiente Sandbox
Use o ambiente sandbox para testes:
```env
VITE_MELHOR_ENVIO_ENV=sandbox
```

### Validação de Token
A função `validateToken()` pode ser usada para verificar se o token está válido antes de fazer cotações.

## 📚 Documentação Oficial

- [API Melhor Envio](https://melhorenvio.com.br/documentacao/api)
- [Central de Ajuda](https://centraldeajuda.melhorenvio.com.br)

## ⚠️ Notas Importantes

1. **Rate Limiting**: A API do Melhor Envio tem limites de requisições. Implementar cache é recomendado.

2. **Timeout**: A API pode demorar alguns segundos. O componente já trata isso com loading states.

3. **Erros**: Em caso de erro, o sistema usa valores simulados para não bloquear o checkout.

4. **Multi-Vendedor**: Atualmente assume que todos os itens são do mesmo vendedor. Para suportar múltiplos vendedores, será necessário calcular frete separado.

