import { useMemo } from 'react';

export interface InventoryItem {
  id: string;
  size_name: string;
  color_name: string;
  quantity: number;
  available_quantity: number;
  is_active: boolean;
}

export interface ProductStockData {
  totalStock: number;
  availableStock: number;
  outOfStock: boolean;
  lowStock: boolean;
  stockBySize: Record<string, number>;
  stockByColor: Record<string, number>;
}

export function useProductStock(inventory: InventoryItem[] | undefined) {
  return useMemo<ProductStockData>(() => {
    if (!inventory || inventory.length === 0) {
      return {
        totalStock: 0,
        availableStock: 0,
        outOfStock: true,
        lowStock: false,
        stockBySize: {},
        stockByColor: {}
      };
    }

    const totalStock = inventory.reduce((sum, item) => sum + item.quantity, 0);
    const availableStock = inventory.reduce(
      (sum, item) => sum + (item.is_active ? item.available_quantity : 0),
      0
    );

    const stockBySize: Record<string, number> = {};
    const stockByColor: Record<string, number> = {};

    inventory.forEach((item) => {
      if (item.is_active) {
        stockBySize[item.size_name] = (stockBySize[item.size_name] || 0) + item.available_quantity;
        stockByColor[item.color_name] = (stockByColor[item.color_name] || 0) + item.available_quantity;
      }
    });

    return {
      totalStock,
      availableStock,
      outOfStock: availableStock === 0,
      lowStock: availableStock > 0 && availableStock <= 10,
      stockBySize,
      stockByColor
    };
  }, [inventory]);
}
