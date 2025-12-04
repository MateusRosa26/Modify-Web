// =====================================================
// PÁGINA DO WIZARD DE PRODUTOS - PASSOS 1 E 2
// =====================================================

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProductWizard } from '../hooks/product-wizard/useProductWizard';
import { GenderStep } from './ProductWizard/steps/GenderStep';
import { CategoryStep } from './ProductWizard/steps/CategoryStep';
import { SubcategoryStep } from './ProductWizard/steps/SubcategoryStep';
import { BasicInfoStep } from './ProductWizard/steps/BasicInfoStep';
import { SizeStep } from './ProductWizard/steps/SizeStep';
import { ColorStep } from './ProductWizard/steps/ColorStep';
import { ExclusivityStep } from './ProductWizard/steps/ExclusivityStep';
import { StockStep } from './ProductWizard/steps/StockStep';
import { ImageUploadStep } from './ProductWizard/steps/ImageUploadStep';
import { QualityStep } from './ProductWizard/steps/QualityStep';
import { ShippingStep } from './ProductWizard/steps/ShippingStep';
import { PreviewStep } from './ProductWizard/steps/PreviewStep';
import './ProductWizard.css';

const queryClient = new QueryClient();

export const ProductWizard: React.FC = () => {
  const {
    state,
    updateData,
    nextStep,
    previousStep,
    resetWizard,
    isStepValid
  } = useProductWizard();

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
            {state.currentStep === 1 && (
              <GenderStep
                data={state.data}
                onUpdate={updateData}
                onNext={handleNext}
                onPrevious={handlePrevious}
                errors={state.errors}
                isLoading={false}
              />
            )}
                   {state.currentStep === 2 && (
                     <CategoryStep
                       data={state.data}
                       onUpdate={updateData}
                       onNext={handleNext}
                       onPrevious={handlePrevious}
                       errors={state.errors}
                       isLoading={false}
                     />
                   )}
                   {state.currentStep === 3 && (
                     <SubcategoryStep
                       data={state.data}
                       onUpdate={updateData}
                       onNext={handleNext}
                       onPrevious={handlePrevious}
                       errors={state.errors}
                       isLoading={false}
                     />
                   )}
      {state.currentStep === 4 && (
        <BasicInfoStep
          data={state.data}
          onUpdate={updateData}
          onNext={handleNext}
          onPrevious={handlePrevious}
          errors={state.errors}
          isLoading={false}
        />
      )}
      {state.currentStep === 5 && (
        <SizeStep
          data={state.data}
          onUpdate={updateData}
          onNext={handleNext}
          onPrevious={handlePrevious}
          errors={state.errors}
          isLoading={false}
        />
      )}
      {state.currentStep === 6 && (
        <ColorStep
          data={state.data}
          onUpdate={updateData}
          onNext={handleNext}
          onPrevious={handlePrevious}
          errors={state.errors}
          isLoading={false}
        />
      )}
      {state.currentStep === 7 && (
        <ExclusivityStep
          data={state.data}
          onUpdate={updateData}
          onNext={handleNext}
          onPrevious={handlePrevious}
          errors={state.errors}
          isLoading={false}
        />
      )}
                   {state.currentStep === 8 && (
                     <StockStep
                       data={state.data}
                       onUpdate={updateData}
                       onNext={handleNext}
                       onPrevious={handlePrevious}
                       errors={state.errors}
                       isLoading={false}
                     />
                   )}
                   {state.currentStep === 9 && (
                     <ImageUploadStep
                       data={state.data}
                       onUpdate={updateData}
                       onNext={handleNext}
                       onPrevious={handlePrevious}
                       errors={state.errors}
                       isLoading={false}
                     />
                   )}
                   {state.currentStep === 10 && (
                     <QualityStep
                       data={state.data}
                       onUpdate={updateData}
                       onNext={handleNext}
                       onPrevious={handlePrevious}
                       errors={state.errors}
                       isLoading={false}
                     />
                   )}
        {state.currentStep === 11 && (
            <ShippingStep
                data={state.data}
                onUpdate={updateData}
                onNext={handleNext}
                onPrevious={handlePrevious}
                errors={state.errors}
                isLoading={false}
            />
        )}
        {state.currentStep === 12 && (
            <PreviewStep
                data={state.data}
                onUpdate={updateData}
                onNext={handleNext}
                onPrevious={handlePrevious}
                errors={state.errors}
                isLoading={false}
            />
        )}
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
    </QueryClientProvider>
  );
};