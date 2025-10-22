// Placeholder for all products functionality
export const useAllProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null
  };
};

export type AllProduct = {
  id: string;
  name: string;
  price: number;
};
