// =====================================================
// TIPOS PARA O WIZARD DE PRODUTOS
// =====================================================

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
  
  // Passo 10: Sistema de Qualidade (Opcional)
  qualitySelection?: import('./quality-system').ProductQualitySelection | null;
  
  // Passo 11: Informações de Envio
  shippingData?: {
    weight: number;
    packageLength: number;
    packageWidth: number;
    packageHeight: number;
    packageType: string;
    fragility: string;
    shippingInstructions: string;
  };
  
  // Passo 12: Preview e Publicação
  publishAction?: 'draft' | 'publish';
  isReadyToPublish?: boolean;
  
  // Outros campos serão adicionados conforme necessário
}

export interface WizardState {
  currentStep: number;
  totalSteps: number;
  data: WizardData;
  isValid: boolean;
  errors: Record<string, string[]>;
}
