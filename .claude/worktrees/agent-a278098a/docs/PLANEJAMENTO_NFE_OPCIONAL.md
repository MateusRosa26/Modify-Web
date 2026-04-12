# Planejamento: NF-e opcional — mensageria e templates

**Escopo:** Apenas **mensageria e templates**. Revisão da lógica dos templates e do copy para refletir que a NF-e é opcional e que a etiqueta de envio não depende da NF-e.  
**Fora do escopo:** UI (OrderCard, OrdersManagement, etc.), backend de compra de etiqueta (me-shipping-purchase).

---

## Resumo das mudanças (mensageria)

| Área | O que muda |
|------|------------|
| **S7 (lembrete NF-e)** | Removido ou convertido em lembrete opcional (“se quiser, pode anexar para o comprador receber”). Copy sem “etiqueta liberada após NF-e”. |
| **Textos ao comprador (B4)** | “Emitir nota fiscal” e “receber NF-e” passam a ser opcionais no copy. |
| **S9 (lembrete postagem)** | Status “NF-e: Anexada” fixo vira dinâmico ou é removido do bloco de situação. |
| **order-invoice** | Manter; comentário opcional no código (NF-e opcional; template usado quando o vendedor envia). |
| **Spec + preview** | Atualizar spec e lista de templates no EmailPreviewPage. |

---

## Passo a passo para execução

### Fase 1 — Templates e copy (NF-e opcional)

**1.1 S7 — Lembrete de NF-e (decisão: remover ou lembrete opcional)**

- **Opção A — Remover S7**
  - **Arquivos:**
    - `src/utils/email/templates/seller-nfe-reminder.ts` (remover ou deixar arquivo vazio/obsoleto)
    - `src/utils/email/templates.ts` — remover export/registro do template `seller_nfe_reminder`
    - `src/pages/dev/EmailPreviewPage.tsx` — remover `seller_nfe_reminder` de `TEMPLATE_KEYS` e de `MOCK_DATA`
  - **Edge Function:** `supabase/functions/check-nfe-reminder` — desagendar o cron que a invoca (painel Supabase). Opcional: remover ou comentar a função no repositório.
  - **Resultado:** Nenhum e-mail pressionando o vendedor a anexar NF-e.

- **Opção B — Manter S7 como lembrete opcional**
  - **Arquivos:**
    - `src/utils/email/templates/seller-nfe-reminder.ts`
    - `supabase/functions/check-nfe-reminder/index.ts` (corpo do e-mail)
  - **Alterações de copy:**
    - Remover: “Assim que você anexar a NF-e, o botão para gerar a etiqueta de envio será liberado e você poderá dar andamento ao pedido.”
    - Substituir por algo como: “Se quiser, você pode anexar a NF-e para que o comprador receba por e-mail. A etiqueta de envio já pode ser gerada a qualquer momento após o pagamento.”
    - Suavizar assunto/título (ex.: “Lembrete opcional: NF-e do pedido #…” ou “Quer enviar a NF-e ao comprador? — Pedido #…”).
  - **Resultado:** E-mail apenas informativo, sem vincular etiqueta à NF-e.

**1.2 Confirmação de pedido ao comprador (B4) — NF-e opcional no copy**

- **Arquivos:**
  - `src/utils/email/templates/buyer-order-confirmation.ts`
  - `supabase/functions/notify-seller-new-sale/index.ts` (bloco de texto do e-mail B4 ao comprador)
- **Alterações de copy:**
  - Lista “O que acontece agora?”:
    - **Antes:** “O vendedor vai preparar seu pedido e emitir a nota fiscal” + “Você receberá a NF-e por e-mail assim que ela estiver pronta”.
    - **Depois:** Algo como: “O vendedor vai preparar e enviar seu pedido. Se ele enviar a Nota Fiscal (NF-e), você receberá por e-mail.”
  - Manter o passo do rastreio inalterado.
- **Resultado:** Comprador entende que NF-e é opcional.

**1.3 S9 — Lembrete “Falta só postar” — status NF-e no bloco de situação**

- **Arquivos:**
  - `src/utils/email/templates/seller-post-reminder.ts`
  - `supabase/functions/check-shipping-reminders/index.ts` (função que monta o HTML do S9)
- **Alterações de copy/lógica:**
  - No bloco “Situação do pedido” que hoje tem **“NF-e: Anexada”** fixo:
    - **Opção 1 (dinâmico):** Incluir dado indicando se há NF-e (ex. `nf_e_anexada: boolean`) e exibir “NF-e: Anexada” ou “NF-e: Não anexada (opcional)”.
    - **Opção 2 (simplificar):** Remover a linha “NF-e: Anexada” e deixar apenas “Etiqueta” e “Postagem”.
  - No texto plano (`.text`) de `seller-post-reminder.ts`, ajustar “Situação: NF-e Anexada, Etiqueta…” para a mesma regra (dinâmica ou sem linha de NF-e).
- **Resultado:** E-mails S9 não afirmam que a NF-e está anexada quando pode não estar.

**1.4 order-invoice**

- **Arquivo:** `src/utils/email/templates/order-invoice.ts`
- **Alterações:** Nenhuma de copy. Opcional: no comentário do arquivo, registrar que a NF-e é opcional e que este template é usado quando o vendedor **optou** por anexar e enviar ao comprador.
- **Resultado:** Template continua correto; documentação interna alinhada.

---

### Fase 2 — Documentação e preview

**2.1 Spec Mensageria Onda 2**

- **Arquivo:** `docs/MENSAGERIA_ONDA2_SPEC.md`
- **Alterações:**
  - No início ou em “Convenções”: registrar que **NF-e é opcional** e que a **etiqueta de envio não depende** da NF-e.
  - Seção **S7:** remover ou reescrever conforme a decisão (remover vs lembrete opcional).
  - Em “Referência de tempo para S8, S9 e S10”: acrescentar que a elegibilidade para esses lembretes **não considera** NF-e.
- **Resultado:** Spec reflete a regra de negócio da mensageria.

**2.2 EmailPreviewPage**

- **Arquivo:** `src/pages/dev/EmailPreviewPage.tsx`
- **Alterações:**
  - Se S7 for **removido:** remover `seller_nfe_reminder` de `TEMPLATE_KEYS` e de `MOCK_DATA`.
  - Se S7 for **mantido como opcional:** manter na lista; o preview serve para revisar o novo copy.
- **Resultado:** Lista de preview alinhada aos templates e à nova narrativa.

---

### Fase 3 — Cron (apenas se S7 for removido)

**3.1 check-nfe-reminder**

- Aplicável só se a decisão for **remover S7**.
- Desagendar o cron que chama a Edge Function `check-nfe-reminder` (painel Supabase ou onde estiver configurado).
- Opcional: remover ou comentar a função no repositório.

---

## Checklist final (mensageria e templates)

- [ ] S7: removido ou convertido em lembrete opcional (template + copy na Edge Function; cron conforme decisão).
- [ ] buyer-order-confirmation e notify-seller-new-sale (B4): copy com “NF-e opcional” para o comprador.
- [ ] S9 (seller-post-reminder + check-shipping-reminders): status NF-e dinâmico ou linha removida.
- [ ] order-invoice: mantido; comentário opcional sobre NF-e opcional.
- [ ] MENSAGERIA_ONDA2_SPEC.md: atualizado (NF-e opcional; S7 conforme decisão).
- [ ] EmailPreviewPage: lista de templates atualizada.

---

## Decisão pendente

**S7 (lembrete de NF-e):**
- **Remover** = menos e-mails, regra mais simples.
- **Manter como opcional** = lembrete gentil “se quiser, pode anexar para o comprador receber”.

Definir antes de implementar 1.1 e 3.1.

---

*Escopo: apenas mensageria e templates (lógica e copy). UI e backend de etiqueta ficam fora deste planejamento.*
