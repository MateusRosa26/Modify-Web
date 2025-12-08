import React, { useState } from 'react';
import { supabase } from '../../../lib/supabase';

export const DatabaseTest: React.FC = () => {
  const [results, setResults] = useState<any>({});
  const [loading, setLoading] = useState(false);

  const testTable = async (tableName: string) => {
    console.log(`🔍 Testando tabela: ${tableName}`);
    try {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .limit(5);
      
      if (error) {
        console.error(`❌ Erro na tabela ${tableName}:`, error);
        return { error: error.message, data: null };
      }
      
      console.log(`✅ Tabela ${tableName}:`, data);
      return { error: null, data, count: data?.length || 0 };
    } catch (err) {
      console.error(`❌ Erro geral na tabela ${tableName}:`, err);
      return { error: (err as Error).message, data: null };
    }
  };

  const testAllTables = async () => {
    setLoading(true);
    const tables = [
      'users',
      'seller_profiles', 
      'products',
      'orders',
      'order_items',
      'analytics_daily_metrics',
      'analytics_events',
      'analytics_product_metrics',
      'analytics_insights',
      'subscriptions',
      'addresses'
    ];

    const results: any = {};
    
    for (const table of tables) {
      results[table] = await testTable(table);
    }
    
    setResults(results);
    setLoading(false);
  };

  const testUserData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      console.log("🔍 Usuário atual:", user);
      
      if (user) {
        // Testar se existe seller_profile
        const { data: sellerProfile, error: profileError } = await supabase
          .from('seller_profiles')
          .select('*')
          .eq('user_id', user.id)
          .single();
        
        console.log("🔍 Seller Profile:", sellerProfile, profileError);
        
        // Testar produtos do usuário
        const { data: userProducts, error: productsError } = await supabase
          .from('products')
          .select('*')
          .eq('seller_id', user.id);
        
        console.log("🔍 Produtos do usuário:", userProducts, productsError);
        
        // Testar pedidos do usuário
        const { data: userOrders, error: ordersError } = await supabase
          .from('orders')
          .select('*')
          .eq('seller_id', user.id);
        
        console.log("🔍 Pedidos do usuário:", userOrders, ordersError);
        
        setResults({
          user: user,
          sellerProfile: { data: sellerProfile, error: profileError },
          products: { data: userProducts, error: productsError },
          orders: { data: userOrders, error: ordersError }
        });
      }
    } catch (error) {
      console.error("❌ Erro ao testar dados do usuário:", error);
      setResults({ error: (error as Error).message });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Teste do Banco de Dados</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <button 
          onClick={testAllTables}
          disabled={loading}
          style={{ 
            padding: '10px 20px', 
            marginRight: '10px',
            backgroundColor: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Testando...' : 'Testar Todas as Tabelas'}
        </button>
        
        <button 
          onClick={testUserData}
          disabled={loading}
          style={{ 
            padding: '10px 20px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Testando...' : 'Testar Dados do Usuário'}
        </button>
      </div>

      {Object.keys(results).length > 0 && (
        <div>
          <h3>Resultados:</h3>
          <pre style={{ 
            backgroundColor: '#f5f5f5', 
            padding: '10px', 
            borderRadius: '5px',
            overflow: 'auto',
            maxHeight: '400px'
          }}>
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
