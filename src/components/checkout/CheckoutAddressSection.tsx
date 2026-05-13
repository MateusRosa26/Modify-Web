import React, { useState } from 'react';
import { useUserAddresses, type UserAddress, type CreateAddressData } from '@hooks/user/use-user-addresses';
import {
  AddressIncompleteBanner,
  isAddressIncomplete,
} from '@components/address/AddressIncompleteBanner';
import s from './CheckoutAddressSection.module.css';

interface CheckoutAddressSectionProps {
  selectedAddressId: string | null;
  onAddressSelect: (addressId: string) => void;
}

interface AddressFormState {
  label: string;
  recipient_name: string;
  postal_code: string;
  street_address: string;
  number: string;
  no_number: boolean;
  address_line_2: string;
  neighborhood: string;
  city: string;
  state: string;
  address_type: 'HOME' | 'WORK' | 'BILLING' | 'SHIPPING' | 'OTHER';
  is_default: boolean;
}

const INITIAL_FORM: AddressFormState = {
  label: '',
  recipient_name: '',
  postal_code: '',
  street_address: '',
  number: '',
  no_number: false,
  address_line_2: '',
  neighborhood: '',
  city: '',
  state: '',
  address_type: 'HOME',
  is_default: false,
};

export const CheckoutAddressSection: React.FC<CheckoutAddressSectionProps> = ({
  selectedAddressId,
  onAddressSelect,
}) => {
  const { addresses, isLoading, createAddress } = useUserAddresses();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<AddressFormState>(INITIAL_FORM);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState('');
  const [formError, setFormError] = useState('');

  const formatAddress = (address: UserAddress): string => {
    const streetWithNumber = address.number
      ? `${address.street_address}, ${address.number}`
      : address.street_address;
    const parts = [
      streetWithNumber,
      address.address_line_2,
      address.neighborhood,
      `${address.city} - ${address.state}`,
      address.postal_code,
    ].filter(Boolean);
    return parts.join(', ');
  };

  const handleChange = (field: keyof AddressFormState, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleOpenModal = () => {
    setForm(INITIAL_FORM);
    setCepError('');
    setFormError('');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    if (createAddress.isPending) return;
    setShowModal(false);
  };

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const formatted = raw.length > 5 ? `${raw.slice(0, 5)}-${raw.slice(5, 8)}` : raw;
    handleChange('postal_code', formatted);
    setCepError('');
  };

  const handleCepLookup = async () => {
    const cep = form.postal_code.replace(/\D/g, '');
    if (cep.length !== 8) {
      setCepError('CEP inválido. Digite 8 dígitos.');
      return;
    }
    setCepLoading(true);
    setCepError('');
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepError('CEP não encontrado.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        street_address: data.logradouro || prev.street_address,
        neighborhood: data.bairro || prev.neighborhood,
        city: data.localidade || prev.city,
        state: data.uf || prev.state,
      }));
    } catch {
      setCepError('Erro ao buscar CEP. Tente novamente.');
    } finally {
      setCepLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.label.trim()) { setFormError('Informe um nome para o endereço.'); return; }
    if (!form.postal_code.trim()) { setFormError('CEP é obrigatório.'); return; }
    if (!form.street_address.trim()) { setFormError('Logradouro é obrigatório.'); return; }
    if (!form.no_number && !form.number.trim()) {
      setFormError('Número é obrigatório (ou marque "Sem número").'); return;
    }
    if (!form.neighborhood.trim()) { setFormError('Bairro é obrigatório.'); return; }
    if (!form.city.trim()) { setFormError('Cidade é obrigatória.'); return; }
    if (!form.state.trim()) { setFormError('Estado é obrigatório.'); return; }

    try {
      const resolvedNumber = form.no_number ? 'S/N' : form.number.trim();

      const payload: CreateAddressData = {
        label: form.label.trim(),
        street_address: form.street_address.trim(),
        number: resolvedNumber,
        address_line_2: form.address_line_2.trim() || undefined,
        neighborhood: form.neighborhood.trim(),
        city: form.city.trim(),
        state: form.state.trim().toUpperCase(),
        postal_code: form.postal_code,
        country: 'Brasil',
        recipient_name: form.recipient_name.trim() || undefined,
        is_default: form.is_default,
        address_type: form.address_type,
      };

      const newAddress = await createAddress.mutateAsync(payload);
      onAddressSelect(newAddress.id);
      setShowModal(false);
    } catch {
      setFormError('Erro ao salvar endereço. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <div className={s['checkout-address-section']}>
        <h3 className="section-title">Endereço de Entrega</h3>
        <p>Carregando endereços...</p>
      </div>
    );
  }

  return (
    <div className={s['checkout-address-section']}>
      <h3 className="section-title">Endereço de Entrega</h3>

      {addresses.length === 0 ? (
        <div className={s['no-addresses']}>
          <p>Você ainda não tem endereços cadastrados.</p>
          <button className={s['btn-add-address-primary']} onClick={handleOpenModal}>
            Adicionar Endereço
          </button>
        </div>
      ) : (
        <>
          <div className={s['addresses-list']}>
            {addresses.map((address) => (
              <div
                key={address.id}
                className={`${s['address-card']} ${selectedAddressId === address.id ? s.selected : ''}`}
                onClick={() => onAddressSelect(address.id)}
              >
                <div className={s['address-radio']}>
                  <input
                    type="radio"
                    name="delivery-address"
                    checked={selectedAddressId === address.id}
                    onChange={() => onAddressSelect(address.id)}
                  />
                </div>
                <div className={s['address-content']}>
                  <div className={s['address-header']}>
                    <h4>{address.label || address.address_type}</h4>
                    {address.is_default && (
                      <span className={s['default-badge']}>Padrão</span>
                    )}
                  </div>
                  <p className={s['address-text']}>{formatAddress(address)}</p>
                  {address.recipient_name && (
                    <p className={s['address-recipient']}>
                      Recebedor: {address.recipient_name}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {(() => {
            const selected = addresses.find(a => a.id === selectedAddressId);
            return (
              <AddressIncompleteBanner
                show={isAddressIncomplete(selected)}
                message="O endereço selecionado está sem número ou bairro. Edite em 'Minha conta > Endereços' antes de finalizar para garantir que a etiqueta saia completa."
              />
            );
          })()}

          <button className={s['btn-add-address']} onClick={handleOpenModal}>
            + Adicionar Novo Endereço
          </button>
        </>
      )}

      {/* Modal de novo endereço */}
      {showModal && (
        <div
          className={s['address-modal-overlay']}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div className={s['address-modal']}>
            <div className={s['address-modal-header']}>
              <h3>Novo Endereço</h3>
              <button
                className={s['address-modal-close']}
                onClick={handleCloseModal}
                aria-label="Fechar modal"
                disabled={createAddress.isPending}
              >
                ×
              </button>
            </div>

            <form className={s['address-modal-form']} onSubmit={handleSubmit} noValidate>
              {/* Nome do endereço */}
              <div className={s['address-form-row']}>
                <div className={`${s['address-form-group']} ${s['address-form-group--full']}`}>
                  <label htmlFor="addr-label">Nome do endereço *</label>
                  <input
                    id="addr-label"
                    type="text"
                    placeholder="Ex: Casa, Trabalho..."
                    value={form.label}
                    onChange={(e) => handleChange('label', e.target.value)}
                    maxLength={50}
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Recebedor */}
              <div className={s['address-form-row']}>
                <div className={`${s['address-form-group']} ${s['address-form-group--full']}`}>
                  <label htmlFor="addr-recipient">Nome do recebedor</label>
                  <input
                    id="addr-recipient"
                    type="text"
                    placeholder="Quem vai receber a entrega?"
                    value={form.recipient_name}
                    onChange={(e) => handleChange('recipient_name', e.target.value)}
                    autoComplete="name"
                  />
                </div>
              </div>

              {/* CEP + Tipo */}
              <div className={s['address-form-row']}>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-cep">CEP *</label>
                  <div className={s['address-cep-row']}>
                    <input
                      id="addr-cep"
                      type="text"
                      inputMode="numeric"
                      placeholder="00000-000"
                      value={form.postal_code}
                      onChange={handleCepChange}
                      maxLength={9}
                      autoComplete="postal-code"
                    />
                    <button
                      type="button"
                      className={s['btn-cep-lookup']}
                      onClick={handleCepLookup}
                      disabled={cepLoading}
                    >
                      {cepLoading ? '...' : 'Buscar'}
                    </button>
                  </div>
                  {cepError && <span className={s['address-field-error']}>{cepError}</span>}
                </div>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-type">Tipo</label>
                  <select
                    id="addr-type"
                    value={form.address_type}
                    onChange={(e) =>
                      handleChange('address_type', e.target.value as AddressFormState['address_type'])
                    }
                  >
                    <option value="HOME">Residencial</option>
                    <option value="WORK">Comercial</option>
                    <option value="SHIPPING">Entrega</option>
                    <option value="OTHER">Outro</option>
                  </select>
                </div>
              </div>

              {/* Logradouro + Número */}
              <div className={s['address-form-row']}>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-street">Logradouro *</label>
                  <input
                    id="addr-street"
                    type="text"
                    placeholder="Ex: Rua das Flores"
                    value={form.street_address}
                    onChange={(e) => handleChange('street_address', e.target.value)}
                    autoComplete="street-address"
                  />
                </div>
                <div className={`${s['address-form-group']} ${s['address-form-group--sm']}`}>
                  <label htmlFor="addr-number">Número *</label>
                  <input
                    id="addr-number"
                    type="text"
                    placeholder="123"
                    value={form.no_number ? 'S/N' : form.number}
                    onChange={(e) => handleChange('number', e.target.value)}
                    disabled={form.no_number}
                  />
                  <label style={{ fontSize: '0.8rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <input
                      type="checkbox"
                      checked={form.no_number}
                      onChange={(e) => handleChange('no_number', e.target.checked)}
                    />
                    Sem número
                  </label>
                </div>
              </div>

              {/* Complemento + Bairro */}
              <div className={s['address-form-row']}>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-line2">Complemento</label>
                  <input
                    id="addr-line2"
                    type="text"
                    placeholder="Apartamento, bloco, sala..."
                    value={form.address_line_2}
                    onChange={(e) => handleChange('address_line_2', e.target.value)}
                    autoComplete="address-line2"
                  />
                </div>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-neighborhood">Bairro *</label>
                  <input
                    id="addr-neighborhood"
                    type="text"
                    placeholder="Ex: Centro"
                    value={form.neighborhood}
                    onChange={(e) => handleChange('neighborhood', e.target.value)}
                    autoComplete="address-level3"
                  />
                </div>
              </div>

              {/* Cidade + Estado */}
              <div className={s['address-form-row']}>
                <div className={s['address-form-group']}>
                  <label htmlFor="addr-city">Cidade *</label>
                  <input
                    id="addr-city"
                    type="text"
                    placeholder="São Paulo"
                    value={form.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    autoComplete="address-level2"
                  />
                </div>
                <div className={`${s['address-form-group']} ${s['address-form-group--sm']}`}>
                  <label htmlFor="addr-state">UF *</label>
                  <input
                    id="addr-state"
                    type="text"
                    placeholder="SP"
                    value={form.state}
                    onChange={(e) => handleChange('state', e.target.value.toUpperCase())}
                    maxLength={2}
                    autoComplete="address-level1"
                  />
                </div>
              </div>

              {/* Padrão */}
              <div className={s['address-form-row']}>
                <label className={s['address-form-checkbox']}>
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => handleChange('is_default', e.target.checked)}
                  />
                  Definir como endereço padrão
                </label>
              </div>

              {formError && (
                <div className={s['address-form-error-banner']}>{formError}</div>
              )}

              <div className={s['address-modal-actions']}>
                <button
                  type="button"
                  className={s['btn-modal-cancel']}
                  onClick={handleCloseModal}
                  disabled={createAddress.isPending}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={s['btn-save-address']}
                  disabled={createAddress.isPending}
                >
                  {createAddress.isPending ? 'Salvando...' : 'Salvar Endereço'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
