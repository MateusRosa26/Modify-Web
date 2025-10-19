# Plano de Implementação - Cadastro de Vendedor (3 Etapas)

## 📋 Visão Geral

Este documento detalha o plano de implementação para o sistema de cadastro de vendedor da Modify, organizado em 3 etapas distintas para melhorar a experiência do usuário e reduzir o abandono do processo de cadastro.

## 🎯 Objetivos

- **Reduzir abandono**: Dividir o cadastro em etapas menores e menos intimidantes
- **Melhorar UX**: Interface mais limpa e focada em cada etapa
- **Validação progressiva**: Validar dados conforme o usuário avança
- **Manter landing page limpa**: Cadastro acessível via modal ou página dedicada
- **Apenas vendedores**: Foco inicial apenas no cadastro de vendedores

## 📊 Análise da Estrutura Atual

### ✅ O que já existe:

1. **Componente SellerSignupForm** (`src/components/SellerSignupForm.tsx`)
   - Já possui 2 etapas implementadas
   - Validação robusta com `src/utils/validation.ts`
   - Integração com Supabase via `AuthContext`
   - Suporte a Pessoa Física e Jurídica

2. **Sistema de Autenticação**
   - `AuthContext` configurado
   - Integração com Supabase
   - Hooks de autenticação

3. **Validações**
   - Sistema completo de validação em `src/utils/validation.ts`
   - Validação de CPF/CNPJ, telefone, email, senha forte
   - Validação de data de nascimento

4. **Landing Page**
   - `App.tsx` com modal de login
   - Design responsivo e moderno
   - Estrutura bem organizada

### ❌ O que precisa ser implementado:

1. **Terceira etapa do cadastro** (dados da loja/empresa)
2. **Melhor integração com a landing page**
3. **Sistema de progresso visual melhorado**
4. **Validação de endereço e CEP**
5. **Componentes de UI específicos para cada etapa**

## 🏗️ Estrutura Proposta das 3 Etapas

### **Etapa 1: Dados Pessoais** ✅ (Já implementada)
- Nome completo
- Email
- Senha
- Confirmar senha

### **Etapa 2: Dados de Vendedor** ✅ (Já implementada)
- Telefone
- Data de nascimento
- Tipo de vendedor (Pessoa Física/Jurídica)
- CPF (se Pessoa Física)
- CNPJ + Razão Social (se Pessoa Jurídica)

### **Etapa 3: Dados da Loja/Empresa** ❌ (A implementar)
- Nome da loja
- Descrição da loja
- Endereço completo
- CEP
- Cidade, Estado
- Categoria de produtos
- Redes sociais (opcional)
- Termos de uso e política de privacidade

## 📁 Arquivos a Criar/Modificar

### 1. **Novos Componentes**

```
src/components/signup/
├── SignupWizard.tsx              # Componente principal do wizard
├── steps/
│   ├── PersonalDataStep.tsx      # Etapa 1 - Dados pessoais
│   ├── SellerDataStep.tsx        # Etapa 2 - Dados do vendedor
│   └── StoreDataStep.tsx         # Etapa 3 - Dados da loja
├── SignupProgress.tsx            # Barra de progresso
└── SignupModal.tsx               # Modal para a landing page
```

### 2. **Hooks Específicos**

```
src/hooks/signup/
├── useSignupWizard.ts            # Lógica do wizard
├── useAddressValidation.ts       # Validação de CEP/endereço
└── useStoreCategories.ts         # Categorias de produtos
```

### 3. **Utilitários**

```
src/utils/
├── address-validation.ts         # Validação de CEP (já existe)
├── cep-service.ts               # Serviço de busca de CEP
└── store-categories.ts          # Categorias de produtos
```

### 4. **Tipos TypeScript**

```
src/types/
├── signup.ts                    # Tipos do processo de cadastro
└── store.ts                     # Tipos relacionados à loja
```

## 🔧 Implementação Detalhada

### **Fase 1: Estrutura Base**

#### 1.1 Criar tipos TypeScript
```typescript
// src/types/signup.ts
export interface SignupFormData {
  // Etapa 1
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  
  // Etapa 2
  phone: string;
  birthDate: string;
  tipoVendedor: 'PESSOA_FISICA' | 'PESSOA_JURIDICA';
  cpf?: string;
  cnpj?: string;
  razaoSocial?: string;
  
  // Etapa 3
  storeName: string;
  storeDescription: string;
  address: string;
  cep: string;
  city: string;
  state: string;
  productCategories: string[];
  socialMedia?: {
    instagram?: string;
    website?: string;
  };
  acceptTerms: boolean;
}

export interface SignupStep {
  id: number;
  title: string;
  description: string;
  component: React.ComponentType<any>;
  isCompleted: boolean;
}
```

#### 1.2 Hook do Wizard
```typescript
// src/hooks/signup/useSignupWizard.ts
export const useSignupWizard = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<SignupFormData>({...});
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const nextStep = () => { /* lógica */ };
  const prevStep = () => { /* lógica */ };
  const validateStep = (step: number) => { /* validação */ };
  const submitForm = async () => { /* envio final */ };
  
  return {
    currentStep,
    formData,
    errors,
    nextStep,
    prevStep,
    validateStep,
    submitForm
  };
};
```

### **Fase 2: Componentes das Etapas**

#### 2.1 Etapa 3 - Dados da Loja
```typescript
// src/components/signup/steps/StoreDataStep.tsx
export const StoreDataStep: React.FC<StoreDataStepProps> = ({
  formData,
  errors,
  onFieldChange,
  onNext,
  onPrev
}) => {
  return (
    <div className="store-data-step">
      <h3>Dados da Sua Loja</h3>
      
      <div className="form-group">
        <label>Nome da Loja</label>
        <input
          type="text"
          value={formData.storeName}
          onChange={(e) => onFieldChange('storeName', e.target.value)}
          placeholder="Ex: Minha Loja de Roupas"
        />
        {errors.storeName && <span className="error">{errors.storeName}</span>}
      </div>
      
      <div className="form-group">
        <label>Descrição da Loja</label>
        <textarea
          value={formData.storeDescription}
          onChange={(e) => onFieldChange('storeDescription', e.target.value)}
          placeholder="Conte um pouco sobre sua loja..."
          rows={4}
        />
      </div>
      
      <div className="form-group">
        <label>CEP</label>
        <input
          type="text"
          value={formData.cep}
          onChange={(e) => onFieldChange('cep', e.target.value)}
          placeholder="00000-000"
          maxLength={9}
        />
        {errors.cep && <span className="error">{errors.cep}</span>}
      </div>
      
      {/* Mais campos... */}
      
      <div className="form-actions">
        <button type="button" onClick={onPrev}>Voltar</button>
        <button type="button" onClick={onNext}>Finalizar Cadastro</button>
      </div>
    </div>
  );
};
```

#### 2.2 Componente Principal do Wizard
```typescript
// src/components/signup/SignupWizard.tsx
export const SignupWizard: React.FC<SignupWizardProps> = ({
  onSuccess,
  onError
}) => {
  const {
    currentStep,
    formData,
    errors,
    nextStep,
    prevStep,
    validateStep,
    submitForm
  } = useSignupWizard();
  
  const steps = [
    { id: 1, component: PersonalDataStep, title: "Dados Pessoais" },
    { id: 2, component: SellerDataStep, title: "Dados do Vendedor" },
    { id: 3, component: StoreDataStep, title: "Dados da Loja" }
  ];
  
  return (
    <div className="signup-wizard">
      <SignupProgress currentStep={currentStep} totalSteps={3} />
      
      {steps.map(step => 
        currentStep === step.id && (
          <step.component
            key={step.id}
            formData={formData}
            errors={errors}
            onFieldChange={handleFieldChange}
            onNext={nextStep}
            onPrev={prevStep}
          />
        )
      )}
    </div>
  );
};
```

### **Fase 3: Integração com Landing Page**

#### 3.1 Modal de Cadastro
```typescript
// src/components/signup/SignupModal.tsx
export const SignupModal: React.FC<SignupModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  return (
    <div className={`signup-modal ${isOpen ? 'open' : ''}`}>
      <div className="modal-content">
        <button className="close-btn" onClick={onClose}>×</button>
        <SignupWizard onSuccess={onSuccess} />
      </div>
    </div>
  );
};
```

#### 3.2 Modificação do App.tsx
```typescript
// Adicionar ao App.tsx
const [showSignup, setShowSignup] = useState(false);

// No JSX, adicionar:
{showSignup && (
  <SignupModal
    isOpen={showSignup}
    onClose={() => setShowSignup(false)}
    onSuccess={() => {
      setShowSignup(false);
      // Redirecionar para dashboard
    }}
  />
)}

// No botão de cadastro:
<button 
  className="signup-btn"
  onClick={() => setShowSignup(true)}
>
  Cadastrar como Vendedor
</button>
```

### **Fase 4: Validações e Serviços**

#### 4.1 Serviço de CEP
```typescript
// src/utils/cep-service.ts
export const fetchAddressByCEP = async (cep: string) => {
  const cleanCEP = cep.replace(/\D/g, '');
  if (cleanCEP.length !== 8) return null;
  
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
    const data = await response.json();
    
    if (data.erro) return null;
    
    return {
      address: data.logradouro,
      city: data.localidade,
      state: data.uf,
      neighborhood: data.bairro
    };
  } catch (error) {
    console.error('Erro ao buscar CEP:', error);
    return null;
  }
};
```

#### 4.2 Validações da Etapa 3
```typescript
// Adicionar ao src/utils/validation.ts
export const validateStoreName = (name: string): ValidationResult => {
  if (!name || name.trim() === "") {
    return { isValid: false, error: "Nome da loja é obrigatório" };
  }
  
  if (name.trim().length < 2) {
    return { isValid: false, error: "Nome da loja deve ter pelo menos 2 caracteres" };
  }
  
  if (name.trim().length > 50) {
    return { isValid: false, error: "Nome da loja deve ter no máximo 50 caracteres" };
  }
  
  return { isValid: true };
};

export const validateCEP = (cep: string): ValidationResult => {
  if (!cep || cep.trim() === "") {
    return { isValid: false, error: "CEP é obrigatório" };
  }
  
  const cleanCEP = cep.replace(/\D/g, '');
  if (cleanCEP.length !== 8) {
    return { isValid: false, error: "CEP deve ter 8 dígitos" };
  }
  
  return { isValid: true };
};
```

## 🎨 Estilos CSS

### Estrutura de Classes
```css
/* src/components/signup/SignupWizard.css */
.signup-wizard {
  max-width: 600px;
  margin: 0 auto;
  padding: 2rem;
}

.signup-progress {
  display: flex;
  justify-content: center;
  margin-bottom: 2rem;
}

.progress-step {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 1rem;
  background: #f0f0f0;
  color: #666;
  font-weight: bold;
}

.progress-step.active {
  background: #e6a57e;
  color: white;
}

.progress-step.completed {
  background: #4caf50;
  color: white;
}

.form-step {
  animation: fadeIn 0.3s ease-in;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}

.form-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 2rem;
}

.form-actions button {
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
}

.back-button {
  background: #f5f5f5;
  color: #666;
}

.next-button, .submit-button {
  background: #e6a57e;
  color: white;
}

.next-button:hover, .submit-button:hover {
  background: #d4945a;
}
```

## 📱 Responsividade

### Breakpoints
```css
@media (max-width: 768px) {
  .signup-wizard {
    padding: 1rem;
  }
  
  .form-actions {
    flex-direction: column;
    gap: 1rem;
  }
  
  .form-actions button {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .signup-wizard {
    padding: 0.5rem;
  }
  
  .progress-step {
    width: 30px;
    height: 30px;
    margin: 0 0.5rem;
  }
}
```

## 🔄 Fluxo de Navegação

### 1. **Acesso ao Cadastro**
- Usuário clica em "Cadastrar como Vendedor" na landing page
- Modal abre com o wizard de cadastro
- Usuário vê barra de progresso (3 etapas)

### 2. **Navegação entre Etapas**
- **Próximo**: Valida dados da etapa atual antes de avançar
- **Voltar**: Retorna à etapa anterior (dados preservados)
- **Indicador visual**: Mostra progresso atual

### 3. **Validação Progressiva**
- Cada etapa valida seus campos específicos
- Erros são mostrados em tempo real
- Usuário não pode avançar com dados inválidos

### 4. **Finalização**
- Última etapa valida todos os dados
- Envia para Supabase
- Redireciona para dashboard do vendedor
- Mostra mensagem de sucesso

## 🧪 Testes Sugeridos

### Testes Unitários
```typescript
// src/components/signup/__tests__/SignupWizard.test.tsx
describe('SignupWizard', () => {
  it('should render first step by default', () => {
    // Teste
  });
  
  it('should validate step before advancing', () => {
    // Teste
  });
  
  it('should preserve data when going back', () => {
    // Teste
  });
});
```

### Testes de Integração
```typescript
// src/components/signup/__tests__/SignupFlow.test.tsx
describe('Signup Flow', () => {
  it('should complete full signup process', () => {
    // Teste completo do fluxo
  });
});
```

## 📈 Métricas de Sucesso

### KPIs a Acompanhar
1. **Taxa de conclusão**: % de usuários que completam o cadastro
2. **Taxa de abandono por etapa**: Onde mais usuários desistem
3. **Tempo médio de cadastro**: Tempo total do processo
4. **Erros de validação**: Campos com mais problemas
5. **Conversão**: % de cadastros que viram vendedores ativos

### Ferramentas de Analytics
- Google Analytics para eventos de cadastro
- Hotjar para heatmaps do processo
- Logs de erro para debugging

## 🚀 Cronograma de Implementação

### **Semana 1: Estrutura Base**
- [ ] Criar tipos TypeScript
- [ ] Implementar hook useSignupWizard
- [ ] Criar componente SignupWizard base
- [ ] Configurar roteamento

### **Semana 2: Componentes das Etapas**
- [ ] Refatorar PersonalDataStep
- [ ] Refatorar SellerDataStep
- [ ] Criar StoreDataStep
- [ ] Implementar SignupProgress

### **Semana 3: Integração e Validações**
- [ ] Integrar com landing page
- [ ] Implementar validações da etapa 3
- [ ] Criar serviço de CEP
- [ ] Implementar SignupModal

### **Semana 4: Polimento e Testes**
- [ ] Aplicar estilos CSS
- [ ] Testes responsivos
- [ ] Testes unitários
- [ ] Ajustes de UX

## 🔧 Configurações Necessárias

### Variáveis de Ambiente
```env
# .env.local
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_CEP_API_URL=https://viacep.com.br/ws
```

### Dependências Adicionais
```json
{
  "dependencies": {
    "react-hook-form": "^7.45.0",
    "zod": "^3.22.0",
    "@hookform/resolvers": "^3.3.0"
  }
}
```

## 📝 Considerações Finais

### Vantagens da Implementação
1. **UX melhorada**: Processo menos intimidante
2. **Validação progressiva**: Menos erros no final
3. **Dados preservados**: Usuário pode voltar e corrigir
4. **Modular**: Fácil de manter e expandir
5. **Responsivo**: Funciona em todos os dispositivos

### Próximos Passos
1. Implementar cadastro de compradores (futuro)
2. Adicionar upload de documentos
3. Integrar com sistema de pagamento
4. Implementar verificação de identidade

### Manutenção
- Revisar validações periodicamente
- Acompanhar métricas de conversão
- Atualizar categorias de produtos
- Melhorar UX baseado em feedback

---

**Documento criado em**: Janeiro 2025  
**Versão**: 1.0  
**Status**: Em implementação

