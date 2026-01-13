// =====================================================
// PÁGINA DO WIZARD DE PRODUTOS - PASSOS 1 E 2
// =====================================================

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProductWizard } from '@hooks/product-wizard/useProductWizard';
import { GenderStep } from './steps/GenderStep';
import { CategoryStep } from './steps/CategoryStep';
import { SubcategoryStep } from './steps/SubcategoryStep';
import { BasicInfoStep } from './steps/BasicInfoStep';
import { SizeStep } from './steps/SizeStep';
import { ColorStep } from './steps/ColorStep';
import { ExclusivityStep } from './steps/ExclusivityStep';
import { StockStep } from './steps/StockStep';
import { ImageUploadStep } from './steps/ImageUploadStep';
import { QualityStep } from './steps/QualityStep';
import { ShippingStep } from './steps/ShippingStep';
import { PreviewStep } from './steps/PreviewStep';
import './ProductWizard.css';

const queryClient = new QueryClient();

// Error Boundary para capturar erros de renderização
class WizardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('❌ Erro no ProductWizard:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="product-wizard" style={{ padding: '20px' }}>
          <div className="error-message" style={{ 
            backgroundColor: '#fee', 
            border: '1px solid #fcc', 
            padding: '20px', 
            borderRadius: '8px',
            margin: '20px'
          }}>
            <h2>Ops! Algo deu errado</h2>
            <p>Ocorreu um erro ao carregar o formulário de criação de produto.</p>
            <p style={{ fontSize: '14px', color: '#666', marginTop: '10px' }}>
              {this.state.error?.message || 'Erro desconhecido'}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              style={{
                marginTop: '20px',
                padding: '10px 20px',
                backgroundColor: '#e6a57e',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer'
              }}
            >
              Recarregar Página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export const ProductWizard: React.FC = () => {
  const {
    state,
    updateData,
    nextStep,
    previousStep,
    resetWizard,
    isStepValid
  } = useProductWizard();

  // Log de mudanças de estado para debug
  React.useEffect(() => {
    console.log('🔍 ProductWizard - Estado atualizado:', {
      currentStep: state.currentStep,
      categoryId: state.data.categoryId,
      categoryName: state.data.categoryName,
      gender: state.data.gender
    });
  }, [state.currentStep, state.data.categoryId, state.data.categoryName, state.data.gender]);

  const handleNext = () => {
    if (isStepValid(state.currentStep)) {
      nextStep();
    }
  };

  const handlePrevious = () => {
    previousStep();
  };

  const handleCancel = () => {
    if (confirm('Tem certeza que deseja cancelar? Todos os dados serão perdidos.')) {
      resetWizard();
      window.history.back();
    }
  };

  const handleBackToSite = () => {
    window.history.back();
  };

  return (
    <QueryClientProvider client={queryClient}>
      <WizardErrorBoundary>
        <div className="product-wizard">
        {/* Header com progresso */}
        <div className="wizard-progress">
          <div className="progress-header">
            <button 
              onClick={handleBackToSite}
              style={{ 
                padding: '10px 20px',
                backgroundColor: '#e6a57e',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer'
              }}
            >
              ← Voltar ao Site
            </button>
            <div className="progress-header-center">
              <h2>Cadastro de Produto</h2>
            </div>
            <div className="progress-text">
              Passo {state.currentStep} de {state.totalSteps}
            </div>
          </div>
          
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${(state.currentStep / state.totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Container do passo atual */}
        <div className="step-container">
          <div className="step-content">
            {(() => {
              try {
                if (state.currentStep === 1) {
                  return (
                    <GenderStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 2) {
                  return (
                    <CategoryStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 3) {
                  // Verificar se categoryId está definido antes de renderizar SubcategoryStep
                  if (!state.data.categoryId || !state.data.categoryName) {
                    console.warn('⚠️ ProductWizard - Tentando renderizar SubcategoryStep sem categoryId ou categoryName:', {
                      categoryId: state.data.categoryId,
                      categoryName: state.data.categoryName
                    });
                    return (
                      <div className="subcategory-step">
                        <div className="step-header">
                          <h3>Subcategoria</h3>
                          <p>Por favor, selecione uma categoria primeiro</p>
                        </div>
                        <div className="error-message">
                          <p>Nenhuma categoria foi selecionada. Por favor, volte e selecione uma categoria.</p>
                          <button
                            onClick={handlePrevious}
                            style={{
                              marginTop: '10px',
                              padding: '10px 20px',
                              backgroundColor: '#e6a57e',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: 'pointer'
                            }}
                          >
                            Voltar para Categorias
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <SubcategoryStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 4) {
                  return (
                    <BasicInfoStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 5) {
                  return (
                    <ImageUploadStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 6) {
                  return (
                    <SizeStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 7) {
                  return (
                    <ColorStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 8) {
                  return (
                    <ExclusivityStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 9) {
                  return (
                    <StockStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 10) {
                  return (
                    <QualityStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 11) {
                  return (
                    <ShippingStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                if (state.currentStep === 12) {
                  return (
                    <PreviewStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={handleNext}
                      onPrevious={handlePrevious}
                      errors={state.errors}
                      isLoading={false}
                    />
                  );
                }
                return null;
              } catch (error) {
                console.error('❌ Erro ao renderizar step:', error);
                return (
                  <div className="error-message" style={{ padding: '20px' }}>
                    <h3>Erro ao carregar o passo</h3>
                    <p>{error instanceof Error ? error.message : 'Erro desconhecido'}</p>
                    <button
                      onClick={() => window.location.reload()}
                      style={{
                        marginTop: '10px',
                        padding: '10px 20px',
                        backgroundColor: '#e6a57e',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      Recarregar Página
                    </button>
                  </div>
                );
              }
            })()}
          </div>
        </div>

        {/* Navegação */}
        <div className="wizard-navigation">
          <div className="navigation-buttons">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePrevious}
              disabled={state.currentStep === 1}
            >
              Anterior
            </button>

            <button
              type="button"
              className="btn btn-outline"
              onClick={handleCancel}
            >
              Cancelar
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNext}
              disabled={!isStepValid(state.currentStep)}
            >
              Próximo &gt;
            </button>
          </div>
        </div>
      </div>
      </WizardErrorBoundary>
    </QueryClientProvider>
  );
};