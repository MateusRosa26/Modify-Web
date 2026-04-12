// Placeholder for public seller products functionality
export const usePublicSellerProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null
  };
};

export type PublicSellerProduct = {
  id: string;
  name: string;
  price: number;
};
