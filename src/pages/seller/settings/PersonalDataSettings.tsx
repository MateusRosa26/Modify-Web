import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerPersonalData } from '@hooks/seller/use-seller-personal-data';
import { useDeleteSellerAccount } from '@hooks/seller/use-delete-seller-account';
import { validateStrongPassword } from '@utils/validation';
import { parseLegacyStreetAddress } from '@utils/address-parser';
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
import { FiEye, FiEyeOff, FiX, FiArrowLeft, FiAlertTriangle } from 'react-icons/fi';
import s from './PersonalDataSettings.module.css';

export const PersonalDataSettings: React.FC = () => {
  const navigate = useNavigate();
  const messageRef = useRef<HTMLDivElement>(null);
  const { 
    personalData, 
    isLoading, 
    updatePersonalDataAsync, 
    isUpdating,
    changePasswordAsync,
    isChangingPassword,
    refetch
  } = useSellerPersonalData();

  const deleteAccount = useDeleteSellerAccount();

  // Estado para modal de confirmação
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Estados para dados pessoais
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [instagram, setInstagram] = useState('');
  const [phone, setPhone] = useState('');
  const [brandName, setBrandName] = useState('');
  const [stateRegistration, setStateRegistration] = useState('');

  // Estados para endereço
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [noNumber, setNoNumber] = useState(false);
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  
  // Estados para busca de CEP
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const [lastFetchedCEP, setLastFetchedCEP] = useState('');

  // Estados para senha
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  
  // Estados para erros de validação de senha
  const [passwordErrors, setPasswordErrors] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Estados de mensagens
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Manter mensagem visível: scroll para o feedback quando houver mensagem
  useEffect(() => {
    if (message && messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [message]);

  // Carregar dados quando disponíveis
  useEffect(() => {
    if (personalData) {
      console.log('📋 Carregando dados pessoais:', personalData);
      
      setFirstName(personalData.first_name || '');
      setLastName(personalData.last_name || '');
      // Garantir que o instagram sempre comece com @ quando carregado
      const instagramValue = personalData.instagram_handle || '';
      setInstagram(instagramValue.startsWith('@') ? instagramValue : (instagramValue ? `@${instagramValue}` : ''));
      // Remover "Não informado" e deixar vazio para mostrar o placeholder
      const phoneValue = personalData.phone || '';
      setPhone(phoneValue === 'Não informado' ? '' : phoneValue);
      setBrandName(personalData.brand_name || '');
      setStateRegistration(personalData.inscricao_estadual_municipal || '');

      // Carregar endereço (formato salvo: street_address pode ser "Rua X, 123")
      if (personalData.address) {
        const postal = personalData.address.postal_code || '';
        setCep(postal.length === 8 ? `${postal.slice(0, 5)}-${postal.slice(5)}` : postal);

        // Preferir colunas number/neighborhood diretas; cair em parser apenas se NULL (endereço legado)
        const directNumber = (personalData.address.number ?? '').trim();
        if (directNumber) {
          setStreet(personalData.address.street_address || '');
          if (directNumber === 'S/N') {
            setNumber('');
            setNoNumber(true);
          } else {
            setNumber(directNumber);
            setNoNumber(false);
          }
        } else {
          const parsed = parseLegacyStreetAddress(personalData.address.street_address);
          setStreet(parsed.street || personalData.address.street_address || '');
          setNumber(parsed.number);
          setNoNumber(false);
        }
        setComplement(personalData.address.address_line_2 || '');
        setNeighborhood(personalData.address.neighborhood ?? '');
        setCity(personalData.address.city || '');
        setState(personalData.address.state || '');
      } else if (personalData.cep) {
        const cepVal = personalData.cep.replace(/\D/g, '');
        setCep(cepVal.length === 8 ? `${cepVal.slice(0, 5)}-${cepVal.slice(5)}` : personalData.cep);
      }
    }
  }, [personalData]);

  // Forçar refetch ao montar
  useEffect(() => {
    refetch();
  }, []);

  // Formatar CEP (aceita colar com ou sem hífen; normaliza para só dígitos, máx 8)
  const formatCEP = (value: string) => {
    const numbers = value.replace(/\D/g, '').substring(0, 8);
    if (numbers.length <= 5) return numbers;
    return `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`;
  };

  // Função para buscar CEP via ViaCEP
  const fetchCEP = async (cepValue: string) => {
    const cleanCEP = cepValue.replace(/\D/g, '');
    if (cleanCEP.length !== 8) return;
    
    // Evitar buscar novamente se já foi buscado o mesmo CEP
    if (cleanCEP === lastFetchedCEP && !isLoadingCEP) {
      return;
    }
    
    setIsLoadingCEP(true);
    setLastFetchedCEP(cleanCEP);
    
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await response.json();
      
      if (data.erro) {
        setMessage({ type: 'error', text: 'CEP não encontrado' });
        setIsLoadingCEP(false);
        return;
      }
      
      // Preencher campos automaticamente
      setStreet(data.logradouro || '');
      setCity(data.localidade || '');
      setState(data.uf || '');
      setNeighborhood(data.bairro || '');
      
      // Formatar CEP retornado
      if (data.cep) {
        setCep(formatCEP(data.cep));
      }
      
      // Limpar mensagem de erro se houver
      setMessage(null);
    } catch (error) {
      setMessage({ type: 'error', text: 'Erro ao buscar CEP. Tente novamente.' });
      setLastFetchedCEP(''); // Reset para permitir tentar novamente
    } finally {
      setIsLoadingCEP(false);
    }
  };

  const handleCEPChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCEP(e.target.value);
    setCep(formatted);
    
    // Buscar CEP automaticamente quando tiver 8 dígitos
    const cleanCEP = formatted.replace(/\D/g, '');
    if (cleanCEP.length === 8) {
      // Usar setTimeout para dar tempo do estado atualizar e evitar múltiplas chamadas
      setTimeout(() => {
        fetchCEP(formatted);
      }, 300); // Delay de 300ms para evitar chamadas enquanto usuário ainda está digitando
    }
  };

  // Formatar telefone
  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    }
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  };

  // Formatar CNPJ
  const formatCNPJ = (cnpj: string) => {
    if (!cnpj) return '';
    const numbers = cnpj.replace(/\D/g, '');
    if (numbers.length === 14) {
      return numbers.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return cnpj;
  };

  // Formatar CPF
  const formatCPF = (cpf: string) => {
    if (!cpf) return '';
    const numbers = cpf.replace(/\D/g, '');
    if (numbers.length === 11) {
      return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    return cpf;
  };

  // Formatar data de nascimento
  const formatBirthDate = (date: string) => {
    if (!date) return '';
    // Se estiver no formato ISO (YYYY-MM-DD), converter para DD/MM/YYYY
    if (date.includes('-')) {
      const [year, month, day] = date.split('-');
      return `${day}/${month}/${year}`;
    }
    // Se já estiver no formato DD/MM/YYYY, retornar como está
    return date;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setPhone(formatted);
  };

  // Buscar endereço por CEP ao sair do campo (onBlur)
  const handleCEPBlur = async () => {
    const cleanCEP = cep.replace(/\D/g, '');
    if (cleanCEP.length === 8) {
      await fetchCEP(cep);
    }
  };

  // Salvar apenas a seção "Dados Pessoais" (nome, sobrenome, telefone)
  const handleSaveDadosPessoais = async () => {
    try {
      setMessage(null);
      if (!firstName.trim()) {
        setMessage({ type: 'error', text: 'O nome é obrigatório' });
        return;
      }
      if (!phone.trim()) {
        setMessage({ type: 'error', text: 'O telefone é obrigatório' });
        return;
      }
      await updatePersonalDataAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.replace(/\D/g, ''),
      });
      setMessage({ type: 'success', text: 'Dados pessoais salvos com sucesso!' });
      await refetch();
      setTimeout(() => setMessage(null), 4000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ?? 'Erro ao salvar dados pessoais';
      setMessage({ type: 'error', text: msg });
    }
  };

  // Salvar apenas a seção "Dados da Empresa" (nome fantasia, inscrição estadual, Instagram)
  const handleSaveDadosEmpresa = async () => {
    try {
      setMessage(null);
      await updatePersonalDataAsync({
        brand_name: brandName.trim() || undefined,
        inscricao_estadual_municipal: stateRegistration.trim() || undefined,
        instagram_handle: instagram.trim().startsWith('@') ? instagram.trim().slice(1) : instagram.trim() || undefined,
      });
      setMessage({ type: 'success', text: 'Dados da empresa salvos com sucesso!' });
      await refetch();
      setTimeout(() => setMessage(null), 4000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ?? 'Erro ao salvar dados da empresa';
      setMessage({ type: 'error', text: msg });
    }
  };

  // Salvar apenas a seção "Endereço"
  const handleSaveEndereco = async () => {
    try {
      setMessage(null);
      const postalCode = cep.replace(/\D/g, '').trim();
      if (!postalCode || postalCode.length !== 8) {
        setMessage({ type: 'error', text: 'Informe um CEP válido (8 dígitos)' });
        return;
      }
      if (!street.trim()) {
        setMessage({ type: 'error', text: 'A rua é obrigatória' });
        return;
      }
      if (!noNumber && !number.trim()) {
        setMessage({ type: 'error', text: 'O número é obrigatório (ou marque "Sem número")' });
        return;
      }
      if (!neighborhood.trim()) {
        setMessage({ type: 'error', text: 'O bairro é obrigatório' });
        return;
      }
      if (!city.trim()) {
        setMessage({ type: 'error', text: 'A cidade é obrigatória' });
        return;
      }
      if (!state.trim() || state.trim().length !== 2) {
        setMessage({ type: 'error', text: 'Informe a UF (2 letras)' });
        return;
      }
      const resolvedNumber = noNumber ? 'S/N' : number.trim();

      await updatePersonalDataAsync({
        cep: postalCode,
        postal_code: postalCode,
        street_address: street.trim(),
        number: resolvedNumber,
        address_line_2: complement.trim() || undefined,
        neighborhood: neighborhood.trim(),
        city: city.trim(),
        state: state.trim().toUpperCase(),
      });
      setMessage({ type: 'success', text: 'Endereço salvo com sucesso!' });
      await refetch();
      setTimeout(() => setMessage(null), 4000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ?? 'Erro ao salvar endereço';
      setMessage({ type: 'error', text: msg });
    }
  };

  // Limpar erros quando o usuário começar a digitar
  const clearPasswordError = (field: 'currentPassword' | 'newPassword' | 'confirmPassword') => {
    setPasswordErrors(prev => ({ ...prev, [field]: '' }));
  };

  // Alterar senha
  const handleChangePassword = async () => {
    console.log('🔵 handleChangePassword chamado');
    try {
      setMessage(null);
      
      // Limpar erros anteriores
      setPasswordErrors({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });

      let hasErrors = false;

      // Validações com mensagens específicas por campo
      if (!currentPassword) {
        setPasswordErrors(prev => ({ ...prev, currentPassword: 'A senha atual é obrigatória' }));
        hasErrors = true;
      }

      if (!newPassword) {
        setPasswordErrors(prev => ({ ...prev, newPassword: 'A nova senha é obrigatória' }));
        hasErrors = true;
      } else {
        // Validar força da nova senha usando validateStrongPassword
        console.log('🔍 Validando força da senha...');
        const passwordValidation = validateStrongPassword(newPassword);
        if (!passwordValidation.isValid) {
          console.log('❌ Senha inválida:', passwordValidation.error);
          setPasswordErrors(prev => ({ ...prev, newPassword: passwordValidation.error || 'Senha inválida' }));
          hasErrors = true;
        }
      }

      if (!confirmPassword) {
        setPasswordErrors(prev => ({ ...prev, confirmPassword: 'A confirmação de senha é obrigatória' }));
        hasErrors = true;
      } else if (newPassword && newPassword !== confirmPassword) {
        setPasswordErrors(prev => ({ ...prev, confirmPassword: 'As senhas não coincidem' }));
        hasErrors = true;
      }

      if (hasErrors) {
        return;
      }

      console.log('✅ Validações passaram, chamando changePasswordAsync...');
      await changePasswordAsync({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      console.log('✅ Senha alterada com sucesso!');
      setMessage({ type: 'success', text: 'Senha alterada com sucesso!' });
      
      // Limpar campos e erros
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordErrors({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      
      setTimeout(() => {
        setMessage(null);
      }, 2000);
    } catch (error: any) {
      console.error('❌ Erro ao alterar senha:', error);
      
      // Definir erro específico baseado na mensagem
      if (error.message?.includes('Senha atual incorreta') || error.message?.includes('incorreta')) {
        setPasswordErrors(prev => ({ ...prev, currentPassword: 'Senha atual incorreta' }));
      } else if (error.message?.includes('coincidem')) {
        setPasswordErrors(prev => ({ ...prev, confirmPassword: 'As senhas não coincidem' }));
      } else {
        setMessage({ type: 'error', text: error.message || 'Erro ao alterar senha' });
      }
    }
  };

  // Função para deletar conta
  const handleDeleteAccount = async () => {
    try {
      setMessage(null);
      await deleteAccount.mutateAsync();
      setMessage({ type: 'success', text: 'Conta deletada com sucesso. Você será redirecionado...' });
      setTimeout(() => {
        navigate('/');
        window.location.reload();
      }, 2000);
    } catch (error: any) {
      console.error('Erro ao deletar conta:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'Erro ao deletar conta. Tente novamente ou entre em contato com o suporte.' 
      });
      setShowDeleteModal(false);
    }
  };

  if (isLoading) {
    return (
      <div className={s['personal-data-loading']}>
        <div className="loading-spinner"></div>
        <p>Carregando dados pessoais...</p>
      </div>
    );
  }

  return (
    <div className={s['personal-data-settings']}>
      <div className={s['personal-data-container']}>
        {/* Header */}
        <div className={s['personal-data-header']}>
          <button 
            className="btn-back"
            onClick={() => navigate('/vendedor')}
          >
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Informações Gerais</h1>
            </div>
          </div>
        </div>

        {/* Mensagem de feedback (sempre visível quando há sucesso/erro) */}
        {message && (
          <div
            ref={messageRef}
            id="personal-data-feedback"
            role="alert"
            className={`${s.message} ${s[message.type]}`}
            aria-live="polite"
          >
            {message.text}
          </div>
        )}

        {/* Conteúdo Principal */}
        <div className={s['personal-data-content']}>
          {/* Seção: Informações Gerais */}
          <section className={s['personal-info-section']}>
            <h2>Dados Pessoais</h2>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="firstName">
                  Nome <span className={s.required}>*</span>
                </label>
                <input
                  id="firstName"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Digite seu nome"
                />
              </div>

              <div className="form-group">
                <label htmlFor="lastName">Sobrenome</label>
                <input
                  id="lastName"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Digite seu sobrenome"
                />
              </div>
            </div>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="email">E-mail</label>
                <input
                  id="email"
                  type="email"
                  value={personalData?.email || 'Não informado'}
                  readOnly
                  className={s['readonly-field']}
                />
              </div>

              <div className="form-group">
                <label htmlFor="phone">
                  Telefone <span className={s.required}>*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="(00) 00000-0000"
                />
              </div>
            </div>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="birthDate">Data de Nascimento</label>
                <input
                  id="birthDate"
                  type="text"
                  value={personalData?.birth_date ? formatBirthDate(personalData.birth_date) : 'Não informado'}
                  readOnly
                  className={s['readonly-field']}
                />
              </div>
              <div className="form-group">
                {/* Espaço vazio para manter o layout em duas colunas */}
              </div>
            </div>

            <div className={s['section-actions']}>
              <button
                type="button"
                className={s['save-button']}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSaveDadosPessoais();
                }}
                disabled={isUpdating}
              >
                {isUpdating ? 'Salvando...' : 'Salvar esta seção'}
              </button>
            </div>
          </section>

          {/* Seção: Dados da Empresa */}
          <section className={s['personal-info-section']}>
            <h2>Dados da Empresa</h2>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="brandName">Nome Fantasia</label>
                <input
                  id="brandName"
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Nome fantasia da empresa"
                />
              </div>

              <div className="form-group">
                <label htmlFor="razaoSocial">Razão Social</label>
                <input
                  id="razaoSocial"
                  type="text"
                  value={
                    personalData?.first_name && personalData?.last_name
                      ? `${personalData.first_name} ${personalData.last_name}`.trim()
                      : personalData?.first_name || personalData?.last_name || 'Não informado'
                  }
                  readOnly
                  className={s['readonly-field']}
                />
              </div>
            </div>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="cnpj">CNPJ</label>
                <input
                  id="cnpj"
                  type="text"
                  value={personalData?.cnpj ? formatCNPJ(personalData.cnpj) : 'Não informado'}
                  readOnly
                  className={s['readonly-field']}
                />
              </div>

              <div className="form-group">
                <label htmlFor="cpf">CPF do Responsável</label>
                <input
                  id="cpf"
                  type="text"
                  value={personalData?.cpf ? formatCPF(personalData.cpf) : 'Não informado'}
                  readOnly
                  className={s['readonly-field']}
                />
              </div>
            </div>

            <div className={s['form-row']}>
              <div className="form-group">
                <label htmlFor="stateRegistration">Inscrição estadual</label>
                <input
                  id="stateRegistration"
                  type="text"
                  value={stateRegistration}
                  onChange={(e) => setStateRegistration(e.target.value)}
                  placeholder="Inscrição estadual"
                />
              </div>

              <div className="form-group">
                <label htmlFor="instagram">Instagram</label>
                <input
                  id="instagram"
                  type="text"
                  value={instagram}
                  onChange={(e) => {
                    let value = e.target.value;
                    // Garante que sempre comece com @
                    if (!value.startsWith('@')) {
                      value = value ? `@${value.replace(/@/g, '')}` : '';
                    }
                    // Remove @ duplicados no meio do texto
                    if (value) {
                      value = value.charAt(0) + value.slice(1).replace(/@/g, '');
                    }
                    setInstagram(value);
                  }}
                  onFocus={(e) => {
                    // Se estiver vazio, adiciona @ automaticamente
                    if (!instagram || instagram === '') {
                      setInstagram('@');
                      // Move o cursor para depois do @
                      setTimeout(() => {
                        e.target.setSelectionRange(1, 1);
                      }, 0);
                    }
                  }}
                  onKeyDown={(e) => {
                    // Impede deletar o @ quando estiver na posição 0 ou 1
                    if (e.key === 'Backspace' && instagram === '@') {
                      e.preventDefault();
                    }
                    if (e.key === 'Backspace' && instagram.length > 1 && (e.target as HTMLInputElement).selectionStart === 1) {
                      e.preventDefault();
                    }
                  }}
                  onBlur={() => {
                    // Se o valor for apenas @, limpa o campo para mostrar o placeholder
                    if (instagram === '@') {
                      setInstagram('');
                    }
                  }}
                  placeholder="@seu_instagram"
                />
              </div>
            </div>

            <div className={s['section-actions']}>
              <button
                type="button"
                className={s['save-button']}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSaveDadosEmpresa();
                }}
                disabled={isUpdating}
              >
                {isUpdating ? 'Salvando...' : 'Salvar esta seção'}
              </button>
            </div>
          </section>

          {/* Seção: Endereço */}
          <AddressIncompleteBanner
            show={isAddressIncomplete(personalData?.address)}
            message="Seu endereço cadastrado não tem número ou bairro separados. Atualize abaixo para que a etiqueta de envio dos seus pedidos saia completa."
          />
          <section className={s['address-section']}>
            <h2>Endereço</h2>

            <div className="form-group">
              <label htmlFor="cep">
                CEP <span className={s.required}>*</span>
                {isLoadingCEP && <span style={{ marginLeft: '8px', color: '#e6a57e', fontSize: '14px' }}>Buscando...</span>}
              </label>
              <input
                id="cep"
                type="text"
                value={cep}
                onChange={handleCEPChange}
                onPaste={(e) => {
                  const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').substring(0, 8);
                  const formatted = pasted.length <= 5 ? pasted : `${pasted.slice(0, 5)}-${pasted.slice(5, 8)}`;
                  e.preventDefault();
                  setCep(formatted);
                  if (pasted.length === 8) {
                    setTimeout(() => fetchCEP(formatted), 300);
                  }
                }}
                onBlur={handleCEPBlur}
                placeholder="00000-000"
                maxLength={9}
                disabled={isLoadingCEP}
              />
            </div>

            <div className={s['form-row']}>
              <div className={`form-group ${s['flex-2']}`}>
                <label htmlFor="street">
                  Rua <span className={s.required}>*</span>
                </label>
                <input
                  id="street"
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Nome da rua"
                />
              </div>

              <div className={`form-group ${s['flex-1']}`}>
                <label htmlFor="number">
                  Número <span className={s.required}>*</span>
                </label>
                <input
                  id="number"
                  type="text"
                  value={noNumber ? 'S/N' : number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="Ex: 123"
                  disabled={noNumber}
                />
                <label style={{ fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <input
                    type="checkbox"
                    checked={noNumber}
                    onChange={(e) => setNoNumber(e.target.checked)}
                  />
                  Sem número (S/N)
                </label>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="complement">Complemento</label>
              <input
                id="complement"
                type="text"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                placeholder="Apartamento, bloco, etc."
              />
            </div>

            <div className="form-group">
              <label htmlFor="neighborhood">
                Bairro <span className={s.required}>*</span>
              </label>
              <input
                id="neighborhood"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Nome do bairro"
              />
            </div>

            <div className={s['form-row']}>
              <div className={`form-group ${s['flex-2']}`}>
                <label htmlFor="city">
                  Cidade <span className={s.required}>*</span>
                </label>
                <input
                  id="city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Cidade"
                />
              </div>

              <div className={`form-group ${s['flex-1']}`}>
                <label htmlFor="state">
                  UF <span className={s.required}>*</span>
                </label>
                <input
                  id="state"
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value.toUpperCase())}
                  placeholder="UF"
                  maxLength={2}
                />
              </div>
            </div>

            <div className={s['section-actions']}>
              <button
                type="button"
                className={s['save-button']}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSaveEndereco();
                }}
                disabled={isUpdating}
              >
                {isUpdating ? 'Salvando...' : 'Salvar esta seção'}
              </button>
            </div>
          </section>

          {/* Seção: Segurança da Conta */}
          <section className={s['security-section']}>
            <h2>Segurança da Conta</h2>

            <div className="form-group">
              <label htmlFor="currentPassword">
                Senha Atual <span className={s.required}>*</span>
              </label>
              <div className={s['password-input-wrapper']}>
                <input
                  id="currentPassword"
                  type={showPasswords.current ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    clearPasswordError('currentPassword');
                  }}
                  placeholder="Digite sua senha atual"
                  className={passwordErrors.currentPassword ? 'input-error' : ''}
                />
                <button
                  type="button"
                  className={s['toggle-password']}
                  onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                  aria-label={showPasswords.current ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPasswords.current ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <span className={s['field-error']}>{passwordErrors.currentPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="newPassword">
                Nova Senha <span className={s.required}>*</span>
              </label>
              <div className={s['password-input-wrapper']}>
                <input
                  id="newPassword"
                  type={showPasswords.new ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    clearPasswordError('newPassword');
                    // Validar em tempo real se a senha é forte
                    if (e.target.value) {
                      const passwordValidation = validateStrongPassword(e.target.value);
                      if (!passwordValidation.isValid) {
                        setPasswordErrors(prev => ({ ...prev, newPassword: passwordValidation.error || 'Senha inválida' }));
                      }
                    }
                    // Limpar erro de confirmação se as senhas coincidem agora
                    if (confirmPassword && e.target.value === confirmPassword) {
                      clearPasswordError('confirmPassword');
                    }
                  }}
                  placeholder="Digite sua nova senha"
                  className={passwordErrors.newPassword ? 'input-error' : ''}
                />
                <button
                  type="button"
                  className={s['toggle-password']}
                  onClick={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                  aria-label={showPasswords.new ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPasswords.new ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {passwordErrors.newPassword && (
                <span className={s['field-error']}>{passwordErrors.newPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">
                Confirmar Nova Senha <span className={s.required}>*</span>
              </label>
              <div className={s['password-input-wrapper']}>
                <input
                  id="confirmPassword"
                  type={showPasswords.confirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearPasswordError('confirmPassword');
                    // Validar em tempo real se as senhas coincidem
                    if (e.target.value && newPassword && e.target.value !== newPassword) {
                      setPasswordErrors(prev => ({ ...prev, confirmPassword: 'As senhas não coincidem' }));
                    }
                  }}
                  placeholder="Confirme sua nova senha"
                  className={passwordErrors.confirmPassword ? 'input-error' : ''}
                />
                <button
                  type="button"
                  className={s['toggle-password']}
                  onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                  aria-label={showPasswords.confirm ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPasswords.confirm ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {passwordErrors.confirmPassword && (
                <span className={s['field-error']}>{passwordErrors.confirmPassword}</span>
              )}
            </div>

            <div className={s['section-actions']}>
              <button
                type="button"
                className={s['save-button']}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleChangePassword();
                }}
                disabled={isChangingPassword}
              >
                {isChangingPassword ? 'Alterando...' : 'Alterar Senha'}
              </button>
            </div>
          </section>
        </div>

        {/* Botão de deletar conta - sem card */}
        <div className={s['delete-account-section']}>
          <button
            className={s['delete-account-button']}
            onClick={() => setShowDeleteModal(true)}
            type="button"
          >
            Deletar Conta
          </button>
        </div>
      </div>

      {/* Modal de confirmação */}
      {showDeleteModal && (
        <div className={s['delete-modal-overlay']} onMouseDown={(e) => { if (e.target === e.currentTarget) setShowDeleteModal(false); }}>
          <div className={s['delete-modal-content']} onMouseDown={(e) => e.stopPropagation()}>
            <div className={s['delete-modal-header']}>
              <h2>Confirmar Exclusão de Conta</h2>
              <button
                className={s['delete-modal-close']}
                onClick={() => setShowDeleteModal(false)}
                type="button"
                aria-label="Fechar modal"
              >
                <FiX size={24} />
              </button>
            </div>
            
            <div className={s['delete-modal-body']}>
              <div className={s['delete-warning']}>
                <p className={s['delete-warning-title']}><FiAlertTriangle className={s['delete-warning-icon']} /> Atenção: Esta ação é irreversível!</p>
                <p className={s['delete-warning-text']}>
                  Ao confirmar a exclusão da sua conta, todos os seus dados serão permanentemente deletados, incluindo:
                </p>
                <ul className={s['delete-warning-list']}>
                  <li>Seu perfil de vendedor e informações pessoais</li>
                  <li>Todos os seus produtos cadastrados</li>
                  <li>Histórico de pedidos e vendas</li>
                  <li>Dados de analytics e estatísticas</li>
                  <li>Imagens e arquivos enviados</li>
                  <li>Configurações e preferências</li>
                </ul>
                <p className={s['delete-warning-text']}>
                  <strong>Esta ação não pode ser desfeita.</strong> Se você tem certeza que deseja prosseguir, clique em "Confirmar Exclusão".
                </p>
              </div>
            </div>

            <div className={s['delete-modal-footer']}>
              <button
                className={s['delete-modal-cancel']}
                onClick={() => setShowDeleteModal(false)}
                type="button"
                disabled={deleteAccount.isPending}
              >
                Cancelar
              </button>
              <button
                className={s['delete-modal-confirm']}
                onClick={handleDeleteAccount}
                type="button"
                disabled={deleteAccount.isPending}
              >
                {deleteAccount.isPending ? 'Deletando...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

