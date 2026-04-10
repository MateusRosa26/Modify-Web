# Modalidades de Transportadora — Deposito vs Coleta

**Data:** 2026-04-10
**Status:** Em revisao
**Branch:** revisaoux11

## Objetivo

Redesenhar a secao "Pontos de Deposito" na pagina de configuracoes de frete para separar claramente transportadoras que exigem deposito em agencia vs transportadoras que fazem coleta no endereco do vendedor. Cada transportadora deve ter um copy claro explicando como funciona na pratica. A disponibilidade de coleta deve ser verificada com base no CEP do vendedor.

## Classificacao das Transportadoras

### Deposito em agencia (vendedor leva o pacote)

| Transportadora | Onde depositar | Observacao |
|---|---|---|
| Correios | Qualquer agencia dos Correios na cidade de origem | — |
| Jadlog | Filial Jadlog selecionada na compra da etiqueta | — |
| Azul Cargo | Unidade da Azul Cargo Express | Pacote deve ser entregue aberto para inspecao de seguranca |
| LATAM Cargo | Terminal de carga no aeroporto | Check-in via quiosque automatizado |
| J&T Express | Unidade J&T ou pontos parceiros Pegaki | — |
| Buslog | Unidade Buslog designada | — |

### Coleta no endereco (transportadora busca o pacote)

| Transportadora | Como funciona | Disponibilidade |
|---|---|---|
| Sequoia | Coleta automatica e gratuita apos imprimir a etiqueta | Depende do CEP do vendedor |
| Via Brasil | Coleta automatica e gratuita, agendada apos imprimir a etiqueta | Depende do CEP do vendedor |
| Loggi Coleta | Coleta automatica e gratuita apos imprimir a etiqueta | Depende do CEP do vendedor |

### Removida

| Transportadora | Motivo |
|---|---|
| TNT | Nao e mais parceira do Melhor Envio |

### Nota sobre Loggi

Loggi aparece como 3 servicos separados no Melhor Envio:
- **Loggi Coleta** — coleta no endereco (categoria "coleta")
- **Loggi Ponto** — deposito em unidade Loggi (categoria "deposito")
- **Loggi Express** — deposito em pontos Pegaki (categoria "deposito")

Na pagina de configuracoes, Loggi aparece como uma unica transportadora com toggle. No entanto, na secao de pontos de deposito, Loggi aparece na secao de deposito (com agencias) E recebe uma indicacao de que tambem oferece coleta (se disponivel no CEP).

## Copy por Transportadora — Secao de Coleta

### Sequoia

> **Coleta automatica e gratuita**
>
> Ao imprimir a etiqueta pelo Melhor Envio, a coleta e agendada automaticamente — voce nao precisa solicitar.
>
> - Etiqueta impressa antes das 11h: coleta no mesmo dia, ate as 20h
> - Etiqueta impressa apos as 11h: coleta no proximo dia util
> - Sao feitas ate 3 tentativas de coleta em dias uteis consecutivos
> - Tenha o pacote pronto e identificado com a etiqueta antes do horario de coleta
> - Requer CNPJ e Nota Fiscal (nao aceita declaracao de conteudo)

### Via Brasil

> **Coleta automatica e gratuita**
>
> Ao imprimir a etiqueta pelo Melhor Envio, a coleta e agendada automaticamente para o proximo dia util.
>
> - Sao feitas ate 3 tentativas de coleta em dias uteis consecutivos
> - Tenha o pacote pronto e identificado com a etiqueta antes do horario de coleta
> - Se as 3 tentativas falharem, a etiqueta e cancelada

### Loggi Coleta

> **Coleta automatica e gratuita**
>
> Ao imprimir a etiqueta com o servico Loggi Coleta, a coleta e agendada automaticamente.
>
> - Etiqueta impressa antes das 11h: coleta entre 13h e 18h do mesmo dia
> - Etiqueta impressa apos as 11h: coleta no proximo dia util
> - Sao feitas ate 3 tentativas de coleta em dias uteis consecutivos
> - Tenha o pacote pronto e identificado com a etiqueta antes do horario de coleta

## Copy por Transportadora — Secao de Deposito

Cada transportadora de deposito mostra ate 3 agencias proximas (ja implementado) + uma linha descritiva:

- **Correios**: "Leve o pacote ate qualquer agencia dos Correios"
- **Jadlog**: "Leve o pacote ate a filial da Jadlog mais proxima"
- **Azul Cargo**: "Leve o pacote aberto (sem lacrar) ate a unidade da Azul Cargo para inspecao de seguranca"
- **LATAM Cargo**: "Leve o pacote ate o terminal de carga da LATAM no aeroporto"
- **J&T Express**: "Leve o pacote ate uma unidade J&T ou ponto parceiro Pegaki"
- **Buslog**: "Leve o pacote ate a unidade Buslog designada"
- **Loggi (Ponto/Express)**: "Leve o pacote ate um ponto Loggi ou Pegaki"

## Verificacao de Disponibilidade de Coleta por CEP

### Como funciona

A edge function `me-carrier-agencies` ja roda quando o vendedor salva o endereco. Adicionamos nela uma chamada a API de cotacao do ME (`/api/v2/me/shipment/calculate`) usando o CEP do vendedor como origem e um CEP de destino generico (ex: 01001000 — Sao Paulo centro). Se os servicos de coleta (Loggi Coleta, Sequoia, Via Brasil) aparecerem na resposta, a coleta esta disponivel naquele CEP.

### Dados gravados no JSONB

Adicionar um campo `pickup_available` no JSON `nearby_agencies`:

```json
{
  "fetched_at": "2026-04-10T...",
  "origin_cep": "22420970",
  "pickup_available": {
    "sequoia": true,
    "via brasil": true,
    "loggi_coleta": false
  },
  "carriers": { ... }
}
```

### Deteccao dos servicos de coleta na resposta da API

A API `/api/v2/me/shipment/calculate` retorna servicos com `name` e `company.name`. Para detectar coleta:

- **Sequoia**: `company.name` contem "Sequoia" (todos os servicos da Sequoia incluem coleta)
- **Via Brasil**: `company.name` contem "Via Brasil" (todos os servicos incluem coleta)
- **Loggi Coleta**: `name` contem "Coleta" E `company.name` contem "Loggi"

### Parametros da cotacao de verificacao

Para a chamada de verificacao, usar:
- `from.postal_code`: CEP do vendedor
- `to.postal_code`: "01001000" (Sao Paulo centro — destino generico para cobertura maxima)
- `products`: um produto generico pequeno (ex: 500g, 15x15x15cm) para garantir que todos os servicos apareçam
- Essa chamada so serve pra verificar disponibilidade, nao para cotacao real

## UI — Estrutura da Secao

### Layout

```
[Pontos de Deposito]  (titulo da secao)
  Locais proximos ao seu endereco para despachar pacotes

  [Accordion: Correios]      3 pontos encontrados
  [Accordion: Jadlog]         2 pontos encontrados  
  [Accordion: Azul Cargo]     1 ponto encontrado
  [Accordion: LATAM Cargo]    Buscar pontos manualmente
  [Accordion: J&T Express]    Buscar pontos manualmente
  [Accordion: Buslog]         Buscar pontos manualmente
  [Accordion: Loggi]          2 pontos encontrados
    (dentro: agencias + nota "Loggi tambem oferece coleta no seu endereco")

[Coleta no Endereco]  (titulo da secao)
  Essas transportadoras buscam o pacote no seu endereco
  automaticamente apos a impressao da etiqueta.

  [Card: Sequoia]        Disponivel no seu CEP ✓
    (copy completo com horarios e tentativas)

  [Card: Via Brasil]     Disponivel no seu CEP ✓
    (copy completo com horarios e tentativas)

  [Card: Loggi Coleta]   Indisponivel no seu CEP ✗
    (copy com nota de indisponibilidade)
```

### Transportadoras desabilitadas

Transportadoras que o vendedor desabilitou (blocked_carriers) aparecem com opacidade reduzida em ambas as secoes, mesmo comportamento atual.

### Estado vazio

Se o vendedor nao tem endereco cadastrado, nenhuma das duas secoes aparece (mesmo comportamento atual).

## Simulador de Frete Generico

### Objetivo

Ajudar o vendedor a decidir quais transportadoras ativar/desativar mostrando uma estimativa de preco e prazo de cada uma. Usa um pacote generico e CEP de destino fixo — nao e uma cotacao real, e uma referencia comparativa.

### Como funciona

**Edge function `me-freight-simulator` (nova):**
- Chamada pelo frontend quando o vendedor clica "Simular frete"
- Chama a API do ME: `POST /api/v2/me/shipment/calculate`
- Origem: CEP do vendedor (seller_addresses)
- Destino: `01310200` (Modify, Sao Paulo — CEP fixo)
- Pacote generico: 500g, 15x15x15cm, valor declarado R$50
- Retorna: lista de servicos com transportadora, servico, preco, prazo
- Grava resultado em `seller_addresses.nearby_agencies.freight_simulation`

### Dados gravados no JSONB

Adicionar campo `freight_simulation` no `nearby_agencies`:

```json
{
  "fetched_at": "...",
  "origin_cep": "22420970",
  "pickup_available": { ... },
  "carriers": { ... },
  "freight_simulation": {
    "destination_cep": "01310200",
    "destination_label": "Sao Paulo, SP",
    "package_description": "Pacote de 500g (15x15x15cm)",
    "services": [
      {
        "carrier": "correios",
        "carrier_label": "Correios",
        "service_name": "PAC",
        "price": 18.90,
        "delivery_days": { "min": 5, "max": 8 },
        "has_pickup": false
      },
      {
        "carrier": "correios",
        "carrier_label": "Correios",
        "service_name": "SEDEX",
        "price": 32.50,
        "delivery_days": { "min": 2, "max": 4 },
        "has_pickup": false
      },
      {
        "carrier": "loggi",
        "carrier_label": "Loggi",
        "service_name": "Loggi Coleta",
        "price": 15.20,
        "delivery_days": { "min": 3, "max": 5 },
        "has_pickup": true
      }
    ]
  }
}
```

Nota: uma transportadora pode ter varios servicos (ex: Correios tem PAC e SEDEX). Cada servico e uma linha na tabela.

### UI — Secao do Simulador

Aparece abaixo das secoes de Deposito e Coleta.

```
[Simulador de Frete]  (titulo da secao)

  Estimativa de frete para um pacote padrao (500g, 15x15x15cm)
  enviado do seu endereco para Sao Paulo, SP.

  Esta simulacao serve como referencia para comparar transportadoras.
  Os valores reais podem variar conforme peso, dimensoes e destino
  de cada pedido.

  | Transportadora | Servico       | Preco    | Prazo       | Coleta |
  |----------------|---------------|----------|-------------|--------|
  | Correios       | PAC           | R$ 18,90 | 5-8 dias    |        |
  | Correios       | SEDEX         | R$ 32,50 | 2-4 dias    |        |
  | Jadlog         | .Package      | R$ 15,80 | 4-6 dias    |        |
  | Loggi          | Loggi Coleta  | R$ 15,20 | 3-5 dias    | sim    |
  | Sequoia        | Economico     | R$ 14,50 | 5-9 dias    | sim    |
  | ...            | ...           | ...      | ...         | ...    |

  Transportadoras desativadas aparecem riscadas/opacidade reduzida.

  [Botao: Atualizar simulacao]
```

A coluna "Coleta" indica quais servicos incluem coleta no endereco — reforça visualmente o que a secao de coleta ja explica.

### Copy explicativo

> **Simulador de Frete**
>
> Estimativa para um pacote padrao (500g, 15x15x15cm) enviado do seu endereco para Sao Paulo, SP.
>
> Use como referencia para comparar precos e prazos entre transportadoras. Os valores reais variam conforme o peso, dimensoes e destino de cada pedido.

### Por que edge function nova (nao reutilizar me-shipping-quote)

- `me-shipping-quote` espera `product_ids` (produtos reais do banco) e tem logica de agrupamento por vendedor — nao aceita dimensoes diretas
- Nao queremos mexer em funcao que ja funciona em producao
- A nova `me-freight-simulator` e simples: 1 chamada a API do ME, grava resultado, retorna

### Parametros da chamada ao ME

```json
{
  "from": { "postal_code": "22420970" },
  "to": { "postal_code": "01310200" },
  "products": [
    {
      "id": "simulator",
      "width": 15,
      "height": 15,
      "length": 15,
      "weight": 0.5,
      "insurance_value": 50,
      "quantity": 1
    }
  ]
}
```

## Arquivos Afetados

| Arquivo | Mudanca |
|---|---|
| `supabase/functions/me-carrier-agencies/index.ts` | Remover TNT do CARRIER_MAP. Adicionar chamada de cotacao para verificar coleta. Gravar `pickup_available` no JSONB. |
| `supabase/functions/me-freight-simulator/index.ts` | **Nova.** Cotacao generica, grava em `nearby_agencies.freight_simulation`. |
| `src/pages/seller/settings/ShippingSettings.tsx` | Separar secao em "Deposito" e "Coleta". Adicionar cards de coleta com copy. Remover TNT do CARRIERS. Mostrar status de disponibilidade. Adicionar secao de simulador. |
| `src/pages/seller/settings/ShippingSettings.module.css` | Estilos para cards de coleta, badges de disponibilidade, tabela do simulador. |

## O que NAO muda

- `me-pickup-points` — intocada
- `me-shipping-quote` — intocada
- Fluxo de toggles de transportadoras — mesmo comportamento
- Secao "Local de Coleta" (endereco do vendedor) — intocada
- Estrutura dos campos existentes do JSONB `nearby_agencies` — `carriers` permanece igual, adicionam-se `pickup_available` e `freight_simulation` no nivel raiz
