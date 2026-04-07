import React, { useState, useEffect } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiTag, FiX, FiShoppingCart } from 'react-icons/fi';
import { useSellerCoupons, type SellerCoupon, type CreateCouponData } from '@hooks/seller/use-seller-coupons';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import { CampaignCard } from '@components/seller/CampaignCard';
import { CampaignModal } from '@components/seller/CampaignModal';
import type { CampaignPreset } from '../../../types/campaign';
import s from './CouponsManagement.module.css';

type FilterKey = 'all' | 'active' | 'inactive' | 'public' | 'private';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Ativos' },
  { key: 'inactive', label: 'Inativos' },
  { key: 'public', label: 'Públicos' },
  { key: 'private', label: 'Privados' },
];

type ModalMode = 'create' | 'edit';

interface CouponFormState {
  code: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: string;
  max_discount_amount: string;
  min_purchase_amount: string;
  max_uses: string;
  max_uses_per_user: string;
  valid_from: string;
  valid_until: string;
  is_public: boolean;
  is_active: boolean;
  applicable_product_ids: string;
}

const emptyForm = (): CouponFormState => ({
  code: '',
  discount_type: 'percentage',
  discount_value: '',
  max_discount_amount: '',
  min_purchase_amount: '',
  max_uses: '',
  max_uses_per_user: '1',
  valid_from: '',
  valid_until: '',
  is_public: false,
  is_active: true,
  applicable_product_ids: '',
});

function formatDiscount(coupon: SellerCoupon): string {
  if (coupon.discount_type === 'free_shipping') {
    return 'Frete Grátis';
  }
  if (coupon.discount_type === 'percentage') {
    return `${coupon.discount_value}% de desconto`;
  }
  return `R$ ${Number(coupon.discount_value).toFixed(2).replace('.', ',')} de desconto`;
}

export const CouponsManagement: React.FC = () => {
  const { coupons, isLoading, createCoupon, updateCoupon, deleteCoupon, toggleActive, generateCode } =
    useSellerCoupons();

  const { sellerProfile, updateSellerProfileAsync } = useSellerProfile();
  const [abandonedCartEnabled, setAbandonedCartEnabled] = useState(false);
  const [selectedCouponId, setSelectedCouponId] = useState<string | null>(null);

  useEffect(() => {
    if (sellerProfile) {
      setAbandonedCartEnabled(sellerProfile.abandoned_cart_coupon_enabled);
      setSelectedCouponId(sellerProfile.abandoned_cart_coupon_id);
    }
  }, [sellerProfile]);

  const [activeTab, setActiveTab] = useState<'cupons' | 'campanhas'>('cupons');
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [campaignPreset, setCampaignPreset] = useState<CampaignPreset | null>(null);
  const { campaigns, isLoading: campaignsLoading, deleteCampaign, isDeleting } = useSellerCampaigns();

  const [filter, setFilter] = useState<FilterKey>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponFormState>(emptyForm());
  const [codeError, setCodeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = coupons.filter(c => {
    if (filter === 'active') return c.is_active;
    if (filter === 'inactive') return !c.is_active;
    if (filter === 'public') return c.is_public;
    if (filter === 'private') return !c.is_public;
    return true;
  });

  const openCreate = () => {
    setForm(emptyForm());
    setCodeError(null);
    setEditingId(null);
    setModalMode('create');
    setModalOpen(true);
  };

  const openEdit = (coupon: SellerCoupon) => {
    setForm({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value),
      max_discount_amount: coupon.max_discount_amount ? String(coupon.max_discount_amount) : '',
      min_purchase_amount: coupon.min_purchase_amount ? String(coupon.min_purchase_amount) : '',
      max_uses: coupon.max_uses ? String(coupon.max_uses) : '',
      max_uses_per_user: String(coupon.max_uses_per_user ?? 1),
      valid_from: coupon.valid_from ? coupon.valid_from.slice(0, 10) : '',
      valid_until: coupon.valid_until ? coupon.valid_until.slice(0, 10) : '',
      is_public: coupon.is_public,
      is_active: coupon.is_active,
      applicable_product_ids: coupon.applicable_product_ids ? coupon.applicable_product_ids.join(', ') : '',
    });
    setCodeError(null);
    setEditingId(coupon.id);
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleGenerate = async () => {
    const code = await generateCode();
    setForm(prev => ({ ...prev, code }));
    setCodeError(null);
  };

  const handleSave = async () => {
    if (!form.code.trim()) return;

    setSaving(true);
    setCodeError(null);

    const payload: CreateCouponData = {
      code: form.code.toUpperCase().trim(),
      discount_type: form.discount_type,
      discount_value: form.discount_type === 'free_shipping' ? 0 : Number(form.discount_value),
      max_discount_amount: form.max_discount_amount ? Number(form.max_discount_amount) : null,
      min_purchase_amount: form.min_purchase_amount ? Number(form.min_purchase_amount) : null,
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      max_uses_per_user: Number(form.max_uses_per_user) || 1,
      valid_from: form.valid_from || null,
      valid_until: form.valid_until || null,
      is_public: form.is_public,
      is_active: form.is_active,
      applicable_product_ids: form.applicable_product_ids
        ? form.applicable_product_ids.split(',').map(s => s.trim()).filter(Boolean)
        : null,
    };

    try {
      if (modalMode === 'create') {
        await createCoupon.mutateAsync(payload);
      } else if (editingId) {
        await updateCoupon.mutateAsync({ id: editingId, ...payload });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('unique') || msg.includes('duplicate') || msg.includes('coupons_code_key')) {
        setCodeError('Este código já está em uso — tente outro');
      } else {
        setCodeError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon: SellerCoupon) => {
    if (!window.confirm(`Apagar o cupom "${coupon.code}"? Esta ação não pode ser desfeita.`)) return;
    await deleteCoupon.mutateAsync(coupon.id);
  };

  if (isLoading) {
    return (
      <div className={s['coupons-page']}>
        <div className={s['coupons-loading']}>Carregando cupons...</div>
      </div>
    );
  }

  return (
    <div className={s['coupons-page']}>
      <div className={s['coupons-header']}>
        <h1>Meus Cupons</h1>
        <button className={s['btn-new-coupon']} onClick={openCreate}>
          <FiPlus size={16} /> Novo Cupom
        </button>
      </div>

      {/* Recuperação de Carrinho Abandonado */}
      <div className={s['cart-recovery']}>
        <div className={s['cart-recovery-top']}>
          <div className={s['cart-recovery-info']}>
            <div className={s['cart-recovery-icon']}>
              <FiShoppingCart />
            </div>
            <div>
              <div className={s['cart-recovery-title']}>
                <h3>Recuperação de Carrinho Abandonado</h3>
                {!sellerProfile?.abandoned_cart_coupon_enabled && (
                  <span className={s['cart-recovery-badge']}>Novo</span>
                )}
              </div>
              <p className={s['cart-recovery-desc']}>
                Recupere vendas enviando cupons automáticos para clientes que deixaram produtos no carrinho
              </p>
            </div>
          </div>
          <label className={s['toggle-switch']}>
            <input
              type="checkbox"
              checked={abandonedCartEnabled}
              onChange={async (e) => {
                const enabled = e.target.checked;
                if (enabled && !selectedCouponId) {
                  setAbandonedCartEnabled(true);
                  return;
                }
                setAbandonedCartEnabled(enabled);
                await updateSellerProfileAsync({
                  abandoned_cart_coupon_enabled: enabled,
                  abandoned_cart_coupon_id: enabled ? selectedCouponId : null,
                });
              }}
            />
            <div className={s['toggle-track']} />
          </label>
        </div>

        {abandonedCartEnabled && (
          <div className={s['cart-recovery-config']}>
            <label>Cupom para enviar automaticamente:</label>
            <div className={s['cart-recovery-select-row']}>
              <select
                value={selectedCouponId || ''}
                onChange={async (e) => {
                  const couponId = e.target.value || null;
                  setSelectedCouponId(couponId);
                  if (couponId) {
                    await updateSellerProfileAsync({
                      abandoned_cart_coupon_enabled: true,
                      abandoned_cart_coupon_id: couponId,
                    });
                  }
                }}
                className={s['cart-recovery-select']}
              >
                <option value="">Selecione um cupom...</option>
                {coupons?.filter(c => c.is_active).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.discount_type === 'free_shipping' ? 'Frete Grátis' : c.discount_type === 'percentage' ? `${c.discount_value}%` : `R$ ${c.discount_value}`}
                    {c.valid_until ? ` (até ${new Date(c.valid_until).toLocaleDateString('pt-BR')})` : ''}
                  </option>
                ))}
              </select>
              <button
                onClick={() => { setModalOpen(true); setModalMode('create'); }}
                className={s['btn-create-coupon-link']}
              >
                + Criar novo cupom
              </button>
            </div>
            {abandonedCartEnabled && !selectedCouponId && (
              <p className={s['cart-recovery-warning']}>Selecione um cupom para ativar a recuperação de carrinho</p>
            )}
            {selectedCouponId && (() => {
              const selected = coupons?.find(c => c.id === selectedCouponId);
              if (!selected) return null;
              const isExpired = selected.valid_until && new Date(selected.valid_until) < new Date();
              return (
                <div className={`${s['cart-recovery-selected']} ${isExpired ? s['cart-recovery-selected--expired'] : ''}`}>
                  <div>
                    <span className={s['cart-recovery-selected-code']}>{selected.code}</span>
                    {isExpired && (
                      <p className={s['cart-recovery-expired-msg']}>Este cupom está expirado. O email será enviado sem cupom.</p>
                    )}
                  </div>
                  <span className={s['cart-recovery-selected-discount']}>
                    {selected.discount_type === 'free_shipping' ? 'Frete Grátis' : selected.discount_type === 'percentage' ? `${selected.discount_value}% de desconto` : `R$ ${selected.discount_value} de desconto`}
                  </span>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      <div className={s.tabs}>
        <button
          className={`${s.tab} ${activeTab === 'cupons' ? s.activeTab : ''}`}
          onClick={() => setActiveTab('cupons')}
          type="button"
        >
          Cupons
        </button>
        <button
          className={`${s.tab} ${activeTab === 'campanhas' ? s.activeTab : ''}`}
          onClick={() => setActiveTab('campanhas')}
          type="button"
        >
          Campanhas
        </button>
      </div>

      {activeTab === 'cupons' && (
        <>
          <div className={s['coupons-filters']}>
            {FILTERS.map(f => (
              <button
                key={f.key}
                className={`${s['filter-btn']} ${filter === f.key ? s['active'] : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className={s['coupons-empty']}>
              <FiTag size={40} color="#e6a57e" />
              <h3>Nenhum cupom encontrado</h3>
              <p>Crie seu primeiro cupom para oferecer descontos aos seus clientes.</p>
            </div>
          ) : (
            <div className={s['coupons-grid']}>
              {filtered.map(coupon => (
                <div key={coupon.id} className={`${s['coupon-card']} ${!coupon.is_active ? s['inactive'] : ''}`}>
                  <div className={s['coupon-card-top']}>
                    <div className={s['coupon-code']}>{coupon.code}</div>
                    <div className={s['coupon-badges']}>
                      <span className={`${s['badge']} ${coupon.is_active ? s['badge-active'] : s['badge-inactive']}`}>
                        {coupon.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                      <span className={`${s['badge']} ${coupon.is_public ? s['badge-public'] : s['badge-private']}`}>
                        {coupon.is_public ? 'Público' : 'Privado'}
                      </span>
                    </div>
                  </div>
                  <div className={s['coupon-discount']}>{formatDiscount(coupon)}</div>
                  <div className={s['coupon-meta']}>
                    <span>{coupon.current_uses} usos{coupon.max_uses ? ` / máx. ${coupon.max_uses}` : ''}</span>
                    {coupon.min_purchase_amount && (
                      <span>Mín. R$ {Number(coupon.min_purchase_amount).toFixed(2).replace('.', ',')}</span>
                    )}
                    {coupon.valid_until && (
                      <span>Válido até {new Date(coupon.valid_until).toLocaleDateString('pt-BR')}</span>
                    )}
                  </div>
                  <div className={s['coupon-actions']}>
                    <button className={s['btn-action']} onClick={() => openEdit(coupon)}>
                      <FiEdit2 size={13} /> Editar
                    </button>
                    <button className={`${s['btn-action']} ${s['toggle-active']}`} onClick={() => toggleActive(coupon)}>
                      {coupon.is_active ? 'Desativar' : 'Ativar'}
                    </button>
                    <button className={`${s['btn-action']} ${s['danger']}`} onClick={() => handleDelete(coupon)}>
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'campanhas' && (
        <div className={s.campaignList}>
          {campaignsLoading ? (
            <p>Carregando...</p>
          ) : campaigns.length === 0 ? (
            <p className={s.emptyState}>Nenhuma campanha criada. Crie uma a partir dos insights ou segmentos de clientes no dashboard.</p>
          ) : (
            campaigns.map((c) => <CampaignCard key={c.id} campaign={c} onDelete={deleteCampaign} isDeleting={isDeleting} />)
          )}
        </div>
      )}

      {activeTab === 'cupons' && modalOpen && (
        <div className={s['coupon-modal-overlay']} onClick={e => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className={s['coupon-modal']}>
            <div className={s['coupon-modal-header']}>
              <h2>{modalMode === 'create' ? 'Novo Cupom' : 'Editar Cupom'}</h2>
              <button className={s['modal-close-btn']} onClick={() => setModalOpen(false)} aria-label="Fechar">
                <FiX />
              </button>
            </div>
            <div className={s['modal-form']}>
              {/* Código */}
              <div className={s['form-field']}>
                <label>Código do cupom *</label>
                <div className={s['code-row']}>
                  <input
                    value={form.code}
                    onChange={e => { setForm(p => ({ ...p, code: e.target.value.toUpperCase() })); setCodeError(null); }}
                    placeholder="ex: VERAO20"
                    disabled={modalMode === 'edit'}
                  />
                  {modalMode === 'create' && (
                    <button type="button" className={s['btn-generate']} onClick={handleGenerate}>
                      Gerar
                    </button>
                  )}
                </div>
                {codeError && <span className={s["field-error"]}>{codeError}</span>}
              </div>

              {/* Tipo + Valor */}
              <div className={s['form-row']}>
                <div className={s['form-field']}>
                  <label>Tipo de desconto *</label>
                  <select
                    value={form.discount_type}
                    onChange={e => setForm(p => ({ ...p, discount_type: e.target.value as 'percentage' | 'fixed' | 'free_shipping' }))}
                  >
                    <option value="percentage">Percentual (%)</option>
                    <option value="fixed">Fixo (R$)</option>
                    <option value="free_shipping">Frete Grátis</option>
                  </select>
                </div>
                {form.discount_type !== 'free_shipping' && (
                  <div className={s['form-field']}>
                    <label>Valor *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder={form.discount_type === 'percentage' ? '20' : '15.00'}
                      value={form.discount_value}
                      onChange={e => setForm(p => ({ ...p, discount_value: e.target.value }))}
                    />
                  </div>
                )}
              </div>

              {/* Mínimo + Teto */}
              <div className={s['form-row']}>
                <div className={s['form-field']}>
                  <label>Compra mínima (R$)</label>
                  <input
                    type="number" min="0" step="0.01" placeholder="0"
                    value={form.min_purchase_amount}
                    onChange={e => setForm(p => ({ ...p, min_purchase_amount: e.target.value }))}
                  />
                </div>
                <div className={s['form-field']}>
                  <label>Desconto máximo (R$)</label>
                  <input
                    type="number" min="0" step="0.01" placeholder="sem limite"
                    value={form.max_discount_amount}
                    onChange={e => setForm(p => ({ ...p, max_discount_amount: e.target.value }))}
                  />
                </div>
              </div>

              {/* Usos */}
              <div className={s['form-row']}>
                <div className={s['form-field']}>
                  <label>Limite total de usos</label>
                  <input
                    type="number" min="1" step="1" placeholder="ilimitado"
                    value={form.max_uses}
                    onChange={e => setForm(p => ({ ...p, max_uses: e.target.value }))}
                  />
                </div>
                <div className={s['form-field']}>
                  <label>Usos por comprador</label>
                  <input
                    type="number" min="1" step="1"
                    value={form.max_uses_per_user}
                    onChange={e => setForm(p => ({ ...p, max_uses_per_user: e.target.value }))}
                  />
                </div>
              </div>

              {/* Validade */}
              <div className={s['form-row']}>
                <div className={s['form-field']}>
                  <label>Válido a partir de</label>
                  <input
                    type="date"
                    value={form.valid_from}
                    onChange={e => setForm(p => ({ ...p, valid_from: e.target.value }))}
                  />
                </div>
                <div className={s['form-field']}>
                  <label>Válido até</label>
                  <input
                    type="date"
                    value={form.valid_until}
                    onChange={e => setForm(p => ({ ...p, valid_until: e.target.value }))}
                  />
                </div>
              </div>

              {/* Visibilidade */}
              <div className={s['form-field']}>
                <label>Visibilidade</label>
                <div className={s['visibility-options']}>
                  <div
                    className={`${s['visibility-option']} ${!form.is_public ? s['selected'] : ''}`}
                    onClick={() => setForm(p => ({ ...p, is_public: false }))}
                  >
                    <strong>Privado</strong>
                    <p>Apenas quem receber o código pode usar</p>
                  </div>
                  <div
                    className={`${s['visibility-option']} ${form.is_public ? s['selected'] : ''}`}
                    onClick={() => setForm(p => ({ ...p, is_public: true }))}
                  >
                    <strong>Público</strong>
                    <p>Aparece na vitrine da sua loja</p>
                  </div>
                </div>
              </div>

              {/* Restrição de produtos (opcional) */}
              <div className={s['form-field']}>
                <label>Restringir a produtos específicos (opcional)</label>
                <input
                  placeholder="IDs dos produtos separados por vírgula (deixe vazio para todos)"
                  value={form.applicable_product_ids}
                  onChange={e => setForm(p => ({ ...p, applicable_product_ids: e.target.value }))}
                />
                <span style={{ fontSize: '0.72rem', color: '#888' }}>
                  Deixe em branco para aplicar a todos os produtos da sua loja
                </span>
              </div>

              {/* Status */}
              {modalMode === 'edit' && (
                <div className={s['form-field']}>
                  <label>
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
                      style={{ marginRight: '0.4rem' }}
                    />
                    Cupom ativo
                  </label>
                </div>
              )}

              <div className={s["modal-actions"]}>
                <button className={s['btn-cancel']} onClick={() => setModalOpen(false)}>Cancelar</button>
                <button className={s['btn-save']} onClick={handleSave} disabled={saving || !form.code || (form.discount_type !== 'free_shipping' && !form.discount_value)}>
                  {saving ? 'Salvando...' : 'Salvar Cupom'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <CampaignModal
        open={campaignModalOpen}
        preset={campaignPreset}
        onClose={() => { setCampaignModalOpen(false); setCampaignPreset(null); }}
      />
    </div>
  );
};
