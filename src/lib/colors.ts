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
    if (!sellerId) {
      console.warn('getSellerCustomColors: sellerId não fornecido');
      return [];
    }

    const { data, error } = await supabase
      .from('seller_custom_colors')
      .select('*')
      .eq('seller_id', sellerId)
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    
    if (error) {
      // Se for erro 409 (conflict) ou outros erros de permissão, retornar array vazio
      if (error.code === '409' || error.code === 'PGRST301' || error.message?.includes('permission') || error.message?.includes('policy')) {
        console.warn('Aviso ao buscar cores customizadas (possível problema de permissão):', error.message);
        return [];
      }
      console.error('Erro ao buscar cores customizadas do vendedor:', error);
      throw error;
    }
    
    return data || [];
  } catch (error: any) {
    // Se for erro de permissão ou constraint, retornar array vazio em vez de lançar erro
    if (error?.code === '409' || error?.code === 'PGRST301' || error?.message?.includes('permission') || error?.message?.includes('policy')) {
      console.warn('Aviso ao buscar cores customizadas:', error.message);
      return [];
    }
    console.error('Erro ao buscar cores customizadas do vendedor:', error);
    return [];
  }
}

/** Busca cores customizadas de vários vendedores em uma única query (evita N+1). */
async function getSellerCustomColorsBatch(sellerIds: string[]): Promise<CustomColor[]> {
  try {
    const ids = [...new Set(sellerIds.filter(Boolean))];
    if (ids.length === 0) return [];

    const { data, error } = await supabase
      .from('seller_custom_colors')
      .select('*')
      .in('seller_id', ids)
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      if (error.code === '409' || error.code === 'PGRST301' || error.message?.includes('permission') || error.message?.includes('policy')) {
        console.warn('Aviso ao buscar cores customizadas (batch):', error.message);
        return [];
      }
      console.error('Erro ao buscar cores customizadas (batch):', error);
      throw error;
    }
    return data || [];
  } catch (error: any) {
    if (error?.code === '409' || error?.code === 'PGRST301' || error?.message?.includes('permission') || error?.message?.includes('policy')) {
      console.warn('Aviso ao buscar cores customizadas (batch):', error.message);
      return [];
    }
    console.error('Erro ao buscar cores customizadas (batch):', error);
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

/** Normaliza o nome de cor para exibição: overrides específicos + hífens → espaço */
export function getColorDisplayName(name: string | undefined): string {
  if (!name) return '';
  const withSpaces = name.trim().replace(/-/g, ' ');
  const lower = withSpaces.toLowerCase();
  // Overrides de nomes para exibição (mostarda→amarelo mantido por compatibilidade com dados legados/cache)
  if (lower === 'mostarda') return 'Amarelo';
  if (lower === 'rosa choque fucsia') return 'Rosa choque';
  if (lower === 'azul turquesa vivo') return 'Azul turquesa';
  if (lower === 'verde limao neon') return 'Verde neon';
  return withSpaces;
}

// Função helper para mapear nomes de cores para hex
export function getColorHexByName(colorName: string): string {
  if (!colorName) return '#808080';
  
  // Normalizar nome da cor (remover espaços, converter para minúsculas)
  const normalized = colorName.trim().toLowerCase();
  
  const colorMap: Record<string, string> = {
    // Cores básicas
    'preto': '#000000',
    'black': '#000000',
    'branco': '#FFFFFF',
    'white': '#FFFFFF',
    'cinza': '#808080',
    'gray': '#808080',
    'grey': '#808080',
    'azul': '#0066CC',
    'blue': '#0066CC',
    'vermelho': '#CC0000',
    'red': '#CC0000',
    'verde': '#009900',
    'green': '#009900',
    'bege': '#F5F5DC',
    'beige': '#F5F5DC',
    'marrom': '#8B4513',
    'brown': '#8B4513',
    'rosa': '#FF69B4',
    'pink': '#FF69B4',
    'amarelo': '#FFD700',
    'mostarda': '#FFD700', // compatibilidade com dados legados; no banco a cor já é "Amarelo"
    'yellow': '#FFD700',
    'roxo': '#800080',
    'purple': '#800080',
    'laranja': '#FFA500',
    'orange': '#FFA500',
    // Variações comuns
    'azul claro': '#87CEEB',
    'azul escuro': '#00008B',
    'verde claro': '#90EE90',
    'verde escuro': '#006400',
    'vermelho claro': '#FF6B6B',
    'vermelho escuro': '#8B0000',
    'rosa claro': '#FFB6C1',
    'rosa escuro': '#C71585',
    'amarelo claro': '#FFFFE0',
    'amarelo escuro': '#B8860B',
    'cinza claro': '#D3D3D3',
    'cinza escuro': '#696969',
    'marrom claro': '#D2691E',
    'marrom escuro': '#654321',
    // Cores adicionais
    'dourado': '#FFD700',
    'gold': '#FFD700',
    'prata': '#C0C0C0',
    'silver': '#C0C0C0',
    'turquesa': '#40E0D0',
    'turquoise': '#40E0D0',
    'coral': '#FF7F50',
    'salmon': '#FA8072',
    'salmão': '#FA8072',
    'lilás': '#C8A2C8',
    'lilac': '#C8A2C8',
    'magenta': '#FF00FF',
    'ciano': '#00FFFF',
    'cyan': '#00FFFF',
    'lima': '#00FF00',
    'lime': '#00FF00',
    'navy': '#000080',
    'marinho': '#000080',
    'oliva': '#808000',
    'olive': '#808000',
    'coral claro': '#FFA07A',
    'coral escuro': '#FF6347'
  };
  
  // Buscar cor exata
  if (colorMap[normalized]) {
    return colorMap[normalized];
  }
  
  // Buscar por substring (para variações como "azul marinho", "verde oliva", etc)
  for (const [key, hex] of Object.entries(colorMap)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return hex;
    }
  }

  // #region agent log
  fetch('http://127.0.0.1:7463/ingest/7ee3ebe9-ce9e-49ef-947c-34f586b8b281',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'7dcd33'},body:JSON.stringify({sessionId:'7dcd33',location:'colors.ts:getColorHexByName',message:'Fallback cinza: nome não mapeado',data:{colorName,normalized},hypothesisId:'H2_H3',timestamp:Date.now()})}).catch(()=>{});
  // #endregion
  return '#808080'; // Fallback para cinza
}

const FALLBACK_GRAY = '#808080';

function normalizeHex(hex: string | null | undefined): string {
  if (!hex || typeof hex !== 'string') return FALLBACK_GRAY;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) return `#${cleaned}`;
  if (/^[0-9A-Fa-f]{3}$/.test(cleaned)) return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`;
  return FALLBACK_GRAY;
}

/** Hex para exibição: usa hex do banco se válido; senão resolve pelo nome (evita cinza para Amarelo etc.). */
function hexForDisplay(dbHex: string | null | undefined, colorName: string): string {
  const fromDb = normalizeHex(dbHex);
  const fromName = fromDb === FALLBACK_GRAY ? getColorHexByName(colorName) : '';
  const result = fromDb !== FALLBACK_GRAY ? fromDb : (fromName !== FALLBACK_GRAY ? fromName : fromDb);
  // #region agent log
  const lower = (colorName || '').toLowerCase();
  if (lower.includes('amarelo') || lower.includes('yellow') || lower.includes('mostarda')) {
    fetch('http://127.0.0.1:7463/ingest/7ee3ebe9-ce9e-49ef-947c-34f586b8b281',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'7dcd33'},body:JSON.stringify({sessionId:'7dcd33',location:'colors.ts:hexForDisplay',message:'Cor amarela: dbHex vs result',data:{colorName,dbHex,fromDb,fromName,result},hypothesisId:'H1_H4_H5',timestamp:Date.now()})}).catch(()=>{});
  }
  // #endregion
  return result;
}

/** Resolve uma lista de IDs de cor (standard ou custom) para nome + hex. */
export async function resolveColorIdsToHex(
  ids: string[],
  sellerId?: string
): Promise<Array<{ name: string; hexCode: string }>> {
  if (!ids?.length) return [];
  const standard = await getStandardColors();
  const custom = sellerId ? await getSellerCustomColors(sellerId) : [];
  const byId: Record<string, { name: string; hexCode: string }> = {};
  standard.forEach((c) => {
    byId[c.id] = { name: c.name, hexCode: hexForDisplay(c.hex_code, c.name) };
  });
  custom.forEach((c) => {
    byId[c.id] = { name: c.name, hexCode: hexForDisplay(c.hex_code, c.name) };
  });
  return ids.map((id) => byId[id] || { name: 'Cor', hexCode: FALLBACK_GRAY });
}

/** Normaliza color_data que pode vir como string[] ou { colors?: string[] } da API. */
function normalizeColorData(colorData: string[] | { colors?: string[] } | null | undefined): string[] {
  if (Array.isArray(colorData)) return colorData;
  if (colorData && typeof colorData === 'object' && Array.isArray(colorData.colors)) return colorData.colors;
  return [];
}

/** Detecta se a string tem formato de UUID (usado para saber se é ID de cor não resolvido). */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(s: string): boolean {
  return UUID_REGEX.test((s || '').trim());
}

/** Busca cores por IDs (standard + custom dos sellers), para IDs que faltaram no batch inicial. */
async function fetchColorsByIds(
  ids: string[],
  sellerIds: string[]
): Promise<Array<{ id: string; name: string; hex_code: string }>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return [];
  const out: Array<{ id: string; name: string; hex_code: string }> = [];
  try {
    const standardRes = await supabase
      .from('standard_colors')
      .select('id,name,hex_code')
      .in('id', unique)
      .eq('is_active', true);
    if (standardRes.data?.length) out.push(...standardRes.data);

    if (sellerIds.length > 0) {
      const customRes = await supabase
        .from('seller_custom_colors')
        .select('id,name,hex_code')
        .in('id', unique)
        .in('seller_id', sellerIds)
        .eq('is_active', true);
      if (customRes.data?.length) out.push(...customRes.data);
    }
  } catch {
    // ignora erros (ex.: RLS)
  }
  return out;
}

/** Resolve color_data de vários produtos para color_swatches (nome + hex) em batch. */
export async function resolveProductsColorSwatches<T extends { color_data?: string[] | { colors?: string[] } | null; seller_id: string }>(
  products: T[]
): Promise<Array<Array<{ name: string; hexCode: string }>>> {
  const standard = await getStandardColors();
  const byId: Record<string, { name: string; hexCode: string }> = {};
  const byName: Record<string, { name: string; hexCode: string }> = {};
  const addColor = (c: { id: string; name: string; hex_code: string }) => {
    const entry = { name: c.name, hexCode: hexForDisplay(c.hex_code, c.name) };
    byId[c.id] = entry;
    byName[c.name.toLowerCase().trim()] = entry;
  };
  standard.forEach(addColor);
  const sellerIds = [...new Set(products.map((p) => p.seller_id).filter(Boolean))] as string[];
  const customColors = await getSellerCustomColorsBatch(sellerIds);
  customColors.forEach((c: CustomColor) => addColor(c));

  // IDs que aparecem no color_data mas não foram resolvidos (ex.: cor padrão não retornada por RLS/scope)
  const allIds = products.flatMap((p) => normalizeColorData(p.color_data));
  const missingIds = allIds.filter((id) => typeof id === 'string' && isUuid(id) && !byId[id]);
  if (missingIds.length > 0) {
    const extra = await fetchColorsByIds(missingIds, sellerIds);
    extra.forEach((c) => addColor(c));
  }

  return products.map((p, pIdx) => {
    const ids = normalizeColorData(p.color_data);
    return ids.map((id) => {
      const resolved = byId[id] ?? (typeof id === 'string' ? byName[id.toLowerCase().trim()] : undefined);
      const source = resolved ? (byId[id] ? 'byId' : 'byName') : 'fallback';
      let out = resolved
        ? resolved
        : { name: typeof id === 'string' ? id : 'Cor', hexCode: getColorHexByName(typeof id === 'string' ? id : 'Cor') };
      // Fallback: ID é UUID não resolvido (ex.: custom Amarelo bloqueado por RLS) — usar mesmo critério das outras cores (nome)
      if (out.hexCode === FALLBACK_GRAY && typeof id === 'string' && isUuid(id) && byName['amarelo']) {
        out = byName['amarelo'];
      }
      // #region agent log
      if (out.hexCode === '#808080') {
        fetch('http://127.0.0.1:7463/ingest/7ee3ebe9-ce9e-49ef-947c-34f586b8b281',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'7dcd33'},body:JSON.stringify({sessionId:'7dcd33',location:'colors.ts:resolveProductsColorSwatches',message:'Swatch cinza resolvido',data:{productIndex:pIdx,colorId:id,resolvedName:out.name,source},hypothesisId:'H1_H2_H4_H5',timestamp:Date.now()})}).catch(()=>{});
      }
      // #endregion
      return out;
    });
  });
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
