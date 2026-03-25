# Email Templates Redesign — Modify

## Objetivo

Corrigir vulnerabilidades de segurança (XSS), padronizar visual com novo design system "Modern Card", melhorar versões plain text, e personalizar cada template ao seu contexto — tudo mantendo a infraestrutura existente (EmailService + Edge Functions + Resend).

---

## Design System de Email

### Layout Base (Modern Card)

Todos os emails seguem a estrutura de **card flutuante sobre fundo cinza**:

```
┌─────────────────────────────────────┐  ← fundo #f5f5f5
│                                     │
│  ┌─────────────────────────────────┐│  ← card branco, border-radius:12px
│  │ [M] MODIFY            [Tag]    ││  ← header: ícone brand + wordmark + categoria
│  │─────────────────────────────────││  ← border-bottom: 1px solid #f0f0f0
│  │                                 ││
│  │  [BADGE STATUS]                 ││  ← badge contextual (opcional)
│  │  Título principal               ││
│  │  Texto corpo                    ││
│  │                                 ││
│  │  ┌──────────┐ ┌──────────┐     ││  ← info cards em grid (quando aplicável)
│  │  │ Label    │ │ Label    │     ││
│  │  │ Valor    │ │ Valor    │     ││
│  │  └──────────┘ └──────────┘     ││
│  │                                 ││
│  │      [ CTA Button ]            ││  ← botão principal
│  │                                 ││
│  │─────────────────────────────────││
│  │  Minha conta | Suporte |       ││  ← footer com links úteis
│  │  modifybr.com.br               ││
│  │  © 2026 Modify                 ││
│  └─────────────────────────────────┘│
│                                     │
└─────────────────────────────────────┘
```

### Compatibilidade com Clientes de Email

**Estratégia: inline styles obrigatório.** O `wrapEmailLayout` gera HTML com todos os estilos inline (atributo `style=""` em cada elemento). Inline styles garantem máxima compatibilidade entre todos os clientes de email, incluindo webmails antigos que removem blocos `<style>`.

**Font stack:** Não usar Inter (web font — não carrega em email). Usar fallback que aproxima o feel geométrico:
`font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;`
Para Outlook, incluir `<!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->`.

**Estrutura via `<table>` com wrapper duplo.** O layout usa a estrutura padrão de email:

```html
<body bgcolor="#f5f5f5" style="margin:0;padding:0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
  <tr><td align="center" style="padding:24px 16px;">
    <!-- Card principal com largura fixa -->
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"
           style="background:#ffffff;border-radius:12px;overflow:hidden;">
      <!-- Header row -->
      <!-- Content row -->
      <!-- Footer row -->
    </table>
  </td></tr>
</table>
</body>
```

Atributos HTML `width="600"` e `bgcolor` são obrigatórios (Outlook ignora `max-width` CSS e `background-color` em muitos contextos).

**Botão CTA bulletproof (Outlook-safe):**

```html
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr>
    <td bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;">
      <a href="URL" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;">
        Texto do CTA
      </a>
    </td>
  </tr>
</table>
```

Para Outlook, `bgcolor` no `<td>` garante a cor mesmo sem suporte a `background`. `text-decoration:none` é obrigatório no `<a>`.

**Degradação graciosa:**
- `border-radius` é ignorado no Outlook — aceitável, o card fica retangular mas funcional
- Info cards em grid: usar `<table>` com `<td>` lado a lado (não flexbox). Largura fixa por coluna (ex: `width="50%"`)

**Dark mode:** Incluir `<meta name="color-scheme" content="light only">` no `<head>` e `style="color-scheme:light only;"` no `<body>`. Funciona em Apple Mail; Gmail/Outlook podem ainda inverter via seus algoritmos próprios. Aceitar que badges e ícone brand podem ter cores levemente alteradas em dark mode — o texto e layout permanecerão legíveis.

**Tamanho máximo:** Gmail recorta emails com mais de 102KB. Manter o HTML total abaixo de 80KB. Templates com tabelas longas (seller_new_sale com muitos itens) devem limitar a exibição a ~5 itens e usar "Ver todos no site".

**Testes:** Validar visualmente na EmailPreviewPage (iframe) e, antes de deploy em produção, testar manualmente em Gmail (web), Apple Mail e Outlook (web) como mínimo.

### Preheader (Texto de Preview)

O preheader é o texto que aparece ao lado do subject na caixa de entrada (Gmail, Outlook, Apple Mail). É um dos elementos com maior impacto na taxa de abertura. **Todo template deve definir um preheader.**

Implementação no layout: texto oculto logo após a abertura do `<body>`, antes do conteúdo visível:

```html
<!-- Preheader visível na inbox, oculto no corpo -->
<div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
  [preheader text aqui — mínimo 80 caracteres, padded se necessário]
</div>
<!-- Padding para evitar que o client puxe texto do body -->
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">
  &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp; (repetido 100x)
</div>
```

`mso-hide:all` garante que Outlook não renderize o preheader no corpo. O padding usa `&#847;` (combining grapheme joiner) + `&zwnj;` + `&nbsp;` para prevenir que clientes como Samsung Mail colapsem o espaço. Preheaders curtos (<40 chars) devem ser complementados com texto útil até atingir ~80 chars.

Novo campo na interface: `preheader: string`.

Exemplos por template:

| Template | Preheader |
|---|---|
| verification | Seu código: [code]. Expira em 10 minutos. |
| password_reset | Código de recuperação: [code]. Não compartilhe. |
| welcome | Explore moda autoral de marcas independentes. |
| buyer_order_confirmation | Pedido #[num] confirmado. A marca já está preparando. |
| buyer_order_shipped | Código de rastreio: [code]. Previsão: [dias] dias úteis. |
| buyer_order_delivered | Conta pra gente como foi sua experiência. |
| seller_new_sale | Pedido #[num] — R$ [valor]. Prepare o envio. |
| seller_post_reminder_urgent | Prazo de envio se esgotando. Acesse agora. |
| seller_welcome | 3 passos para colocar sua loja no ar. |
| buyer_reengagement | Novas marcas e produtos esperando por você. |

(Demais templates seguem o mesmo padrão: resumo do conteúdo principal em 1 frase, ~80 caracteres.)

### Header

- **Ícone:** quadrado 32x32, background `#e6a57e`, border-radius 8px, letra "M" branca bold
- **Wordmark:** "MODIFY" em 14px, font-weight 700, letter-spacing 1.5px, color `#1a1a1a`
- **Tag de categoria:** alinhada à direita, font-size 9px, color `#737373`, background `#f5f5f5`, padding 3px 8px, border-radius 4px

### Tags de Categoria

| Tag | Templates |
|---|---|
| Conta | verification, password_reset, welcome |
| Suporte | support_ticket, seller_ticket_resolved, buyer_ticket_resolved |
| Pedido | buyer_order_confirmation, buyer_order_delivered, buyer_order_update_cancellation, order_invoice |
| Envio | buyer_order_shipped, seller_shipping_label_reminder, seller_post_reminder, seller_post_reminder_urgent, seller_shipment_confirmed |
| Vendas | seller_new_sale, seller_order_delivered, seller_order_cancellation |
| Pagamento | seller_payment_failed |
| Sua Loja | seller_welcome, seller_activation_nudge, seller_first_product, seller_reengagement |
| Novidades | buyer_reengagement, buyer_review_reminder |

### Badges de Status (opcionais, por contexto)

Usados quando o email comunica um estado claro:

| Badge | Cor fundo | Cor texto | Templates |
|---|---|---|---|
| CONFIRMADO | #E8F5E9 | #2E7D32 | buyer_order_confirmation, seller_shipment_confirmed |
| ENVIADO | #E3F2FD | #1565C0 | buyer_order_shipped |
| ENTREGUE | #E8F5E9 | #2E7D32 | buyer_order_delivered, seller_order_delivered |
| CANCELADO | #FFEBEE | #C62828 | buyer_order_update_cancellation, seller_order_cancellation |
| URGENTE | #FFF3E0 | #E65100 | seller_post_reminder_urgent, seller_payment_failed |
| LEMBRETE | #FFF8E1 | #F57F17 | seller_post_reminder, seller_shipping_label_reminder, buyer_review_reminder |
| NOVA VENDA | #E8F5E9 | #2E7D32 | seller_new_sale |
| RESOLVIDO | #E8F5E9 | #2E7D32 | seller_ticket_resolved, buyer_ticket_resolved |

Templates sem badge: verification, password_reset, welcome, support_ticket, order_invoice, seller_welcome, seller_activation_nudge, seller_first_product, seller_reengagement, buyer_reengagement.

### Botão CTA

- Background: `#1a1a1a`
- Color: `#ffffff`
- Padding: 12px 32px
- Border-radius: 8px
- Font-size: 13px, font-weight 600
- **Exceção:** templates de urgência/alerta usam `#DC2626` (vermelho) como background do botão

### Info Cards (grid)

Para dados estruturados (rastreio, valor, data, etc.):
- Background: `#f9f9f9`
- Border-radius: 8px
- Padding: 12px
- Label: 9px, color `#737373`, uppercase
- Valor: 12px, font-weight 600, color `#1a1a1a`
- Layout: `<table>` com `<td>` lado a lado, `width="50%"` para 2 itens ou `width="33%"` para 3 itens (compatível com Outlook)

### Footer

```
<!-- Pseudocódigo — implementação real usa <table> com inline styles -->
Minha conta · Suporte · modifybr.com.br
© 2026 Modify. Este é um email automático.
```

- Links: `Minha conta` → /user/orders (buyer) ou /area-do-vendedor (seller), `Suporte` → /user/support ou /seller/support, `modifybr.com.br` → homepage
- Font-size: 10px, color `#737373`
- Separador: `·` (middle dot)
- Background: `#fafafa`, border-top: 1px solid `#f0f0f0`, border-radius 0 0 12px 12px

### Cores

| Uso | Cor |
|---|---|
| Brand / ícone header | `#e6a57e` |
| Texto principal | `#1a1a1a` |
| Texto secundário | `#666666` |
| Texto terciário / labels | `#737373` (WCAG AA compliant) |
| Fundo externo | `#f5f5f5` |
| Fundo card | `#ffffff` |
| Fundo info cards | `#f9f9f9` |
| Fundo footer | `#fafafa` |
| Bordas | `#f0f0f0` |
| Botão padrão | `#1a1a1a` |
| Botão alerta | `#DC2626` |
| Sucesso (badges) | `#E8F5E9` / `#2E7D32` |
| Info (badges) | `#E3F2FD` / `#1565C0` |
| Warning (badges) | `#FFF8E1` / `#F57F17` |
| Erro (badges) | `#FFEBEE` / `#C62828` |
| Urgência (badges) | `#FFF3E0` / `#E65100` |

---

## Acessibilidade

- `<html lang="pt-BR">` em todo email
- Todas as `<table>` de layout devem ter `role="presentation"` para que screen readers não as anunciem como tabelas de dados
- **Contraste mínimo WCAG AA (4.5:1 para texto pequeno):** o label `#999` em fundo branco tem apenas 2.85:1 — insuficiente. Usar `#737373` (4.85:1) para labels e texto terciário em vez de `#999`
- Botões CTA devem ter texto descritivo (evitar "Clique aqui" genérico — usar "Rastrear pedido", "Ver detalhes", etc.)
- Links no footer devem ser `<a>` com texto legível, não apenas URLs

**Atualização na tabela de cores:** `#999999` → `#737373` para texto terciário/labels.

---

## Classificação: Transacional vs Marketing

Emails transacionais e de marketing têm regras diferentes de entrega e compliance (LGPD + requisitos Gmail/Yahoo 2024).

### Transacionais (não precisam de opt-out)
Emails disparados por uma ação direta do usuário ou evento crítico do sistema:
- verification, password_reset, welcome
- support_ticket, seller_ticket_resolved, buyer_ticket_resolved
- buyer_order_confirmation, buyer_order_shipped, buyer_order_delivered, buyer_order_update_cancellation
- order_invoice
- seller_new_sale, seller_order_delivered, seller_order_cancellation
- seller_shipment_confirmed
- seller_shipping_label_reminder, seller_post_reminder, seller_post_reminder_urgent
- seller_payment_failed
- seller_welcome (disparado por verificação de email — ação direta do usuário)

### Marketing/Engajamento (precisam de opt-out)
Emails iniciados pelo sistema sem ação direta do usuário:
- **seller_activation_nudge** — nudge 3 dias após verificação
- **seller_first_product** — congratulação automática
- **seller_reengagement** — 30 dias inativo
- **buyer_reengagement** — 45 dias inativo
- **buyer_review_reminder** — 5 dias após entrega (nota: enviado dentro de 5 dias do evento, pode ser argumentado como transacional, mas classificamos como marketing por precaução)

**Nota:** `seller_welcome` é **transacional** — disparado diretamente pela ação de verificar email e contém informações de onboarding essenciais para a conta. Não deve ser suprimível por opt-out.

**Requisitos para emails marketing:**

1. **Footer com unsubscribe:** link "Cancelar inscrição" que desativa `marketing_emails` no perfil do usuário
2. **Headers obrigatórios (via Resend):**
   - `List-Unsubscribe: <https://www.modifybr.com.br/unsubscribe?token=...>`
   - `List-Unsubscribe-Post: List-Unsubscribe=One-Click` — **obrigatório** desde fev/2024 para remetentes com 5k+ emails/dia (requisito Gmail/Yahoo)
3. **Respeitar opt-out:** checar flag `marketing_emails` do perfil antes de enviar (buyer_reengagement já faz isso — estender para todos os marketing)
4. **Endereço físico no footer:** exigido por CAN-SPAM e boa prática LGPD. Incluir razão social e cidade:

**Footer de emails marketing:**
```
Minha conta · Suporte · modifybr.com.br
Cancelar inscrição
Modify · São Paulo, SP, Brasil
© 2026 Modify
```

**Footer de emails transacionais** (sem unsubscribe, sem endereço):
```
Minha conta · Suporte · modifybr.com.br
© 2026 Modify
```

Novo campo na interface: `isMarketing?: boolean` — quando `true`, adiciona link de unsubscribe e endereço no footer.

---

## Nova Interface do Layout

O `wrapEmailLayout` atual recebe `EmailLayoutOptions` com campos genéricos (`headerTitle`, `headerSubtitle`, `accentColor`). A nova interface reflete o design system:

```typescript
export interface EmailLayoutOptions {
  /** Título da página (tag <title>) */
  title: string;
  /** Texto de preview na caixa de entrada (preheader). ~80 caracteres. */
  preheader: string;
  /** Tag de categoria exibida no header ("Pedido", "Envio", "Conta", etc.) */
  categoryTag: string;
  /** Conteúdo HTML principal (corpo do email) */
  contentHtml: string;
  /** Badge de status opcional */
  badge?: {
    text: string;       // ex: "ENVIADO", "URGENTE"
    bgColor: string;    // ex: "#E8F5E9"
    textColor: string;  // ex: "#2E7D32"
  };
  /** Cor do botão CTA principal. Default: "#1a1a1a". Usar "#DC2626" para alertas */
  ctaColor?: string;
  /** Contexto do destinatário — determina os links do footer */
  footerContext: 'buyer' | 'seller' | 'internal';
  /** Email de marketing? Se true, adiciona link de unsubscribe no footer. Default: false */
  isMarketing?: boolean;
}
```

Mudanças em relação à interface atual:
- `headerTitle` / `headerSubtitle` → **removidos** (header é fixo: ícone + MODIFY + tag)
- `accentColor` → **renomeado** para `ctaColor` (só afeta botão)
- `footerDisclaimer` → **removido** (footer é padronizado por `footerContext`)
- `logoUrl` → **removido** (ícone M é gerado inline, não depende de imagem externa)
- `customStyles` → **removido** (todos os estilos são inline)
- **Novos:** `preheader`, `categoryTag`, `badge`, `footerContext`, `isMarketing`

Os 3 templates inline em `templates.ts` (verification, password_reset, welcome) devem ser extraídos para arquivos próprios em `templates/` para consistência. Total: 25 arquivos em `templates/`, zero templates inline em `templates.ts`.

---

## Segurança — escapeHtml Centralizado

### Problema

13 dos 25 templates inserem dados de usuário diretamente no HTML sem escape, criando vulnerabilidade XSS. Alguns templates definem `escapeHtml()` localmente, outros não.

### Solução

Criar `src/utils/email/escape-html.ts`:

```typescript
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}
```

- Todos os templates importam de `@utils/email/escape-html`
- Remover todas as definições locais de `escapeHtml`
- Toda variável de dados interpolada no HTML DEVE passar por `escapeHtml()`
- URLs em `href` devem ser validadas via `sanitizeUrl()`:

```typescript
/** Valida URL para uso em href. Aceita http, https e mailto. Retorna '#' se inválida. */
export function sanitizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return url;
    return '#';
  } catch {
    return '#';
  }
}
```

Exportada de `escape-html.ts` junto com `escapeHtml`. Usar em todo `href` que receba dados dinâmicos (ex: `invoiceUrl`, `trackUrl`).

**URLs devem ser sempre absolutas nos templates.** `sanitizeUrl` rejeita URLs relativas (new URL() falha sem base). Cada template que recebe URLs externas (invoiceUrl, trackUrl, etc.) deve garantir que são absolutas. URLs internas da Modify devem ser construídas com `APP_URL + path`.

**Ano do copyright:** gerar dinamicamente com `new Date().getFullYear()` no `wrapEmailLayout` em vez de hardcodar.

---

## Versões Plain Text

### Problema

7 templates têm versão plain text em uma única linha comprimida, ilegível.

### Padrão

Toda versão text deve:
- Ter quebras de linha claras entre seções
- Incluir todas as informações do HTML (sem perder dados)
- Ter hierarquia legível (título, corpo, dados, CTA como URL, footer)
- Não ter indentação excessiva (trim de whitespace)

Formato padrão:
```
MODIFY — [Categoria]

[Título]

[Corpo do email com quebras naturais]

[Dados estruturados, um por linha]
- Rastreio: AB123456789BR
- Previsão: 5 dias úteis

[CTA como URL]: https://...

---
Minha conta: https://...
Suporte: https://...
© 2026 Modify
```

---

## Personalização por Template — Contexto e Tom

### Conta (tom: neutro, informativo)

**verification** — Tom direto, sem floreio. Código de verificação em destaque (info card grande). CTA "Verificar Email". Urgência sutil: "expira em 10 minutos".

**password_reset** — Tom cuidadoso. Código em destaque. Mensagem de segurança: "Se você não solicitou, ignore." CTA não necessário (código é suficiente).

**welcome** — Tom acolhedor e convidativo. Breve lista do que pode fazer (explorar, criar loja). CTA "Começar a explorar". Sem exagero.

### Suporte (tom: profissional, atencioso)

**support_ticket** — Email INTERNO para equipe. Tom factual. Dados do ticket em info cards (número, categoria, usuário, tipo). Descrição em bloco destacado. CTA "Ver ticket".

**seller_ticket_resolved / buyer_ticket_resolved** — Tom positivo mas breve. Info cards com número e assunto do ticket. Badge RESOLVIDO. Menção a "reabrir se necessário". CTA "Ver detalhes".

### Pedido (tom: positivo, informativo)

**buyer_order_confirmation** — Tom celebratório moderado. Info cards: número pedido, marca, valor total, endereço. Tabela de itens (quando disponível). Próximos passos numerados. CTA "Acompanhar pedido".

**buyer_order_delivered** — Tom alegre. Badge ENTREGUE. Incentivo a avaliar. CTA "Avaliar minha compra".

**buyer_order_update_cancellation** — Tom empático. Badge CANCELADO. Informação sobre reembolso. CTA "Acompanhar pedido".

**order_invoice** — Tom formal/fiscal. Info card com número do pedido. Botão de download/visualização da NF-e. CTA "Ver NF-e". Botão pode usar cor verde (#059669) para diferenciar.

### Envio (tom: proativo, urgência crescente)

**buyer_order_shipped** — Tom positivo. Badge ENVIADO. Info cards: rastreio, transportadora, previsão. CTA "Rastrear pedido" (link direto Melhor Envio).

**seller_shipping_label_reminder** (12h) — Tom amigável. Badge LEMBRETE. Contexto: "Pedido #X foi confirmado há 12h." Info sobre prazo de 48h. CTA "Gerar etiqueta".

**seller_post_reminder** (30h) — Tom mais firme. Badge LEMBRETE. Status da etiqueta (Gerada/Pendente). Prazo se aproximando. CTA "Ir para o pedido".

**seller_post_reminder_urgent** (44h) — Tom urgente. Badge URGENTE. Botão vermelho. "Últimas horas para postar." Impacto: satisfação do cliente. CTA "Resolver agora" (botão vermelho).

**seller_shipment_confirmed** — Tom positivo. Badge CONFIRMADO. Info cards: rastreio, previsão. "Avisaremos quando chegar." CTA "Ver detalhes".

### Vendas (tom: motivador)

**seller_new_sale** — Tom entusiasmado (SEM emojis). Badge NOVA VENDA. Valor total em destaque (info card grande). Detalhes do pedido: data, cliente, pagamento. Tabela de itens com preço. Resumo financeiro (subtotal, frete, desconto, total). Notas do cliente (se houver) em bloco destacado. Próximos passos. CTA "Ver pedido".

**seller_order_delivered** — Tom satisfatório. Badge ENTREGUE. Info cards: pedido, cliente, data entrega. Incentivo a manter qualidade. CTA "Ver minhas vendas".

**seller_order_cancellation** — Tom factual, sem dramatizar. Badge CANCELADO. Tipo do evento + motivo (quando disponível). CTA "Ver detalhes do pedido".

### Pagamento (tom: urgente mas respeitoso)

**seller_payment_failed** — Tom de alerta respeitoso. Badge URGENTE. Botão vermelho. Info cards: plano, mês referência, comissão atual. Consequência clara: downgrade para Free (15%). CTA "Atualizar pagamento" (botão vermelho).

### Sua Loja (tom: encorajador, mentor)

**seller_welcome** — Tom caloroso. Mensagem de boas-vindas à comunidade. 3 passos de onboarding (cadastrar produtos, configurar frete, ir ao ar). CTA "Acessar minha loja".

**seller_activation_nudge** (3 dias) — Tom gentil de lembrete. "Sua loja está quase pronta." 3 passos simplificados. Estimativa de tempo (10 min). CTA "Cadastrar primeiro produto".

**seller_first_product** — Tom de celebração. "Sua loja está no ar!" Dicas de sucesso (fotos, descrições, variedade). CTA "Cadastrar mais produtos".

**seller_reengagement** (30 dias) — Tom de "sentimos sua falta" sem ser dramático. Benefícios de lojas ativas. Ações que pode tomar. CTA "Acessar minha loja".

### Novidades (tom: leve, convidativo)

**buyer_reengagement** (45 dias) — Tom casual. "Tem novidades esperando." Menção a novos produtos/marcas. CTA "Explorar novidades".

**buyer_review_reminder** (5 dias pós-entrega) — Tom amigável. Badge LEMBRETE. Menção à marca e pedido. Valor da avaliação para a comunidade. CTA "Avaliar minha compra".

---

## Subject Lines — Boas Práticas

- **Máximo 50 caracteres** para não ser cortado em mobile (o preheader complementa)
- **Dado mais relevante primeiro** — número do pedido, nome do cliente, código de rastreio
- **Sem emojis** (regra do projeto)
- **Sem ALL CAPS** (exceto "MODIFY" na wordmark)
- **Personalizar quando possível** — incluir nome do destinatário ou número do pedido
- Transacionais: objetivos e informativos ("Pedido #001 enviado", "Código de verificação")
- Marketing: curiosidade leve, sem clickbait ("Tem novidades na Modify", "Sua loja está quase pronta")

Subjects que precisam ser encurtados na migração:
- `seller_payment_failed`: "Atenção: não conseguimos processar o pagamento do seu plano Modify" (64 chars) → "Pagamento pendente do seu plano Modify" (38 chars)
- `seller_shipping_label_reminder`: "Próximo passo do pedido #X: gerar etiqueta de envio" (52 chars) → "Pedido #X: gere a etiqueta de envio" (35 chars)

---

## Remoção de Emojis

O template `seller_new_sale` usa emojis no subject e corpo (🎉📝📦💚). Todos devem ser removidos, substituídos por texto claro ou badges visuais do novo design system.

---

## Atualização da EmailPreviewPage

A página de preview deve:
- Manter a sidebar com lista de templates
- Atualizar os labels se necessário
- Garantir que todos os 25 templates renderizam no novo layout
- Adicionar toggle desktop/mobile (iframe width 600px vs 375px) para testar responsividade
- Manter os mock data existentes (já estão bons)

---

## Estrutura de Arquivos

```
src/utils/email/
├── escape-html.ts          ← NOVO: escapeHtml + sanitizeUrl centralizados
├── layout.ts               ← REESCRITO: novo layout Modern Card (table-based, inline styles)
├── templates.ts            ← ATUALIZADO: só imports e mapa, zero templates inline
├── EmailService.ts         ← MÍNIMO: remover emojis dos logs
├── index.ts                ← SEM MUDANÇA
└── templates/
    ├── verification.ts               ← EXTRAÍDO de templates.ts + MIGRADO
    ├── password-reset.ts             ← EXTRAÍDO de templates.ts + MIGRADO
    ├── welcome.ts                    ← EXTRAÍDO de templates.ts + MIGRADO
    ├── buyer-order-confirmation.ts   ← MIGRADO
    ├── buyer-order-delivered.ts      ← MIGRADO
    ├── ... (todos os 25 templates)   ← MIGRADO
    └── support-ticket.ts             ← MIGRADO
```

---

## Ondas de Implementação

### Onda 0 — Fundação
- Criar `escape-html.ts` (escapeHtml + sanitizeUrl)
- Reescrever `layout.ts` com novo design system:
  - Estrutura table-based com inline styles
  - Header (ícone + MODIFY + categoryTag)
  - Preheader oculto
  - Suporte a badge
  - Footer com links contextuais (buyer/seller/internal) + unsubscribe para marketing
  - Meta tags: color-scheme, lang="pt-BR", role="presentation" em tables de layout
  - Cores acessíveis (#737373 em vez de #999)
- Atualizar `EmailPreviewPage` com toggle desktop/mobile
- Remover emojis dos logs do `EmailService.ts`
- Atualizar `templates.ts`: remover templates inline, atualizar tipos com nova interface

### Onda 1 — Conta e Suporte (6 templates)
- verification
- password_reset
- welcome
- support_ticket
- seller_ticket_resolved
- buyer_ticket_resolved

### Onda 2 — Pedido e Envio (10 templates)
- buyer_order_confirmation
- buyer_order_shipped
- buyer_order_delivered
- buyer_order_update_cancellation
- order_invoice
- seller_shipping_label_reminder
- seller_post_reminder
- seller_post_reminder_urgent
- seller_shipment_confirmed
- seller_new_sale

### Onda 3 — Seller e Engajamento (9 templates)
- seller_welcome
- seller_activation_nudge
- seller_first_product
- seller_order_delivered
- seller_order_cancellation
- seller_payment_failed
- seller_reengagement
- buyer_reengagement
- buyer_review_reminder

---

## O que NÃO muda

- `EmailService.ts` — estrutura e API pública se mantêm (só remover emojis dos logs)
- Edge Functions — zero mudanças, continuam chamando `send-email` com HTML pronto
- Banco de dados — zero mudanças
- Lógica de envio — zero mudanças
- Mock data da EmailPreviewPage — se mantêm (já cobrem todos os templates)
