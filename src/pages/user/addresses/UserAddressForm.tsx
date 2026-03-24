import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { BRAZILIAN_STATES, getCitiesByState, fetchAddressByCEP } from '@utils/address-validation';
import { FiSave, FiLoader, FiArrowLeft, FiX } from 'react-icons/fi';
import s from './UserAddressForm.module.css';

export const UserAddressForm: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { addresses, createAddress, updateAddress, isLoading } = useUserAddresses();
  const isEditing = !!id;

  // Encontrar endereço se estiver editando
  const existingAddress = isEditing ? addresses.find(a => a.id === id) : null;

  const [formData, setFormData] = useState({
    label: '',
    street_address: '',
    address_line_2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'Brasil',
    recipient_name: '',
    is_default: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const lastFetchedCEP = useRef<string>('');
  const isInitialLoad = useRef<boolean>(true);

  // Formatar CEP
  const formatCEP = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (cleanValue.length <= 5) {
      return cleanValue;
    }
    return `${cleanValue.substring(0, 5)}-${cleanValue.substring(5, 8)}`;
  };

  // Carregar dados do endereço se estiver editando
  useEffect(() => {
    if (existingAddress) {
      const formattedCEP = formatCEP(existingAddress.postal_code);
      setFormData({
        label: existingAddress.label || '',
        street_address: existingAddress.street_address,
        address_line_2: existingAddress.address_line_2 || '',
        city: existingAddress.city,
        state: existingAddress.state,
        postal_code: formattedCEP,
        country: existingAddress.country,
        recipient_name: existingAddress.recipient_name || '',
        is_default: existingAddress.is_default,
      });
      // Carregar cidades do estado selecionado
      if (existingAddress.state) {
        setAvailableCities(getCitiesByState(existingAddress.state));
      }
      // Marcar o CEP como já buscado para evitar busca automática
      const cleanCEP = existingAddress.postal_code.replace(/\D/g, '');
      if (cleanCEP.length === 8) {
        lastFetchedCEP.current = cleanCEP;
      }
      isInitialLoad.current = false;
    } else {
      // Se não estiver editando, marcar como não é carregamento inicial após um pequeno delay
      setTimeout(() => {
        isInitialLoad.current = false;
      }, 1000);
    }
  }, [existingAddress]);

  // Atualizar cidades quando o estado mudar
  useEffect(() => {
    if (formData.state) {
      setAvailableCities(getCitiesByState(formData.state));
      // Limpar cidade se não estiver na lista
      if (formData.city && !getCitiesByState(formData.state).includes(formData.city)) {
        setFormData(prev => ({ ...prev, city: '' }));
      }
    } else {
      setAvailableCities([]);
    }
  }, [formData.state]);

  // Buscar endereço por CEP
  const handleCEPBlur = async () => {
    const cleanCEP = formData.postal_code.replace(/\D/g, '');
    
    if (cleanCEP.length !== 8) {
      return;
    }

    // Evitar buscar novamente se já foi buscado o mesmo CEP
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

      // Preencher campos automaticamente
      setFormData(prev => ({
        ...prev,
        street_address: addressData.logradouro || prev.street_address,
        city: addressData.localidade || prev.city,
        state: addressData.uf || prev.state,
        postal_code: formatCEP(addressData.cep || prev.postal_code),
      }));

      // Atualizar lista de cidades se o estado mudou
      if (addressData.uf) {
        setAvailableCities(getCitiesByState(addressData.uf));
      }

      // Limpar erro de CEP se houver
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
      lastFetchedCEP.current = ''; // Reset para permitir tentar novamente
    } finally {
      setIsLoadingCEP(false);
    }
  };

  // Buscar CEP automaticamente quando tiver 8 dígitos
  useEffect(() => {
    // Não buscar durante o carregamento inicial
    if (isInitialLoad.current) {
      return;
    }

    const cleanCEP = formData.postal_code.replace(/\D/g, '');
    
    if (cleanCEP.length === 8 && cleanCEP !== lastFetchedCEP.current && !isLoadingCEP) {
      // Usar setTimeout para evitar múltiplas chamadas enquanto o usuário está digitando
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

            // Preencher campos automaticamente
            setFormData(prev => ({
              ...prev,
              street_address: addressData.logradouro || prev.street_address,
              city: addressData.localidade || prev.city,
              state: addressData.uf || prev.state,
              postal_code: formatCEP(addressData.cep || prev.postal_code),
            }));

            // Atualizar lista de cidades se o estado mudou
            if (addressData.uf) {
              setAvailableCities(getCitiesByState(addressData.uf));
            }

            // Limpar erro de CEP se houver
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
      // Resetar referência do último CEP buscado se o usuário alterar manualmente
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

    // Limpar erro do campo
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
      newErrors.street_address = 'Endereço é obrigatório';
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
    navigate('/user/addresses');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const cleanCEP = formData.postal_code.replace(/\D/g, '');

      if (isEditing && id) {
        await updateAddress.mutateAsync({
          id,
          label: formData.label,
          street_address: formData.street_address,
          address_line_2: formData.address_line_2 || undefined,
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
          address_line_2: formData.address_line_2 || undefined,
          city: formData.city,
          state: formData.state,
          postal_code: cleanCEP,
          country: formData.country,
          recipient_name: formData.recipient_name || undefined,
          is_default: formData.is_default,
        });
      }

      navigate('/user/addresses');
    } catch (error) {
      console.error('Erro ao salvar endereço:', error);
      alert('Erro ao salvar endereço. Tente novamente.');
    }
  };

  if (isLoading && isEditing) {
    return (
      <div className={s['user-address-form']}>
        <div className={s['loading-state']}>
          <div className={s['loading-spinner']}></div>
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
          className={s['btn-back']}
          onClick={handleCancel}
          title="Voltar para endereços"
        >
          <FiArrowLeft size={20} />
          Voltar
        </button>
        <h1>{isEditing ? 'Editar Endereço' : 'Novo Endereço'}</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={s['address-form']}>
        {/* Nome do Endereço */}
        <div className={s['form-group']}>
          <label htmlFor="label" className={s['form-label']}>
            Nome <span className={s.required}>*</span>
          </label>
          <input
            type="text"
            id="label"
            name="label"
            value={formData.label}
            onChange={handleChange}
            placeholder="Ex: Casa, Trabalho, Faculdade..."
            className={`${s['form-input']} ${errors.label ? s.error : ''}`}
          />
          {errors.label && <span className={s['error-message']}>{errors.label}</span>}
        </div>

        {/* CEP */}
        <div className={s['form-group']}>
          <label htmlFor="postal_code" className={s['form-label']}>
            CEP <span className={s.required}>*</span>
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
              className={`${s['form-input']} ${errors.postal_code ? s.error : ''}`}
            />
            {isLoadingCEP && (
              <FiLoader className={s['cep-loading-icon']} size={18} />
            )}
          </div>
          {errors.postal_code && <span className={s['error-message']}>{errors.postal_code}</span>}
          {!errors.postal_code && formData.postal_code.replace(/\D/g, '').length === 8 && !isLoadingCEP && (
            <span className={s['cep-hint']}>Digite o CEP para preencher automaticamente o endereço</span>
          )}
        </div>

        {/* Endereço */}
        <div className={s['form-group']}>
          <label htmlFor="street_address" className={s['form-label']}>
            Endereço <span className={s.required}>*</span>
          </label>
          <input
            type="text"
            id="street_address"
            name="street_address"
            value={formData.street_address}
            onChange={handleChange}
            placeholder="Rua, número, bairro..."
            className={`${s['form-input']} ${errors.street_address ? s.error : ''}`}
          />
          {errors.street_address && <span className={s['error-message']}>{errors.street_address}</span>}
        </div>

        {/* Complemento */}
        <div className={s['form-group']}>
          <label htmlFor="address_line_2" className={s['form-label']}>
            Complemento <span className={s.optional}>(opcional)</span>
          </label>
          <input
            type="text"
            id="address_line_2"
            name="address_line_2"
            value={formData.address_line_2}
            onChange={handleChange}
            placeholder="Apartamento, sala, andar..."
            className={s['form-input']}
          />
        </div>

        {/* Estado */}
        <div className={s['form-group']}>
          <label htmlFor="state" className={s['form-label']}>
            Estado <span className={s.required}>*</span>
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
          {errors.state && <span className={s['error-message']}>{errors.state}</span>}
        </div>

        {/* Cidade */}
        <div className={s['form-group']}>
          <label htmlFor="city" className={s['form-label']}>
            Cidade <span className={s.required}>*</span>
          </label>
          <select
            id="city"
            name="city"
            value={formData.city}
            onChange={handleChange}
            disabled={!formData.state}
            className={`${s['form-select']} ${errors.city ? s.error : ''}`}
          >
            <option value="">
              {formData.state ? 'Selecione a Cidade' : 'Selecione o Estado primeiro'}
            </option>
            {availableCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          {errors.city && <span className={s['error-message']}>{errors.city}</span>}
        </div>

        {/* País */}
        <div className={s['form-group']}>
          <label htmlFor="country" className={s['form-label']}>
            País
          </label>
          <input
            type="text"
            id="country"
            name="country"
            value={formData.country}
            onChange={handleChange}
            className={s['form-input']}
            readOnly
          />
        </div>

        {/* Nome do Destinatário */}
        <div className={s['form-group']}>
          <label htmlFor="recipient_name" className={s['form-label']}>
            Nome do Destinatário <span className={s.optional}>(opcional)</span>
          </label>
          <input
            type="text"
            id="recipient_name"
            name="recipient_name"
            value={formData.recipient_name}
            onChange={handleChange}
            placeholder="Nome completo do destinatário"
            className={s['form-input']}
          />
        </div>

        {/* Endereço Padrão */}
        <div className={`${s['form-group']} ${s['checkbox-group']}`}>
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

        {/* Form Actions */}
        <div className={s['form-actions']}>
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

