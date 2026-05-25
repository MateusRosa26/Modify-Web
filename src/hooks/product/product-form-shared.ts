// =====================================================
// Tipos e validação compartilhados entre CRIAÇÃO e EDIÇÃO de produto
// =====================================================

export interface ProductData {
  name: string;
  sku?: string | null;
  description: string;
  price: number;
  categoryId: string;
  subcategoryId?: string;
  sellerId: string;
  images: string[];
  isActive: boolean;
  genders?: ('FEMININO' | 'MASCULINO')[];
  primaryGender?: 'FEMININO' | 'MASCULINO';
  cuidadosConservacao?: string;
  tags?: string[];
  selectedSizes?: string[];
  sizeTableId?: string;
  subcategorySizeTableId?: string;
  selectedColors?: string[];
  customColors?: Array<{ id: string; name: string; hex: string }>;
  colorImages?: any[];
  colorVariants?: any[];
  colorImageOrder?: Record<string, number[]>;
  weight?: number;
  packageLength?: number;
  packageWidth?: number;
  packageHeight?: number;
  packageType?: string;
  fragility?: string;
  isOnDemand?: boolean;
  productionDays?: number;
  qualityLevel?: 'basico' | 'qualidade' | 'premium' | 'alta_qualidade' | 'luxo';
  fabricId?: string;
  finishingIds?: string[];
  performanceIds?: string[];
  constructionIds?: string[];
  grammage?: number;
  status?: 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'DISCONTINUED' | 'ARCHIVED';
  publishDate?: Date;
}

export interface InventoryItem {
  sizeId?: string;
  sizeName?: string;
  sizeTableId?: string;
  subcategorySizeTableId?: string;
  colorId?: string;
  colorName?: string;
  isCustomColor?: boolean;
  quantity: number;
  isActive: boolean;
}

export interface CreateProductResult {
  success: boolean;
  productId?: string;
  error?: string;
}

export function validateProductData(productData: ProductData): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!productData.name || productData.name.trim().length < 3) {
    errors.push('Nome do produto deve ter pelo menos 3 caracteres');
  }
  if (productData.description && productData.description.trim().length > 0 && productData.description.trim().length < 10) {
    errors.push('Descrição deve ter pelo menos 10 caracteres');
  }
  if (!productData.price || productData.price <= 0) {
    errors.push('Preço deve ser maior que 0');
  }
  if (!productData.categoryId) errors.push('Categoria é obrigatória');
  if (!productData.sellerId) errors.push('Vendedor é obrigatório');
  if (productData.selectedSizes && productData.selectedSizes.length > 0) {
    if (!productData.sizeTableId && !productData.subcategorySizeTableId) {
      errors.push('Tabela de tamanhos é obrigatória quando há tamanhos selecionados');
    }
  }
  return { isValid: errors.length === 0, errors };
}

export function validateInventoryItems(inventoryItems: InventoryItem[]): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!inventoryItems || inventoryItems.length === 0) {
    errors.push('Pelo menos um item de estoque é obrigatório');
    return { isValid: false, errors };
  }
  const seen = new Map<string, number>();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  inventoryItems.forEach((item, index) => {
    if (item.quantity < 0) errors.push(`Item ${index + 1}: Quantidade não pode ser negativa`);
    if (!item.sizeName?.trim()) errors.push(`Item ${index + 1}: sizeName é obrigatório`);
    if (!item.colorName?.trim()) errors.push(`Item ${index + 1}: colorName é obrigatório`);
    if (!item.colorId?.trim()) errors.push(`Item ${index + 1}: colorId é obrigatório`);
    if (item.colorId && !uuidRegex.test(item.colorId)) errors.push(`Item ${index + 1}: colorId deve ser UUID válido`);
    if (item.sizeTableId && !uuidRegex.test(item.sizeTableId)) errors.push(`Item ${index + 1}: sizeTableId deve ser UUID válido`);
    if (item.subcategorySizeTableId && !uuidRegex.test(item.subcategorySizeTableId)) errors.push(`Item ${index + 1}: subcategorySizeTableId deve ser UUID válido`);
    const key = `${item.sizeName?.trim().toLowerCase()}|${item.colorName?.trim().toLowerCase()}`;
    if (seen.has(key)) {
      errors.push(`Item ${index + 1}: Duplicata - "${item.sizeName}" / "${item.colorName}" já existe no item ${seen.get(key)! + 1}`);
    } else seen.set(key, index);
  });

  return { isValid: errors.length === 0, errors };
}
