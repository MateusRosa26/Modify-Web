// Placeholder for new products functionality
export const useNewProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null
  };
};

export type NewProduct = {
  id: string;
  name: string;
  price: number;
};
