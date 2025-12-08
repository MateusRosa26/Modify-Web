import React, { useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { useProductCreation } from '../../../hooks/product/product-creation';

export const ProductTest: React.FC = () => {
  const [testResults, setTestResults] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { createProductWithInventory } = useProductCreation();

  const testProductCreation = async () => {
    setIsLoading(true);
    try {
      // Dados de teste
      const productData = {
        name: 'Produto Teste',
        description: 'Descrição do produto teste',
        price: 99.99,
        categoryId: '1', // Assumindo que existe uma categoria com ID 1
        subcategoryId: '1',
        sellerId: '1', // Assumindo que existe um seller com ID 1
        images: ['https://via.placeholder.com/300x300'],
        isActive: true,
        gender: 'UNISEX' as const,
        status: 'DRAFT' as const
      };

      const inventoryItems = [
        {
          sizeId: 'P',
          colorId: '1',
          quantity: 10,
          isActive: true
        }
      ];

      const exclusivityData = {
        exclusivityType: 'unique_piece' as const,
        displayTag: 'Peça Única',
        isHighlighted: true,
        allowRestock: false,
        maxQuantity: 1
      };

      console.log('Testando criação de produto...');
      const result = await createProductWithInventory(
        productData,
        inventoryItems,
        exclusivityData
      );

      setTestResults({
        success: result.success,
        productId: result.productId,
        error: result.error
      });

      if (result.success) {
        // Verificar se o produto foi criado no banco
        const { data: product, error: fetchError } = await supabase
          .from('products')
          .select('*')
          .eq('id', result.productId)
          .single();

        if (fetchError) {
          console.error('Erro ao buscar produto:', fetchError);
        } else {
          console.log('Produto encontrado no banco:', product);
        }

        // Verificar estoque
        const { data: inventory, error: inventoryError } = await supabase
          .from('product_inventory')
          .select('*')
          .eq('product_id', result.productId);

        if (inventoryError) {
          console.error('Erro ao buscar estoque:', inventoryError);
        } else {
          console.log('Estoque encontrado:', inventory);
        }

        // Verificar exclusividade
        const { data: exclusivity, error: exclusivityError } = await supabase
          .from('product_exclusivity')
          .select('*')
          .eq('product_id', result.productId);

        if (exclusivityError) {
          console.error('Erro ao buscar exclusividade:', exclusivityError);
        } else {
          console.log('Exclusividade encontrada:', exclusivity);
        }
      }

    } catch (error) {
      console.error('Erro no teste:', error);
      setTestResults({
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testDatabaseConnection = async () => {
    setIsLoading(true);
    try {
      // Testar conexão básica
      const { data: categories, error: categoriesError } = await supabase
        .from('categories')
        .select('id, name')
        .limit(5);

      const { data: sellers, error: sellersError } = await supabase
        .from('seller_profiles')
        .select('id, user_id')
        .limit(5);

      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('id, name, seller_id, created_at')
        .order('created_at', { ascending: false })
        .limit(10);

      setTestResults({
        categories: categoriesError ? `Erro: ${categoriesError.message}` : categories,
        sellers: sellersError ? `Erro: ${sellersError.message}` : sellers,
        products: productsError ? `Erro: ${productsError.message}` : products,
        connectionStatus: 'Conexão OK'
      });

    } catch (error) {
      setTestResults({
        connectionStatus: 'Erro de conexão',
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>Teste de Criação de Produtos</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <button 
          onClick={testDatabaseConnection}
          disabled={isLoading}
          style={{ 
            padding: '10px 20px', 
            marginRight: '10px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading ? 'not-allowed' : 'pointer'
          }}
        >
          {isLoading ? 'Testando...' : 'Testar Conexão com Banco'}
        </button>

        <button 
          onClick={testProductCreation}
          disabled={isLoading}
          style={{ 
            padding: '10px 20px',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isLoading ? 'not-allowed' : 'pointer'
          }}
        >
          {isLoading ? 'Criando...' : 'Testar Criação de Produto'}
        </button>
      </div>

      {testResults && (
        <div style={{ 
          backgroundColor: '#f8f9fa', 
          padding: '20px', 
          borderRadius: '4px',
          border: '1px solid #dee2e6'
        }}>
          <h3>Resultados do Teste:</h3>
          <pre style={{ 
            backgroundColor: '#fff', 
            padding: '10px', 
            borderRadius: '4px',
            overflow: 'auto',
            fontSize: '12px'
          }}>
            {JSON.stringify(testResults, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
