// Sistema de validação centralizado para o aplicativo Modify
// Focado nas validações essenciais: telefone, data de nascimento, email e nome

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

// Validação de telefone brasileiro
export const validatePhone = (phone: string): ValidationResult => {
  if (!phone || phone.trim() === "") {
    return { isValid: false, error: "Telefone é obrigatório" };
  }

  // Remove todos os caracteres não numéricos
  const cleanPhone = phone.replace(/\D/g, "");

  // Validação para telefones brasileiros
  // Celular: 11 dígitos (DDD + 9 + 8 dígitos)
  // Fixo: 10 dígitos (DDD + 8 dígitos)
  if (cleanPhone.length < 10 || cleanPhone.length > 11) {
    return { isValid: false, error: "Telefone deve ter 10 ou 11 dígitos" };
  }

  // Validação de DDD (11-99)
  const ddd = parseInt(cleanPhone.substring(0, 2));
  if (ddd < 11 || ddd > 99) {
    return { isValid: false, error: "DDD inválido" };
  }

  // Para celular (11 dígitos), o 9º dígito deve ser 9
  if (cleanPhone.length === 11 && cleanPhone.charAt(2) !== "9") {
    return { isValid: false, error: "Celular deve começar com 9 após o DDD" };
  }

  return { isValid: true };
};

// Formatação de telefone brasileiro
export const formatPhone = (phone: string): string => {
  const cleanPhone = phone.replace(/\D/g, "");
  
  // Limitar a 11 dígitos (máximo para celular brasileiro)
  const limitedPhone = cleanPhone.substring(0, 11);

  if (limitedPhone.length === 11) {
    // Celular: (XX) 9XXXX-XXXX
    return limitedPhone.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  } else if (limitedPhone.length === 10) {
    // Fixo: (XX) XXXX-XXXX
    return limitedPhone.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  } else if (limitedPhone.length >= 7) {
    // Durante a digitação, aplicar formatação parcial
    if (limitedPhone.length <= 2) {
      return limitedPhone;
    } else if (limitedPhone.length <= 6) {
      return limitedPhone.replace(/(\d{2})(\d+)/, "($1) $2");
    } else if (limitedPhone.length <= 10) {
      // Telefone fixo durante digitação: (XX) XXXX-XXXX
      return limitedPhone.replace(/(\d{2})(\d{4})(\d+)/, "($1) $2-$3");
    }
  }

  return limitedPhone;
};

// Validação de data de nascimento
export const validateBirthDate = (date: string): ValidationResult => {
  if (!date || date.trim() === "") {
    return { isValid: false, error: "Data de nascimento é obrigatória" };
  }

  // Validação do formato YYYY-MM-DD
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) {
    return { isValid: false, error: "Data deve estar no formato YYYY-MM-DD" };
  }

  const birthDate = new Date(date);
  const today = new Date();

  // Verifica se a data é válida
  if (isNaN(birthDate.getTime())) {
    return { isValid: false, error: "Data inválida" };
  }

  // Verifica se não é uma data futura
  if (birthDate > today) {
    return { isValid: false, error: "Data de nascimento não pode ser futura" };
  }

  // Verifica se a pessoa tem pelo menos 18 anos
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  if (age < 18) {
    return { isValid: false, error: 'Você deve ter pelo menos 18 anos para se cadastrar' };
  }

  // Verifica se não é muito antiga (mais de 120 anos)
  if (age > 120) {
    return { isValid: false, error: "Data de nascimento inválida" };
  }

  return { isValid: true };
};

// Validação de email
export const validateEmail = (email: string): ValidationResult => {
  if (!email || email.trim() === "") {
    return { isValid: false, error: "Email é obrigatório" };
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: "Email inválido" };
  }

  // Validações adicionais de segurança
  if (email.length > 254) {
    return { isValid: false, error: "Email muito longo" };
  }

  if (email.includes("..") || email.startsWith(".") || email.endsWith(".")) {
    return { isValid: false, error: "Email contém caracteres inválidos" };
  }

  return { isValid: true };
};

// Validação de email para login (mais simples)
export const validateEmailForLogin = (email: string): ValidationResult => {
  if (!email || email.trim() === "") {
    return { isValid: false, error: "Email é obrigatório" };
  }

  // Validação básica de formato
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: "Formato de email inválido" };
  }

  return { isValid: true };
};

// Validação de senha para login (básica)
export const validatePasswordForLogin = (
  password: string
): ValidationResult => {
  if (!password || password.trim() === "") {
    return { isValid: false, error: "Senha é obrigatória" };
  }

  if (password.length < 1) {
    return { isValid: false, error: "Senha não pode estar vazia" };
  }

  return { isValid: true };
};

// Validação de senha forte (para cadastro)
export const validateStrongPassword = (password: string): ValidationResult => {
  if (!password || password.trim() === "") {
    return { isValid: false, error: "Senha é obrigatória" };
  }

  if (password.length < 8) {
    return { isValid: false, error: "Senha deve ter pelo menos 8 caracteres" };
  }

  if (!/[A-Z]/.test(password)) {
    return {
      isValid: false,
      error: "Senha deve conter pelo menos uma letra maiúscula",
    };
  }

  if (!/[a-z]/.test(password)) {
    return {
      isValid: false,
      error: "Senha deve conter pelo menos uma letra minúscula",
    };
  }

  if (!/\d/.test(password)) {
    return { isValid: false, error: "Senha deve conter pelo menos um número" };
  }

  // eslint-disable-next-line no-useless-escape -- \[ e \] necessários para match literal de [ e ]
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(password)) {
    return {
      isValid: false,
      error: "Senha deve conter pelo menos um símbolo (!@#$%^&*...)",
    };
  }

  return { isValid: true };
};

// Validação de confirmação de senha
export const validatePasswordConfirmation = (
  password: string,
  confirmPassword: string
): ValidationResult => {
  if (!confirmPassword || confirmPassword.trim() === "") {
    return { isValid: false, error: "Confirme sua senha" };
  }

  if (confirmPassword !== password) {
    return { isValid: false, error: "Senhas não coincidem" };
  }

  return { isValid: true };
};

// Validação de CNPJ/CPF
export const validateCNPJCPF = (value: string): ValidationResult => {
  if (!value || value.trim() === "") {
    return { isValid: false, error: "CNPJ/CPF é obrigatório" };
  }

  const numbers = value.replace(/\D/g, "");

  if (numbers.length === 11) {
    // Validar CPF
    if (/^(\d)\1{10}$/.test(numbers)) {
      return { isValid: false, error: "CPF inválido" };
    }

    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += parseInt(numbers[i]) * (10 - i);
    }
    let remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(numbers[9])) {
      return { isValid: false, error: "CPF inválido" };
    }

    sum = 0;
    for (let i = 0; i < 10; i++) {
      sum += parseInt(numbers[i]) * (11 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(numbers[10])) {
      return { isValid: false, error: "CPF inválido" };
    }

    return { isValid: true };
  } else if (numbers.length === 14) {
    // Validar CNPJ
    if (/^(\d)\1{13}$/.test(numbers)) {
      return { isValid: false, error: "CNPJ inválido" };
    }

    let sum = 0;
    let weight = 2;
    for (let i = 11; i >= 0; i--) {
      sum += parseInt(numbers[i]) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    let remainder = sum % 11;
    const digit1 = remainder < 2 ? 0 : 11 - remainder;

    if (parseInt(numbers[12]) !== digit1) {
      return { isValid: false, error: "CNPJ inválido" };
    }

    sum = 0;
    weight = 2;
    for (let i = 12; i >= 0; i--) {
      sum += parseInt(numbers[i]) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    remainder = sum % 11;
    const digit2 = remainder < 2 ? 0 : 11 - remainder;

    if (parseInt(numbers[13]) !== digit2) {
      return { isValid: false, error: "CNPJ inválido" };
    }

    return { isValid: true };
  }

  return { isValid: false, error: "CNPJ/CPF deve ter 11 ou 14 dígitos" };
};

// Validação de nome completo
export const validateFullName = (name: string): ValidationResult => {
  if (!name || name.trim() === "") {
    return { isValid: false, error: "Nome completo é obrigatório" };
  }

  if (name.trim().length < 2) {
    return { isValid: false, error: "Nome deve ter pelo menos 2 caracteres" };
  }

  // Verificar se tem pelo menos nome e sobrenome
  const nameParts = name
    .trim()
    .split(" ")
    .filter((part) => part.length > 0);
  if (nameParts.length < 2) {
    return { isValid: false, error: "Digite nome e sobrenome" };
  }

  // Verificar caracteres válidos (letras, espaços, hífens, apostrofes)
  const nameRegex = /^[a-zA-Z\u00C0-\u017F\s'-]+$/;
  if (!nameRegex.test(name)) {
    return { isValid: false, error: "Nome contém caracteres inválidos" };
  }

  return { isValid: true };
};

// Validação de endereço
export const validateAddress = (address: string): ValidationResult => {
  if (!address || address.trim() === "") {
    return { isValid: false, error: "Endereço é obrigatório" };
  }

  if (address.trim().length < 5) {
    return { isValid: false, error: "Endereço muito curto" };
  }

  return { isValid: true };
};

// Validação de CEP brasileiro
export const validateCEP = (cep: string): ValidationResult => {
  if (!cep || cep.trim() === "") {
    return { isValid: false, error: "CEP é obrigatório" };
  }

  // Remove caracteres não numéricos
  const cleanCEP = cep.replace(/\D/g, "");

  // CEP deve ter exatamente 8 dígitos
  if (cleanCEP.length !== 8) {
    return { isValid: false, error: "CEP deve ter 8 dígitos" };
  }

  return { isValid: true };
};

// Validação de razão social
export const validateRazaoSocial = (razaoSocial: string): ValidationResult => {
  if (!razaoSocial || razaoSocial.trim() === "") {
    return { isValid: false, error: "Razão social é obrigatória" };
  }

  if (razaoSocial.trim().length < 2) {
    return {
      isValid: false,
      error: "Razão social deve ter pelo menos 2 caracteres",
    };
  }

  return { isValid: true };
};

// Validação de nome da loja
export const validateStoreName = (storeName: string): ValidationResult => {
  if (!storeName || storeName.trim() === "") {
    return { isValid: false, error: "Nome da loja é obrigatório" };
  }

  if (storeName.trim().length < 2) {
    return {
      isValid: false,
      error: "Nome da loja deve ter pelo menos 2 caracteres",
    };
  }

  return { isValid: true };
};

// Validação de nome
export const validateName = (
  name: string,
  fieldName: string = "Nome"
): ValidationResult => {
  if (!name || name.trim() === "") {
    return { isValid: false, error: `${fieldName} é obrigatório` };
  }

  const trimmedName = name.trim();

  if (trimmedName.length < 2) {
    return {
      isValid: false,
      error: `${fieldName} deve ter pelo menos 2 caracteres`,
    };
  }

  if (trimmedName.length > 50) {
    return {
      isValid: false,
      error: `${fieldName} deve ter no máximo 50 caracteres`,
    };
  }

  // Validação de caracteres permitidos (letras, espaços, acentos, hífens)
  const nameRegex = /^[a-zA-ZÀ-ÿ\s\-']+$/;
  if (!nameRegex.test(trimmedName)) {
    return {
      isValid: false,
      error: `${fieldName} contém caracteres inválidos`,
    };
  }

  return { isValid: true };
};

// Validação de username
export const validateUsername = (username: string): ValidationResult => {
  if (!username || username.trim() === "") {
    return { isValid: false, error: "Username é obrigatório" };
  }

  const trimmedUsername = username.trim();

  if (trimmedUsername.length < 3) {
    return {
      isValid: false,
      error: "Username deve ter pelo menos 3 caracteres",
    };
  }

  if (trimmedUsername.length > 20) {
    return {
      isValid: false,
      error: "Username deve ter no máximo 20 caracteres",
    };
  }

  // Username deve conter apenas letras, números, underscores e hífens
  const usernameRegex = /^[a-zA-Z0-9_-]+$/;
  if (!usernameRegex.test(trimmedUsername)) {
    return {
      isValid: false,
      error: "Username pode conter apenas letras, números, _ e -",
    };
  }

  // Não pode começar ou terminar com _ ou -
  if (
    trimmedUsername.startsWith("_") ||
    trimmedUsername.startsWith("-") ||
    trimmedUsername.endsWith("_") ||
    trimmedUsername.endsWith("-")
  ) {
    return {
      isValid: false,
      error: "Username não pode começar ou terminar com _ ou -",
    };
  }

  return { isValid: true };
};

// Hook para validação em tempo real
export const useValidation = () => {
  const validateField = (
    value: string,
    validator: (value: string) => ValidationResult
  ) => {
    return validator(value);
  };

  const validateForm = (
    fields: Record<
      string,
      { value: string; validator: (value: string) => ValidationResult }
    >
  ) => {
    const errors: Record<string, string> = {};
    let isValid = true;

    for (const [fieldName, field] of Object.entries(fields)) {
      const result = field.validator(field.value);
      if (!result.isValid) {
        errors[fieldName] = result.error || "Campo inválido";
        isValid = false;
      }
    }

    return { isValid, errors };
  };

  return { validateField, validateForm };
};

// Validação de CPF (apenas CPF, não CNPJ)
export const validateCPF = (cpf: string): ValidationResult => {
  if (!cpf || cpf.trim() === "") {
    return { isValid: false, error: "CPF é obrigatório" };
  }

  const numbers = cpf.replace(/\D/g, "");
  if (numbers.length !== 11) {
    return { isValid: false, error: "CPF deve ter 11 dígitos" };
  }

  // Verificar se todos os dígitos são iguais
  if (/^(\d)\1{10}$/.test(numbers)) {
    return { isValid: false, error: "CPF inválido" };
  }

  // Validar primeiro dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(numbers[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(numbers[9])) {
    return { isValid: false, error: "CPF inválido" };
  }

  // Validar segundo dígito verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(numbers[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(numbers[10])) {
    return { isValid: false, error: "CPF inválido" };
  }

  return { isValid: true };
};

// Validação de data de nascimento (formato DD/MM/AAAA)
export const validateBirthDateDDMMYYYY = (date: string): ValidationResult => {
  if (!date || date.trim() === "") {
    return { isValid: false, error: "Data de nascimento é obrigatória" };
  }

  // Verificar formato DD/MM/AAAA
  const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
  if (!dateRegex.test(date)) {
    return { isValid: false, error: "Data deve estar no formato DD/MM/AAAA" };
  }

  // Converter formato DD/MM/AAAA para AAAA-MM-DD
  const parts = date.split("/");
  const day = parseInt(parts[0]);
  const month = parseInt(parts[1]) - 1; // Mês começa em 0
  const year = parseInt(parts[2]);

  const birthDate = new Date(year, month, day);
  const today = new Date();

  // Verificar se a data é válida
  if (
    birthDate.getDate() !== day ||
    birthDate.getMonth() !== month ||
    birthDate.getFullYear() !== year
  ) {
    return { isValid: false, error: "Data inválida" };
  }

  // Verificar se não é futura
  if (birthDate > today) {
    return { isValid: false, error: "Data de nascimento não pode ser futura" };
  }

  // Calcular idade
  const age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  let finalAge = age;
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    finalAge = age - 1;
  }

  // Verificar idade mínima
  if (finalAge < 18) {
    return { isValid: false, error: 'Você deve ter pelo menos 18 anos para se cadastrar' };
  }

  // Verificar idade máxima
  if (finalAge > 120) {
    return { isValid: false, error: "Data de nascimento inválida" };
  }

  return { isValid: true };
};

// Formatação de CNPJ/CPF
export const formatCNPJCPF = (value: string): string => {
  const numbers = value.replace(/\D/g, "");
  
  // Limitar CPF a 11 dígitos
  if (numbers.length <= 11) {
    const limitedNumbers = numbers.substring(0, 11);
    // CPF: 000.000.000-00 (14 caracteres com formatação)
    if (limitedNumbers.length <= 3) {
      return limitedNumbers;
    } else if (limitedNumbers.length <= 6) {
      return limitedNumbers.replace(/(\d{3})(\d+)/, "$1.$2");
    } else if (limitedNumbers.length <= 9) {
      return limitedNumbers.replace(/(\d{3})(\d{3})(\d+)/, "$1.$2.$3");
    } else {
      return limitedNumbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
  } else {
    // Limitar CNPJ a 14 dígitos
    const limitedNumbers = numbers.substring(0, 14);
    // CNPJ: 00.000.000/0000-00 (18 caracteres com formatação)
    if (limitedNumbers.length <= 2) {
      return limitedNumbers;
    } else if (limitedNumbers.length <= 5) {
      return limitedNumbers.replace(/(\d{2})(\d+)/, "$1.$2");
    } else if (limitedNumbers.length <= 8) {
      return limitedNumbers.replace(/(\d{2})(\d{3})(\d+)/, "$1.$2.$3");
    } else if (limitedNumbers.length <= 12) {
      return limitedNumbers.replace(/(\d{2})(\d{3})(\d{3})(\d+)/, "$1.$2.$3/$4");
    } else {
      return limitedNumbers.replace(
        /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
        "$1.$2.$3/$4-$5"
      );
    }
  }
};

// Formatação de CPF (apenas CPF)
export const formatCPF = (value: string): string => {
  const numbers = value.replace(/\D/g, "");
  return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
};

// Formatação de data DD/MM/AAAA
export const formatDateDDMMYYYY = (value: string): string => {
  const numbers = value.replace(/\D/g, "");
  if (numbers.length <= 2) {
    return numbers;
  } else if (numbers.length <= 4) {
    return `${numbers.substring(0, 2)}/${numbers.substring(2)}`;
  } else if (numbers.length <= 8) {
    return `${numbers.substring(0, 2)}/${numbers.substring(2, 4)}/${numbers.substring(4)}`;
  }
  return value;
};
