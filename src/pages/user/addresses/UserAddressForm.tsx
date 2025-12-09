import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { BRAZILIAN_STATES, getCitiesByState } from '@utils/address-validation';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import './UserAddressForm.css';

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

  // Carregar dados do endereço se estiver editando
  useEffect(() => {
    if (existingAddress) {
      setFormData({
        label: existingAddress.label || '',
        street_address: existingAddress.street_address,
        address_line_2: existingAddress.address_line_2 || '',
        city: existingAddress.city,
        state: existingAddress.state,
        postal_code: existingAddress.postal_code,
        country: existingAddress.country,
        recipient_name: existingAddress.recipient_name || '',
        is_default: existingAddress.is_default,
      });
      // Carregar cidades do estado selecionado
      if (existingAddress.state) {
        setAvailableCities(getCitiesByState(existingAddress.state));
      }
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

  // Formatar CEP
  const formatCEP = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (cleanValue.length <= 5) {
      return cleanValue;
    }
    return `${cleanValue.substring(0, 5)}-${cleanValue.substring(5, 8)}`;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'postal_code') {
      setFormData(prev => ({
        ...prev,
        [name]: formatCEP(value),
      }));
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
      <div className="user-address-form">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando endereço...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-address-form">
      {/* Header */}
      <div className="form-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/user/addresses')}
        >
          <FiArrowLeft size={20} />
          Voltar
        </button>
        <h1 className="form-title">
          {isEditing ? 'Editar Endereço' : 'Novo Endereço'}
        </h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="address-form">
        {/* Nome do Endereço */}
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
            className={`form-input ${errors.label ? 'error' : ''}`}
          />
          {errors.label && <span className="error-message">{errors.label}</span>}
        </div>

        {/* CEP */}
        <div className="form-group">
          <label htmlFor="postal_code" className="form-label">
            CEP <span className="required">*</span>
          </label>
          <input
            type="text"
            id="postal_code"
            name="postal_code"
            value={formData.postal_code}
            onChange={handleChange}
            placeholder="00000-000"
            maxLength={9}
            className={`form-input ${errors.postal_code ? 'error' : ''}`}
          />
          {errors.postal_code && <span className="error-message">{errors.postal_code}</span>}
        </div>

        {/* Endereço */}
        <div className="form-group">
          <label htmlFor="street_address" className="form-label">
            Endereço <span className="required">*</span>
          </label>
          <input
            type="text"
            id="street_address"
            name="street_address"
            value={formData.street_address}
            onChange={handleChange}
            placeholder="Rua, número, bairro..."
            className={`form-input ${errors.street_address ? 'error' : ''}`}
          />
          {errors.street_address && <span className="error-message">{errors.street_address}</span>}
        </div>

        {/* Complemento */}
        <div className="form-group">
          <label htmlFor="address_line_2" className="form-label">
            Complemento <span className="optional">(opcional)</span>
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

        {/* Estado */}
        <div className="form-group">
          <label htmlFor="state" className="form-label">
            Estado <span className="required">*</span>
          </label>
          <select
            id="state"
            name="state"
            value={formData.state}
            onChange={handleChange}
            className={`form-select ${errors.state ? 'error' : ''}`}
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

        {/* Cidade */}
        <div className="form-group">
          <label htmlFor="city" className="form-label">
            Cidade <span className="required">*</span>
          </label>
          <select
            id="city"
            name="city"
            value={formData.city}
            onChange={handleChange}
            disabled={!formData.state}
            className={`form-select ${errors.city ? 'error' : ''}`}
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
          {errors.city && <span className="error-message">{errors.city}</span>}
        </div>

        {/* País */}
        <div className="form-group">
          <label htmlFor="country" className="form-label">
            País
          </label>
          <input
            type="text"
            id="country"
            name="country"
            value={formData.country}
            onChange={handleChange}
            className="form-input"
            readOnly
          />
        </div>

        {/* Nome do Destinatário */}
        <div className="form-group">
          <label htmlFor="recipient_name" className="form-label">
            Nome do Destinatário <span className="optional">(opcional)</span>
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
        <div className="form-group checkbox-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="is_default"
              checked={formData.is_default}
              onChange={handleChange}
              className="checkbox-input"
            />
            <span>Definir como endereço padrão</span>
          </label>
        </div>

        {/* Submit Button */}
        <div className="form-actions">
          <button
            type="submit"
            className="btn-submit"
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

