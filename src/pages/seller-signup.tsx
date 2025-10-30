import { useRouter, useLocalSearchParams } from "expo-router";
import {
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Modal,
} from "react-native";
import { WebView } from 'react-native-webview';
import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Ionicons } from "@expo/vector-icons";
// Removido - ImagePicker não é mais necessário
import {
  validateEmail,
  validateFullName,
  validatePhone,
  validateCNPJCPF,
  validateRazaoSocial,
  validateStoreName,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateAddress,
  validateBirthDateDDMMYYYY,
  formatPhone,
  formatCNPJCPF,
  useValidation
} from "../utils/validation";
import { useMPOAuth } from "../hooks/mercado-pago/use-mp-oauth";

// Função para aplicar máscara de CNPJ/CPF (mantida para compatibilidade)
const applyCNPJCPFMask = (value: string) => {
  return formatCNPJCPF(value);
};

// Função para aplicar máscara de telefone (mantida para compatibilidade)
const applyPhoneMask = (value: string) => {
  return formatPhone(value);
};

// Removido - seller tags são configuradas na loja, não no cadastro

export default function SellerSignUp() {
  const router = useRouter();
  const { validateForm } = useValidation();
  const { getMPOAuthURL } = useMPOAuth();
  const { step } = useLocalSearchParams<{ step?: string }>();
  
  // Estados do formulário
  const [currentStep, setCurrentStep] = useState(1);

  // Definir step inicial baseado no parâmetro da URL
  useEffect(() => {
    if (step) {
      const stepNumber = parseInt(step, 10);
      if (stepNumber >= 1 && stepNumber <= 3) {
        console.warn("🎯 Redirecionamento para step:", stepNumber);
        setCurrentStep(stepNumber);
      }
    }
  }, [step]);
  const [tipoVendedor, setTipoVendedor] = useState<'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('PESSOA_FISICA');
  const [formData, setFormData] = useState({
    // Passo 1: Email + Senha + Verificação
    email: "",
    password: "",
    confirmPassword: "",
    
    // Passo 2: Dados Completos + Inscrição
    fullName: "",
    phone: "",
    birthDate: "",
    
    // Documentos (condicionais)
    cpf: "",
    cnpj: "",
    razaoSocial: "",
    nomeFantasia: "",
    inscricao_estadual_municipal: "", // Nova campo para inscrição
    
    // Endereço (obrigatório)
    endereco_completo: "",
    cep: "",
    cidade: "",
    estado: "",
    
    // Instagram (opcional - uso interno)
    instagram: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [mercadoPagoAuthorized, setMercadoPagoAuthorized] = useState(false);
  const [showWebView, setShowWebView] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState('');

  // Função para atualizar campos do formulário
  const handleInputChange = (field: string, value: string) => {
    let processedValue = value;

    // Aplicar máscaras
    if (field === 'cpf' || field === 'cnpj') {
      processedValue = applyCNPJCPFMask(value);
    } else if (field === 'phone') {
      processedValue = applyPhoneMask(value);
    } else if (field === 'cep') {
      // Máscara de CEP
      processedValue = value.replace(/\D/g, '').replace(/(\d{5})(\d)/, '$1-$2');
    } else if (field === 'birthDate') {
      // Máscara de data DD/MM/AAAA
      processedValue = value.replace(/\D/g, '').replace(/(\d{2})(\d{2})(\d{4})/, '$1/$2/$3');
    }

    setFormData(prev => ({ ...prev, [field]: processedValue }));
    
    // Limpar erro do campo quando usuário começa a digitar
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  // Função para buscar CEP
  const fetchCEP = async (cep: string) => {
    const cleanCEP = cep.replace(/\D/g, '');
    if (cleanCEP.length !== 8) return;
    
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await response.json();
      
      if (data.erro) {
        Alert.alert('Erro', 'CEP não encontrado');
        return;
      }
      
      setFormData(prev => ({
        ...prev,
        endereco_completo: `${data.logradouro}, ${data.bairro}, ${data.localidade} - ${data.uf}`,
        cep: data.cep
      }));
    } catch (error) {
      Alert.alert('Erro', 'Erro ao buscar CEP');
    }
  };

  // Removido - seleção de imagens movida para configuração da loja

  // Removido - seller tags são configuradas na loja

  // Função para validar campos da etapa atual
  const validateCurrentStep = () => {
    let validationFields: Record<string, { value: string; validator: (value: string) => any }> = {};
    
    switch (currentStep) {
      case 1:
        // Passo 1: Email + Senha + Verificação
        validationFields = {
          email: { value: formData.email, validator: validateEmail },
          password: { value: formData.password, validator: validateStrongPassword },
          confirmPassword: { 
            value: formData.confirmPassword, 
            validator: (value: string) => validatePasswordConfirmation(formData.password, value)
          },
        };
        break;
        
      case 2:
        // Passo 2: Dados Completos + Inscrição
        validationFields = {
          fullName: { value: formData.fullName, validator: validateFullName },
          phone: { value: formData.phone, validator: validatePhone },
          birthDate: { value: formData.birthDate, validator: validateBirthDateDDMMYYYY },
          cep: { value: formData.cep, validator: (value: string) => value.length >= 8 ? null : "CEP deve ter 8 dígitos" },
          endereco_completo: { value: formData.endereco_completo, validator: validateAddress },
        };
        
        // Adicionar validação específica para CPF ou CNPJ
        if (tipoVendedor === 'PESSOA_FISICA') {
          validationFields.cpf = { value: formData.cpf, validator: validateCNPJCPF };
        } else {
          validationFields.cnpj = { value: formData.cnpj, validator: validateCNPJCPF };
          if (formData.nomeFantasia) {
            validationFields.nomeFantasia = { value: formData.nomeFantasia, validator: validateRazaoSocial };
          }
          // Inscrição obrigatória para CNPJ
          if (!formData.inscricao_estadual_municipal) {
            setErrors({ inscricao_estadual_municipal: "Inscrição estadual ou municipal é obrigatória para CNPJ" });
            return false;
          }
        }
        break;
        
      case 3:
        // Passo 3: Mercado Pago
        // TODO: implementar validação
        break;
    }

    const { isValid, errors } = validateForm(validationFields);
    setErrors(errors);
    return isValid;
  };

  // Função para próxima etapa
  const nextStep = () => {
    if (validateCurrentStep()) {
      setCurrentStep(prev => Math.min(prev + 1, 3));
    }
  };

  // Função para etapa anterior
  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  // Função para autorização do Mercado Pago (placeholder para implementação futura)
  const handleMercadoPagoAuthorization = async () => {
    // TODO: Implementar integração real com Mercado Pago
    // Esta função será implementada pela pessoa responsável pela integração
    console.log("Iniciando autorização Mercado Pago...");
    // setMercadoPagoAuthorized(true); // Será chamado após sucesso da autorização
  };

  // Função para processar cada passo
  const handleStepAction = async () => {
    // TODO: descomentar linhas abaixo
    if (!validateCurrentStep()) {
      Alert.alert("Erro", "Por favor, corrija os erros no formulário");
      return;
    }

    setIsRegisterLoading(true);
    
    try {
      if (currentStep === 1) {
        // Passo 1: Criar usuário básico + verificação de email
        await handleStep1();
      } else if (currentStep === 2) {
        // Passo 2: Atualizar dados completos
        await handleStep2();
      } else if (currentStep === 3) {
        // Passo 3: Conectar Mercado Pago
        await handleStep3();
      }
    } catch (err) {
      console.log("Erro inesperado:", err);
      Alert.alert("Erro", "Erro inesperado ao processar etapa");
    } finally {
      setIsRegisterLoading(false);
    }
  };

  // Passo 1: Criar usuário básico
  const handleStep1 = async () => {
    console.log("Passo 1: Criando usuário básico com email:", formData.email);

    const { error, data } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          username: formData.email,
          user_type: "SELLER",
        },
      },
    });

    if (error) {
      console.log("Erro no signUp:", error);
      Alert.alert("Erro", error.message || "Erro ao criar conta");
      return;
    }

    if (data.user) {
      // Criar registro básico na tabela users
      const { error: insertError } = await supabase
        .from("users")
        .insert([
        {
          id: data.user.id,
          email: formData.email,
          username: formData.email,
          user_type: "SELLER",
          first_name: 'Temporário', // Campo obrigatório temporário
          last_name: 'Usuário', // Campo obrigatório temporário
          phone: '11999999999', // Campo obrigatório temporário
          birth_date: '1990-01-01', // Campo obrigatório temporário
          cpf: '00000000000', // Campo obrigatório temporário
          is_verified: false,
          is_email_verified: false,
          is_active: true,
          mp_connected: false, // Novo campo
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        ]);

      if (insertError) {
        console.log("Erro ao inserir na tabela users:", insertError);
        // ROLLBACK: Deletar usuário da tabela users para evitar órfão
        try {
          await supabase.from('users').delete().eq('id', data.user.id);
        } catch (deleteError) {
          console.log("Erro ao deletar usuário órfão:", deleteError);
        }
        Alert.alert("Erro", "Erro ao salvar dados do usuário");
        return;
      }

      console.log("Usuário criado com sucesso! Verifique seu email para confirmar a conta.");
      
      // Avançar para próxima etapa
      setCurrentStep(2);
    }
  };

  // Passo 2: Atualizar dados completos
  const handleStep2 = async () => {
    console.log("Passo 2: Atualizando dados completos");

    // Separar nome completo
    const nameParts = formData.fullName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');

    // Converter data de nascimento
    const dateParts = formData.birthDate.split('/');
    const birthDateISO = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

    // Atualizar tabela users
    const { error: userError } = await supabase
      .from("users")
      .update({
        first_name: firstName,
        last_name: lastName,
        phone: formData.phone.replace(/\D/g, ''),
        birth_date: birthDateISO,
        updated_at: new Date().toISOString(),
      })
      .eq('email', formData.email);

    if (userError) {
      console.log("Erro ao atualizar usuário:", userError);
      Alert.alert("Erro", "Erro ao atualizar dados do usuário");
      return;
    }

    // Atualizar seller_profile
    const { error: profileError } = await supabase
      .from("seller_profiles")
      .update({
        brand_name: formData.nomeFantasia || formData.fullName,
        razao_social: formData.fullName,
        nome_fantasia: formData.nomeFantasia,
        store_address: formData.endereco_completo,
        cpf: tipoVendedor === 'PESSOA_FISICA' ? formData.cpf : null,
        cnpj: tipoVendedor === 'PESSOA_JURIDICA' ? formData.cnpj : null,
        endereco_completo: formData.endereco_completo,
        cep: formData.cep,
        instagram_handle: formData.instagram,
        inscricao_estadual_municipal: tipoVendedor === 'PESSOA_JURIDICA' ? formData.inscricao_estadual_municipal : null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', (await supabase.auth.getUser()).data.user?.id);

    if (profileError) {
      console.log("Erro ao atualizar perfil:", profileError);
      Alert.alert("Erro", "Erro ao atualizar perfil de vendedor");
      return;
    }

    Alert.alert(
      "Sucesso!", 
      "Dados atualizados! Agora vamos conectar com o Mercado Pago.",
      [
        {
          text: "OK",
          onPress: () => setCurrentStep(3)
        }
      ]
    );
  };

  // Passo 3: Conectar Mercado Pago
  const handleStep3 = async () => {
    console.log("Passo 3: Conectando Mercado Pago");
    const mpOAuthURL = await getMPOAuthURL();
    console.log("mpOAuthURL:", mpOAuthURL);

    if (mpOAuthURL) {
      setWebViewUrl(mpOAuthURL);
      setShowWebView(true);
    } else {
      Alert.alert("Erro", "Não foi possível obter a URL de autorização do Mercado Pago");
    }
  };

  // Handler para quando a WebView carrega
  const handleWebViewLoad = () => {
    console.log("WebView carregada");
  };

  // Handler para mudanças de navegação na WebView
  const handleWebViewNavigationStateChange = (navState: any) => {
    console.log("Navegação WebView:", navState.url);
    
    // Verificar se a URL contém indicadores de sucesso ou erro
    if (navState.url.includes('success') || navState.url.includes('authorized')) {
      // Sucesso na autorização
      setShowWebView(false);
      setMercadoPagoAuthorized(true);
      
      // Atualizar mp_connected = true
      updateMercadoPagoConnection(true);
    } else if (navState.url.includes('error') || navState.url.includes('denied')) {
      // Erro na autorização
      setShowWebView(false);
      Alert.alert("Erro", "Autorização do Mercado Pago foi negada ou ocorreu um erro");
    }
  };

  // Handler para fechar a WebView
  const handleCloseWebView = () => {
    setShowWebView(false);
  };

  // Função para atualizar conexão do Mercado Pago
  const updateMercadoPagoConnection = async (connected: boolean) => {
    const { error } = await supabase
      .from("users")
      .update({
        mp_connected: connected,
        updated_at: new Date().toISOString(),
      })
      .eq('email', formData.email);

    if (error) {
      console.log("Erro ao atualizar MP:", error);
      Alert.alert("Erro", "Erro ao conectar Mercado Pago");
      return;
    }

    if (connected) {
      Alert.alert(
        "Sucesso!", 
        "Mercado Pago conectado! Sua conta está ativa.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/seller-dashboard")
          }
        ]
      );
    }
  };

  // Renderizar etapa atual
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <View className="space-y-4">
            <Text className="text-lg font-bold text-text-primary mb-4">
              Passo 1: Email e Senha
            </Text>
            
            <Text className="text-sm text-neutral-600 mb-6">
              Vamos começar criando sua conta de vendedor
            </Text>
            
            {/* E-mail */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                E-mail de Cadastro <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.email ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder="exemplo@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={formData.email}
                  onChangeText={(value) => handleInputChange('email', value)}
                />
              </View>
              {errors.email && <Text className="text-error-500 text-sm mt-1">{errors.email}</Text>}
            </View>

            {/* Senha */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Senha <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 flex-row items-center ${errors.password ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="flex-1 text-base"
                  placeholder="Mínimo 8 caracteres"
                  secureTextEntry={!showPassword}
                  value={formData.password}
                  onChangeText={(value) => handleInputChange('password', value)}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons 
                    name={showPassword ? "eye-off" : "eye"} 
                    size={20} 
                    color="#666" 
                  />
                </TouchableOpacity>
              </View>
              {errors.password && <Text className="text-error-500 text-sm mt-1">{errors.password}</Text>}
            </View>

            {/* Confirmar Senha */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Confirmar Senha <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 flex-row items-center ${errors.confirmPassword ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="flex-1 text-base"
                  placeholder="Digite a senha novamente"
                  secureTextEntry={!showConfirmPassword}
                  value={formData.confirmPassword}
                  onChangeText={(value) => handleInputChange('confirmPassword', value)}
                />
                <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                  <Ionicons 
                    name={showConfirmPassword ? "eye-off" : "eye"} 
                    size={20} 
                    color="#666" 
                  />
                </TouchableOpacity>
              </View>
              {errors.confirmPassword && <Text className="text-error-500 text-sm mt-1">{errors.confirmPassword}</Text>}
            </View>
          </View>
        );

      case 2:
        return (
          <View className="space-y-4">
            <Text className="text-lg font-bold text-text-primary mb-4">
              Passo 2: Dados Completos
            </Text>
            
            <Text className="text-sm text-neutral-600 mb-6">
              Agora vamos completar suas informações
            </Text>

            {/* Tipo de Vendedor */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Tipo de Vendedor
              </Text>
              <View className="space-y-3">
                <TouchableOpacity 
                  onPress={() => setTipoVendedor('PESSOA_FISICA')}
                  className={`p-4 border rounded-lg ${tipoVendedor === 'PESSOA_FISICA' ? 'border-primary-500 bg-primary-50' : 'border-neutral-300'}`}
                >
                  <Text className="font-medium text-base">Pessoa Física (CPF)</Text>
                  <Text className="text-sm text-neutral-600 mt-1">Vendedor individual</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  onPress={() => setTipoVendedor('PESSOA_JURIDICA')}
                  className={`p-4 border rounded-lg ${tipoVendedor === 'PESSOA_JURIDICA' ? 'border-primary-500 bg-primary-50' : 'border-neutral-300'}`}
                >
                  <Text className="font-medium text-base">Pessoa Jurídica (CNPJ)</Text>
                  <Text className="text-sm text-neutral-600 mt-1">Empresa ou MEI</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Nome Completo / Razão Social */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                {tipoVendedor === 'PESSOA_FISICA' ? 'Nome Completo' : 'Razão Social'} <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.fullName ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder={tipoVendedor === 'PESSOA_FISICA' ? 'Nome e sobrenome' : 'Razão social da empresa'}
                  autoCapitalize="words"
                  value={formData.fullName}
                  onChangeText={(value) => handleInputChange('fullName', value)}
                />
              </View>
              {errors.fullName && <Text className="text-error-500 text-sm mt-1">{errors.fullName}</Text>}
            </View>

            {/* CPF / CNPJ */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                {tipoVendedor === 'PESSOA_FISICA' ? 'CPF' : 'CNPJ'} <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.cpf || errors.cnpj ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder={tipoVendedor === 'PESSOA_FISICA' ? '000.000.000-00' : '00.000.000/0000-00'}
                  keyboardType="numeric"
                  value={tipoVendedor === 'PESSOA_FISICA' ? formData.cpf : formData.cnpj}
                  onChangeText={(value) => handleInputChange(tipoVendedor === 'PESSOA_FISICA' ? 'cpf' : 'cnpj', value)}
                />
              </View>
              {(errors.cpf || errors.cnpj) && <Text className="text-error-500 text-sm mt-1">{errors.cpf || errors.cnpj}</Text>}
            </View>

            {/* Nome Fantasia (só para PJ) */}
            {tipoVendedor === 'PESSOA_JURIDICA' && (
              <View>
                <Text className="text-sm font-medium text-text-secondary mb-2">
                  Nome Fantasia <Text className="text-text-muted">(Opcional)</Text>
                </Text>
                <View className="border border-neutral-300 rounded-lg px-4 py-3">
                  <TextInput
                    className="text-base"
                    placeholder="Nome fantasia da empresa"
                    autoCapitalize="words"
                    value={formData.nomeFantasia}
                    onChangeText={(value) => handleInputChange('nomeFantasia', value)}
                  />
                </View>
              </View>
            )}

            {/* Inscrição Estadual/Municipal (só para CNPJ) */}
            {tipoVendedor === 'PESSOA_JURIDICA' && (
              <View>
                <Text className="text-sm font-medium text-text-secondary mb-2">
                  Inscrição Estadual ou Municipal <Text className="text-error-500">*</Text>
                </Text>
                <View className={`border rounded-lg px-4 py-3 ${errors.inscricao_estadual_municipal ? 'border-error-500' : 'border-neutral-300'}`}>
                  <TextInput
                    className="text-base"
                    placeholder="Inscrição estadual ou municipal"
                    autoCapitalize="characters"
                    value={formData.inscricao_estadual_municipal}
                    onChangeText={(value) => handleInputChange('inscricao_estadual_municipal', value)}
                  />
                </View>
                {errors.inscricao_estadual_municipal && <Text className="text-error-500 text-sm mt-1">{errors.inscricao_estadual_municipal}</Text>}
              </View>
            )}

            {/* Telefone */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Telefone Celular <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.phone ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder="(11) 99999-9999"
                  keyboardType="phone-pad"
                  value={formData.phone}
                  onChangeText={(value) => handleInputChange('phone', value)}
                />
              </View>
              {errors.phone && <Text className="text-error-500 text-sm mt-1">{errors.phone}</Text>}
            </View>

            {/* Data de Nascimento */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Data de Nascimento <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.birthDate ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder="DD/MM/AAAA"
                  keyboardType="numeric"
                  value={formData.birthDate}
                  onChangeText={(value) => handleInputChange('birthDate', value)}
                />
              </View>
              {errors.birthDate && <Text className="text-error-500 text-sm mt-1">{errors.birthDate}</Text>}
              <Text className="text-xs text-text-muted mt-1">
                Você deve ter pelo menos 18 anos para se cadastrar
              </Text>
            </View>

            {/* CEP */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                CEP <Text className="text-error-500">*</Text>
              </Text>
              <View className="flex-row space-x-2">
                <View className={`flex-1 border rounded-lg px-4 py-3 ${errors.cep ? 'border-error-500' : 'border-neutral-300'}`}>
                  <TextInput
                    className="text-base"
                    placeholder="00000-000"
                    keyboardType="numeric"
                    value={formData.cep}
                    onChangeText={(value) => handleInputChange('cep', value)}
                  />
                </View>
                <TouchableOpacity 
                  onPress={() => fetchCEP(formData.cep)}
                  className="px-4 py-3 bg-primary-500 rounded-lg"
                >
                  <Text className="text-white font-medium">Buscar</Text>
                </TouchableOpacity>
              </View>
              {errors.cep && <Text className="text-error-500 text-sm mt-1">{errors.cep}</Text>}
            </View>

            {/* Endereço Completo */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Endereço Completo <Text className="text-error-500">*</Text>
              </Text>
              <View className={`border rounded-lg px-4 py-3 ${errors.endereco_completo ? 'border-error-500' : 'border-neutral-300'}`}>
                <TextInput
                  className="text-base"
                  placeholder="Endereço completo"
                  autoCapitalize="words"
                  value={formData.endereco_completo}
                  onChangeText={(value) => handleInputChange('endereco_completo', value)}
                />
              </View>
              {errors.endereco_completo && <Text className="text-error-500 text-sm mt-1">{errors.endereco_completo}</Text>}
            </View>

            {/* Instagram (opcional) */}
            <View>
              <Text className="text-sm font-medium text-text-secondary mb-2">
                Instagram <Text className="text-text-muted">(Opcional - uso interno)</Text>
              </Text>
              <View className="border border-neutral-300 rounded-lg px-4 py-3">
                <TextInput
                  className="text-base"
                  placeholder="@seuusuario"
                  autoCapitalize="none"
                  value={formData.instagram}
                  onChangeText={(value) => handleInputChange('instagram', value)}
                />
              </View>
            </View>
          </View>
        );

      case 3:
        return (
          <View className="space-y-6">
            <Text className="text-lg font-bold text-text-primary mb-4">
              Integração com Mercado Pago
            </Text>
            
            {/* Explicação dos benefícios */}
            <View className="bg-primary-50 border border-primary-200 rounded-lg p-4 mb-6">
              <View className="flex-row items-center mb-3">
                <Ionicons name="card" size={24} color="#10B981" />
                <Text className="text-lg font-bold text-primary-700 ml-2">
                  Receba pagamentos automaticamente
                </Text>
              </View>
              
              <Text className="text-sm text-primary-600 mb-3">
                Conecte sua conta do Mercado Pago para:
              </Text>
              
              <View className="space-y-2">
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text className="text-sm text-primary-600 ml-2">
                    Receber pagamentos automaticamente
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text className="text-sm text-primary-600 ml-2">
                    Relatórios financeiros integrados
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text className="text-sm text-primary-600 ml-2">
                    Processamento automático de comissões
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text className="text-sm text-primary-600 ml-2">
                    Split de pagamentos seguro
                  </Text>
                </View>
              </View>
            </View>

            {/* Status da autorização */}
            {mercadoPagoAuthorized ? (
              <View className="bg-success-50 border border-success-200 rounded-lg p-4 mb-6">
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                  <Text className="text-lg font-bold text-success-700 ml-2">
                    Mercado Pago Autorizado
                  </Text>
                </View>
                <Text className="text-sm text-success-600 mt-2">
                  Sua conta está conectada e pronta para receber pagamentos!
                </Text>
              </View>
            ) : (
              <View className="bg-warning-50 border border-warning-200 rounded-lg p-4 mb-6">
                <View className="flex-row items-center">
                  <Ionicons name="warning" size={24} color="#F59E0B" />
                  <Text className="text-lg font-bold text-warning-700 ml-2">
                    Autorização Necessária
                  </Text>
                </View>
                <Text className="text-sm text-warning-600 mt-2">
                  É obrigatório conectar sua conta do Mercado Pago para finalizar o cadastro.
                </Text>
              </View>
            )}

            {/* Botão de autorização */}
            <TouchableOpacity
              onPress={handleMercadoPagoAuthorization}
              disabled={mercadoPagoAuthorized}
              className={`py-4 px-6 rounded-lg flex-row items-center justify-center ${
                mercadoPagoAuthorized 
                  ? 'bg-success-500' 
                  : 'bg-primary-500'
              }`}
            >
              <Ionicons 
                name={mercadoPagoAuthorized ? "checkmark-circle" : "card"} 
                size={20} 
                color="white" 
              />
              <Text className="text-white font-bold ml-2">
                {mercadoPagoAuthorized ? 'Mercado Pago Conectado' : 'Conectar com Mercado Pago'}
              </Text>
            </TouchableOpacity>

            {/* Informações de segurança */}
            <View className="bg-neutral-50 border border-neutral-200 rounded-lg p-4">
              <View className="flex-row items-center mb-2">
                <Ionicons name="shield-checkmark" size={20} color="#6B7280" />
                <Text className="text-sm font-bold text-neutral-700 ml-2">
                  Segurança Garantida
                </Text>
              </View>
              <Text className="text-xs text-neutral-600">
                Suas informações são protegidas com criptografia de ponta a ponta. 
                O Mercado Pago é uma plataforma segura e confiável para processamento de pagamentos.
              </Text>
            </View>

            {/* Erro de validação */}
            {errors.mercadoPago && (
              <Text className="text-error-500 text-sm mt-2">{errors.mercadoPago}</Text>
            )}
          </View>
        );

      // Removido - dados da loja são configurados após o cadastro

      // Removido - campos de senha movidos para etapa 2
    }
  };

  return (
    <>
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-background-surface"
      >
      <ScrollView 
        className="flex-1 px-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header */}
        <View className="items-center pt-12 pb-8">
          <Image
            source={require("../assets/images/logo-modify-green.png")}
            className="w-32 h-16 mb-4"
            resizeMode="contain"
            accessibilityLabel="Logo Modify"
          />
          <Text className="text-2xl font-bold text-center text-text-primary">
            Criar Conta de Vendedor
          </Text>
          <Text className="text-sm text-text-muted text-center mt-2">
            Etapa {currentStep} de 3
          </Text>
        </View>

        {/* Indicador de Progresso */}
        <View className="flex-row mb-8">
          {[1, 2, 3].map((step) => (
            <View key={step} className="flex-1 flex-row items-center">
              <View
                className={`w-8 h-8 rounded-full items-center justify-center ${
                  step <= currentStep ? 'bg-brand-500' : 'bg-neutral-300'
                }`}
                style={{ borderRadius: 16 }}
              >
                <Text
                  className={`text-sm font-bold ${
                    step <= currentStep ? 'text-white' : 'text-text-muted'
                  }`}
                >
                  {step}
                </Text>
              </View>
              {step < 3 && (
                <View
                  className={`flex-1 h-1 mx-2 ${
                    step < currentStep ? 'bg-brand-500' : 'bg-neutral-300'
                  }`}
                />
              )}
            </View>
          ))}
        </View>

        {/* Formulário da Etapa Atual */}
        {renderStep()}

        {/* Botões de Navegação */}
        <View className="flex-row justify-between mt-8">
          {currentStep > 1 && (
            <TouchableOpacity
              onPress={prevStep}
              className="px-6 py-3 border border-neutral-300 rounded-lg"
            >
              <Text className="text-text-secondary font-medium">Anterior</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            onPress={handleStepAction}
            disabled={isRegisterLoading}
            className={`px-6 py-3 rounded-lg ml-auto ${isRegisterLoading ? 'bg-neutral-400' : 'bg-cta'}`}
          >
            {isRegisterLoading ? (
              <ActivityIndicator color="currentColor" />
            ) : (
              <Text className="text-white font-medium">
                {currentStep === 1 ? 'Criar Conta' : 
                 currentStep === 2 ? 'Atualizar Dados' : 
                 'Conectar Mercado Pago'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Link para Login */}
        <View className="flex-row items-center justify-center mt-6">
          <Text className="text-sm text-text-muted">
            Já tem uma conta?
          </Text>
          <TouchableOpacity onPress={() => router.push("/login")}>
            <Text className="font-bold ml-1 text-sm text-brand-500">
              Fazer login
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>

    {/* Modal com WebView para autorização do Mercado Pago */}
    <Modal
      visible={showWebView}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleCloseWebView}
    >
      <View className="flex-1 bg-background-surface">
        {/* Header do Modal */}
        <View className="flex-row items-center justify-between p-4 border-b border-neutral-200 bg-background-surface">
          <Text className="text-lg font-bold text-text-primary">
            Autorizar Mercado Pago
          </Text>
          <TouchableOpacity
            onPress={handleCloseWebView}
            className="p-2"
          >
            <Ionicons name="close" size={24} color="#737373" />
          </TouchableOpacity>
        </View>

        {/* WebView */}
        <WebView
          source={{ uri: webViewUrl }}
          onLoad={handleWebViewLoad}
          onNavigationStateChange={handleWebViewNavigationStateChange}
          style={{ flex: 1 }}
          startInLoadingState={true}
          renderLoading={() => (
            <View className="flex-1 justify-center items-center">
              <ActivityIndicator size="large" color="#10B981" />
              <Text className="text-text-secondary mt-4">
                Carregando autorização...
              </Text>
            </View>
          )}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.log('Erro na WebView:', nativeEvent);
            Alert.alert("Erro", "Erro ao carregar a página de autorização");
          }}
        />
      </View>
    </Modal>
    </>
  );
}
