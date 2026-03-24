# Carrinho Abandonado — Design Spec

## Resumo

Implementar persistência server-side do carrinho de compras e sistema de detecção/notificação de carrinhos abandonados. Quando um usuário logado não finaliza a compra em 24h, recebe email com os produtos do carrinho, link de recovery, e cupom de desconto (se o vendedor tiver configurado).

## Decisões de Design

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Abordagem | Sync completo (write-through) | Confiável, suporta recovery link, base pra features futuras |
| Tempo de abandono | 24 horas | Janela suficiente sem ser invasivo |
| Recovery | URL com token `/cart?recover={token}` | Funciona em qualquer dispositivo/browser |
| Cupom | Controlado pelo vendedor | Seller decide se oferece cupom automático |
| Detecção | Edge function cron diária | Mesmo padrão dos outros `check-*` existentes |
| updated_at | Trigger de banco (BEFORE UPDATE) | Mais confiável que atualização na aplicação — cron depende deste timestamp |

## Pré-requisito: `sellerId` no CartItem

O `CartItem` atual no CartContext possui `sellerName` mas **não possui `sellerId`**. Este campo precisa ser adicionado à interface `CartItem` e populado no momento do `addToCart` (a página de produto já tem essa informação disponível). Sem isso, não é possível gravar `seller_id` no `shopping_cart_items`.

**Alteração necessária:**
- Adicionar `sellerId: string` à interface `CartItem`
- Passar `sellerId` em todas as chamadas de `addToCart` (páginas de produto, recovery, etc.)

## Modelo de Dados

### Tabela `shopping_carts`

```sql
CREATE TABLE shopping_carts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recovery_token  UUID UNIQUE DEFAULT gen_random_uuid(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

-- Índice para a query do cron de detecção de abandono
CREATE INDEX idx_shopping_carts_updated_at ON shopping_carts(updated_at);

-- Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_shopping_cart_updated_at()
RETURNS TRIGGER AS $$
DECLARE
  target_cart_id UUID;
BEGIN
  -- DELETE não tem NEW, só OLD
  IF TG_OP = 'DELETE' THEN
    target_cart_id := OLD.cart_id;
  ELSE
    target_cart_id := NEW.cart_id;
  END IF;

  UPDATE shopping_carts SET updated_at = now() WHERE id = target_cart_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cart_item_update_cart_ts
  AFTER INSERT OR UPDATE OR DELETE ON shopping_cart_items
  FOR EACH ROW EXECUTE FUNCTION update_shopping_cart_updated_at();
```

- 1 carrinho por usuário (UNIQUE user_id)
- `recovery_token` separado do `id` por segurança (não expõe UUID interno)
- `updated_at` atualizado automaticamente via trigger quando items mudam
- Recovery token válido enquanto o carrinho existir (carrinhos > 30 dias sem items são limpos)

### Tabela `shopping_cart_items`

```sql
CREATE TABLE shopping_cart_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL,
  product_name    TEXT NOT NULL,
  product_image   TEXT,
  price           NUMERIC(10,2) NOT NULL,
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER NOT NULL DEFAULT 1,
  seller_id       UUID NOT NULL,
  seller_name     TEXT NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT now()
);
```

- Dados do produto desnormalizados intencionalmente — email mostra o que o usuário viu no momento
- `seller_id` necessário para agrupar por vendedor e checar config de cupom
- Sem FK para `products(id)` — se produto for deletado, item permanece no carrinho e no email. O cron não valida disponibilidade do produto (email mostra o que o usuário adicionou)
- `product_id` sem FK intencional — evita CASCADE que removeria itens do carrinho silenciosamente

### Tabela `abandoned_cart_emails`

```sql
CREATE TABLE abandoned_cart_emails (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  sent_at         TIMESTAMPTZ DEFAULT now(),
  cart_updated_at TIMESTAMPTZ NOT NULL,
  coupon_code     TEXT
);

-- Permite no máximo 1 email por ciclo de abandono
CREATE UNIQUE INDEX idx_abandoned_cart_email_cycle
  ON abandoned_cart_emails(cart_id, cart_updated_at);
```

- `cart_updated_at` registra o timestamp do carrinho quando o email foi enviado
- UNIQUE em `(cart_id, cart_updated_at)` permite novo email se o usuário voltar, modificar o carrinho, e abandonar novamente (novo ciclo = novo `updated_at`)
- `coupon_code` registra qual cupom foi enviado (NULL se nenhum)

### Colunas novas em `seller_profiles`

```sql
ALTER TABLE seller_profiles
  ADD COLUMN abandoned_cart_coupon_enabled BOOLEAN DEFAULT false,
  ADD COLUMN abandoned_cart_coupon_id UUID REFERENCES coupons(id);
```

- Sem coluna de `percent` avulso — sempre vincula a um cupom existente
- Se o cupom for deletado/expirar, a edge function trata como desativado

### RLS

- `shopping_carts`: usuário lê/escreve apenas onde `user_id = auth.uid()`
- `shopping_cart_items`: acesso via cart_id onde cart pertence ao usuário
- `abandoned_cart_emails`: somente service role (edge function)
- Recovery: função RPC `get_cart_by_recovery_token(token)` — ver seção Recovery Flow

### RPC: `get_cart_by_recovery_token`

```sql
CREATE OR REPLACE FUNCTION get_cart_by_recovery_token(p_token UUID)
RETURNS TABLE (
  cart_id         UUID,
  user_id         UUID,
  product_id      UUID,
  product_name    TEXT,
  product_image   TEXT,
  price           NUMERIC(10,2),
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER,
  seller_id       UUID,
  seller_name     TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id AS cart_id,
    sc.user_id,
    sci.product_id,
    sci.product_name,
    sci.product_image,
    sci.price,
    sci.color_name,
    sci.color_hex,
    sci.size,
    sci.quantity,
    sci.seller_id,
    sci.seller_name
  FROM shopping_carts sc
  JOIN shopping_cart_items sci ON sci.cart_id = sc.id
  WHERE sc.recovery_token = p_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

- `SECURITY DEFINER` permite execução sem auth (para recovery antes do login)
- Retorna `user_id` para que o frontend possa verificar ownership após login
- Se token inválido ou carrinho vazio: retorna 0 rows

## Sync Logic (CartContext ↔ Supabase)

### Regras

| Estado | Comportamento |
|--------|--------------|
| Deslogado | 100% localStorage, nada muda |
| Login | Merge: server + localStorage → resultado salvo em ambos |
| Logado (operação) | Write-through: localStorage imediato + upsert async no Supabase |
| Logout | localStorage mantém carrinho, servidor mantém cópia |

### Merge no Login

1. Busca carrinho server-side
2. Compara com localStorage
3. Itens só no server → adiciona ao resultado
4. Itens só no localStorage → adiciona ao resultado
5. Itens em ambos (mesmo `productId-color-size`) → **todos os campos do localStorage prevalecem** (preço, quantidade, nome, imagem — é a versão mais recente que o usuário viu)
6. Salva resultado no servidor + localStorage

### Operações Write-Through

| Ação | localStorage | Supabase |
|------|-------------|----------|
| addToCart | Imediato | Upsert async |
| removeFromCart | Imediato | Delete async |
| updateQuantity | Imediato | Update async |
| clearCart | Imediato | Delete all items async |

### Cross-Tab Sync

O CartContext atual escuta eventos `storage` para sync entre abas. Com server sync ativo, é necessário evitar writes duplicados ao Supabase:

- Quando uma aba recebe evento `storage` (mudança vinda de outra aba), ela atualiza **apenas o state local** sem disparar upsert ao Supabase (a aba que originou a mudança já fez o write-through)
- Implementar via flag `isStorageEvent` no handler que pula a chamada de sync

### Tratamento de Erros

- Falha no upsert Supabase: localStorage já tem o dado correto
- Reconciliação acontece no próximo login ou operação
- Sem retry agressivo — eventual consistency aceitável

### Localização do Código

- Novo hook: `src/hooks/cart/use-cart-sync.ts` — merge, upsert, delete
- `CartContext.tsx` — integra o hook quando `user` está presente

## Detecção de Abandono

### Edge Function: `check-abandoned-carts`

Executada diariamente por cron externo (mesmo padrão dos `check-*` existentes).

**Query principal:**

```sql
SELECT sc.id, sc.user_id, sc.recovery_token, sc.updated_at,
       u.email, u.raw_user_meta_data->>'full_name' as user_name
FROM shopping_carts sc
JOIN users u ON u.id = sc.user_id
WHERE sc.updated_at < now() - interval '24 hours'
  AND EXISTS (SELECT 1 FROM shopping_cart_items WHERE cart_id = sc.id)
  AND NOT EXISTS (
    SELECT 1 FROM abandoned_cart_emails
    WHERE cart_id = sc.id AND cart_updated_at = sc.updated_at
  )
  AND NOT EXISTS (
    SELECT 1 FROM orders
    WHERE user_id = sc.user_id
    AND created_at > sc.updated_at
  )
  AND (u.raw_user_meta_data->>'marketing_emails')::boolean IS DISTINCT FROM false
```

**Notas sobre a query:**
- Usa tabela pública `users` (não `auth.users`) — consistente com os outros `check-*` edge functions
- Filtra opt-out de marketing (`marketing_emails != false`) para conformidade com LGPD
- Compara `cart_updated_at` ao invés de `cart_id` para permitir novos ciclos de abandono

**Lógica por carrinho:**

1. Busca items do carrinho
2. Agrupa items por `seller_id`
3. Para cada seller: checa `abandoned_cart_coupon_enabled` e se o cupom vinculado ainda é válido (`is_active = true`, `valid_until IS NULL OR valid_until >= now()`)
4. Monta email com produtos + cupom(ns) quando aplicável
5. Envia via `send-email` edge function
6. Registra em `abandoned_cart_emails` com `cart_updated_at = sc.updated_at`

**Limpeza:** Carrinhos com `updated_at < now() - interval '30 days'` e sem items são deletados.

## Recovery Flow

### Rota: `/cart?recover={token}`

1. CartContext detecta query param `recover`
2. Chama RPC `get_cart_by_recovery_token(token)`
3. Se retornou 0 rows → token inválido, mensagem de erro + redireciona pra home
4. Se usuário não logado → redireciona pra login com `?redirect=/cart?recover={token}`
5. Se usuário logado e `user_id` retornado coincide → carrega items no localStorage e state
6. Se usuário logado mas `user_id` diferente → mensagem de erro (carrinho pertence a outra conta)
7. Remove `?recover=` da URL após carregar (`history.replaceState`)

## Template de Email: `buyer-abandoned-cart`

### Estrutura

- **Header:** "Você esqueceu algo no carrinho 👀"
- **Saudação:** "Oi {nome},"
- **Texto:** "Notamos que você deixou alguns itens no seu carrinho. Eles ainda estão esperando por você!"
- **Grid de produtos:** Para cada item:
  - Imagem (120x120)
  - Nome do produto
  - Cor / Tamanho
  - Preço (R$ formatado)
  - Quantidade
- **Seção de cupom** (condicional, por seller):
  - Destaque com fundo peach sutil
  - "A loja {seller_name} tem um presente pra você!"
  - "Use o cupom **{CÓDIGO}** e ganhe {X}% de desconto!"
  - Regras do cupom (validade, valor mínimo se houver)
- **CTA principal:** Botão "Voltar ao meu carrinho" → `modifybr.com.br/cart?recover={token}`
- **Footer:** Padrão Modify

### Estilo

- Segue layout existente em `src/utils/email/layout.ts`
- Cor brand `#e6a57e` para destaques
- Responsivo (inline CSS)
- pt-BR

## UI do Vendedor: Card na Página de Cupons

### Posição

Acima dos filtros existentes (Todos/Ativos/Inativos/Públicos/Privados), como seção separada.

### Design do Card

- **Fundo:** Peach sutil (`#e6a57e` com opacity) para se destacar da listagem
- **Badge:** "Novo" (enquanto vendedor não interagiu)
- **Ícone:** Carrinho com seta de retorno
- **Título:** "Recuperação de Carrinho Abandonado"
- **Subtítulo:** "Recupere vendas enviando cupons automáticos para clientes que deixaram produtos no carrinho"
- **Toggle:** Direto no card, alinhado à direita do título
- **Quando ativo:**
  - Dropdown inline para selecionar cupom existente
  - Botão "Criar novo cupom" → abre modal de criação de cupom existente
  - Preview do cupom selecionado (código, desconto, validade)
- **Quando inativo:** Só o toggle + texto explicativo

### Validação

- Toggle ON sem cupom selecionado: não permite salvar, mostra mensagem "Selecione um cupom"
- Cupom expirado selecionado: warning visual + edge function ignora
- Cupom deletado: campo reseta, mostra aviso

## Escopo Fora desta Spec

- Múltiplos emails em sequência (ex: 1h + 24h)
- Carrinho abandonado para usuários deslogados
- Push notifications / SMS
- A/B testing de subject lines
- Dashboard de métricas de recuperação (pode ser fase 2)
- Coluna `status` no `shopping_carts` (active/abandoned/recovered/converted) — pode ser adicionada em fase 2 para analytics
