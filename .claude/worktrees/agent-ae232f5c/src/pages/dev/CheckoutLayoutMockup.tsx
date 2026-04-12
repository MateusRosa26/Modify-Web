// src/pages/dev/CheckoutLayoutMockup.tsx
// Interactive mockup of the new accordion checkout layout
import React, { useState } from 'react';
import { FiCheck, FiChevronDown, FiChevronUp, FiLock, FiShield, FiRefreshCw, FiX } from 'react-icons/fi';

const PEACH = '#E6A57E';
const DARK = '#2B2B2B';

const formatCurrency = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

const MOCK_ITEMS = [
  { name: 'Vestido Floral Longo Manga Bufante', size: 'M', color: 'Preto', qty: 1, price: 489.00, img: '' },
  { name: 'Brinco Argola Dourada', size: 'Unico', color: 'Dourado', qty: 2, price: 59.00, img: '' },
];
const SUBTOTAL = MOCK_ITEMS.reduce((s, i) => s + i.price * i.qty, 0);
const SHIPPING = 18.90;
const TOTAL = SUBTOTAL + SHIPPING;

type Section = 'address' | 'shipping' | 'payment';

// ─── Accordion Section Shell ───
const AccordionSection: React.FC<{
  number: number;
  title: string;
  state: 'pending' | 'active' | 'complete';
  summary?: string;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ number, title, state, summary, onToggle, children }) => (
  <div style={{
    background: '#fff',
    borderRadius: 8,
    border: `1px solid ${state === 'active' ? '#d1d5db' : '#e5e7eb'}`,
    boxShadow: state === 'active' ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
    overflow: 'hidden',
    transition: 'all 0.2s ease',
  }}>
    {/* Header */}
    <button
      onClick={() => { if (state !== 'pending') onToggle(); }}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '16px 20px',
        border: 'none',
        background: 'transparent',
        cursor: state === 'pending' ? 'default' : 'pointer',
        opacity: state === 'pending' ? 0.5 : 1,
        pointerEvents: state === 'pending' ? 'none' : 'auto',
      }}
    >
      {/* Number / Check */}
      <span style={{
        width: 32, height: 32, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 14, fontWeight: 600,
        background: state === 'complete' ? '#10B981' : state === 'active' ? DARK : '#f3f4f6',
        color: state === 'complete' || state === 'active' ? '#fff' : '#9ca3af',
        transition: 'all 0.2s',
        flexShrink: 0,
      }}>
        {state === 'complete' ? <FiCheck size={16} /> : number}
      </span>

      {/* Title + summary */}
      <div style={{ flex: 1, textAlign: 'left' }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#171717' }}>{title}</span>
        {state === 'complete' && summary && (
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280', lineHeight: 1.4 }}>{summary}</p>
        )}
      </div>

      {/* Alterar / chevron */}
      {state === 'complete' && (
        <span style={{ fontSize: 13, fontWeight: 500, color: PEACH, whiteSpace: 'nowrap' }}>Alterar</span>
      )}
      {state === 'active' && <FiChevronUp size={18} color="#9ca3af" />}
    </button>

    {/* Content */}
    {state === 'active' && (
      <div style={{
        padding: '0 20px 20px',
        borderTop: '1px solid #f3f4f6',
      }}>
        {children}
      </div>
    )}
  </div>
);

// ─── Summary Sidebar ───
const SummarySidebar: React.FC<{ collapsed?: boolean; onToggle?: () => void }> = ({ collapsed, onToggle }) => {
  const [showCoupon, setShowCoupon] = useState(false);

  // Mobile collapsible header
  if (collapsed !== undefined && onToggle) {
    return (
      <div style={{ background: '#fff', borderRadius: 8, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
        <button onClick={onToggle} style={{
          width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '14px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
        }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: '#4a5568', display: 'flex', alignItems: 'center', gap: 6 }}>
            Ver resumo do pedido {collapsed ? <FiChevronDown size={16} /> : <FiChevronUp size={16} />}
          </span>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#171717' }}>{formatCurrency(TOTAL)}</span>
        </button>
        {!collapsed && <SummaryContent showCoupon={showCoupon} setShowCoupon={setShowCoupon} />}
      </div>
    );
  }

  return (
    <div style={{
      background: '#fff', borderRadius: 8, border: '1px solid #e5e7eb',
      padding: 0, position: 'sticky', top: 24,
    }}>
      <h3 style={{ fontSize: 16, fontWeight: 600, padding: '16px 20px', margin: 0, borderBottom: '1px solid #f3f4f6' }}>
        Resumo do Pedido
      </h3>
      <SummaryContent showCoupon={showCoupon} setShowCoupon={setShowCoupon} />
    </div>
  );
};

const SummaryContent: React.FC<{ showCoupon: boolean; setShowCoupon: (v: boolean) => void }> = ({ showCoupon, setShowCoupon }) => (
  <div style={{ padding: '16px 20px' }}>
    {/* Items */}
    {MOCK_ITEMS.map((item, i) => (
      <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 12, paddingBottom: 12, borderBottom: i < MOCK_ITEMS.length - 1 ? '1px solid #f9fafb' : 'none' }}>
        <div style={{ width: 48, height: 48, borderRadius: 6, background: '#f3f4f6', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#9ca3af' }}>
          IMG
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#9ca3af' }}>
            Tam {item.size} · {item.color} · Qty {item.qty}
          </p>
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#171717', whiteSpace: 'nowrap' }}>{formatCurrency(item.price * item.qty)}</span>
      </div>
    ))}

    {/* Edit cart link */}
    <p style={{ margin: '0 0 16px', fontSize: 12, color: PEACH, cursor: 'pointer' }}>Editar carrinho</p>

    {/* Totals */}
    <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#6b7280' }}>
        <span>Subtotal ({MOCK_ITEMS.reduce((s, i) => s + i.qty, 0)} itens)</span>
        <span>{formatCurrency(SUBTOTAL)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#6b7280' }}>
        <span>Frete</span>
        <span>{formatCurrency(SHIPPING)}</span>
      </div>
    </div>

    {/* Coupon */}
    <div style={{ marginTop: 12 }}>
      {!showCoupon ? (
        <button onClick={() => setShowCoupon(true)} style={{
          background: 'none', border: 'none', fontSize: 13, color: PEACH, cursor: 'pointer', padding: 0, fontWeight: 500,
        }}>
          Tem cupom de desconto? ▼
        </button>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            placeholder="Codigo"
            style={{ flex: 1, border: '1px solid #e5e7eb', borderRadius: 6, padding: '8px 12px', fontSize: 13, outline: 'none' }}
          />
          <button style={{
            background: DARK, color: '#fff', border: 'none', borderRadius: 6, padding: '8px 16px',
            fontSize: 13, fontWeight: 500, cursor: 'pointer',
          }}>
            Aplicar
          </button>
        </div>
      )}
    </div>

    {/* Total */}
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      marginTop: 16, paddingTop: 12, borderTop: '2px solid #e5e7eb',
    }}>
      <span style={{ fontSize: 15, fontWeight: 600, color: '#171717' }}>Total</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: '#171717' }}>{formatCurrency(TOTAL)}</span>
    </div>
    <p style={{ margin: '6px 0 0', fontSize: 12, color: '#6b7280', textAlign: 'right' }}>
      ou 3x de {formatCurrency(TOTAL / 3)} sem juros
    </p>
  </div>
);

// ─── Main Mockup ───
export const CheckoutLayoutMockup: React.FC = () => {
  const [activeSection, setActiveSection] = useState<Section>('address');
  const [completed, setCompleted] = useState<Set<Section>>(new Set());
  const [mobileView, setMobileView] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const completeSection = (section: Section) => {
    const newCompleted = new Set(completed);
    newCompleted.add(section);
    setCompleted(newCompleted);
    // Auto-advance
    if (section === 'address') setActiveSection('shipping');
    else if (section === 'shipping') setActiveSection('payment');
  };

  const reopenSection = (section: Section) => {
    setActiveSection(section);
    // Collapse sections below
    const newCompleted = new Set(completed);
    if (section === 'address') { newCompleted.delete('shipping'); newCompleted.delete('payment'); }
    if (section === 'shipping') { newCompleted.delete('payment'); }
    setCompleted(newCompleted);
  };

  const getSectionState = (section: Section): 'pending' | 'active' | 'complete' => {
    if (completed.has(section)) return 'complete';
    if (activeSection === section) return 'active';
    return 'pending';
  };

  const allComplete = completed.has('address') && completed.has('shipping') && activeSection === 'payment';

  const containerStyle: React.CSSProperties = mobileView
    ? { maxWidth: 420, margin: '0 auto', padding: '0 12px' }
    : { maxWidth: 1200, margin: '0 auto', padding: '0 24px' };

  return (
    <div style={{ minHeight: '100vh', background: '#F5F4EF', fontFamily: 'Inter, -apple-system, sans-serif' }}>
      {/* Toolbar */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: '#1a1a2e', color: '#fff',
        padding: '10px 16px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontWeight: 600, fontSize: 13 }}>Mockup: Checkout Accordion</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => { setMobileView(false); }}
            style={{ padding: '4px 12px', borderRadius: 4, border: 'none', fontSize: 12, background: !mobileView ? PEACH : '#333', color: '#fff', cursor: 'pointer' }}
          >
            Desktop
          </button>
          <button
            onClick={() => { setMobileView(true); }}
            style={{ padding: '4px 12px', borderRadius: 4, border: 'none', fontSize: 12, background: mobileView ? PEACH : '#333', color: '#fff', cursor: 'pointer' }}
          >
            Mobile
          </button>
          <button
            onClick={() => { setCompleted(new Set()); setActiveSection('address'); setSummaryOpen(false); }}
            style={{ padding: '4px 12px', borderRadius: 4, border: '1px solid #555', fontSize: 12, background: '#2a2a4a', color: '#fff', cursor: 'pointer' }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Page */}
      <div style={{ padding: '24px 0 80px' }}>
        <div style={containerStyle}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', marginBottom: 24 }}>
            <button style={{
              position: 'absolute', left: 0,
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'transparent', border: '1px solid #d1d5db', borderRadius: 6,
              padding: '6px 12px', fontSize: 13, color: '#6b7280', cursor: 'pointer',
            }}>
              <FiX size={16} /> {!mobileView && 'Cancelar'}
            </button>
            <h1 style={{ fontSize: mobileView ? 20 : 24, fontWeight: 700, color: '#171717', margin: 0 }}>
              Finalizar Compra
            </h1>
          </div>

          {/* Mobile summary collapsible */}
          {mobileView && (
            <div style={{ marginBottom: 16 }}>
              <SummarySidebar collapsed={!summaryOpen} onToggle={() => setSummaryOpen(!summaryOpen)} />
            </div>
          )}

          {/* Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: mobileView ? '1fr' : '1fr 380px',
            gap: 24,
            alignItems: 'start',
          }}>
            {/* Main column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Address */}
              <AccordionSection
                number={1}
                title="Endereco de entrega"

                state={getSectionState('address')}
                summary="Rua das Flores, 123 - Apt 4B · Sao Paulo/SP · 01234-000"
                onToggle={() => completed.has('address') ? reopenSection('address') : null}
              >
                <div style={{ paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Mock address cards */}
                  {[
                    { label: 'Casa', addr: 'Rua das Flores, 123 - Apt 4B · Sao Paulo/SP · 01234-000' },
                    { label: 'Trabalho', addr: 'Av. Paulista, 1000 · Sao Paulo/SP · 01310-100' },
                  ].map((item, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px',
                      border: `2px solid ${i === 0 ? PEACH : '#e5e7eb'}`,
                      borderRadius: 8, cursor: 'pointer',
                      background: i === 0 ? '#fef7f2' : '#fff',
                      transition: 'all 0.15s ease',
                    }}>
                      {/* Custom radio indicator */}
                      <span style={{
                        width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                        border: `2px solid ${i === 0 ? PEACH : '#d1d5db'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {i === 0 && <span style={{ width: 10, height: 10, borderRadius: '50%', background: PEACH }} />}
                      </span>
                      <div>
                        <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: '#171717' }}>{item.label}</p>
                        <p style={{ margin: '3px 0 0', fontSize: 13, color: '#6b7280', lineHeight: 1.3 }}>{item.addr}</p>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => completeSection('address')}
                    style={{
                      marginTop: 8, padding: '10px 20px', background: DARK, color: '#fff',
                      border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer',
                      alignSelf: 'flex-start',
                    }}
                  >
                    Confirmar endereco
                  </button>
                </div>
              </AccordionSection>

              {/* Shipping */}
              <AccordionSection
                number={2}
                title="Opcoes de frete"

                state={getSectionState('shipping')}
                summary="PAC · Chega entre 1 e 4 de abril · R$ 18,90"
                onToggle={() => completed.has('shipping') ? reopenSection('shipping') : null}
              >
                <div style={{ paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    { name: 'PAC', days: 'Chega entre 1 e 4 de abril', price: 'R$ 18,90', priceNum: 18.9 },
                    { name: 'SEDEX', days: 'Chega entre 31 de marco e 1 de abril', price: 'R$ 32,50', priceNum: 32.5 },
                    { name: 'Economico', days: 'Chega entre 7 e 10 de abril', price: 'Gratis', priceNum: 0 },
                  ].map((opt, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px',
                      border: `2px solid ${i === 0 ? PEACH : '#e5e7eb'}`,
                      borderRadius: 8, cursor: 'pointer',
                      background: i === 0 ? '#fef7f2' : '#fff',
                      transition: 'all 0.15s ease',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span style={{
                          width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                          border: `2px solid ${i === 0 ? PEACH : '#d1d5db'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {i === 0 && <span style={{ width: 10, height: 10, borderRadius: '50%', background: PEACH }} />}
                        </span>
                        <div>
                          <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: '#171717' }}>{opt.name}</p>
                          <p style={{ margin: '3px 0 0', fontSize: 12, color: '#6b7280' }}>{opt.days}</p>
                        </div>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 600, color: opt.price === 'Gratis' ? '#10B981' : '#171717' }}>
                        {opt.price}
                      </span>
                    </div>
                  ))}
                  <button
                    onClick={() => completeSection('shipping')}
                    style={{
                      marginTop: 8, padding: '10px 20px', background: DARK, color: '#fff',
                      border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 500, cursor: 'pointer',
                      alignSelf: 'flex-start',
                    }}
                  >
                    Confirmar frete
                  </button>
                </div>
              </AccordionSection>

              {/* Payment */}
              <AccordionSection
                number={3}
                title="Pagamento"

                state={getSectionState('payment')}
                onToggle={() => null}
              >
                <div style={{ paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {/* Tabs */}
                  <div style={{ display: 'flex', gap: 0, borderBottom: '2px solid #e5e7eb' }}>
                    {['Cartao', 'Pix'].map((t, i) => (
                      <button key={t} style={{
                        padding: '10px 20px', border: 'none', borderBottom: i === 0 ? `2px solid ${DARK}` : '2px solid transparent',
                        marginBottom: -2, background: 'transparent', fontSize: 14, fontWeight: i === 0 ? 600 : 400,
                        color: i === 0 ? '#171717' : '#9ca3af', cursor: 'pointer',
                      }}>{t}</button>
                    ))}
                  </div>

                  {/* Card type toggle */}
                  <div style={{ display: 'flex', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden', width: 'fit-content' }}>
                    <button style={{ padding: '8px 20px', border: 'none', background: DARK, color: '#fff', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>Credito</button>
                    <button style={{ padding: '8px 20px', border: 'none', borderLeft: '1px solid #e5e7eb', background: '#f7fafc', color: '#718096', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>Debito</button>
                  </div>

                  {/* Card form */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>Numero do cartao</label>
                      <input placeholder="0000 0000 0000 0000" style={{ width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box' }} />
                      {/* Brand badges */}
                      <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                        {['Visa', 'Master', 'Elo', 'Amex', 'Hiper'].map(b => (
                          <span key={b} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 22, borderRadius: 3, border: '1px solid #e2e8f0', fontSize: 7, fontWeight: 700, color: '#a0aec0' }}>{b}</span>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>Validade</label>
                        <input placeholder="MM/AA" style={{ width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>CVV</label>
                        <input placeholder="123" style={{ width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box' }} />
                      </div>
                    </div>

                    <div>
                      <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>Nome no cartao</label>
                      <input placeholder="Nome como no cartao" style={{ width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>CPF do titular</label>
                      <input placeholder="000.000.000-00" value="123.456.789-00" readOnly style={{ width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 15, outline: 'none', boxSizing: 'border-box', background: '#f9fafb', color: '#4a5568' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>Parcelas</label>
                      <select style={{
                        width: '100%', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 8,
                        fontSize: 15, outline: 'none', boxSizing: 'border-box', background: '#fff',
                        appearance: 'none', backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23718096' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                        backgroundRepeat: 'no-repeat', backgroundPosition: 'right 14px center',
                      }}>
                        <option>1x de R$ 607,90 sem juros</option>
                        <option>2x de R$ 303,95 sem juros</option>
                        <option>3x de R$ 202,63 sem juros</option>
                        <option>6x de R$ 107,15 (total R$ 642,90)</option>
                        <option>10x de R$ 68,29 (total R$ 682,90)</option>
                        <option>12x de R$ 58,99 (total R$ 707,88)</option>
                      </select>
                    </div>

                    {/* Security */}
                    <p style={{ fontSize: 12, color: '#718096', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, margin: '4px 0' }}>
                      <FiLock size={12} /> Processado pelo Mercado Pago · PCI DSS
                    </p>
                  </div>

                  {/* Observacoes */}
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 500, color: '#4a5568', display: 'block', marginBottom: 4 }}>Observacoes (opcional)</label>
                    <textarea placeholder="Instrucoes especiais..." rows={2} style={{
                      width: '100%', padding: '10px 14px', border: '1px solid #e5e7eb', borderRadius: 8,
                      fontSize: 14, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'vertical',
                    }} />
                  </div>

                  {/* Trust badges */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 20, padding: '14px 0', borderTop: '1px solid #f0f0f0', flexWrap: 'wrap' }}>
                    {[
                      { icon: <FiLock size={15} />, text: 'Pagamento seguro' },
                      { icon: <FiShield size={15} />, text: 'Dados criptografados' },
                      { icon: <FiRefreshCw size={15} />, text: 'Troca em 7 dias' },
                    ].map((b, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#718096', lineHeight: 1 }}>
                        <span style={{ color: '#48bb78', display: 'flex', alignItems: 'center', flexShrink: 0 }}>{b.icon}</span>
                        <span>{b.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionSection>

              {/* CTA */}
              <button
                disabled={!allComplete}
                style={{
                  width: '100%', padding: '16px 24px',
                  background: allComplete ? DARK : '#d1d5db',
                  color: '#fff', border: 'none', borderRadius: 8,
                  fontSize: 17, fontWeight: 600, cursor: allComplete ? 'pointer' : 'default',
                  opacity: allComplete ? 1 : 0.5,
                  transition: 'all 0.2s',
                  marginTop: 4,
                }}
              >
                Finalizar Compra · {formatCurrency(TOTAL)}
              </button>
            </div>

            {/* Sidebar (desktop only) */}
            {!mobileView && (
              <div>
                <SummarySidebar />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile sticky bottom */}
      {mobileView && (
        <div style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          background: '#fff', borderTop: '1px solid #e2e8f0',
          boxShadow: '0 -2px 8px rgba(0,0,0,0.08)',
          padding: '10px 16px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          zIndex: 40,
        }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: '#4a5568' }}>Total</span>
          <span style={{ fontSize: 18, fontWeight: 700, color: '#171717' }}>{formatCurrency(TOTAL)}</span>
        </div>
      )}
    </div>
  );
};
