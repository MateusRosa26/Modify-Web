// =====================================================
// TIPOS ESPECÍFICOS PARA O WIZARD DE PRODUTOS
// 100% SINCRONIZADOS COM O BANCO DE DADOS
// =====================================================

export type Gender = 'FEMININO' | 'MASCULINO';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'DISCONTINUED' | 'ARCHIVED';

export type WizardQualityLevel = 
  | 'basico' 
  | 'qualidade' 
  | 'premium' 
  | 'alta_qualidade' 
  | 'luxo';

export interface WizardStep {
  id: number;
  title: string;
  description: string;
  isCompleted: boolean;
  isActive: boolean;
  isDisabled: boolean;
}

// =====================================================
// INTERFACE PRINCIPAL DO WIZARD - 100% SINCRONIZADA COM DB
// =====================================================
export interface WizardData {
  // Passo 1: Gênero
  genders: Gender[];
  primaryGender: Gender | null;
  
  // Passo 2: Categoria
  categoryId: string | null;
  categoryName: string | null;
  
  // Passo 3: Subcategoria
  subcategoryId: string | null;
  subcategoryName: string | null;
  
  // Passo 4: Informações Básicas (tabela products)
  name: string;                    // products.name (NOT NULL)
  description: string;            // products.description (NOT NULL)
  price: number;                   // products.price (NOT NULL)
  salePrice?: number;             // products.sale_price
  images: string[];               // products.images (via product_images)
  sku?: string;                   // products.sku
  slug?: string;                  // products.slug
  cuidadosConservacao?: string;    // products.cuidados_conservacao
  tipoEstampa?: string;           // products.tipo_estampa
  
  // Passo 5: Tamanhos (tabela products + size_data)
  selectedSizes: string[];         // products.size_data
  sizeTableId?: string;          // products.size_chart_id
  subcategorySizeTableId?: string; // products.subcategory_size_chart_id
  
  // Passo 6: Cores (tabela products + color_data)
  selectedColors: string[];       // products.color_data
  colorMatrix?: {[sizeName: string]: string[]}; // Matriz de combinações tamanho x cor
  customColors: Array<{          // seller_custom_colors
    id: string;
    name: string;
    hex: string;
  }>;
  colorImages?: any[];           // products.color_images
  colorVariants?: any[];         // products.color_variants
  colorImageOrder?: Record<string, number[]>; // Mapeamento cor -> ordem das imagens no carrossel
  
  // Passo 7: Estoque (tabela product_inventory)
  inventory: Array<{
    sizeName: string;             // product_inventory.size_name
    colorName: string;            // product_inventory.color_name
    standardColorId?: string;     // product_inventory.standard_color_id
    sellerCustomColorId?: string; // product_inventory.seller_custom_color_id
    quantity: number;             // product_inventory.quantity
    sizeTableId?: string;         // product_inventory.size_table_id
    subcategorySizeTableId?: string; // product_inventory.subcategory_size_chart_id
    sku?: string | null;          // product_inventory.sku
  }>;
  
  // Campos adicionais para o StockStep
  stock: Record<string, number>;  // Mapeamento de combinações para quantidades
  stock_quantity: number;         // Total de estoque
  
  // Campos para o ShippingStep (sincronizados com banco)
  weight: number | null;                    // products.weight (gramas)
  packageLength: number | null;            // products.package_length (cm)
  packageWidth: number | null;              // products.package_width (cm)
  packageHeight: number | null;             // products.package_height (cm)

  // Sob demanda
  isOnDemand?: boolean;
  productionDays?: number;

  // Passo 8: Qualidade (Beta) - tabelas de qualidade
  qualityLevel: WizardQualityLevel | null;
  fabricId: string | null;
  finishingIds: string[];
  performanceIds: string[];
  constructionIds: string[];
  grammage: number | null;
  
  // Duplicação: nível original do produto (usado no submit quando usuário só troca tecido)
  originalQualityLevelNameFromDuplicate?: string | null;
  qualityParamsUnchangedFromDuplicate?: boolean;
  // Campos adicionais para compatibilidade com código existente
  sellerId: string | null;
  qualitySelection?: import('./quality-system.types').ProductQualitySelection | null;
  productImages?: Array<{
    id: string;
    file: File;
    preview: string;
    isMain: boolean;
    colorId?: string;
    colorName?: string;
  }>;
  shippingData?: {
    weight: number;
    packageLength: number;
    packageWidth: number;
    packageHeight: number;
  };
  stockEntries?: Array<{
    sizeName: string;
    colorId: string;
    colorName: string;
    colorHex: string;
    quantity: number;
  }>;
  selectedSizeTable?: string;
  selectedSizeTableType?: 'category' | 'subcategory';
  selectedSizeTableName?: string;
  
  // Cover Image
  coverImageIndex: number;        // Índice da imagem escolhida como capa
  
  // Passo 10: Configurações (tabela products)
  status: ProductStatus;          // products.status (NOT NULL, default 'DRAFT')
  publishDate?: Date;            // products.published_at
  isFeatured: boolean;           // products.is_featured
  trackInventory: boolean;        // products.track_inventory
  
  // Passo 11: Preview (calculados)
  totalVariations: number;
  totalStock: number;            // products.total_stock
  isInStock: boolean;            // products.is_in_stock

  // Campo temporário para duplicação/edição de produtos
  duplicationImages?: Array<{
    url: string;
    isPrimary: boolean;
    order: number;
    imageType?: string;
  }>;

  // Contexto admin (preenchidos por prepareProductForEdit em rota /admin/produtos/editar/:id)
  brandName?: string | null;
  sellerSlug?: string | null;
}

export interface WizardState {
  currentStep: number;
  totalSteps: number;
  data: WizardData;
  isValid: boolean;
  errors: Record<string, string[]>;
}

export interface StepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading?: boolean;
}

export interface WizardNavigationProps {
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onPrevious: () => void;
  onCancel: () => void;
  isNextDisabled: boolean;
  isPreviousDisabled: boolean;
  isLoading?: boolean;
}

