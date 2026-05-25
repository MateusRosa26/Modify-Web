// =====================================================
// HOOK SIMPLIFICADO - APENAS PASSO 1 (GÊNERO)
// =====================================================

import React, { useState, useCallback } from 'react';
import { useAuthSupabase } from '../auth/use-auth-supabase';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { WizardData, WizardState } from '@/types/product/product-wizard.types';

const INITIAL_DATA: WizardData = {
  sellerId: null,
  genders: [],
  primaryGender: null,
  categoryId: null,
  categoryName: null,
  subcategoryId: null,
  subcategoryName: null,
  
  // Passo 4: Informações Básicas
  name: '',
  description: '',
  price: 0,
  images: [],
  cuidadosConservacao: '',
  
  // Passo 5: Tamanhos
  selectedSizeTable: undefined,
  selectedSizeTableName: undefined,
  selectedSizes: [],
  
  // Passo 6: Cores
  selectedColors: [],
  customColors: [],
  
  // Passo 7: Estoque
  inventory: [],
  stock: {},
  stock_quantity: 0,
  stockEntries: undefined,
  
  // Shipping
  weight: null,
  packageLength: null,
  packageWidth: null,
  packageHeight: null,
  isOnDemand: false,
  productionDays: undefined,
  
  // Passo 9: Qualidade
  qualityLevel: null,
  fabricId: null,
  finishingIds: [],
  performanceIds: [],
  constructionIds: [],
  grammage: null,
  qualitySelection: null,
  
  // Cover Image
  coverImageIndex: 0,
  
  // Passo 10: Configurações
  status: 'DRAFT',
  isFeatured: false,
  trackInventory: true,
  
  // Passo 11: Preview (calculados)
  totalVariations: 0,
  totalStock: 0,
  isInStock: false,
};

import { TOTAL_STEPS } from '@constants/product';

export function useProductWizard() {
  // Buscar seller profile ID
  const { user } = useAuthSupabase();
  const { data: sellerProfile } = useQuery({
    queryKey: ['seller-profile-id', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        return null;
      }
      
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      
      if (error) {
        throw error;
      }
      
      return data;
    },
    enabled: !!user?.id,
    retry: 1
  });


  const [state, setState] = useState<WizardState>({
    currentStep: 1,
    totalSteps: TOTAL_STEPS,
    data: {
      ...INITIAL_DATA,
      sellerId: sellerProfile?.id || null
    },
    isValid: false,
    errors: {},
  });

  // Atualizar sellerId quando sellerProfile mudar
  React.useEffect(() => {
    // Só atualizar se o sellerId realmente mudou para evitar re-renders desnecessários
    if (sellerProfile?.id && sellerProfile.id !== state.data.sellerId) {
      setState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          sellerId: sellerProfile.id
        }
      }));
    }
  }, [sellerProfile?.id, user?.id, state.data.sellerId]);

  const updateData = useCallback((updates: Partial<WizardData>) => {
    try {
      setState(prev => {
        // Fazer merge preservando valores null (não sobrescrever com undefined)
        const mergedData = { ...prev.data };
        
        // Atualizar campos individuais, preservando null explicitamente
        Object.keys(updates).forEach(key => {
          const value = (updates as any)[key];
          // IMPORTANTE: Preservar null, mas não sobrescrever com undefined
          // Se o valor for null, ele deve sobrescrever o valor anterior
          if (value !== undefined) {
            (mergedData as any)[key] = value;
          }
        });
        
        return {
          ...prev,
          data: mergedData,
        };
      });
    } catch (error) {
      console.error('Erro ao atualizar dados do wizard:', error);
      throw error;
    }
  }, []);

  const nextStep = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: Math.min(prev.currentStep + 1, prev.totalSteps),
    }));
  }, []);

  const previousStep = useCallback(() => {
    setState(prev => ({
      ...prev,
      currentStep: Math.max(prev.currentStep - 1, 1),
    }));
  }, []);

  const resetWizard = useCallback(() => {
    setState({
      currentStep: 1,
      totalSteps: TOTAL_STEPS,
      data: {
        ...INITIAL_DATA,
        // Preservar sellerId ao resetar — evita perder o ID do vendedor
        // que é necessário para carregar tabelas de tamanho e cores customizadas
        sellerId: sellerProfile?.id || null
      },
      isValid: false,
      errors: {},
    });
  }, [sellerProfile?.id]);

  const validateStep = useCallback((step: number): boolean => {
    switch (step) {
      case 1: // Gênero
        return state.data.genders.length > 0;
      case 2: // Categoria
        return state.data.categoryId !== null;
      case 3: // Subcategoria
        return state.data.subcategoryId !== null;
      case 4: // Informações Básicas
        return state.data.name.trim() !== '' &&
               state.data.price > 0;
      case 5: // Tamanhos
        // Se não há tabela de tamanhos, passo é opcional
        return true; // Sempre válido, pode ser pulado se não há tabelas
      case 6: // Cores
        // Validar se pelo menos uma cor está selecionada
        return state.data.selectedColors.length > 0;
      case 7: // Estoque
        // Verificar se há estoque configurado
        return state.data.totalStock !== null && state.data.totalStock !== undefined && state.data.totalStock > 0;
      case 8: // Upload de Imagens
        if (!state.data.productImages || state.data.productImages.length < 2) {
          return false; // Mínimo de 2 imagens
        }
        // Máximo dinâmico: 3 + 2 por cor selecionada
        return state.data.productImages.length <= 3 + 2 * (state.data.selectedColors?.length ?? 0);
      case 9: { // Informações de Envio
        // Validar apenas campos obrigatórios: dimensões e peso
        if (!state.data.shippingData) return false;
        const { weight, packageLength, packageWidth, packageHeight } = state.data.shippingData;
        return weight > 0 &&
               packageLength > 0 &&
               packageWidth > 0 &&
               packageHeight > 0;
      }
      case 10: // Sistema de Qualidade
        // Sistema opcional - sempre válido
        return true;
      default:
            return true;
    }
  }, [state.data]);

  const isStepValid = useCallback((step: number): boolean => {
    return validateStep(step);
  }, [validateStep]);

  return {
    state,
    updateData,
    nextStep,
    previousStep,
    resetWizard,
    validateStep,
    isStepValid,
  };
}