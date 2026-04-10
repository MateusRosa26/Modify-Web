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

## Cotacao Generica — Verificacao de Coleta + Simulador de Frete

### Como funciona

A edge function `me-carrier-agencies` ja roda quando o vendedor salva o endereco. Adicionamos nela UMA UNICA chamada extra a API de cotacao do ME (`/api/v2/me/shipment/calculate`). Essa chamada serve para dois propositos simultaneos:

1. **Verificar disponibilidade de coleta** — se Sequoia, Via Brasil ou Loggi Coleta aparecem na resposta, a coleta esta disponivel no CEP do vendedor
2. **Simulador de frete** — precos e prazos de cada servico servem como referencia comparativa para o vendedor

Nao precisa de edge function nova. Tudo roda na `me-carrier-agencies` que ja existe.

### Parametros da chamada

```json
{
  "from": { "postal_code": "<CEP do vendedor>" },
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

- Origem: CEP do vendedor (ja disponivel na edge function)
- Destino: `01310200` (Modify, Sao Paulo — CEP fixo)
- Pacote generico: 500g, 15x15x15cm, valor declarado R$50

### Deteccao de coleta na resposta

A resposta retorna uma lista de servicos. Para detectar coleta:

- **Sequoia**: `company.name` contem "Sequoia" (todos os servicos da Sequoia incluem coleta)
- **Via Brasil**: `company.name` contem "Via Brasil" (todos os servicos incluem coleta)
- **Loggi Coleta**: `name` contem "Coleta" E `company.name` contem "Loggi"

### Dados gravados no JSONB

Dois novos campos no `nearby_agencies`:

```json
{
  "fetched_at": "2026-04-10T...",
  "origin_cep": "22420970",
  "pickup_available": {
    "sequoia": true,
    "via brasil": true,
    "loggi": false
  },
  "carriers": { ... },
  "freight_simulation": {
    "destination_cep": "01310200",
    "destination_label": "São Paulo, SP",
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

Notas:
- `pickup_available` usa as mesmas chaves de `blocked_carriers` (ex: "loggi", nao "loggi_coleta") para facilitar o mapeamento no frontend
- `freight_simulation.services[].carrier` tambem usa as mesmas chaves de `blocked_carriers` para que o frontend saiba quais servicos dimmed
- Uma transportadora pode ter varios servicos (ex: Correios tem PAC e SEDEX)
- `has_pickup` indica se aquele servico especifico inclui coleta

### Mapeamento servico → carrier key (para blocked_carriers)

O campo `carrier` de cada servico no simulador deve usar a mesma chave que `blocked_carriers`:

| company.name na API | carrier key |
|---|---|
| Correios | correios |
| Jadlog | jadlog |
| Loggi | loggi |
| Azul Cargo Express | azul cargo |
| LATAM Cargo | latam cargo |
| Sequoia | sequoia |
| J&T Express | j&t express |
| Buslog | buslog |
| Via Brasil | via brasil |

Se `blocked_carriers` contem "loggi", TODOS os servicos com carrier "loggi" (Loggi Coleta, Loggi Ponto, Loggi Express) ficam dimmed no simulador.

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

### UI — Secao do Simulador

Aparece abaixo das secoes de Deposito e Coleta. Dados vem do `nearby_agencies.freight_simulation` (gravado pela `me-carrier-agencies`).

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

  Transportadoras desativadas aparecem com opacidade reduzida.

  [Botao: Atualizar simulacao]  (re-chama me-carrier-agencies)
```

A coluna "Coleta" indica quais servicos incluem coleta no endereco — reforça visualmente o que a secao de coleta ja explica.

### Copy explicativo

> **Simulador de Frete**
>
> Estimativa para um pacote padrao (500g, 15x15x15cm) enviado do seu endereco para Sao Paulo, SP.
>
> Use como referencia para comparar precos e prazos entre transportadoras. Os valores reais variam conforme o peso, dimensoes e destino de cada pedido.

## Arquivos Afetados

| Arquivo | Mudanca |
|---|---|
| `supabase/functions/me-carrier-agencies/index.ts` | Remover TNT do CARRIER_MAP. Adicionar chamada de cotacao (1 chamada extra ao ME). Gravar `pickup_available` e `freight_simulation` no JSONB. |
| `src/pages/seller/settings/ShippingSettings.tsx` | Separar secao em "Deposito" e "Coleta". Adicionar cards de coleta com copy. Remover TNT do CARRIERS. Mostrar status de disponibilidade. Adicionar secao de simulador com tabela. |
| `src/pages/seller/settings/ShippingSettings.module.css` | Estilos para cards de coleta, badges de disponibilidade, tabela do simulador. |

## O que NAO muda

- `me-pickup-points` — intocada
- `me-shipping-quote` — intocada
- Fluxo de toggles de transportadoras — mesmo comportamento
- Secao "Local de Coleta" (endereco do vendedor) — intocada
- Estrutura do campo existente `nearby_agencies.carriers` — permanece igual
- Fire-and-forget no save do endereco — continua chamando `me-carrier-agencies` (agora tambem traz cotacao e pickup)
