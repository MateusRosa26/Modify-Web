import { supabase } from './supabase';

// Tipos para cores
export interface StandardColor {
  id: string;
  name: string;
  hex_code: string;
  is_active: boolean;
  is_system_default: boolean;
  created_at: string;
}

export interface CustomColor {
  id: string;
  seller_id: string;
  name: string;
  hex_code: string;
  is_active: boolean;
  created_at: string;
}

export interface ColorOption {
  id: string;
  name: string;
  displayName: string;
  hexCode: string;
  category: 'standard' | 'custom' | 'product';
  isCustom: boolean;
  isAvailable: boolean;
  sellerId?: string;
  sortOrder: number;
}

// Função para buscar cores padrão
export async function getStandardColors(): Promise<StandardColor[]> {
  try {
    const { data, error } = await supabase
      .from('standard_colors')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });
    
    if (error) {
      console.error('Erro ao buscar cores padrão:', error);
      throw error;
    }
    
    return data || [];
  } catch (error) {
    console.error('Erro ao buscar cores padrão:', error);
    return [];
  }
}

// Função para buscar cores customizadas do vendedor
export async function getSellerCustomColors(sellerId: string): Promise<CustomColor[]> {
  try {
    const { data, error } = await supabase
      .from('seller_custom_colors')
      .select('*')
      .eq('seller_id', sellerId)
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    
    if (error) {
      console.error('Erro ao buscar cores customizadas do vendedor:', error);
      throw error;
    }
    
    return data || [];
  } catch (error) {
    console.error('Erro ao buscar cores customizadas do vendedor:', error);
    return [];
  }
}

// Função para buscar cores de um produto específico
export async function getProductColors(productId: string): Promise<ColorOption[]> {
  try {
    const { data, error } = await supabase
      .from('product_variations')
      .select('*')
      .eq('product_id', productId)
      .eq('variation_type', 'COLOR')
      .eq('is_available', true)
      .order('sort_order', { ascending: true });
    
    if (error) {
      console.error('Erro ao buscar cores do produto:', error);
      throw error;
    }
    
    // Mapear para ColorOption
    const productColors = (data || []).map(variation => ({
      id: variation.id,
      name: variation.name,
      displayName: variation.name,
      hexCode: variation.value || getColorHexByName(variation.name),
      category: 'product' as const,
      isCustom: false,
      isAvailable: variation.is_available,
      sortOrder: variation.sort_order || 0
    }));
    
    return productColors;
  } catch (error) {
    console.error('Erro ao buscar cores do produto:', error);
    return [];
  }
}

// Função helper para mapear nomes de cores para hex
export function getColorHexByName(colorName: string): string {
  const colorMap: Record<string, string> = {
    'Preto': '#000000',
    'Branco': '#FFFFFF',
    'Cinza': '#808080',
    'Azul': '#0066CC',
    'Vermelho': '#CC0000',
    'Verde': '#009900',
    'Bege': '#F5F5DC',
    'Marrom': '#8B4513',
    'Rosa': '#FF69B4',
    'Amarelo': '#FFD700',
    'Roxo': '#800080',
    'Laranja': '#FFA500'
  };
  
  return colorMap[colorName] || '#808080'; // Fallback para cinza
}

// Função para mapear cores disponíveis para vendedor (padrão + customizadas)
export async function getAvailableColorsForSeller(sellerId: string): Promise<ColorOption[]> {
  try {
    // Buscar cores padrão
    const standardColors = await getStandardColors();
    
    // Buscar cores customizadas do vendedor
    const customColors = await getSellerCustomColors(sellerId);
    
    // Mapear cores padrão
    const standardColorOptions = standardColors.map(color => ({
      id: color.id,
      name: color.name,
      displayName: color.name.charAt(0).toUpperCase() + color.name.slice(1),
      hexCode: color.hex_code,
      category: 'standard' as const,
      isCustom: false,
      isAvailable: color.is_active,
      sortOrder: 0
    }));
    
    // Mapear cores customizadas
    const customColorOptions = customColors.map(color => ({
      id: color.id,
      name: color.name,
      displayName: color.name,
      hexCode: color.hex_code,
      category: 'custom' as const,
      isCustom: true,
      isAvailable: color.is_active,
      sellerId: sellerId,
      sortOrder: 1000
    }));
    
    // Combinar e ordenar
    return [...standardColorOptions, ...customColorOptions]
      .sort((a, b) => a.sortOrder - b.sortOrder);
      
  } catch (error) {
    console.error('Erro ao buscar cores disponíveis para vendedor:', error);
    return [];
  }
}
