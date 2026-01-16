import { useMemo } from 'react';
import type { ProductBase } from './base';

export type StockStatus = 'low' | 'critical' | 'normal' | 'out_of_stock';

export interface StockInfo {
  totalStock: number;
  availableStock: number;
  status: StockStatus;
  message: string;
  showBadge: boolean;
}

export function useProductStock(product: ProductBase | null | undefined): StockInfo {
  return useMemo(() => {
    if (!product || !product.inventory || product.inventory.length === 0) {
      return {
        totalStock: 0,
        availableStock: 0,
        status: 'out_of_stock',
        message: 'Produto esgotado',
        showBadge: true
      };
    }

    // Calcular estoque total e disponível
    const totalStock = product.inventory.reduce((sum, item) => {
      return sum + (item.quantity || 0);
    }, 0);
    
    const availableStock = product.inventory.reduce((sum, item) => {
      const available = item.available_quantity ?? item.quantity ?? 0;
      return sum + available;
    }, 0);

    // Determinar status
    let status: StockStatus = 'normal';
    let message = '';
    let showBadge = false;

    if (availableStock === 0) {
      status = 'out_of_stock';
      message = 'Produto esgotado';
      showBadge = true;
    } else if (availableStock < 5) {
      status = 'critical';
      message = `Esgotando! Restam apenas ${availableStock} ${availableStock === 1 ? 'unidade' : 'unidades'}`;
      showBadge = true;
    } else if (availableStock < 10) {
      status = 'low';
      message = `Últimas unidades! Apenas ${availableStock} disponíveis`;
      showBadge = true;
    } else {
      status = 'normal';
      message = '';
      showBadge = false;
    }

    return {
      totalStock,
      availableStock,
      status,
      message,
      showBadge
    };
  }, [product]);
}
