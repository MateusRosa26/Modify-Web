# Layout Consolidation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidate the shipping settings page from 5 sections to 3: Seu Endereço, Transportadoras (simulator + toggles integrated), Pontos de Entrega (deposit + pickup unified).

**Architecture:** Pure frontend refactor. No backend changes. Same hooks, state, data fetching logic. Only the JSX layout and CSS change. The `nearby_agencies` JSONB structure remains identical.

**Tech Stack:** React, CSS Modules, existing hooks (useSellerProfile, useSellerPersonalData, useQuery).

**Spec:** `docs/superpowers/specs/2026-04-11-layout-consolidation-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/pages/seller/settings/ShippingSettings.tsx` | Rewrite JSX | Integrated table with toggles, unified Pontos de Entrega |
| `src/pages/seller/settings/ShippingSettings.module.css` | Add/modify styles | Integrated table styles, collapsible copy, cleanup old styles |

---

### Task 1: Rewrite ShippingSettings.tsx — integrated table + unified pontos de entrega

**Files:**
- Modify: `src/pages/seller/settings/ShippingSettings.tsx`

This task rewrites the JSX from line 247 (start of `return`) to end of component. All hooks, state, constants, interfaces, and logic above line 247 stay UNCHANGED.

- [ ] **Step 1: Add helper to group simulation services by carrier**

After the `handleSave` function (line 234) and before the loading guard (line 236), add:

```typescript
  // Agrupar servicos da simulacao por carrier + adicionar carriers sem dados
  const buildTableRows = () => {
    const services = nearbyAgencies?.freight_simulation?.services ?? [];
    const carriersWithServices = new Set(services.map(s => s.carrier));

    // Servicos agrupados por carrier (mantém ordem por preço que já vem da API)
    const rows: Array<FreightService & { isFirstOfGroup: boolean; groupSize: number }> = [];
    let currentCarrier = '';
    let groupStart = 0;

    services.forEach((svc, idx) => {
      if (svc.carrier !== currentCarrier) {
        // Anotar tamanho do grupo anterior
        if (rows.length > 0 && groupStart < rows.length) {
          rows[groupStart].groupSize = rows.length - groupStart;
        }
        currentCarrier = svc.carrier;
        groupStart = rows.length;
        rows.push({ ...svc, isFirstOfGroup: true, groupSize: 1 });
      } else {
        rows.push({ ...svc, isFirstOfGroup: false, groupSize: 0 });
      }
    });
    // Finalizar último grupo
    if (rows.length > 0 && groupStart < rows.length) {
      rows[groupStart].groupSize = rows.length - groupStart;
    }

    // Carriers sem dados de simulação — adicionar linhas placeholder
    const missingCarriers = CARRIERS.filter(c => !carriersWithServices.has(c.value));

    return { rows, missingCarriers };
  };

  // Determinar badge para cada carrier na seção Pontos de Entrega
  const getCarrierBadge = (carrierKey: string): { text: string; type: 'deposit' | 'pickup' | 'both' | 'unavailable' } => {
    const hasAgencies = (nearbyAgencies?.carriers[carrierKey]?.agencies?.length ?? 0) > 0;
    const isPickupCarrier = (PICKUP_CARRIERS as readonly string[]).includes(carrierKey);
    const pickupAvailable = nearbyAgencies?.pickup_available?.[carrierKey] ?? false;

    if (hasAgencies && isPickupCarrier && pickupAvailable) {
      return { text: 'Depósito + Coleta', type: 'both' };
    }
    if (isPickupCarrier && pickupAvailable) {
      return { text: 'Coleta disponível', type: 'pickup' };
    }
    if (isPickupCarrier && !pickupAvailable) {
      return { text: 'Coleta indisponível no seu CEP', type: 'unavailable' };
    }
    return { text: 'Depósito em agência', type: 'deposit' };
  };

  // Coleta copy resumido
  const getPickupSummary = (carrierKey: string): string => {
    switch (carrierKey) {
      case 'sequoia':
        return 'Coleta automática e gratuita. Etiqueta antes das 11h = coleta no mesmo dia. 3 tentativas. Requer CNPJ e NF.';
      case 'via brasil':
        return 'Coleta automática e gratuita. Agendada pro próximo dia útil. 3 tentativas.';
      case 'loggi':
        return 'Coleta automática e gratuita. Etiqueta antes das 11h = coleta 13h-18h. 3 tentativas.';
      default:
        return '';
    }
  };

  // Estado para expandir detalhes de coleta
  const [expandedPickupDetails, setExpandedPickupDetails] = useState<string | null>(null);
```

- [ ] **Step 2: Add FiInfo icon to imports**

Update imports to add `FiInfo`:

```typescript
import {
  FiArrowLeft, FiAlertTriangle, FiTruck, FiCheck,
  FiMapPin, FiEdit2, FiChevronDown, FiChevronUp,
  FiExternalLink, FiRefreshCw,
  FiPackage, FiHome, FiInfo,
} from 'react-icons/fi';
```

- [ ] **Step 3: Rewrite the return JSX**

Replace EVERYTHING from `return (` (line 247) to the end of the component with:

```tsx
  const { rows: tableRows, missingCarriers } = nearbyAgencies?.freight_simulation
    ? buildTableRows()
    : { rows: [], missingCarriers: [...CARRIERS] };

  // Ordem dos carriers na secao de pontos de entrega: deposito primeiro, depois coleta-only
  const ALL_CARRIERS_ORDERED = [...DEPOSIT_CARRIERS, ...PICKUP_CARRIERS.filter(k => !(DEPOSIT_CARRIERS as readonly string[]).includes(k))] as string[];

  return (
    <div className={s['shipping-page']}>
      {/* Header */}
      <div className={s['shipping-header']}>
        <button className="btn-back" onClick={() => navigate('/vendedor')}>
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Configurações de Frete</h1>
            <p className={s['shipping-header-subtitle']}>
              Gerencie as transportadoras aceitas para envio dos seus pedidos
            </p>
          </div>
        </div>
        <div className={s['shipping-stats']}>
          <span className={s['shipping-stat']}>
            <FiTruck /> {enabledCount}/{CARRIERS.length} ativas
          </span>
        </div>
      </div>

      {/* Seu Endereço */}
      <div className={s['pickup-card']}>
        <div className={s['pickup-card-header']}>
          <div className={s['pickup-title-group']}>
            <FiMapPin className={s['pickup-icon']} />
            <h2>Seu Endereço</h2>
          </div>
          <button
            className={s['pickup-edit-btn']}
            onClick={() => navigate('/vendedor/configuracoes/dados-pessoais')}
            title="Editar endereço"
          >
            <FiEdit2 /> Editar
          </button>
        </div>
        <div className={s['pickup-body']}>
          {isLoadingAddress ? (
            <p className={s['pickup-loading']}>Carregando endereço...</p>
          ) : personalData?.address ? (
            <>
              <p className={s['pickup-address']}>
                {personalData.address.street_address}
                {personalData.address.address_line_2 && `, ${personalData.address.address_line_2}`}
              </p>
              <p className={s['pickup-city']}>
                {personalData.address.city}
                {personalData.address.state && ` — ${personalData.address.state}`}
                {personalData.address.postal_code && ` • CEP ${personalData.address.postal_code.replace(/^(\d{5})(\d{3})$/, '$1-$2')}`}
              </p>
            </>
          ) : (
            <div className={s['pickup-empty']}>
              <p>Nenhum endereço cadastrado.</p>
              <button
                className={s['pickup-add-btn']}
                onClick={() => navigate('/vendedor/configuracoes/dados-pessoais')}
              >
                Cadastrar endereço
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mensagem de feedback */}
      {message && (
        <div className={`${s['shipping-msg']} ${s[`shipping-msg--${message.type}`]}`}>
          {message.type === 'success' && <FiCheck className={s['shipping-msg-icon']} />}
          {message.type === 'error' && <FiAlertTriangle className={s['shipping-msg-icon']} />}
          {message.text}
        </div>
      )}

      {/* Seção 2 — Transportadoras (simulador + toggles integrados) */}
      <div className={s['shipping-card']}>
        <div className={s['shipping-card-header']}>
          <h2>Transportadoras</h2>
          <div className={s['carrier-header-actions']}>
            <span className={s['shipping-card-count']}>{enabledCount} habilitadas</span>
            {nearbyAgencies && (
              <button
                className={s['pickup-edit-btn']}
                onClick={fetchAgenciesOnDemand}
                disabled={isFetchingAgencies}
                title="Atualizar dados"
              >
                <FiRefreshCw className={isFetchingAgencies ? s['spinning'] : ''} />
              </button>
            )}
            <button
              className={s['btn-save']}
              onClick={handleSave}
              disabled={isUpdating}
            >
              {isUpdating ? 'Salvando...' : 'Salvar Preferências'}
            </button>
          </div>
        </div>

        {/* Tabela integrada com simulador + toggles */}
        {tableRows.length > 0 ? (
          <>
            <div className={s['simulator-body']}>
              <p className={s['simulator-description']}>
                Compare preços e prazos para decidir quais transportadoras ativar.
                Estimativa para um pacote padrão (500g, 15x15x15cm) enviado para São Paulo, SP.
                Valores reais variam conforme peso, dimensões e destino.
              </p>
            </div>
            <div className={s['simulator-table-wrapper']}>
              <table className={s['simulator-table']}>
                <thead>
                  <tr>
                    <th>Transportadora</th>
                    <th>Serviço</th>
                    <th>Preço</th>
                    <th>Prazo</th>
                    <th>Coleta</th>
                    <th className={s['th-toggle']}>Ativa</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((svc, idx) => {
                    const isEnabled = !blocked.has(svc.carrier);
                    const isLastEnabled = isEnabled && enabledCount <= 1;
                    return (
                      <tr key={idx} className={!isEnabled ? s['simulator-row--disabled'] : ''}>
                        {svc.isFirstOfGroup && (
                          <td rowSpan={svc.groupSize} className={s['td-carrier']}>
                            {svc.carrier_label}
                          </td>
                        )}
                        <td>{svc.service_name}</td>
                        <td>R$ {svc.price.toFixed(2).replace('.', ',')}</td>
                        <td>
                          {svc.delivery_days.min === svc.delivery_days.max
                            ? `${svc.delivery_days.min} dias`
                            : `${svc.delivery_days.min}-${svc.delivery_days.max} dias`}
                        </td>
                        <td>{svc.has_pickup ? 'Sim' : ''}</td>
                        {svc.isFirstOfGroup && (
                          <td rowSpan={svc.groupSize} className={s['td-toggle']}>
                            <button
                              type="button"
                              className={`${s['toggle']}${isEnabled ? ` ${s['toggle--on']}` : ''}${isLastEnabled ? ` ${s['toggle--locked']}` : ''}`}
                              onClick={() => handleToggle(svc.carrier)}
                              disabled={isLastEnabled}
                              title={isLastEnabled ? 'Mantenha ao menos uma transportadora ativa' : ''}
                              aria-label={`${isEnabled ? 'Desabilitar' : 'Habilitar'} ${svc.carrier_label}`}
                            >
                              <span className={s['toggle-knob']} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {/* Carriers sem dados de simulação */}
                  {missingCarriers.map((carrier) => {
                    const isEnabled = !blocked.has(carrier.value);
                    const isLastEnabled = isEnabled && enabledCount <= 1;
                    return (
                      <tr key={carrier.value} className={!isEnabled ? s['simulator-row--disabled'] : ''}>
                        <td className={s['td-carrier']}>{carrier.label}</td>
                        <td className={s['td-muted']}>\u2014</td>
                        <td className={s['td-muted']}>\u2014</td>
                        <td className={s['td-muted']}>\u2014</td>
                        <td></td>
                        <td className={s['td-toggle']}>
                          <button
                            type="button"
                            className={`${s['toggle']}${isEnabled ? ` ${s['toggle--on']}` : ''}${isLastEnabled ? ` ${s['toggle--locked']}` : ''}`}
                            onClick={() => handleToggle(carrier.value)}
                            disabled={isLastEnabled}
                            title={isLastEnabled ? 'Mantenha ao menos uma transportadora ativa' : ''}
                            aria-label={`${isEnabled ? 'Desabilitar' : 'Habilitar'} ${carrier.label}`}
                          >
                            <span className={s['toggle-knob']} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Fallback: grid de toggles sem dados de simulação */
          <div className={s['carrier-list']}>
            {CARRIERS.map(carrier => {
              const isEnabled = !blocked.has(carrier.value);
              const isLastEnabled = isEnabled && enabledCount <= 1;
              return (
                <div
                  key={carrier.value}
                  className={`${s['carrier-row']}${!isEnabled ? ` ${s['carrier-row--off']}` : ''}`}
                >
                  <span className={s['carrier-name']}>{carrier.label}</span>
                  <button
                    type="button"
                    className={`${s['toggle']}${isEnabled ? ` ${s['toggle--on']}` : ''}${isLastEnabled ? ` ${s['toggle--locked']}` : ''}`}
                    onClick={() => handleToggle(carrier.value)}
                    disabled={isLastEnabled}
                    title={isLastEnabled ? 'Mantenha ao menos uma transportadora ativa' : ''}
                    aria-label={`${isEnabled ? 'Desabilitar' : 'Habilitar'} ${carrier.label}`}
                  >
                    <span className={s['toggle-knob']} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Nota sutil sobre bloqueio */}
        <div className={s['shipping-card-footer']}>
          <span className={s['carrier-note']}>
            <FiInfo /> Bloquear muitas transportadoras pode limitar as opções de frete dos compradores.
          </span>
        </div>
      </div>

      {/* Loading */}
      {personalData?.address && (isLoadingAgencies || isFetchingAgencies) && !nearbyAgencies && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-loading']}>
            <div className="loading-spinner" />
            <span>Buscando informações de transportadoras...</span>
          </div>
        </div>
      )}

      {/* Seção 3 — Pontos de Entrega (depósito + coleta unificados) */}
      {personalData?.address && nearbyAgencies?.carriers && (
        <div className={s['agencies-section']}>
          <div className={s['agencies-section-header']}>
            <div className={s['pickup-title-group']}>
              <FiPackage className={s['pickup-icon']} />
              <h2>Pontos de Entrega</h2>
            </div>
            <div className={s['agencies-header-actions']}>
              <span className={s['agencies-hint']}>
                Como despachar seus pacotes por cada transportadora
              </span>
            </div>
          </div>

          <div className={s['agencies-list']}>
            {ALL_CARRIERS_ORDERED.map((carrierKey) => {
              const carrier = CARRIERS.find(c => c.value === carrierKey);
              const data = nearbyAgencies.carriers[carrierKey];
              if (!carrier) return null;
              const isExpanded = expandedCarrier === carrierKey;
              const isEnabled = !blocked.has(carrierKey);
              const badge = getCarrierBadge(carrierKey);
              const isDepositCarrier = (DEPOSIT_CARRIERS as readonly string[]).includes(carrierKey);
              const isPickupCarrier = (PICKUP_CARRIERS as readonly string[]).includes(carrierKey);
              const pickupAvailable = nearbyAgencies.pickup_available?.[carrierKey] ?? false;
              const pickupCopy = PICKUP_COPY[carrierKey];
              const depositDescription = DEPOSIT_DESCRIPTIONS[carrierKey];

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
                      <div className={s['agency-carrier-meta']}>
                        <span className={s[`carrier-badge--${badge.type}`]}>{badge.text}</span>
                        {data && data.agencies.length > 0 && (
                          <span className={s['agency-carrier-count']}>
                            {data.agencies.length} ponto{data.agencies.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                  </button>

                  {isExpanded && (
                    <div className={s['agency-carrier-body']}>
                      {/* Bloco de depósito */}
                      {isDepositCarrier && (
                        <>
                          {depositDescription && (
                            <p className={s['agency-description']}>{depositDescription}</p>
                          )}

                          {data && data.agencies.length > 0 ? (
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
                          ) : data ? (
                            <p className={s['agency-no-results']}>
                              Pontos de depósito não disponíveis automaticamente. Use os links abaixo para encontrar o ponto mais próximo.
                            </p>
                          ) : null}

                          {data && (
                            <div className={s['agency-links']}>
                              <a href={data.maps_search_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                                <FiMapPin /> Ver no Google Maps
                              </a>
                              <a href={data.fallback_url} target="_blank" rel="noopener noreferrer" className={s['agency-link']}>
                                <FiExternalLink /> {data.fallback_label}
                              </a>
                            </div>
                          )}
                        </>
                      )}

                      {/* Bloco de coleta */}
                      {isPickupCarrier && pickupCopy && (
                        <div className={isDepositCarrier ? s['pickup-block-separator'] : undefined}>
                          {isDepositCarrier && <p className={s['pickup-block-label']}>Coleta:</p>}

                          {pickupAvailable ? (
                            <>
                              <p className={s['pickup-summary']}>{getPickupSummary(carrierKey)}</p>
                              <button
                                className={s['pickup-details-toggle']}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedPickupDetails(expandedPickupDetails === carrierKey ? null : carrierKey);
                                }}
                                type="button"
                              >
                                {expandedPickupDetails === carrierKey ? 'Ocultar detalhes' : 'Ver detalhes completos'}
                                {expandedPickupDetails === carrierKey ? <FiChevronUp /> : <FiChevronDown />}
                              </button>
                              {expandedPickupDetails === carrierKey && (
                                <div className={s['pickup-carrier-body']}>
                                  <p className={s['pickup-carrier-title']}>{pickupCopy.title}</p>
                                  <ul className={s['pickup-carrier-bullets']}>
                                    {pickupCopy.bullets.map((bullet, idx) => (
                                      <li key={idx}>{bullet}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className={s['pickup-unavailable-note']}>
                              {isDepositCarrier
                                ? `${PICKUP_LABELS[carrierKey] ?? carrier.label} não está disponível na sua região.`
                                : `Coleta não disponível na sua região. ${getPickupSummary(carrierKey)}`}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.tsx
git commit -m "feat(shipping): consolidate layout — integrated table + unified pontos de entrega"
```

---

### Task 2: CSS — integrated table styles, badges, collapsible copy

**Files:**
- Modify: `src/pages/seller/settings/ShippingSettings.module.css`

- [ ] **Step 1: Add carrier header actions and note styles**

After the `.shipping-card-count` rule, add:

```css
.carrier-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.carrier-note {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  color: #9ca3af;
}

.carrier-note svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
```

- [ ] **Step 2: Add table toggle column styles**

After the existing `.simulator-row--disabled td` rule, add:

```css
.th-toggle {
  text-align: center;
  width: 60px;
}

.td-carrier {
  font-weight: 600;
  vertical-align: middle;
}

.td-toggle {
  text-align: center;
  vertical-align: middle;
}

.td-muted {
  color: #9ca3af;
  text-align: center;
}
```

- [ ] **Step 3: Add carrier badge styles for Pontos de Entrega**

After the existing `.agency-carrier-count` rule, add:

```css
.agency-carrier-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.carrier-badge--deposit {
  font-size: 0.6875rem;
  font-weight: 500;
  color: #4a5568;
  background: #f3f4f6;
  padding: 2px 8px;
  border-radius: 4px;
}

.carrier-badge--pickup {
  font-size: 0.6875rem;
  font-weight: 600;
  color: #065f46;
  background: #ecfdf5;
  padding: 2px 8px;
  border-radius: 4px;
}

.carrier-badge--both {
  font-size: 0.6875rem;
  font-weight: 600;
  color: #1e40af;
  background: #eff6ff;
  padding: 2px 8px;
  border-radius: 4px;
}

.carrier-badge--unavailable {
  font-size: 0.6875rem;
  font-weight: 500;
  color: #991b1b;
  background: #fef2f2;
  padding: 2px 8px;
  border-radius: 4px;
}
```

- [ ] **Step 4: Add pickup block styles (separator, summary, details toggle, unavailable)**

After the existing `.agency-description` rule, add:

```css
.pickup-block-separator {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #e5e5e5;
}

.pickup-block-label {
  margin: 0 0 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #4a5568;
}

.pickup-summary {
  margin: 0 0 8px;
  font-size: 0.8125rem;
  color: #4a5568;
  line-height: 1.55;
}

.pickup-details-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: none;
  color: #E6A57E;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}

.pickup-details-toggle:hover {
  color: #d4956a;
}

.pickup-details-toggle svg {
  width: 12px;
  height: 12px;
}

.pickup-unavailable-note {
  margin: 0;
  font-size: 0.8125rem;
  color: #9ca3af;
  font-style: italic;
}
```

- [ ] **Step 5: Update responsive styles**

In the `@media (max-width: 768px)` block, add:

```css
  .carrier-header-actions {
    gap: 8px;
  }

  .carrier-header-actions .btn-save {
    padding: 8px 16px;
    font-size: 0.75rem;
  }

  .td-carrier {
    min-width: 90px;
  }

  .th-toggle,
  .td-toggle {
    position: sticky;
    right: 0;
    background: #fff;
    z-index: 1;
    box-shadow: -2px 0 4px rgba(0,0,0,0.05);
  }

  .simulator-table thead .th-toggle {
    background: #f9fafb;
  }
```

- [ ] **Step 6: Remove old dead CSS**

Remove the old `.shipping-alert`, `.shipping-alert-icon` rules (the alert is now a subtle note inside the card footer). Also remove the old separate `.pickup-carriers-list`, `.pickup-badge--available`, `.pickup-badge--unavailable` rules that are no longer used.

Actually, keep all existing CSS for now — some rules are shared. Only remove rules that conflict. The unused rules are harmless dead CSS and can be cleaned up later.

- [ ] **Step 7: Verify build**

Run: `npx tsc --noEmit --pretty 2>&1 | head -10`
Expected: No errors.

- [ ] **Step 8: Commit**

```bash
git add src/pages/seller/settings/ShippingSettings.module.css
git commit -m "feat(shipping): add styles for integrated table, badges, collapsible pickup copy"
```

---

### Task 3: Manual verification

- [ ] **Step 1: Verify Seção 1 — Seu Endereço**
- Address card shows correctly with Edit button
- Title changed from "Local de Coleta" to "Seu Endereço"

- [ ] **Step 2: Verify Seção 2 — Transportadoras**
- Table shows simulation data with 6 columns
- Toggle appears once per carrier group (rowspan for multi-service carriers like Correios)
- Carriers without simulation data appear at bottom with dashes
- Enable/disable toggles work, dimmed rows update in real-time
- Save button in header works
- Refresh button works
- Counter shows X/9

- [ ] **Step 3: Verify Seção 3 — Pontos de Entrega**
- Unified accordion with all 9 carriers
- Badges: "Depósito em agência" / "Coleta disponível" / "Depósito + Coleta" / "Coleta indisponível"
- Expand Correios: shows description + agencies + links
- Expand Loggi: shows deposit block + coleta block (if available)
- Expand Sequoia/Via Brasil: shows coleta summary + expandable details
- Disabled carriers dimmed

- [ ] **Step 4: Verify mobile**
- Toggle column sticky on horizontal scroll
- Table readable on 375px width
- Accordion sections stack properly

- [ ] **Step 5: Verify no regressions**
- Toggle save/load works
- Local de Coleta → Dados Pessoais navigation works
- No console errors
- Page loads without flash of unstyled content
