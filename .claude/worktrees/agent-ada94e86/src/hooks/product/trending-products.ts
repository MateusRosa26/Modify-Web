// Placeholder for trending products functionality
export const useTrendingProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null
  };
};

export type TrendingProduct = {
  id: string;
  name: string;
  price: number;
};
