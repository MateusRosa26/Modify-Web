# Etiqueta + Declaração de Conteúdo (Melhor Envio) — Unificado

## Objetivo

Disponibilizar para os vendedores **um único PDF** que una **etiqueta de envio** e **declaração de conteúdo** do Melhor Envio. As etiquetas são centralizadas na conta da Modify; vendedores não têm acesso ao painel do ME, então tudo deve ser servido pelo Modify.

**Preferência:** usar a **declaração oficial do Melhor Envio** (quando a API permitir), unificada com a etiqueta.

---

## O que a documentação do Melhor Envio diz

- **Impressão em arquivo:**  
  `GET /api/v2/me/imprimir/{arquivo}/{id}` com `arquivo` = `pdf`, `jpeg` ou `zpl`.  
  A doc descreve como “impressão de **etiquetas**” e não menciona se o PDF retornado é só a etiqueta ou se já inclui a declaração de conteúdo em páginas adicionais.

- **“3 arquivos”:**  
  O texto “solicitar a impressão dos 3 arquivos” refere-se aos **3 formatos** (PDF, JPEG, ZPL) da **mesma etiqueta**, não a “etiqueta + declaração + outro documento”.

- **Nenhum endpoint específico** de “declaração de conteúdo” ou “declaracao” aparece na referência pública da API.

- **Compra do frete:**  
  No carrinho já enviamos `invoice: null` (envio não comercial) e `products` (nome, quantidade, valor). Ou seja, os **dados** da declaração já vão para o ME; o que não está documentado é como obter o **PDF** da declaração (ou se já vem no PDF da etiqueta).

---

## Próximos passos (sem alterar código)

### 1. Testar o PDF atual em produção

Para **um pedido real** com etiqueta já gerada:

- Chamar `GET /api/v2/me/imprimir/pdf/{me_order_id}` (com token da Modify) e salvar o PDF.
- Abrir o arquivo e verificar:
  - Se tem **uma só página** → só etiqueta; será preciso outra fonte para a declaração (ou gerar nós mesmos).
  - Se tem **duas ou mais páginas** → pode ser que o ME já entregue etiqueta + declaração no mesmo PDF (dependendo da transportadora). Nesse caso, o que vocês já servem hoje **já estaria unificado**.

Isso confirma se o “ideal” (declaração do ME unificada) já é atendido pelo endpoint atual.

### 2. Perguntar ao suporte/desenvolvedor do Melhor Envio

Enviar algo nessa linha:

- “O PDF retornado por `GET /api/v2/me/imprimir/pdf/{id}` já inclui a declaração de conteúdo em páginas adicionais?”
- “Existe algum endpoint (ou parâmetro) para obter o PDF da declaração de conteúdo oficial para envios não comerciais, para que possamos unificar com a etiqueta em um único download?”

Assim vocês obtêm a resposta oficial sobre usar a **própria declaração do ME** unificada com a etiqueta.

### 3. Plano B: gerar declaração no Modify e unificar

Se o ME **não** fornecer declaração em PDF (nem dentro do PDF da etiqueta nem em endpoint separado):

- Gerar no backend do Modify um PDF de “Declaração de Conteúdo” com os dados que já enviamos no carrinho (itens, quantidades, valores, remetente/destinatário).
- No mesmo fluxo em que hoje se obtém o PDF da etiqueta (Edge Function `me-shipping-label`), **concatenar** esse PDF da declaração com o PDF da etiqueta e devolver **um único PDF** (etiqueta + declaração) para o vendedor baixar.

Assim o vendedor continua recebendo **um único arquivo unificado**, mesmo sem um endpoint de declaração do ME.

---

## Resumo

| Cenário | Ação |
|--------|------|
| PDF do ME já vem com 2+ páginas (etiqueta + declaração) | Nada a fazer no conteúdo; o que vocês servem hoje já é unificado. |
| ME confirma que há endpoint ou que o PDF pode incluir declaração | Ajustar a Edge Function para usar esse fluxo e continuar servindo um único PDF. |
| ME não oferece declaração em PDF via API | Implementar geração da declaração no Modify e concatenação com o PDF da etiqueta para um único download. |

O ideal (declaração do ME unificada com a etiqueta) depende de **testar o PDF atual** e/ou **resposta do suporte do Melhor Envio**; o plano B garante o PDF unificado mesmo sem suporte explícito da API.
