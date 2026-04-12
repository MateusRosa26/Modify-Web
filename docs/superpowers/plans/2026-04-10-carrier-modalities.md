# Modalidades de Transportadora — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate the shipping settings page into deposit-at-agency vs pickup-from-seller sections with detailed copy, CEP-based pickup verification, freight simulator, and TNT removal.

**Architecture:** The existing `me-carrier-agencies` edge function gets one extra API call (`/api/v2/me/shipment/calculate`) that produces both pickup availability data and freight simulation data. Frontend reads from the same `nearby_agencies` JSONB column, now with `pickup_available` and `freight_simulation` fields alongside existing `carriers`.

**Tech Stack:** Supabase Edge Functions (Deno), React, React Query, CSS Modules.

**Spec:** `docs/superpowers/specs/2026-04-10-carrier-modalities-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `supabase/functions/me-carrier-agencies/index.ts` | Modify | Remove TNT. Add `/calculate` call. Write `pickup_available` + `freight_simulation` to JSONB. |
| `src/pages/seller/settings/ShippingSettings.tsx` | Modify | Remove TNT. Split agencies into deposit/pickup sections. Add pickup cards with copy. Add simulator table. Update interfaces. |
| `src/pages/seller/settings/ShippingSettings.module.css` | Modify | Add styles for pickup cards, availability badges, simulator table. |

---

### Task 1: Edge function — remove TNT, add /calculate call

**Files:**
- Modify: `supabase/functions/me-carrier-agencies/index.ts`

This task adds the `/api/v2/me/shipment/calculate` call to the edge function. From one API call we extract:
- `pickup_available`: which pickup carriers are available for this CEP
- `freight_simulation`: price/delivery estimates for all services

- [ ] **Step 1: Remove TNT from CARRIER_MAP**

In `me-carrier-agencies/index.ts`, delete the TNT entry (lines 75-80):

```typescript
  tnt: {
    companyId: null,
    label: "TNT",
    searchUrl: "https://www.tnt.com/express/pt_br/site/home.html",
    fallbackLabel: "Buscar ponto TNT",
  },
```

- [ ] **Step 2: Add interfaces for the new JSONB fields**

After the existing `NearbyAgenciesPayload` interface (line 111), add:

```typescript
interface FreightService {
  carrier: string;
  carrier_label: string;
  service_name: string;
  price: number;
  delivery_days: { min: number; max: number };
  has_pickup: boolean;
}

interface FreightSimulation {
  destination_cep: string;
  destination_label: string;
  package_description: string;
  services: FreightService[];
}
```

Update `NearbyAgenciesPayload` to:

```typescript
interface NearbyAgenciesPayload {
  fetched_at: string;
  origin_cep: string;
  carriers: Record<string, CarrierData>;
  pickup_available: Record<string, boolean>;
  freight_simulation: FreightSimulation;
}
```

- [ ] **Step 3: Add the /calculate call and data extraction**

After the agencies `Promise.all` block (after line 284 where `carriersRecord` is built) and BEFORE the payload construction (line 286), add:

```typescript
    // 6. Cotacao generica — pickup verification + freight simulation
    const DESTINATION_CEP = "01310200"; // Modify, Sao Paulo
    const pickupAvailable: Record<string, boolean> = {
      sequoia: false,
      "via brasil": false,
      loggi: false,
    };
    const freightSimulation: FreightSimulation = {
      destination_cep: DESTINATION_CEP,
      destination_label: "São Paulo, SP",
      package_description: "Pacote de 500g (15x15x15cm)",
      services: [],
    };

    // Mapeamento company.name (ME API) -> carrier key (blocked_carriers)
    const COMPANY_TO_KEY: Record<string, string> = {
      "correios": "correios",
      "jadlog": "jadlog",
      "loggi": "loggi",
      "azul cargo express": "azul cargo",
      "latam cargo": "latam cargo",
      "sequoia": "sequoia",
      "j&t express": "j&t express",
      "buslog": "buslog",
      "via brasil": "via brasil",
    };

    if (accessToken) {
      try {
        const calcRes = await fetch(
          `${baseUrl}/api/v2/me/shipment/calculate`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
              Accept: "application/json",
              "User-Agent": "Modify-Web/1.0 (contato@modifybr.com.br)",
            },
            body: JSON.stringify({
              from: { postal_code: postalCode },
              to: { postal_code: DESTINATION_CEP },
              products: [
                {
                  id: "simulator",
                  width: 15,
                  height: 15,
                  length: 15,
                  weight: 0.5,
                  insurance_value: 50,
                  quantity: 1,
                },
              ],
            }),
          },
        );

        if (calcRes.ok) {
          const calcData = await calcRes.json();
          const services = Array.isArray(calcData) ? calcData : (calcData?.data ?? []);

          for (const svc of services) {
            if (svc.error) continue;

            const companyName = (svc.company?.name ?? "").toLowerCase();
            const serviceName = String(svc.name ?? "");
            const carrierKey = Object.entries(COMPANY_TO_KEY).find(
              ([prefix]) => companyName.includes(prefix),
            )?.[1] ?? "";

            if (!carrierKey) continue;

            // Detectar pickup
            const isPickup =
              carrierKey === "sequoia" ||
              carrierKey === "via brasil" ||
              (carrierKey === "loggi" && serviceName.toLowerCase().includes("coleta"));

            if (isPickup && carrierKey in pickupAvailable) {
              pickupAvailable[carrierKey] = true;
            }

            // Extrair preco e prazo
            const price = parseFloat(svc.custom_price ?? svc.price ?? "0");
            const minDays = svc.delivery_range?.min ?? svc.delivery_time ?? 0;
            const maxDays = svc.delivery_range?.max ?? svc.delivery_time ?? 0;

            if (price > 0) {
              freightSimulation.services.push({
                carrier: carrierKey,
                carrier_label: svc.company?.name ?? carrierKey,
                service_name: serviceName,
                price,
                delivery_days: { min: minDays, max: maxDays },
                has_pickup: isPickup,
              });
            }
          }

          // Ordenar por preco
          freightSimulation.services.sort((a, b) => a.price - b.price);

          console.log(
            `[me-carrier-agencies] Cotacao: ${freightSimulation.services.length} servicos, pickup: ${JSON.stringify(pickupAvailable)}`,
          );
        } else {
          console.warn(`[me-carrier-agencies] /calculate HTTP ${calcRes.status}`);
        }
      } catch (err) {
        console.warn("[me-carrier-agencies] Erro na cotacao:", err);
      }
    }
```

- [ ] **Step 4: Update the payload to include new fields**

Replace the payload construction (around line 286) with:

```typescript
    const payload: NearbyAgenciesPayload = {
      fetched_at: new Date().toISOString(),
      origin_cep: postalCode,
      carriers: carriersRecord,
      pickup_available: pickupAvailable,
      freight_simulation: freightSimulation,
    };
```

- [ ] **Step 5: Deploy via Supabase dashboard**

Copy full file content to Supabase dashboard and deploy.

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/me-carrier-agencies/index.ts
git commit -m "feat(shipping): add pickup verification and freight simulation to me-carrier-agencies"
```

---

### Task 2: Frontend — remove TNT, update interfaces, split deposit/pickup sections

**Files:**
- Modify: `src/pages/seller/settings/ShippingSettings.tsx`

- [ ] **Step 1: Remove TNT from CARRIERS array**

Delete the TNT entry from the CARRIERS constant:

```typescript
  { label: 'TNT', value: 'tnt' },
```

- [ ] **Step 2: Add carrier classification and new interfaces**

After the CARRIERS constant, add the carrier classification:

```typescript
// Transportadoras que exigem deposito em agencia
const DEPOSIT_CARRIERS = ['correios', 'jadlog', 'loggi', 'azul cargo', 'latam cargo', 'j&t express', 'buslog'] as const;

// Transportadoras que oferecem coleta no endereco
const PICKUP_CARRIERS = ['sequoia', 'via brasil', 'loggi'] as const;

// Labels customizados para a secao de coleta (override do CARRIERS.label)
const PICKUP_LABELS: Record<string, string> = {
  loggi: 'Loggi Coleta',
};

// Copy descritivo por transportadora (deposito)
const DEPOSIT_DESCRIPTIONS: Record<string, string> = {
  correios: 'Leve o pacote até qualquer agência dos Correios',
  jadlog: 'Leve o pacote até a filial da Jadlog mais próxima',
  loggi: 'Leve o pacote até um ponto Loggi ou Pegaki',
  'azul cargo': 'Leve o pacote aberto (sem lacrar) até a unidade da Azul Cargo para inspeção de segurança',
  'latam cargo': 'Leve o pacote até o terminal de carga da LATAM no aeroporto',
  'j&t express': 'Leve o pacote até uma unidade J&T ou ponto parceiro Pegaki',
  buslog: 'Leve o pacote até a unidade Buslog designada',
};

// Copy detalhado por transportadora (coleta)
const PICKUP_COPY: Record<string, { title: string; bullets: string[] }> = {
  sequoia: {
    title: 'Coleta automática e gratuita',
    bullets: [
      'Ao imprimir a etiqueta pelo Melhor Envio, a coleta é agendada automaticamente',
      'Etiqueta impressa antes das 11h: coleta no mesmo dia, até as 20h',
      'Etiqueta impressa após as 11h: coleta no próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
      'Requer CNPJ e Nota Fiscal (não aceita declaração de conteúdo)',
    ],
  },
  'via brasil': {
    title: 'Coleta automática e gratuita',
    bullets: [
      'Ao imprimir a etiqueta pelo Melhor Envio, a coleta é agendada automaticamente para o próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
      'Se as 3 tentativas falharem, a etiqueta é cancelada',
    ],
  },
  loggi: {
    title: 'Coleta automática e gratuita (Loggi Coleta)',
    bullets: [
      'Ao imprimir a etiqueta com o serviço Loggi Coleta, a coleta é agendada automaticamente',
      'Etiqueta impressa antes das 11h: coleta entre 13h e 18h do mesmo dia',
      'Etiqueta impressa após as 11h: coleta no próximo dia útil',
      'São feitas até 3 tentativas de coleta em dias úteis consecutivos',
      'Tenha o pacote pronto e identificado com a etiqueta antes do horário de coleta',
    ],
  },
};
```

Update the `NearbyAgencies` interface:

```typescript
interface FreightService {
  carrier: string;
  carrier_label: string;
  service_name: string;
  price: number;
  delivery_days: { min: number; max: number };
  has_pickup: boolean;
}

interface FreightSimulation {
  destination_cep: string;
  destination_label: string;
  package_description: string;
  services: FreightService[];
}

interface NearbyAgencies {
  fetched_at: string;
  origin_cep: string;
  carriers: Record<string, CarrierData>;
  pickup_available?: Record<string, boolean>;
  freight_simulation?: FreightSimulation;
}
```

- [ ] **Step 3: Fix blocked_carriers to filter out stale TNT entries**

The `blocked` set is initialized from `sellerProfile.blocked_carriers` which may contain "tnt" from before removal. This corrupts `enabledCount` and the last-enabled guard. Fix the useEffect and the enabledCount calculation:

Find:
```typescript
  useEffect(() => {
    if (sellerProfile?.blocked_carriers) {
      setBlocked(new Set(sellerProfile.blocked_carriers));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.length - blocked.size;
```

Replace with:
```typescript
  useEffect(() => {
    if (sellerProfile?.blocked_carriers) {
      const validKeys = new Set(CARRIERS.map(c => c.value));
      setBlocked(new Set(sellerProfile.blocked_carriers.filter(k => validKeys.has(k))));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.filter(c => !blocked.has(c.value)).length;
```

- [ ] **Step 4: Add FiPackage and FiHome icons to imports**

Update the react-icons import:

```typescript
import {
  FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck,
  FiMapPin, FiEdit2, FiChevronDown, FiChevronUp,
  FiExternalLink, FiNavigation, FiRefreshCw,
  FiPackage, FiHome,
} from 'react-icons/fi';
```

- [ ] **Step 5: Replace the agencies section JSX — deposit carriers only**

Replace the entire `{/* Pontos de Deposito por Transportadora */}` block. The deposit section now filters to only DEPOSIT_CARRIERS and adds a descriptive line per carrier:

```tsx
      {/* Pontos de Depósito */}
      {personalData?.address && nearbyAgencies?.carriers && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiPackage className={s['pickup-icon']} />
              <h2>Depósito em Agência</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Transportadoras onde você leva o pacote até um ponto de entrega
              </span>
              {nearbyAgencies && (
                <button
                  className={s['pickup-edit-btn']}
                  onClick={fetchAgenciesOnDemand}
                  disabled={isFetchingAgencies}
                  title="Atualizar dados de transportadoras"
                >
                  <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
                  Atualizar
                </button>
              )}
            </div>
          </div>

          <div className={s['agencies-list']}>
            {DEPOSIT_CARRIERS.map((carrierKey) => {
              const carrier = CARRIERS.find(c => c.value === carrierKey);
              const data = nearbyAgencies.carriers[carrierKey];
              if (!carrier || !data) return null;
              const isExpanded = expandedCarrier === carrierKey;
              const isEnabled = !blocked.has(carrierKey);
              const description = DEPOSIT_DESCRIPTIONS[carrierKey];
              return (
                <div
                  key={carrierKey}
                  className={`${s['agency-carrier']}${!isEnabled ? ` ${s['agency-carrier--disabled']}` : ''}`}
                >
                  <button
                    className={s['agency-carrier-header']}
                    onClick={() => setExpandedCarrier(isExpanded ? null : carrierKey)}
                    type="button"
                  >
                    <div className={s['agency-carrier-info']}>
                      <span className={s['agency-carrier-name']}>{carrier.label}</span>
                      <span className={s['agency-carrier-count']}>
                        {data.agencies.length > 0
                          ? `${data.agencies.length} ponto${data.agencies.length > 1 ? 's' : ''} encontrado${data.agencies.length > 1 ? 's' : ''}`
                          : 'Buscar pontos manualmente'}
                      </span>
                    </div>
                    {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                  </button>

                  {isExpanded && (
                    <div className={s['agency-carrier-body']}>
                      {description && (
                        <p className={s['agency-description']}>{description}</p>
                      )}

                      {data.agencies.length > 0 ? (
                        <ul className={s['agency-items']}>
                          {data.agencies.map((agency, idx) => (
                            <li key={idx} className={s['agency-item']}>
                              <span className={s['agency-name']}>{agency.name}</span>
                              <span className={s['agency-addr']}>
                                {agency.address}
                                {agency.city && ` \u2014 ${agency.city}`}
                                {agency.state && `/${agency.state}`}
                                {agency.postal_code && ` \u2022 CEP ${formatCep(agency.postal_code)}`}
                              </span>
                              {agency.phone && !/^0+$/.test(agency.phone) && (
                                <span className={s['agency-phone']}>{agency.phone}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className={s['agency-no-results']}>
                          Pontos de depósito não disponíveis automaticamente. Use os links abaixo para encontrar o ponto mais próximo.
                        </p>
                      )}

                      {carrierKey === 'loggi' && nearbyAgencies.pickup_available?.loggi && (
                        <p className={s['agency-pickup-note']}>
                          <FiHome /> A Loggi também oferece coleta no seu endereço — veja a seção abaixo.
                        </p>
                      )}

                      <div className={s['agency-links']}>
                        <a href={data.maps_search_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                          <FiMapPin /> Ver no Google Maps
                        </a>
                        <a href={data.fallback_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                          <FiExternalLink /> {data.fallback_label}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
```

- [ ] **Step 6: Add the pickup section JSX**

After the deposit section closing tag, add:

```tsx
      {/* Coleta no Endereço */}
      {personalData?.address && nearbyAgencies?.carriers && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiHome className={s['pickup-icon']} />
              <h2>Coleta no Endereço</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Essas transportadoras buscam o pacote no seu endereço automaticamente após a impressão da etiqueta
              </span>
            </div>
          </div>

          <div className={s['pickup-carriers-list']}>
            {PICKUP_CARRIERS.map((carrierKey) => {
              const carrier = CARRIERS.find(c => c.value === carrierKey);
              if (!carrier) return null;
              const isEnabled = !blocked.has(carrierKey);
              const copy = PICKUP_COPY[carrierKey];
              const isAvailable = nearbyAgencies.pickup_available?.[carrierKey] ?? false;

              return (
                <div
                  key={carrierKey}
                  className={`${s['pickup-carrier-card']}${!isEnabled ? ` ${s['agency-carrier--disabled']}` : ''}`}
                >
                  <div className={s['pickup-carrier-header']}>
                    <span className={s['agency-carrier-name']}>{PICKUP_LABELS[carrierKey] ?? carrier.label}</span>
                    <span className={isAvailable ? s['pickup-badge--available'] : s['pickup-badge--unavailable']}>
                      {isAvailable ? 'Disponível no seu CEP' : 'Indisponível no seu CEP'}
                    </span>
                  </div>
                  {copy && (
                    <div className={s['pickup-carrier-body']}>
                      <p className={s['pickup-carrier-title']}>{copy.title}</p>
                      <ul className={s['pickup-carrier-bullets']}>
                        {copy.bullets.map((bullet, idx) => (
                          <li key={idx}>{bullet}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
```

- [ ] **Step 7: Add the simulator section JSX**

After the pickup section, add:

```tsx
      {/* Simulador de Frete */}
      {personalData?.address && nearbyAgencies?.freight_simulation?.services && nearbyAgencies.freight_simulation.services.length > 0 && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiTruck className={s['pickup-icon']} />
              <h2>Simulador de Frete</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <button
                className={s['pickup-edit-btn']}
                onClick={fetchAgenciesOnDemand}
                disabled={isFetchingAgencies}
                title="Atualizar simulação"
              >
                <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
                Atualizar
              </button>
            </div>
          </div>

          <div className={s['simulator-body']}>
            <p className={s['simulator-description']}>
              Estimativa para um pacote padrão (500g, 15x15x15cm) enviado do seu endereço para São Paulo, SP.
              Use como referência para comparar preços e prazos entre transportadoras. Os valores reais variam conforme o peso, dimensões e destino de cada pedido.
            </p>

            <div className={s['simulator-table-wrapper']}>
              <table className={s['simulator-table']}>
                <thead>
                  <tr>
                    <th>Transportadora</th>
                    <th>Serviço</th>
                    <th>Preço</th>
                    <th>Prazo</th>
                    <th>Coleta</th>
                  </tr>
                </thead>
                <tbody>
                  {nearbyAgencies.freight_simulation.services.map((svc, idx) => {
                    const isEnabled = !blocked.has(svc.carrier);
                    return (
                      <tr key={idx} className={!isEnabled ? s['simulator-row--disabled'] : ''}>
                        <td>{svc.carrier_label}</td>
                        <td>{svc.service_name}</td>
                        <td>R$ {svc.price.toFixed(2).replace('.', ',')}</td>
                        <td>
                          {svc.delivery_days.min === svc.delivery_days.max
                            ? `${svc.delivery_days.min} dias`
                            : `${svc.delivery_days.min}-${svc.delivery_days.max} dias`}
                        </td>
                        <td>{svc.has_pickup ? 'Sim' : ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
```

- [ ] **Step 8: Move the loading spinner above the new sections**

The loading spinner and refresh button were part of the old unified agencies section. The loading spinner should now appear above both deposit and pickup sections. Replace the old loading block:

Find:
```tsx
          {(isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
            <div className={s['agencies-loading']}>
              <div className="loading-spinner" />
              <span>Buscando pontos de depósito...</span>
            </div>
          )}
```

Move it to just before the deposit section (but after the pickup-card and message blocks):

```tsx
      {/* Loading agencias */}
      {personalData?.address && (isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-loading']}>
            <div className="loading-spinner" />
            <span>Buscando informações de transportadoras...</span>
          </div>
        </div>
      )}
```

- [ ] **Step 9: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors.

- [ ] **Step 10: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.tsx
git commit -m "feat(shipping): split into deposit/pickup sections with copy and simulator"
```

---

### Task 3: CSS — pickup cards, availability badges, simulator table

**Files:**
- Modify: `src/pages/seller/settings/ShippingSettings.module.css`

- [ ] **Step 1: Add pickup carrier card styles**

After the `.agency-link svg` rule (around line 577), add:

```css
/* =============================================
   COLETA NO ENDERECO
   ============================================= */

.pickup-carriers-list {
  display: flex;
  flex-direction: column;
}

.pickup-carrier-card {
  border-bottom: 1px solid #f3f4f6;
  padding: 20px 28px;
}

.pickup-carrier-card:last-child {
  border-bottom: none;
}

.pickup-carrier-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.pickup-badge--available {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  color: #065f46;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 4px 10px;
  border-radius: 6px;
}

.pickup-badge--unavailable {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  color: #991b1b;
  background: #fef2f2;
  border: 1px solid #fecaca;
  padding: 4px 10px;
  border-radius: 6px;
}

.pickup-carrier-body {
  padding: 0;
}

.pickup-carrier-title {
  margin: 0 0 8px;
  font-size: 0.875rem;
  font-weight: 600;
  color: #1a202c;
}

.pickup-carrier-bullets {
  margin: 0;
  padding: 0 0 0 20px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pickup-carrier-bullets li {
  font-size: 0.8125rem;
  color: #4a5568;
  line-height: 1.55;
}

/* Nota de coleta dentro do accordion de deposito (ex: Loggi) */
.agency-pickup-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 12px 0 0;
  padding: 10px 14px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 10px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #065f46;
}

.agency-pickup-note svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

/* Descricao dentro do accordion de deposito */
.agency-description {
  margin: 0 0 12px;
  font-size: 0.8125rem;
  color: #6b7280;
  line-height: 1.5;
}
```

- [ ] **Step 2: Add simulator table styles**

After the pickup styles, add:

```css
/* =============================================
   SIMULADOR DE FRETE
   ============================================= */

.simulator-body {
  padding: 20px 28px;
}

.simulator-description {
  margin: 0 0 16px;
  font-size: 0.8125rem;
  color: #6b7280;
  line-height: 1.55;
}

.simulator-table-wrapper {
  overflow-x: auto;
  border-radius: 12px;
  border: 1px solid #f3f4f6;
}

.simulator-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.simulator-table th {
  text-align: left;
  padding: 10px 14px;
  font-weight: 600;
  color: #4a5568;
  background: #f9fafb;
  border-bottom: 2px solid #f3f4f6;
  white-space: nowrap;
}

.simulator-table td {
  padding: 10px 14px;
  color: #1a202c;
  border-bottom: 1px solid #f3f4f6;
}

.simulator-table tbody tr:last-child td {
  border-bottom: none;
}

.simulator-table tbody tr:hover {
  background: #fafbfc;
}

.simulator-row--disabled {
  opacity: 0.45;
}

.simulator-row--disabled td {
  text-decoration: line-through;
  color: #9ca3af;
}
```

- [ ] **Step 3: Add responsive styles for new sections**

In the `@media (max-width: 768px)` block, add:

```css
  .pickup-carrier-card {
    padding: 16px 20px;
  }

  .pickup-carrier-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .simulator-body {
    padding: 16px 20px;
  }

  .simulator-table {
    font-size: 0.75rem;
  }

  .simulator-table th,
  .simulator-table td {
    padding: 8px 10px;
  }
```

In the `@media (max-width: 480px)` block, add:

```css
  .pickup-carrier-card {
    padding: 14px 16px;
  }

  .simulator-body {
    padding: 14px 16px;
  }
```

- [ ] **Step 4: Verify build**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.module.css
git commit -m "feat(shipping): add styles for pickup cards, badges, and simulator table"
```

---

### Task 4: Remove TNT from carrier toggles and edge function CARRIER_MAP in me-pickup-points

**Files:**
- Check: `supabase/functions/me-pickup-points/index.ts`

- [ ] **Step 1: Verify TNT in me-pickup-points**

Check if TNT is referenced in `me-pickup-points/index.ts`. If it is, leave it — that function maps TNT for existing historical orders that may have used it. We do NOT modify `me-pickup-points`.

- [ ] **Step 2: Verify CARRIERS.length references**

The toggle section uses `CARRIERS.length` for counting and the last-enabled guard. After removing TNT, CARRIERS has 9 items. Verify the counter shows `X/9 ativas` correctly.

Run: `npx tsc --noEmit --pretty`

- [ ] **Step 3: Commit (if any changes)**

```bash
git add -A
git commit -m "chore(shipping): verify TNT removal has no side effects"
```

---

### Task 5: Deploy and integration test

- [ ] **Step 1: Deploy edge function**

Deploy `me-carrier-agencies` via Supabase dashboard.

- [ ] **Step 2: Trigger data refresh**

As a seller, go to Dados Pessoais and save the address (or click "Atualizar" on the shipping settings page). This triggers the edge function which now also fetches simulation data.

- [ ] **Step 3: Verify deposit section**

1. Correios, Jadlog, Loggi, Azul, LATAM, J&T, Buslog appear with accordion
2. Each shows descriptive text when expanded
3. Agencies display correctly (no [object Object])
4. Loggi shows pickup note if coleta is available

- [ ] **Step 4: Verify pickup section**

1. Sequoia, Via Brasil, Loggi appear as cards
2. Each shows availability badge (green "Disponível" or red "Indisponível")
3. Copy with bullets is complete and readable
4. Disabled carriers show with opacity

- [ ] **Step 5: Verify simulator**

1. Table shows services sorted by price
2. Each row has carrier, service name, price, delivery days, coleta indicator
3. Disabled carriers appear dimmed/struck through
4. "Atualizar" button works

- [ ] **Step 6: Verify TNT removal**

1. TNT does not appear in carrier toggles
2. TNT does not appear in deposit/pickup sections
3. Counter shows X/9 (not X/10)

- [ ] **Step 7: Verify no regressions**

1. Toggle on/off works, save works
2. Local de Coleta section unchanged
3. Page loads without errors in console
