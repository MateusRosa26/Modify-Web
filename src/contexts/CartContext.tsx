import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface CartItem {
  id: string; // unique identifier: productId-color-size
  productId: string;
  name: string;
  price: number;
  image: string;
  color: {
    name: string;
    hex: string;
  };
  size: string;
  quantity: number;
  sellerName: string;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity' | 'id'>) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Função helper para carregar carrinho do localStorage de forma síncrona
const loadCartFromStorage = (): CartItem[] => {
  try {
    const savedCart = localStorage.getItem('modify_cart');
    if (savedCart) {
      const parsed = JSON.parse(savedCart);
      // Validar que é um array
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Failed to load cart from localStorage:', error);
  }
  return [];
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Inicializar estado diretamente do localStorage
  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadCartFromStorage());
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Sincronizar com localStorage quando outras abas mudarem o carrinho
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'modify_cart' && e.newValue) {
        try {
          const newCart = JSON.parse(e.newValue);
          if (Array.isArray(newCart)) {
            setCartItems(newCart);
          }
        } catch (error) {
          console.error('Failed to parse cart from storage event:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('modify_cart', JSON.stringify(cartItems));
    } catch (error) {
      console.error('Failed to save cart to localStorage:', error);
      // Se o localStorage estiver cheio, tentar limpar dados antigos
      if (error instanceof DOMException && error.code === 22) {
        console.warn('LocalStorage is full. Consider clearing old data.');
      }
    }
  }, [cartItems]);

  const addToCart = useCallback((item: Omit<CartItem, 'quantity' | 'id'>) => {
    const itemId = `${item.productId}-${item.color.name}-${item.size}`;
    
    setCartItems(prevItems => {
      const existingItem = prevItems.find(i => i.id === itemId);
      
      if (existingItem) {
        return prevItems.map(i => 
          i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      
      return [...prevItems, { ...item, id: itemId, quantity: 1 }];
    });
    
    setIsCartOpen(true);
  }, []);

  const removeFromCart = useCallback((itemId: string) => {
    setCartItems(prevItems => prevItems.filter(item => item.id !== itemId));
  }, []);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity < 1) return;
    
    setCartItems(prevItems => 
      prevItems.map(item => 
        item.id === itemId ? { ...item, quantity } : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      totalItems,
      totalPrice,
      isCartOpen,
      setIsCartOpen
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

