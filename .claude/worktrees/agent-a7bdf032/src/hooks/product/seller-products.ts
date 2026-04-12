// Placeholder for seller products functionality
export const useSellerProducts = () => {
  return {
    products: [],
    isLoading: false,
    error: null,
    createProduct: () => Promise.resolve()
  };
};

export type SellerProduct = {
  id: string;
  name: string;
  price: number;
};

export type CreateProductData = {
  name: string;
  price: number;
};
