import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useCart } from '@contexts/CartContext';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import {
  calculateShippingQuotes,
  formatQuotesForCheckout,
  type MelhorEnvioQuoteRequest,
} from '@utils/shipping/melhor-envio-api';

export interface ShippingOption {
  id: string;
  name: string;
  price: number;
  estimatedDays: number;
  company: string;
}

interface UseShippingCalculationProps {
  selectedAddressId: string | null;
}

export const useShippingCalculation = ({
  selectedAddressId,
}: UseShippingCalculationProps) => {
  const { cartItems } = useCart();
  const { addresses } = useUserAddresses();
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Buscar endereço de origem do vendedor
  const getSellerOriginAddress = useCallback(async (): Promise<string | null> => {
    if (cartItems.length === 0) return null;

    // Pegar o primeiro item para identificar o vendedor
    // TODO: Assumir que todos os itens são do mesmo vendedor (validação necessária)
    const firstItem = cartItems[0];
    
    try {
      // Buscar produto para obter seller_id
      const { data: product, error: productError } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', firstItem.productId)
        .single();

      if (productError) {
        console.error('❌ Erro ao buscar produto:', productError);
        return null;
      }

      if (!product?.seller_id) {
        console.error('❌ Produto sem seller_id:', firstItem.productId);
        return null;
      }

      console.log('🔍 Buscando endereço do vendedor:', product.seller_id);

      // Buscar endereço de origem do vendedor
      const { data: sellerAddress, error: addressError } = await supabase
        .from('seller_addresses')
        .select('postal_code, is_active, is_default')
        .eq('seller_id', product.seller_id)
        .eq('is_active', true)
        .order('is_default', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (addressError) {
        console.error('❌ Erro ao buscar endereço do vendedor:', addressError);
        return null;
      }

      if (!sellerAddress) {
        console.warn('⚠️ Vendedor sem endereço cadastrado:', product.seller_id);
        return null;
      }

      console.log('✅ Endereço de origem encontrado:', sellerAddress.postal_code);
      return sellerAddress.postal_code || null;
    } catch (err) {
      console.error('❌ Erro ao buscar endereço de origem:', err);
      return null;
    }
  }, [cartItems]);

  // Calcular dimensões e peso dos produtos
  const calculatePackageDimensions = useCallback(() => {
    // Valores padrão se não houver dimensões cadastradas
    const defaultDimensions = {
      width: 20, // cm
      height: 10, // cm
      length: 30, // cm
      weight: 0.5, // kg
    };

    // TODO: Buscar dimensões reais dos produtos do banco
    // Por enquanto, usar valores padrão multiplicados pela quantidade
    const totalWeight = cartItems.reduce((sum, item) => {
      return sum + (defaultDimensions.weight * item.quantity);
    }, 0);

    return {
      width: defaultDimensions.width,
      height: defaultDimensions.height,
      length: defaultDimensions.length,
      weight: Math.max(totalWeight, 0.1), // Mínimo 100g
    };
  }, [cartItems]);

  // Calcular cotações de frete
  const calculateQuotes = useCallback(async () => {
    if (!selectedAddressId) {
      setShippingOptions([]);
      return;
    }

    const destinationAddress = addresses.find(a => a.id === selectedAddressId);
    if (!destinationAddress) {
      setError('Endereço de destino não encontrado');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Obter endereço de origem
      const originPostalCode = await getSellerOriginAddress();
      if (!originPostalCode) {
        console.error('❌ Vendedor não possui endereço de origem cadastrado');
        throw new Error('Vendedor não possui endereço de origem cadastrado. Por favor, entre em contato com o vendedor.');
      }

      // Calcular dimensões
      const dimensions = calculatePackageDimensions();

      // Buscar token do Melhor Envio do vendedor
      // TODO: Implementar busca do token do vendedor
      // Por enquanto, usar token de ambiente ou config
      const melhorEnvioToken = import.meta.env.VITE_MELHOR_ENVIO_TOKEN || '';
      
      if (!melhorEnvioToken) {
        // Fallback: retornar opções simuladas
        console.warn('Token do Melhor Envio não configurado. Usando valores simulados.');
        const mockOptions: ShippingOption[] = [
          {
            id: 'standard',
            name: 'Entrega Padrão',
            price: 15.90,
            estimatedDays: 7,
            company: 'Transportadora',
          },
          {
            id: 'express',
            name: 'Entrega Expressa',
            price: 29.90,
            estimatedDays: 3,
            company: 'Transportadora',
          },
        ];
        setShippingOptions(mockOptions);
        setIsLoading(false);
        return;
      }

      // Preparar requisição para Melhor Envio
      const request: MelhorEnvioQuoteRequest = {
        from: {
          postal_code: originPostalCode.replace(/\D/g, ''), // Remove formatação
        },
        to: {
          postal_code: destinationAddress.postal_code.replace(/\D/g, ''),
        },
        products: [
          {
            id: 'package-1',
            width: dimensions.width,
            height: dimensions.height,
            length: dimensions.length,
            weight: dimensions.weight,
            quantity: 1,
          },
        ],
      };

      // Chamar API do Melhor Envio
      const quotes = await calculateShippingQuotes(request, {
        token: melhorEnvioToken,
        environment: import.meta.env.VITE_MELHOR_ENVIO_ENV === 'sandbox' ? 'sandbox' : 'production',
      });

      // Formatar cotações
      const formattedQuotes = formatQuotesForCheckout(quotes);
      setShippingOptions(formattedQuotes);
    } catch (err) {
      console.error('Erro ao calcular frete:', err);
      setError(err instanceof Error ? err.message : 'Erro ao calcular frete');
      
      // Fallback: opções simuladas em caso de erro
      const mockOptions: ShippingOption[] = [
        {
          id: 'standard',
          name: 'Entrega Padrão',
          price: 15.90,
          estimatedDays: 7,
          company: 'Transportadora',
        },
      ];
      setShippingOptions(mockOptions);
    } finally {
      setIsLoading(false);
    }
  }, [selectedAddressId, addresses, getSellerOriginAddress, calculatePackageDimensions]);

  // Recalcular quando endereço mudar
  useEffect(() => {
    if (selectedAddressId && addresses.length > 0) {
      calculateQuotes();
    } else {
      setShippingOptions([]);
    }
  }, [selectedAddressId, addresses, calculateQuotes]);

  return {
    shippingOptions,
    isLoading,
    error,
    recalculate: calculateQuotes,
  };
};

