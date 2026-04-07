import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { FiPlus, FiEdit2, FiTrash2, FiTag, FiX } from 'react-icons/fi';
import { useAdminCoupons } from '@hooks/admin/use-admin-coupons';
import type { PlatformCoupon } from '@hooks/admin/use-admin-coupons';
import s from './AdminCouponsPage.module.css';

type FilterKey = 'all' | 'active' | 'inactive';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'active', label: 'Ativos' },
  { key: 'inactive', label: 'Inativos' },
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
  is_active: boolean;
  is_public: boolean;
  applicable_product_ids: string;
  applicable_seller_ids: string[];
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
  is_active: true,
  is_public: false,
  applicable_product_ids: '',
  applicable_seller_ids: [],
});

function formatDiscount(coupon: PlatformCoupon): string {
  if (coupon.discount_type === 'free_shipping') {
    return 'Frete Grátis';
  }
  if (coupon.discount_type === 'percentage') {
    return `${coupon.discount_value}% de desconto`;
  }
  return `R$ ${Number(coupon.discount_value).toFixed(2).replace('.', ',')} de desconto`;
}

export const AdminCouponsPage: React.FC = () => {
  const {
    coupons,
    isLoading,
    sellers,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    toggleActive,
    generateCode,
  } = useAdminCoupons();

  const [filter, setFilter] = useState<FilterKey>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponFormState>(emptyForm());
  const [codeError, setCodeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sellerSearch, setSellerSearch] = useState('');

  const filtered = coupons.filter((c) => {
    if (filter === 'active') return c.is_active;
    if (filter === 'inactive') return !c.is_active;
    return true;
  });

  const openCreate = () => {
    setForm(emptyForm());
    setCodeError(null);
    setEditingId(null);
    setModalMode('create');
    setSellerSearch('');
    setModalOpen(true);
  };

  const openEdit = (coupon: PlatformCoupon) => {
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
      is_active: coupon.is_active,
      is_public: coupon.is_public,
      applicable_product_ids: coupon.applicable_product_ids
        ? coupon.applicable_product_ids.join(', ')
        : '',
      applicable_seller_ids: coupon.applicable_seller_ids ?? [],
    });
    setCodeError(null);
    setEditingId(coupon.id);
    setModalMode('edit');
    setSellerSearch('');
    setModalOpen(true);
  };

  const handleGenerate = async () => {
    const code = await generateCode();
    setForm((prev) => ({ ...prev, code }));
    setCodeError(null);
  };

  const handleSellerToggle = (sellerId: string) => {
    setForm((prev) => {
      const current = prev.applicable_seller_ids;
      if (current.includes(sellerId)) {
        return { ...prev, applicable_seller_ids: current.filter((id) => id !== sellerId) };
      }
      return { ...prev, applicable_seller_ids: [...current, sellerId] };
    });
  };

  const handleSave = async () => {
    if (!form.code.trim()) return;

    setSaving(true);
    setCodeError(null);

    const payload = {
      code: form.code.toUpperCase().trim(),
      discount_type: form.discount_type,
      discount_value: form.discount_type === 'free_shipping' ? 0 : Number(form.discount_value),
      max_discount_amount: form.max_discount_amount ? Number(form.max_discount_amount) : null,
      min_purchase_amount: form.min_purchase_amount ? Number(form.min_purchase_amount) : null,
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      max_uses_per_user: Number(form.max_uses_per_user) || 1,
      valid_from: form.valid_from || null,
      valid_until: form.valid_until || null,
      is_active: form.is_active,
      is_public: form.is_public,
      applicable_product_ids: form.applicable_product_ids
        ? form.applicable_product_ids
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
        : null,
      applicable_seller_ids:
        form.applicable_seller_ids.length > 0 ? form.applicable_seller_ids : null,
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
        setCodeError('Este codigo ja esta em uso -- tente outro');
      } else {
        setCodeError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon: PlatformCoupon) => {
    if (!window.confirm(`Apagar o cupom "${coupon.code}"? Esta acao nao pode ser desfeita.`))
      return;
    await deleteCoupon.mutateAsync(coupon.id);
  };

  const getSellerNames = (ids: string[] | null): string => {
    if (!ids || ids.length === 0) return '';
    const names = ids
      .map((id) => sellers.find((sl) => sl.id === id)?.brand_name)
      .filter(Boolean);
    return names.join(', ');
  };

  const filteredSellers = sellers.filter((sl) =>
    sl.brand_name.toLowerCase().includes(sellerSearch.toLowerCase()),
  );

  if (isLoading) {
    return (
      <div className={s['admin-coupons-page']}>
        <Helmet>
          <title>Cupons da Plataforma | Admin - Modify</title>
        </Helmet>
        <div className={s['admin-coupons-loading']}>Carregando cupons...</div>
      </div>
    );
  }

  return (
    <div className={s['admin-coupons-page']}>
      <Helmet>
        <title>Cupons da Plataforma | Admin - Modify</title>
      </Helmet>

      {/* Breadcrumb */}
      <nav className="admin-breadcrumb">
        <Link to={ROUTES.ADMIN}>Admin</Link>
        <span>/</span>
        <span>Cupons</span>
      </nav>

      {/* Header */}
      <div className={s['admin-coupons-header']}>
        <h1>Cupons da Plataforma</h1>
        <button className={s['admin-coupons-btn-new']} onClick={openCreate}>
          <FiPlus size={16} /> Novo Cupom
        </button>
      </div>

      {/* Filters */}
      <div className={s['admin-coupons-filters']}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`${s['admin-coupons-filter-btn']} ${filter === f.key ? s.active : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Coupon Grid */}
      {filtered.length === 0 ? (
        <div className={s['admin-coupons-empty']}>
          <FiTag size={40} color="#e6a57e" />
          <h3>Nenhum cupom encontrado</h3>
          <p>Crie o primeiro cupom da plataforma para oferecer descontos aos compradores.</p>
        </div>
      ) : (
        <div className={s['admin-coupons-grid']}>
          {filtered.map((coupon) => (
            <div
              key={coupon.id}
              className={`${s['admin-coupons-card']} ${!coupon.is_active ? s.inactive : ''}`}
            >
              <div className={s['admin-coupons-card-top']}>
                <div className={s['admin-coupons-code']}>{coupon.code}</div>
                <div className={s['admin-coupons-badges']}>
                  <span
                    className={`${s['admin-coupons-badge']} ${coupon.is_active ? s['badge-active'] : s['badge-inactive']}`}
                  >
                    {coupon.is_active ? 'Ativo' : 'Inativo'}
                  </span>
                  <span
                    className={`admin-coupons-badge ${coupon.is_public ? 'badge-public' : 'badge-private'}`}
                  >
                    {coupon.is_public ? 'Publico' : 'Privado'}
                  </span>
                </div>
              </div>
              <div className={s['admin-coupons-discount']}>{formatDiscount(coupon)}</div>
              <div className={s['admin-coupons-meta']}>
                <span>
                  {coupon.current_uses} usos
                  {coupon.max_uses ? ` / max. ${coupon.max_uses}` : ''}
                </span>
                {coupon.min_purchase_amount && (
                  <span>
                    Min. R$ {Number(coupon.min_purchase_amount).toFixed(2).replace('.', ',')}
                  </span>
                )}
                {coupon.valid_until && (
                  <span>
                    Valido ate {new Date(coupon.valid_until).toLocaleDateString('pt-BR')}
                  </span>
                )}
                {coupon.applicable_seller_ids && coupon.applicable_seller_ids.length > 0 && (
                  <span className={s['admin-coupons-seller-indicator']}>
                    {coupon.applicable_seller_ids.length} vendedor
                    {coupon.applicable_seller_ids.length > 1 ? 'es' : ''}
                  </span>
                )}
              </div>
              <div className={s['admin-coupons-actions']}>
                <button className={s['admin-coupons-btn-action']} onClick={() => openEdit(coupon)}>
                  <FiEdit2 size={13} /> Editar
                </button>
                <button
                  className={`${s['admin-coupons-btn-action']} ${s['toggle-active']}`}
                  onClick={() => toggleActive(coupon)}
                >
                  {coupon.is_active ? 'Desativar' : 'Ativar'}
                </button>
                <button
                  className={`${s['admin-coupons-btn-action']} ${s.danger}`}
                  onClick={() => handleDelete(coupon)}
                >
                  <FiTrash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className={s['admin-coupons-modal-overlay']}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className={s['admin-coupons-modal']}>
            <div className={s['admin-coupons-modal-header']}>
              <h2>{modalMode === 'create' ? 'Novo Cupom' : 'Editar Cupom'}</h2>
              <button
                className={s['admin-coupons-modal-close']}
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
              >
                <FiX />
              </button>
            </div>
            <div className={s['admin-coupons-modal-form']}>
              {/* Codigo */}
              <div className={s['admin-coupons-form-field']}>
                <label>Codigo do cupom *</label>
                <div className={s['admin-coupons-code-row']}>
                  <input
                    value={form.code}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }));
                      setCodeError(null);
                    }}
                    placeholder="ex: MODIFY1234"
                    disabled={modalMode === 'edit'}
                  />
                  {modalMode === 'create' && (
                    <button
                      type="button"
                      className={s['admin-coupons-btn-generate']}
                      onClick={handleGenerate}
                    >
                      Gerar
                    </button>
                  )}
                </div>
                {codeError && <span className={s['admin-coupons-field-error']}>{codeError}</span>}
              </div>

              {/* Tipo + Valor */}
              <div className={s['admin-coupons-form-row']}>
                <div className={s['admin-coupons-form-field']}>
                  <label>Tipo de desconto *</label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        discount_type: e.target.value as 'percentage' | 'fixed' | 'free_shipping',
                      }))
                    }
                  >
                    <option value="percentage">Percentual (%)</option>
                    <option value="fixed">Fixo (R$)</option>
                    <option value="free_shipping">Frete Grátis</option>
                  </select>
                </div>
                {form.discount_type !== 'free_shipping' && (
                  <div className={s['admin-coupons-form-field']}>
                    <label>Valor *</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder={form.discount_type === 'percentage' ? '20' : '15.00'}
                      value={form.discount_value}
                      onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))}
                    />
                  </div>
                )}
              </div>

              {/* Minimo + Teto */}
              <div className={s['admin-coupons-form-row']}>
                <div className={s['admin-coupons-form-field']}>
                  <label>Compra minima (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={form.min_purchase_amount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, min_purchase_amount: e.target.value }))
                    }
                  />
                </div>
                <div className={s['admin-coupons-form-field']}>
                  <label>Desconto maximo (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="sem limite"
                    value={form.max_discount_amount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, max_discount_amount: e.target.value }))
                    }
                  />
                </div>
              </div>

              {/* Usos */}
              <div className={s['admin-coupons-form-row']}>
                <div className={s['admin-coupons-form-field']}>
                  <label>Limite total de usos</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="ilimitado"
                    value={form.max_uses}
                    onChange={(e) => setForm((p) => ({ ...p, max_uses: e.target.value }))}
                  />
                </div>
                <div className={s['admin-coupons-form-field']}>
                  <label>Usos por comprador</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.max_uses_per_user}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, max_uses_per_user: e.target.value }))
                    }
                  />
                </div>
              </div>

              {/* Validade */}
              <div className={s['admin-coupons-form-row']}>
                <div className={s['admin-coupons-form-field']}>
                  <label>Valido a partir de</label>
                  <input
                    type="date"
                    value={form.valid_from}
                    onChange={(e) => setForm((p) => ({ ...p, valid_from: e.target.value }))}
                  />
                </div>
                <div className={s['admin-coupons-form-field']}>
                  <label>Valido ate</label>
                  <input
                    type="date"
                    value={form.valid_until}
                    onChange={(e) => setForm((p) => ({ ...p, valid_until: e.target.value }))}
                  />
                </div>
              </div>

              {/* Restricao de produtos */}
              <div className={s['admin-coupons-form-field']}>
                <label>Restringir a produtos especificos (opcional)</label>
                <input
                  placeholder="IDs dos produtos separados por virgula (deixe vazio para todos)"
                  value={form.applicable_product_ids}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, applicable_product_ids: e.target.value }))
                  }
                />
                <span className={s['admin-coupons-field-hint']}>
                  Deixe em branco para aplicar a todos os produtos
                </span>
              </div>

              {/* Restricao de vendedores */}
              <div className={s['admin-coupons-form-field']}>
                <label>Restringir a vendedores (opcional)</label>
                <span className={s['admin-coupons-field-hint']}>
                  Marque os vendedores onde o cupom sera valido. Sem selecao = todos os vendedores.
                </span>
                {sellers.length > 5 && (
                  <input
                    type="text"
                    placeholder="Buscar vendedor..."
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    className={s['admin-coupons-seller-search']}
                  />
                )}
                <div className={s['admin-coupons-seller-list']}>
                  {filteredSellers.length === 0 ? (
                    <span className={s['admin-coupons-field-hint']}>Nenhum vendedor encontrado</span>
                  ) : (
                    filteredSellers.map((seller) => (
                      <label key={seller.id} className={s['admin-coupons-seller-checkbox']}>
                        <input
                          type="checkbox"
                          checked={form.applicable_seller_ids.includes(seller.id)}
                          onChange={() => handleSellerToggle(seller.id)}
                        />
                        <span>{seller.brand_name}</span>
                      </label>
                    ))
                  )}
                </div>
                {form.applicable_seller_ids.length > 0 && (
                  <span className={s['admin-coupons-field-hint']}>
                    {form.applicable_seller_ids.length} vendedor
                    {form.applicable_seller_ids.length > 1 ? 'es' : ''} selecionado
                    {form.applicable_seller_ids.length > 1 ? 's' : ''}:{' '}
                    {getSellerNames(form.applicable_seller_ids)}
                  </span>
                )}
              </div>

              {/* Visibilidade */}
              <div className="admin-coupons-form-field">
                <label>
                  <input
                    type="checkbox"
                    checked={form.is_public}
                    onChange={(e) => setForm((p) => ({ ...p, is_public: e.target.checked }))}
                    style={{ marginRight: '0.4rem' }}
                  />
                  Cupom publico
                </label>
                <span className="admin-coupons-field-hint">
                  {form.is_public
                    ? 'Visivel para compradores nas paginas das lojas e produtos'
                    : 'Somente quem receber o codigo podera usar'}
                </span>
              </div>

              {/* Status (edit only) */}
              {modalMode === 'edit' && (
                <div className={s['admin-coupons-form-field']}>
                  <label>
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                      style={{ marginRight: '0.4rem' }}
                    />
                    Cupom ativo
                  </label>
                </div>
              )}

              <div className={s['admin-coupons-modal-actions']}>
                <button
                  className={s['admin-coupons-btn-cancel']}
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  className={s['admin-coupons-btn-save']}
                  onClick={handleSave}
                  disabled={saving || !form.code || (form.discount_type !== 'free_shipping' && !form.discount_value)}
                >
                  {saving ? 'Salvando...' : 'Salvar Cupom'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
