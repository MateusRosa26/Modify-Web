# Layout Consolidado da Página de Frete

**Data:** 2026-04-11
**Status:** Aprovado
**Branch:** revisaoux11

## Objetivo

Reorganizar a página de Configurações de Frete de 5 seções separadas para 3 seções consolidadas. O vendedor deve conseguir comparar preços, ativar/desativar transportadoras, e ver pontos de entrega com menos scroll e sem informação fragmentada.

## Estrutura: 3 Seções

### Seção 1 — Seu Endereço

Sem mudanças. Card compacto com endereço do vendedor + botão "Editar" que leva a PersonalDataSettings.

### Seção 2 — Transportadoras (simulador + toggles integrados)

Uma tabela única que combina o simulador de frete com os toggles de ativar/desativar. O vendedor vê preço, prazo e coleta de cada serviço e decide quais transportadoras manter ativas no mesmo lugar.

**Header:**
- Título "Transportadoras"
- Contador "X habilitadas"
- Botão "Atualizar" (re-fetch dados)
- Botão "Salvar Preferências"

**Copy introdutório:**
"Compare preços e prazos para decidir quais transportadoras ativar. Estimativa para um pacote padrão (500g, 15x15x15cm) enviado para São Paulo, SP. Valores reais variam conforme peso, dimensões e destino."

**Colunas da tabela:**
| Transportadora | Serviço | Preço | Prazo | Coleta | Ativa |

**Regras da coluna "Ativa" (toggle):**
- O toggle funciona por TRANSPORTADORA, não por serviço
- Se uma transportadora tem múltiplos serviços (ex: Correios PAC + SEDEX), o toggle aparece apenas na primeira linha daquela transportadora
- Desabilitar uma transportadora dimm todas as linhas daquele carrier
- Manter a regra de mínimo 1 transportadora ativa (último toggle locked)
- A coluna "Coleta" mostra "Sim" para serviços com coleta no endereço

**Carriers sem dados de simulação:**
Nem todas as transportadoras aparecem na resposta do /calculate (depende da rota CEP origem → destino). Carriers que estão em CARRIERS mas não têm serviços em `freight_simulation.services` aparecem na tabela com uma linha extra no final, com traços nas colunas de preço/prazo e o toggle normalmente:
```
| Azul Cargo  | —    | —    | —       |     | [ON] |
| J&T Express | —    | —    | —       |     | [ON] |
```
Isso garante que todos os 9 carriers SEMPRE têm toggle visível na tabela.

**Fallback total (sem nenhum dado de simulação):**
Se `freight_simulation` é null/vazio (primeiro load antes do fetch), mostra o grid de toggles atual (2 colunas com toggle por transportadora) sem a tabela de preços.

**Alerta de bloqueio:**
O banner de alerta atual ("Bloquear muitas transportadoras...") vira uma nota sutil abaixo da tabela, em vez de um card separado acima.

### Seção 3 — Pontos de Entrega (depósito + coleta unificados)

Accordion por transportadora, unificando as antigas seções "Depósito em Agência" e "Coleta no Endereço".

**Header do accordion por carrier:**
- Nome da transportadora
- Badge: "Depósito em agência" | "Coleta disponível" | "Depósito + Coleta" (para Loggi quando coleta disponível)
- Quantidade de pontos encontrados (quando tem agências)
- Badge de disponibilidade "Indisponível no seu CEP" (quando coleta indisponível)
- Transportadoras desabilitadas aparecem com opacidade reduzida

**Dentro do accordion expandido:**

**Se tem agências (depósito):**
- Linha descritiva (ex: "Leve o pacote até qualquer agência dos Correios")
- Lista de até 3 agências com nome, endereço, cidade/UF, CEP, telefone
- Links: Ver no Google Maps + site da transportadora

**Se tem coleta:**
- Copy resumido (1-2 linhas) visível por default
- "Ver detalhes completos" expandível com os bullets completos

**Se tem ambos (Loggi):**
- Bloco de depósito (agências) primeiro
- Bloco de coleta abaixo, com badge de disponibilidade

**Copy de coleta resumido (default):**
- Sequoia: "Coleta automática e gratuita. Etiqueta antes das 11h = coleta no mesmo dia. 3 tentativas. Requer CNPJ e NF."
- Via Brasil: "Coleta automática e gratuita. Agendada pro próximo dia útil. 3 tentativas."
- Loggi Coleta: "Coleta automática e gratuita. Etiqueta antes das 11h = coleta 13h-18h. 3 tentativas."

**Copy de coleta detalhado (expandível):**
Os mesmos bullets já implementados (horários, tentativas, requisitos).

### Ordem das transportadoras na Seção 3

Todas as 9 transportadoras aparecem em uma única lista accordion:
1. Transportadoras com agências primeiro (correios, jadlog, loggi, azul cargo, latam cargo, j&t express, buslog)
2. Transportadoras só com coleta depois (sequoia, via brasil)

## O que é removido

- Seção separada "Depósito em Agência" → unificada em "Pontos de Entrega"
- Seção separada "Coleta no Endereço" → unificada em "Pontos de Entrega"
- Seção separada "Simulador de Frete" → integrada na tabela de Transportadoras
- Banner de alerta separado → nota sutil abaixo da tabela
- Grid de toggles 2 colunas → toggles na tabela (com fallback pro grid quando sem dados de simulação)

## O que NÃO muda

- Backend / edge function / JSONB — nenhuma mudança
- Fire-and-forget no save do endereço — intocado
- Dados de agencies, pickup_available, freight_simulation — mesma estrutura
- Lógica de auto-fetch, stale CEP, autoFetchAttemptedRef — intocada
- me-pickup-points e me-shipping-quote — intocadas

## Arquivos Afetados

| Arquivo | Mudança |
|---|---|
| `src/pages/seller/settings/ShippingSettings.tsx` | Reescrever JSX: tabela integrada com toggles, seção unificada de pontos de entrega |
| `src/pages/seller/settings/ShippingSettings.module.css` | Novos estilos para tabela integrada, accordion unificado, copy compacto com expandível |
