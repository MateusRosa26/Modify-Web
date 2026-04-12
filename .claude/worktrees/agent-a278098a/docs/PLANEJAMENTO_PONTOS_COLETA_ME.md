# Pontos de Coleta — Melhor Envio

## Contexto

Atualmente o Melhor Envio exibe pontos de coleta com base no endereço da empresa cadastrada na conta ME, e não no endereço individual de cada vendedor. O objetivo desta feature é exibir, dentro da plataforma Modify, os pontos de coleta mais próximos do endereço do seller para a transportadora do envio selecionado.

---

## API do Melhor Envio

### Endpoint

```
GET /api/v2/me/shipment/agencies
```

- **Produção:** `https://melhorenvio.com.br/api/v2/me/shipment/agencies`
- **Sandbox:** `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/agencies`

### Headers obrigatórios

```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer {token_oauth2}
User-Agent: Modify/1.0 (contato@modifybr.com.br)
```

### Query Parameters

| Parâmetro       | Tipo    | Descrição                                                     |
|-----------------|---------|---------------------------------------------------------------|
| `status`        | string  | Sempre `available`                                            |
| `country`       | string  | Sempre `BR`                                                   |
| `company`       | integer | ID da transportadora (ver tabela abaixo)                      |
| `state`         | string  | Sigla do estado do seller (ex: `SP`, `RJ`)                    |
| `city`          | string  | Cidade do seller (ex: `São Paulo`)                            |
| `latitude`      | float   | Latitude do endereço do seller (mais preciso)                 |
| `longitude`     | float   | Longitude do endereço do seller (mais preciso)                |
| `distanceSearch`| integer | Raio de busca em metros — padrão `100000` (100 km)            |
| `limit`         | integer | Máximo de resultados — padrão `100`                           |

> **Importante:** A API não aceita CEP diretamente. Usar `state` + `city` é suficiente para nosso caso, pois já temos esses dados no endereço do seller.

> Quando `latitude` + `longitude` são informados, os parâmetros `state` e `city` são ignorados.

### IDs das Transportadoras

| ID | Transportadora  |
|----|-----------------|
| 1  | Correios        |
| 2  | Jadlog          |
| 3  | Via Brasil      |
| 6  | Azul Cargo      |
| 9  | Loggi           |
| 16 | J&T Express     |

Lista completa sempre atualizada via: `GET /api/v2/me/shipment/companies`

### Exemplo de chamada (Jadlog em São Paulo)

```
GET /api/v2/me/shipment/agencies?status=available&country=BR&company=2&state=SP&city=São Paulo&limit=10
```

### Formato da resposta

```json
[
  {
    "id": 123,
    "name": "Agência Centro SP",
    "status": "available",
    "address": {
      "postal_code": "01310-100",
      "address": "Av. Paulista, 1234",
      "district": "Bela Vista",
      "latitude": -23.5630,
      "longitude": -46.6543,
      "city": {
        "name": "São Paulo",
        "state": {
          "initials": "SP"
        }
      }
    },
    "phone": {
      "phone": "11999999999"
    },
    "companies": [
      { "id": 2, "name": "Jadlog" }
    ]
  }
]
```

---

## Fluxo de implementação

```
1. Seller acessa o pedido com etiqueta comprada
2. Sistema lê order_shipments.me_service_name para identificar a transportadora
3. Mapeia me_service_name → company_id (ex: "PAC" → 1, "Jadlog .Package" → 2)
4. Lê o endereço do seller (seller_addresses: city, state)
5. Chama GET /api/v2/me/shipment/agencies com company + state + city
6. Exibe lista dos pontos mais próximos com nome, endereço e telefone
```

---

## Mapeamento de serviços → transportadora

| Serviço (me_service_name contém) | company_id |
|----------------------------------|------------|
| PAC, SEDEX, Carta, Correios      | 1          |
| Jadlog                           | 2          |
| Via Brasil                       | 3          |
| Azul                             | 6          |
| Loggi                            | 9          |
| J&T, JeT                         | 16         |

---

## Onde exibir

### Opção A — No OrderCard (após compra da etiqueta)
Botão **"Ver Pontos de Coleta"** aparece ao lado de "Baixar Etiqueta" quando `has_label_purchased === true`. Abre modal com a lista filtrada pela transportadora do envio.

**Vantagem:** Contextual ao pedido e à transportadora já selecionada.

### Opção B — No perfil/configurações do seller
Seção fixa "Pontos de Coleta" onde o seller filtra por transportadora e consulta independente de pedidos.

**Vantagem:** Útil para o seller conhecer pontos próximos antes de vender.

---

## Arquivos a criar/modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/me-pickup-points/index.ts` | Nova edge function — chama `/api/v2/me/shipment/agencies` com city/state/company do seller |
| `src/hooks/shipment/use-melhor-envio.ts` | Adicionar `getPickupPoints(orderId)` |
| `src/components/orders/OrderCard.tsx` | Botão + modal "Pontos de Coleta" (Opção A) |

---

## Status

- [ ] Edge function `me-pickup-points`
- [ ] Hook `getPickupPoints`
- [ ] UI no OrderCard
