// =====================================================
// TIPOS DE PRODUTOS
// =====================================================

// Interface unificada para produtos em todo o app
export interface Product {
  id: string;
  name: string;
  price: number;
  sale_price?: number;
  status: string;
  is_featured?: boolean;
  published_at?: string | null;
  sales_count?: number;
  favorites_count?: number;
  total_favorites_count?: number;
  views_count?: number;
  category_id?: string;
  seller_id?: string;
  rating?: number;
  images?: Array<{
    id: string;
    image: string;
    alt_text: string | null;
    is_primary: boolean;
  }>;
}

// Interface para exclusivity (usada apenas no ProductCard)
export interface ProductExclusivity {
  exclusivity_type: string;
  display_tag: string;
  is_highlighted: boolean;
}










