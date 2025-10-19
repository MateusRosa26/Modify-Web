// =====================================================
// HOOK SIMPLIFICADO - APENAS PASSO 1 (GÊNERO)
// =====================================================

import React, { useState, useCallback } from 'react';
import { useAuthSupabase } from '../use-auth-supabase';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

// Tipos simplificados apenas para o Passo 1
export type Gender = 'FEMININO' | 'MASCULINO' | 'UNISEX';

export interface WizardData {
  // Seller ID (obrigatório para criação do produto)
  sellerId: string | null;
  
  gender: Gender | null;
  categoryId: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  
  // Passo 4: Informações Básicas
  name: string;
  description: string;
  price: number;
  cuidadosConservacao?: string;
  tipoEstampa?: string;
  
  // Passo 5: Tamanhos
  selectedSizeTable?: string;
  selectedSizes: string[];
  
  // Passo 6: Cores
  selectedColors: string[];
  colorMatrix: {[sizeName: string]: string[]};
  
  // Passo 7: Exclusividade
  exclusivityType?: string;
  exclusivityDisplayTag?: string;
  exclusivityDescription?: string;
  exclusivityIsHighlighted?: boolean;
  exclusivityAllowRestock?: boolean;
  
  // Passo 8: Estoque
  stockEntries?: Array<{
    sizeName: string;
    colorId: string;
    colorName: string;
    colorHex: string;
    quantity: number;
  }>;
  totalStock?: number;
  
  // Passo 9: Upload de Imagens
  productImages?: Array<{
    id: string;
    file: File;
    preview: string;
    isMain: boolean;
    colorId?: string;
    colorName?: string;
  }>;
  
  // Outros campos serão adicionados conforme necessário
}

export interface WizardState {
  currentStep: number;
  totalSteps: number;
  data: WizardData;
  isValid: boolean;
  errors: Record<string, string[]>;
}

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
  cuidadosConservacao: '',
  tipoEstampa: '',
  
  // Passo 5: Tamanhos
  selectedSizeTable: undefined,
  selectedSizes: [],
  
  // Passo 6: Cores
  selectedColors: [],
  colorMatrix: {},
  
  // Passo 7: Exclusividade
  exclusivityType: undefined,
  exclusivityDisplayTag: undefined,
  exclusivityDescription: undefined,
  exclusivityIsHighlighted: undefined,
  exclusivityAllowRestock: undefined,
  
  // Passo 8: Estoque
  stockEntries: undefined,
  totalStock: undefined,
};

const TOTAL_STEPS = 12;

export function useProductWizard() {
  // Buscar seller profile ID
  const { user } = useAuthSupabase();
  const { data: sellerProfile } = useQuery({
    queryKey: ['seller-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id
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
    if (sellerProfile?.id) {
      setState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          sellerId: sellerProfile.id
        }
      }));
    }
  }, [sellerProfile?.id]);

  const updateData = useCallback((updates: Partial<WizardData>) => {
    setState(prev => ({
      ...prev,
      data: { ...prev.data, ...updates },
    }));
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
      case 7: // Exclusividade
        return state.data.exclusivityType !== null && state.data.exclusivityType !== undefined;
          case 8: // Estoque
            // Para "Peça Única", sempre válido. Para outros, verificar se há estoque configurado
            if (state.data.exclusivityType === 'unique_piece') {
              return true; // Peça única sempre tem estoque (1 por combinação)
            }
            return state.data.totalStock !== null && state.data.totalStock !== undefined && state.data.totalStock > 0;
          case 9: // Upload de Imagens
            return state.data.productImages !== null && state.data.productImages !== undefined && state.data.productImages.length >= 3;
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