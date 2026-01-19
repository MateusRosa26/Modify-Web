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
  gender: null,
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
  
  // Passo 9: Qualidade
  qualityLevel: null,
  fabricId: null,
  finishingIds: [],
  performanceIds: [],
  constructionIds: [],
  grammage: null,
  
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
  skus: [],
};

import { TOTAL_STEPS } from '@constants/product';

export function useProductWizard() {
  // Buscar seller profile ID
  const { user } = useAuthSupabase();
  const { data: sellerProfile, error: sellerProfileError } = useQuery({
    queryKey: ['seller-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        console.log('🔍 useProductWizard - Sem user.id, retornando null');
        return null;
      }
      
      console.log('🔍 useProductWizard - Buscando seller_profile para user:', user.id);
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      
      if (error) {
        console.error('❌ useProductWizard - Erro ao buscar seller_profile:', error);
        throw error;
      }
      
      console.log('✅ useProductWizard - Seller profile encontrado:', data);
      return data;
    },
    enabled: !!user?.id,
    retry: 1
  });

  // Log de erro se houver
  React.useEffect(() => {
    if (sellerProfileError) {
      console.error('❌ useProductWizard - Erro na query de seller_profile:', sellerProfileError);
    }
  }, [sellerProfileError]);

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
    console.log('🔍 useProductWizard - Verificando sellerProfile:', {
      userId: user?.id,
      sellerProfileId: sellerProfile?.id,
      currentSellerId: state.data.sellerId
    });
    
    // Só atualizar se o sellerId realmente mudou para evitar re-renders desnecessários
    if (sellerProfile?.id && sellerProfile.id !== state.data.sellerId) {
      console.log('✅ useProductWizard - Atualizando sellerId:', sellerProfile.id);
      setState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          sellerId: sellerProfile.id
        }
      }));
    } else if (user?.id && !sellerProfile) {
      console.warn('⚠️ useProductWizard - Usuário logado mas seller_profile não encontrado');
    }
  }, [sellerProfile?.id, user?.id, state.data.sellerId]);

  const updateData = useCallback((updates: Partial<WizardData>) => {
    try {
      console.log('🔍 useProductWizard - updateData chamado com:', {
        ...updates,
        shippingData: updates.shippingData,
        weight: updates.weight,
        packageLength: updates.packageLength,
        packageWidth: updates.packageWidth,
        packageHeight: updates.packageHeight,
        tipos: {
          shippingData_weight: typeof updates.shippingData?.weight,
          weight: typeof updates.weight,
          packageLength: typeof updates.packageLength,
          packageWidth: typeof updates.packageWidth,
          packageHeight: typeof updates.packageHeight
        }
      });
      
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
        
        // Log específico para shipping data após merge
        if (updates.shippingData || updates.weight !== undefined || updates.packageLength !== undefined) {
          console.log('🔍 useProductWizard - Merge de shipping data:', {
            antes: {
              shippingData: prev.data.shippingData,
              weight: prev.data.weight,
              packageLength: prev.data.packageLength,
              packageWidth: prev.data.packageWidth,
              packageHeight: prev.data.packageHeight
            },
            updates: {
              shippingData: updates.shippingData,
              weight: updates.weight,
              packageLength: updates.packageLength,
              packageWidth: updates.packageWidth,
              packageHeight: updates.packageHeight
            },
            depois: {
              shippingData: mergedData.shippingData,
              weight: mergedData.weight,
              packageLength: mergedData.packageLength,
              packageWidth: mergedData.packageWidth,
              packageHeight: mergedData.packageHeight
            }
          });
          console.log('🔍 useProductWizard - Merge de shipping data (VALORES EXPANDIDOS):', JSON.stringify({
            antes: {
              shippingData: prev.data.shippingData,
              weight: prev.data.weight,
              packageLength: prev.data.packageLength,
              packageWidth: prev.data.packageWidth,
              packageHeight: prev.data.packageHeight
            },
            updates: {
              shippingData: updates.shippingData,
              weight: updates.weight,
              packageLength: updates.packageLength,
              packageWidth: updates.packageWidth,
              packageHeight: updates.packageHeight
            },
            depois: {
              shippingData: mergedData.shippingData,
              weight: mergedData.weight,
              packageLength: mergedData.packageLength,
              packageWidth: mergedData.packageWidth,
              packageHeight: mergedData.packageHeight
            }
          }, null, 2));
        }
        
        const newState = {
          ...prev,
          data: mergedData,
        };
        
        console.log('✅ useProductWizard - Estado atualizado:', {
          currentStep: newState.currentStep,
          categoryId: newState.data.categoryId,
          categoryName: newState.data.categoryName,
          shippingData: newState.data.shippingData,
          weight: newState.data.weight,
          packageLength: newState.data.packageLength,
          packageWidth: newState.data.packageWidth,
          packageHeight: newState.data.packageHeight,
          tipos: {
            shippingData_weight: typeof newState.data.shippingData?.weight,
            weight: typeof newState.data.weight,
            packageLength: typeof newState.data.packageLength,
            packageWidth: typeof newState.data.packageWidth,
            packageHeight: typeof newState.data.packageHeight
          }
        });
        return newState;
      });
    } catch (error) {
      console.error('❌ useProductWizard - Erro ao atualizar dados:', error);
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
      data: INITIAL_DATA,
      isValid: false,
      errors: {},
    });
  }, []);

  const validateStep = useCallback((step: number): boolean => {
    switch (step) {
      case 1: // Gênero
        return state.data.gender !== null;
      case 2: // Categoria
        return state.data.categoryId !== null;
      case 3: // Subcategoria
        return state.data.subcategoryId !== null;
      case 4: // Informações Básicas
        return state.data.name.trim() !== '' && 
               state.data.description.trim() !== '' && 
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
        if (!state.data.productImages || state.data.productImages.length < 3) {
          return false; // Mínimo de 3 imagens
        }
        // Máximo fixo de 4 imagens
        return state.data.productImages.length <= 4;
      case 9: // Informações de Envio
        // Validar apenas campos obrigatórios: dimensões e peso
        if (!state.data.shippingData) return false;
        const { weight, packageLength, packageWidth, packageHeight } = state.data.shippingData;
        return weight > 0 && 
               packageLength > 0 && 
               packageWidth > 0 && 
               packageHeight > 0;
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