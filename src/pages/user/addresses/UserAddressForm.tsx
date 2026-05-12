import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { BRAZILIAN_STATES, fetchAddressByCEP } from '@utils/address-validation';
import { parseLegacyStreetAddress } from '@utils/address-parser';
import { FiSave, FiLoader, FiArrowLeft, FiX, FiMapPin } from 'react-icons/fi';
import s from './UserAddressForm.module.css';

export const UserAddressForm: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { addresses, createAddress, updateAddress, isLoading } = useUserAddresses();
  const isEditing = !!id;

  const existingAddress = isEditing ? addresses.find(a => a.id === id) : null;

  const [formData, setFormData] = useState({
    label: '',
    street_address: '',
    number: '',
    address_line_2: '',
    neighborhood: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'Brasil',
    recipient_name: '',
    is_default: false,
    no_number: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const lastFetchedCEP = useRef<string>('');
  const isInitialLoad = useRef<boolean>(true);

  const formatCEP = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (cleanValue.length <= 5) {
      return cleanValue;
    }
    return `${cleanValue.substring(0, 5)}-${cleanValue.substring(5, 8)}`;
  };

  useEffect(() => {
    if (existingAddress) {
      const formattedCEP = formatCEP(existingAddress.postal_code);

      // Backcompat: se number/neighborhood vieram NULL (endereço legado),
      // tentar extrair número de street_address legado para popular o form.
      const legacyNumber = (existingAddress.number ?? '').trim();
      const legacyNeighborhood = (existingAddress.neighborhood ?? '').trim();
      let displayStreet = existingAddress.street_address;
      let displayNumber = legacyNumber;
      if (!legacyNumber) {
        const parsed = parseLegacyStreetAddress(existingAddress.street_address);
        displayStreet = parsed.street || existingAddress.street_address;
        displayNumber = parsed.number;
      }

      setFormData({
        label: existingAddress.label || '',
        street_address: displayStreet,
        number: displayNumber === 'S/N' ? '' : displayNumber,
        address_line_2: existingAddress.address_line_2 || '',
        neighborhood: legacyNeighborhood,
        city: existingAddress.city,
        state: existingAddress.state,
        postal_code: formattedCEP,
        country: existingAddress.country,
        recipient_name: existingAddress.recipient_name || '',
        is_default: existingAddress.is_default,
        no_number: displayNumber === 'S/N',
      });

      const cleanCEP = existingAddress.postal_code.replace(/\D/g, '');
      if (cleanCEP.length === 8) {
        lastFetchedCEP.current = cleanCEP;
      }
      isInitialLoad.current = false;
    } else {
      setTimeout(() => {
        isInitialLoad.current = false;
      }, 1000);
    }
  }, [existingAddress]);

  // Cidade é texto livre (autopreenchido pelo CEP). UF continua select.

  const handleCEPBlur = async () => {
    const cleanCEP = formData.postal_code.replace(/\D/g, '');

    if (cleanCEP.length !== 8) {
      return;
    }

    if (cleanCEP === lastFetchedCEP.current && !isLoadingCEP) {
      return;
    }

    setIsLoadingCEP(true);
    lastFetchedCEP.current = cleanCEP;

    try {
      const addressData = await fetchAddressByCEP(formData.postal_code);

      if (!addressData) {
        setErrors(prev => ({
          ...prev,
          postal_code: 'CEP não encontrado'
        }));
        setIsLoadingCEP(false);
        return;
      }

      setFormData(prev => ({
        ...prev,
        street_address: addressData.logradouro || prev.street_address,
        neighborhood: addressData.bairro || prev.neighborhood,
        city: addressData.localidade || prev.city,
        state: addressData.uf || prev.state,
        postal_code: formatCEP(addressData.cep || prev.postal_code),
      }));

      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.postal_code;
        return newErrors;
      });
    } catch (error) {
      console.error('Erro ao buscar CEP:', error);
      setErrors(prev => ({
        ...prev,
        postal_code: 'Erro ao buscar CEP. Tente novamente.'
      }));
      lastFetchedCEP.current = '';
    } finally {
      setIsLoadingCEP(false);
    }
  };

  useEffect(() => {
    if (isInitialLoad.current) {
      return;
    }

    const cleanCEP = formData.postal_code.replace(/\D/g, '');

    if (cleanCEP.length === 8 && cleanCEP !== lastFetchedCEP.current && !isLoadingCEP) {
      const timeoutId = setTimeout(() => {
        const fetchAddress = async () => {
          setIsLoadingCEP(true);
          lastFetchedCEP.current = cleanCEP;

          try {
            const addressData = await fetchAddressByCEP(formData.postal_code);

            if (!addressData) {
              setErrors(prev => ({
                ...prev,
                postal_code: 'CEP não encontrado'
              }));
              setIsLoadingCEP(false);
              return;
            }

            setFormData(prev => ({
              ...prev,
              street_address: addressData.logradouro || prev.street_address,
              neighborhood: addressData.bairro || prev.neighborhood,
              city: addressData.localidade || prev.city,
              state: addressData.uf || prev.state,
              postal_code: formatCEP(addressData.cep || prev.postal_code),
            }));

            setErrors(prev => {
              const newErrors = { ...prev };
              delete newErrors.postal_code;
              return newErrors;
            });
          } catch (error) {
            console.error('Erro ao buscar CEP:', error);
            setErrors(prev => ({
              ...prev,
              postal_code: 'Erro ao buscar CEP. Tente novamente.'
            }));
            lastFetchedCEP.current = '';
          } finally {
            setIsLoadingCEP(false);
          }
        };

        fetchAddress();
      }, 500);

      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.postal_code]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'postal_code') {
      const formatted = formatCEP(value);
      setFormData(prev => ({
        ...prev,
        [name]: formatted,
      }));
      const cleanCEP = formatted.replace(/\D/g, '');
      if (cleanCEP !== lastFetchedCEP.current) {
        lastFetchedCEP.current = '';
      }
    } else if (type === 'checkbox') {
      setFormData(prev => ({
        ...prev,
        [name]: checked,
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
      }));
    }

    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.label.trim()) {
      newErrors.label = 'Nome do endereço é obrigatório';
    }

    if (!formData.street_address.trim()) {
      newErrors.street_address = 'Rua é obrigatória';
    }

    if (!formData.no_number && !formData.number.trim()) {
      newErrors.number = 'Número é obrigatório (ou marque "Sem número")';
    }

    if (!formData.neighborhood.trim()) {
      newErrors.neighborhood = 'Bairro é obrigatório';
    }

    if (!formData.city.trim()) {
      newErrors.city = 'Cidade é obrigatória';
    }

    if (!formData.state) {
      newErrors.state = 'Estado é obrigatório';
    }

    if (!formData.postal_code || formData.postal_code.replace(/\D/g, '').length !== 8) {
      newErrors.postal_code = 'CEP inválido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCancel = () => {
    navigate('/minha-conta/enderecos');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const cleanCEP = formData.postal_code.replace(/\D/g, '');

      const resolvedNumber = formData.no_number ? 'S/N' : formData.number.trim();

      if (isEditing && id) {
        await updateAddress.mutateAsync({
          id,
          label: formData.label,
          street_address: formData.street_address,
          number: resolvedNumber,
          address_line_2: formData.address_line_2 || undefined,
          neighborhood: formData.neighborhood,
          city: formData.city,
          state: formData.state,
          postal_code: cleanCEP,
          country: formData.country,
          recipient_name: formData.recipient_name || undefined,
          is_default: formData.is_default,
        });
      } else {
        await createAddress.mutateAsync({
          label: formData.label,
          street_address: formData.street_address,
          number: resolvedNumber,
          address_line_2: formData.address_line_2 || undefined,
          neighborhood: formData.neighborhood,
          city: formData.city,
          state: formData.state,
          postal_code: cleanCEP,
          country: formData.country,
          recipient_name: formData.recipient_name || undefined,
          is_default: formData.is_default,
        });
      }

      navigate('/minha-conta/enderecos');
    } catch (error) {
      console.error('Erro ao salvar endereço:', error);
      alert('Erro ao salvar endereço. Tente novamente.');
    }
  };

  if (isLoading && isEditing) {
    return (
      <div className={s['user-address-form']}>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando endereço...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s['user-address-form']}>
      <div className={s['page-header']}>
        <button
          type="button"
          className="btn-back"
          onClick={handleCancel}
          title="Voltar para endereços"
        >
          <FiArrowLeft size={20} />
          Voltar
        </button>
        <h1>{isEditing ? 'Editar Endereço' : 'Novo Endereço'}</h1>
      </div>

      <form onSubmit={handleSubmit} className={s['address-form']}>
        <div className={s['form-section']}>
          <div className="section-header">
            <FiMapPin size={28} className={s['section-icon']} />
            <h2 className="section-title">Dados do Endereço</h2>
          </div>

          {/* Nome e CEP */}
          <div className={s['form-row']}>
            <div className="form-group">
              <label htmlFor="label" className="form-label">
                Nome <span className="required">*</span>
              </label>
              <input
                type="text"
                id="label"
                name="label"
                value={formData.label}
                onChange={handleChange}
                placeholder="Ex: Casa, Trabalho, Faculdade..."
                className={`form-input ${errors.label ? s.error : ''}`}
              />
              {errors.label && <span className="error-message">{errors.label}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="postal_code" className="form-label">
                CEP <span className="required">*</span>
              </label>
              <div className={s['cep-input-wrapper']}>
                <input
                  type="text"
                  id="postal_code"
                  name="postal_code"
                  value={formData.postal_code}
                  onChange={handleChange}
                  onBlur={handleCEPBlur}
                  placeholder="00000-000"
                  maxLength={9}
                  className={`form-input ${errors.postal_code ? s.error : ''}`}
                />
                {isLoadingCEP && (
                  <FiLoader className={s['cep-loading-icon']} size={18} />
                )}
              </div>
              {errors.postal_code && <span className="error-message">{errors.postal_code}</span>}
            </div>
          </div>

          {/* Rua e Número */}
          <div className={s['form-row']}>
            <div className="form-group">
              <label htmlFor="street_address" className="form-label">
                Rua / Logradouro <span className="required">*</span>
              </label>
              <input
                type="text"
                id="street_address"
                name="street_address"
                value={formData.street_address}
                onChange={handleChange}
                placeholder="Ex: Rua das Flores"
                className={`form-input ${errors.street_address ? s.error : ''}`}
              />
              {errors.street_address && <span className="error-message">{errors.street_address}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="number" className="form-label">
                Número <span className="required">*</span>
              </label>
              <input
                type="text"
                id="number"
                name="number"
                value={formData.no_number ? 'S/N' : formData.number}
                onChange={handleChange}
                disabled={formData.no_number}
                placeholder="Ex: 123"
                className={`form-input ${errors.number ? s.error : ''}`}
              />
              <label className={s['checkbox-label']} style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  name="no_number"
                  checked={formData.no_number}
                  onChange={handleChange}
                />
                <span>Sem número (S/N)</span>
              </label>
              {errors.number && <span className="error-message">{errors.number}</span>}
            </div>
          </div>

          {/* Complemento e Bairro */}
          <div className={s['form-row']}>
            <div className="form-group">
              <label htmlFor="address_line_2" className="form-label">
                Complemento <span className={s.optional}>(opcional)</span>
              </label>
              <input
                type="text"
                id="address_line_2"
                name="address_line_2"
                value={formData.address_line_2}
                onChange={handleChange}
                placeholder="Apartamento, sala, andar..."
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label htmlFor="neighborhood" className="form-label">
                Bairro <span className="required">*</span>
              </label>
              <input
                type="text"
                id="neighborhood"
                name="neighborhood"
                value={formData.neighborhood}
                onChange={handleChange}
                placeholder="Ex: Centro"
                className={`form-input ${errors.neighborhood ? s.error : ''}`}
              />
              {errors.neighborhood && <span className="error-message">{errors.neighborhood}</span>}
            </div>
          </div>

          {/* Estado e Cidade */}
          <div className={s['form-row']}>
            <div className="form-group">
              <label htmlFor="state" className="form-label">
                Estado <span className="required">*</span>
              </label>
              <select
                id="state"
                name="state"
                value={formData.state}
                onChange={handleChange}
                className={`${s['form-select']} ${errors.state ? s.error : ''}`}
              >
                <option value="">Selecione o Estado</option>
                {BRAZILIAN_STATES.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
              {errors.state && <span className="error-message">{errors.state}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="city" className="form-label">
                Cidade <span className="required">*</span>
              </label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="Ex: São Paulo"
                className={`form-input ${errors.city ? s.error : ''}`}
              />
              {errors.city && <span className="error-message">{errors.city}</span>}
            </div>
          </div>

          {/* Destinatário */}
          <div className="form-group">
            <label htmlFor="recipient_name" className="form-label">
              Nome do Destinatário <span className={s.optional}>(opcional)</span>
            </label>
            <input
              type="text"
              id="recipient_name"
              name="recipient_name"
              value={formData.recipient_name}
              onChange={handleChange}
              placeholder="Nome completo do destinatário"
              className="form-input"
            />
          </div>

          {/* Endereço Padrão */}
          <div className={`form-group ${s['checkbox-group']}`}>
            <label className={s['checkbox-label']}>
              <input
                type="checkbox"
                name="is_default"
                checked={formData.is_default}
                onChange={handleChange}
                className={s['checkbox-input']}
              />
              <span>Definir como endereço padrão</span>
            </label>
          </div>
        </div>

        {/* Form Actions */}
        <div className="form-actions">
          <button
            type="button"
            className={s['btn-cancel']}
            onClick={handleCancel}
          >
            <FiX size={18} />
            Cancelar
          </button>
          <button
            type="submit"
            className={s['btn-submit']}
            disabled={createAddress.isPending || updateAddress.isPending}
          >
            <FiSave size={18} />
            {createAddress.isPending || updateAddress.isPending
              ? 'Salvando...'
              : 'Salvar Endereço'}
          </button>
        </div>
      </form>
    </div>
  );
};
