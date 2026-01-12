// Validações profissionais para endereços brasileiros
// Baseado em padrões de aplicativos como iFood, Mercado Livre, etc.

// Estados brasileiros com siglas e nomes completos
export const BRAZILIAN_STATES = [
  { code: 'AC', name: 'Acre' },
  { code: 'AL', name: 'Alagoas' },
  { code: 'AP', name: 'Amapá' },
  { code: 'AM', name: 'Amazonas' },
  { code: 'BA', name: 'Bahia' },
  { code: 'CE', name: 'Ceará' },
  { code: 'DF', name: 'Distrito Federal' },
  { code: 'ES', name: 'Espírito Santo' },
  { code: 'GO', name: 'Goiás' },
  { code: 'MA', name: 'Maranhão' },
  { code: 'MT', name: 'Mato Grosso' },
  { code: 'MS', name: 'Mato Grosso do Sul' },
  { code: 'MG', name: 'Minas Gerais' },
  { code: 'PA', name: 'Pará' },
  { code: 'PB', name: 'Paraíba' },
  { code: 'PR', name: 'Paraná' },
  { code: 'PE', name: 'Pernambuco' },
  { code: 'PI', name: 'Piauí' },
  { code: 'RJ', name: 'Rio de Janeiro' },
  { code: 'RN', name: 'Rio Grande do Norte' },
  { code: 'RS', name: 'Rio Grande do Sul' },
  { code: 'RO', name: 'Rondônia' },
  { code: 'RR', name: 'Roraima' },
  { code: 'SC', name: 'Santa Catarina' },
  { code: 'SP', name: 'São Paulo' },
  { code: 'SE', name: 'Sergipe' },
  { code: 'TO', name: 'Tocantins' },
];

// Cidades principais por estado (pode ser expandido)
export const CITIES_BY_STATE: Record<string, string[]> = {
  'SP': ['São Paulo', 'Campinas', 'Santos', 'São José dos Campos', 'Ribeirão Preto', 'Sorocaba', 'Mauá', 'Diadema', 'Jundiaí', 'Piracicaba'],
  'RJ': ['Rio de Janeiro', 'Niterói', 'São Gonçalo', 'Duque de Caxias', 'Nova Iguaçu', 'São João de Meriti', 'Belford Roxo', 'Petrópolis', 'Campos dos Goytacazes'],
  'MG': ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Juiz de Fora', 'Betim', 'Montes Claros', 'Ribeirão das Neves', 'Uberaba', 'Governador Valadares'],
  'RS': ['Porto Alegre', 'Caxias do Sul', 'Pelotas', 'Canoas', 'Santa Maria', 'Gravataí', 'Viamão', 'Novo Hamburgo', 'São Leopoldo'],
  'PR': ['Curitiba', 'Londrina', 'Maringá', 'Ponta Grossa', 'Cascavel', 'São José dos Pinhais', 'Foz do Iguaçu', 'Colombo', 'Guarapuava'],
  'SC': ['Florianópolis', 'Joinville', 'Blumenau', 'Criciúma', 'São José', 'Lages', 'Itajaí', 'Chapecó', 'Palhoça'],
  'BA': ['Salvador', 'Feira de Santana', 'Vitória da Conquista', 'Camaçari', 'Itabuna', 'Juazeiro', 'Lauro de Freitas', 'Ilhéus', 'Jequié'],
  'CE': ['Fortaleza', 'Caucaia', 'Juazeiro do Norte', 'Maracanaú', 'Sobral', 'Crato', 'Itapipoca', 'Maranguape', 'Iguatu'],
  'PE': ['Recife', 'Jaboatão dos Guararapes', 'Olinda', 'Caruaru', 'Petrolina', 'Paulista', 'Cabo de Santo Agostinho', 'Camaragibe'],
  'GO': ['Goiânia', 'Aparecida de Goiânia', 'Anápolis', 'Rio Verde', 'Luziânia', 'Águas Lindas de Goiás', 'Valparaíso de Goiás', 'Trindade'],
  'PA': ['Belém', 'Ananindeua', 'Santarém', 'Castanhal', 'Marituba', 'Barcarena', 'Abaetetuba', 'Cametá', 'Bragança'],
  'MA': ['São Luís', 'Imperatriz', 'Timon', 'Codó', 'Paço do Lumiar', 'Açailândia', 'Bacabal', 'Caxias', 'Barra do Corda'],
  'AM': ['Manaus', 'Parintins', 'Itacoatiara', 'Manacapuru', 'Coari', 'Tefé', 'Tabatinga', 'Maués', 'Iranduba'],
  'MS': ['Campo Grande', 'Dourados', 'Três Lagoas', 'Corumbá', 'Ponta Porã', 'Nova Andradina', 'Aquidauana', 'Sidrolândia'],
  'MT': ['Cuiabá', 'Várzea Grande', 'Rondonópolis', 'Sinop', 'Tangará da Serra', 'Barra do Garças', 'Primavera do Leste', 'Lucas do Rio Verde'],
  'RO': ['Porto Velho', 'Ji-Paraná', 'Ariquemes', 'Vilhena', 'Cacoal', 'Pimenta Bueno', 'Guajará-Mirim', 'Ouro Preto do Oeste'],
  'RR': ['Boa Vista', 'Rorainópolis', 'Caracaraí', 'Alto Alegre', 'Mucajaí', 'Cantá', 'Normandia', 'Uiramutã'],
  'AC': ['Rio Branco', 'Cruzeiro do Sul', 'Sena Madureira', 'Tarauacá', 'Feijó', 'Brasiléia', 'Xapuri', 'Plácido de Castro'],
  'AP': ['Macapá', 'Santana', 'Laranjal do Jari', 'Mazagão', 'Oiapoque', 'Pedra Branca do Amapari', 'Tartarugalzinho'],
  'TO': ['Palmas', 'Araguaína', 'Gurupi', 'Porto Nacional', 'Paraíso do Tocantins', 'Colinas do Tocantins', 'Dianópolis'],
  'PI': ['Teresina', 'Parnaíba', 'Picos', 'Piripiri', 'Floriano', 'Parnaíba', 'Picos', 'Piripiri', 'Floriano'],
  'RN': ['Natal', 'Mossoró', 'Parnamirim', 'Ceará-Mirim', 'Caicó', 'São Gonçalo do Amarante', 'Canguaretama'],
  'PB': ['João Pessoa', 'Campina Grande', 'Santa Rita', 'Patos', 'Bayeux', 'Sousa', 'Cajazeiras', 'Guarabira'],
  'SE': ['Aracaju', 'Nossa Senhora do Socorro', 'Lagarto', 'Itabaiana', 'São Cristóvão', 'Tobias Barreto', 'Estância'],
  'AL': ['Maceió', 'Arapiraca', 'Palmeira dos Índios', 'Penedo', 'Pilar', 'União dos Palmares', 'São Miguel dos Campos'],
  'ES': ['Vitória', 'Vila Velha', 'Serra', 'Cariacica', 'Linhares', 'São Mateus', 'Colatina', 'Guarapari'],
  'DF': ['Brasília', 'Ceilândia', 'Taguatinga', 'Samambaia', 'Plano Piloto', 'Santa Maria', 'São Sebastião'],
};

// Função para buscar estados por texto (busca inteligente)
export const searchStates = (query: string): Array<{ code: string; name: string }> => {
  if (!query.trim()) return BRAZILIAN_STATES;
  
  const searchTerm = query.toLowerCase().trim();
  
  return BRAZILIAN_STATES.filter(state => 
    state.code.toLowerCase().includes(searchTerm) ||
    state.name.toLowerCase().includes(searchTerm) ||
    state.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(searchTerm)
  );
};

// Função para buscar cidades por texto (busca inteligente)
export const searchCities = (query: string, stateCode?: string): string[] => {
  if (!query.trim()) return stateCode ? CITIES_BY_STATE[stateCode] || [] : [];
  
  const searchTerm = query.toLowerCase().trim();
  const cities = stateCode ? CITIES_BY_STATE[stateCode] || [] : [];
  
  return cities.filter(city => 
    city.toLowerCase().includes(searchTerm) ||
    city.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(searchTerm)
  );
};

// Função para aplicar máscara de CEP
export const applyCEPMask = (value: string): string => {
  const numbers = value.replace(/\D/g, '');
  if (numbers.length <= 5) {
    return numbers;
  }
  return `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`;
};

// Função para validar formato de CEP
export const validateCEPFormat = (cep: string): boolean => {
  const cleanCEP = cep.replace(/\D/g, '');
  return cleanCEP.length === 8;
};

// Função para validar CEP (formato básico)
export const validateCEP = (cep: string): boolean => {
  if (!validateCEPFormat(cep)) return false;
  
  const cleanCEP = cep.replace(/\D/g, '');
  
  // CEPs válidos começam com dígitos de 1 a 9
  if (cleanCEP.startsWith('0')) return false;
  
  // Verificar se não é um CEP com todos os dígitos iguais
  if (/^(\d)\1{7}$/.test(cleanCEP)) return false;
  
  return true;
};

// Função para validar estado
export const validateState = (state: string): boolean => {
  return BRAZILIAN_STATES.some(s => s.code === state || s.name === state);
};

// Função para obter cidades de um estado
export const getCitiesByState = (stateCode: string): string[] => {
  return CITIES_BY_STATE[stateCode] || [];
};

// Função para validar cidade
export const validateCity = (city: string, stateCode: string): boolean => {
  const cities = getCitiesByState(stateCode);
  return cities.some(c => c.toLowerCase() === city.toLowerCase());
};

// Função para validar endereço completo
export const validateAddress = (address: {
  postal_code: string;
  state: string;
  city: string;
  street_address: string;
}): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // Validar CEP
  if (!validateCEP(address.postal_code)) {
    errors.push('CEP inválido');
  }

  // Validar estado
  if (!validateState(address.state)) {
    errors.push('Estado inválido');
  }

  // Validar cidade
  if (address.state && !validateCity(address.city, address.state)) {
    errors.push('Cidade não encontrada neste estado');
  }

  // Validar endereço
  if (!address.street_address || address.street_address.trim().length < 5) {
    errors.push('Endereço deve ter pelo menos 5 caracteres');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

// Função para formatar CEP para exibição
export const formatCEPForDisplay = (cep: string): string => {
  const cleanCEP = cep.replace(/\D/g, '');
  if (cleanCEP.length === 8) {
    return `${cleanCEP.slice(0, 5)}-${cleanCEP.slice(5, 8)}`;
  }
  return cep;
};

// Função para limpar CEP (remover formatação)
export const cleanCEP = (cep: string): string => {
  return cep.replace(/\D/g, '');
};

// Interface para dados retornados pela API ViaCEP
export interface ViaCEPResponse {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

// Função para buscar endereço por CEP usando ViaCEP
export const fetchAddressByCEP = async (cep: string): Promise<ViaCEPResponse | null> => {
  const cleanCEP = cep.replace(/\D/g, '');
  
  if (cleanCEP.length !== 8) {
    return null;
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
    const data: ViaCEPResponse = await response.json();

    if (data.erro) {
      return null;
    }

    return data;
  } catch (error) {
    console.error('Erro ao buscar CEP:', error);
    return null;
  }
};