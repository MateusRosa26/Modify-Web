// Placeholder for recommended products functionality
export const useRecommendedProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null
  };
};

export type RecommendedProduct = {
  id: string;
  name: string;
  price: number;
};
