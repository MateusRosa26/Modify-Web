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
import { StockStep } from './steps/StockStep';
import { ImageUploadStep } from './steps/ImageUploadStep';
import { QualityStep } from './steps/QualityStep';
import { ShippingStep } from './steps/ShippingStep';
import s from './ProductWizard.module.css';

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
        <div className={s['product-wizard']} style={{ padding: '20px' }}>
          <div className={s['error-message']} style={{ 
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
        <div className={s['product-wizard']}>
        {/* Header com progresso */}
        <div className={s['wizard-progress']}>
          <div className={s['progress-header']}>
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
            <div className={s['progress-header-center']}>
              <h2>Cadastro de Produto</h2>
            </div>
            <div className={s['progress-text']}>
              Passo {state.currentStep} de {state.totalSteps}
            </div>
          </div>
          
          <div className={s['progress-bar']}>
            <div 
              className={s['progress-fill']}
              style={{ width: `${(state.currentStep / state.totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Container do passo atual */}
        <div className={s['step-container']}>
          <div className={s['step-content']}>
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
                      <div className={s['subcategory-step']}>
                        <div className={s['step-header']}>
                          <h3>Subcategoria</h3>
                          <p>Por favor, selecione uma categoria primeiro</p>
                        </div>
                        <div className={s['error-message']}>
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
                if (state.currentStep === 6) {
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
                if (state.currentStep === 7) {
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
                if (state.currentStep === 8) {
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
                if (state.currentStep === 9) {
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
                return null;
              } catch (error) {
                console.error('❌ Erro ao renderizar step:', error);
                return (
                  <div className={s['error-message']} style={{ padding: '20px' }}>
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
        <div className={s['wizard-navigation']}>
          <div className={s['navigation-buttons']}>
            <button
              type="button"
              className={`${s.btn} ${s['btn-secondary']}`}
              onClick={handlePrevious}
              disabled={state.currentStep === 1}
            >
              Anterior
            </button>

            <button
              type="button"
              className={`${s.btn} ${s['btn-outline']}`}
              onClick={handleCancel}
            >
              Cancelar
            </button>

            <button
              type="button"
              className={`${s.btn} ${s['btn-primary']}`}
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