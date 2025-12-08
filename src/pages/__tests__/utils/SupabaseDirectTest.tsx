import React, { useState } from 'react';
import { supabase } from '../../../lib/supabase';

export const SupabaseDirectTest: React.FC = () => {
  const [results, setResults] = useState<any>({});
  const [loading, setLoading] = useState(false);

  const testDirectQueries = async () => {
    setLoading(true);
    const userId = "06608728-c005-42cc-855d-77795d77f2b9";
    
    try {
      // 1. Verificar produtos usando seller_profiles.id
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', userId)
        .single();
      
      console.log("🔍 Seller Profile ID:", sellerProfile?.id);
      
      const { data: productsByProfile, error: productsError } = await supabase
        .from('products')
        .select('*')
        .eq('seller_id', sellerProfile?.id);
      
      console.log("🔍 Produtos por seller_profiles.id:", productsByProfile, productsError);
      
      // 2. Verificar produtos usando user.id diretamente
      const { data: productsByUser, error: productsUserError } = await supabase
        .from('products')
        .select('*')
        .eq('seller_id', userId);
      
      console.log("🔍 Produtos por user.id:", productsByUser, productsUserError);
      
      // 3. Verificar pedidos
      const { data: ordersByProfile, error: ordersError } = await supabase
        .from('orders')
        .select('*')
        .eq('seller_id', sellerProfile?.id);
      
      console.log("🔍 Pedidos por seller_profiles.id:", ordersByProfile, ordersError);
      
      const { data: ordersByUser, error: ordersUserError } = await supabase
        .from('orders')
        .select('*')
        .eq('seller_id', userId);
      
      console.log("🔍 Pedidos por user.id:", ordersByUser, ordersUserError);
      
      // 4. Verificar analytics
      const { data: analyticsByProfile, error: analyticsError } = await supabase
        .from('analytics_daily_metrics')
        .select('*')
        .eq('seller_id', sellerProfile?.id);
      
      console.log("🔍 Analytics por seller_profiles.id:", analyticsByProfile, analyticsError);
      
      const { data: analyticsByUser, error: analyticsUserError } = await supabase
        .from('analytics_daily_metrics')
        .select('*')
        .eq('seller_id', userId);
      
      console.log("🔍 Analytics por user.id:", analyticsByUser, analyticsUserError);
      
      // 5. Verificar TODAS as tabelas sem filtro
      const { data: allProducts, error: allProductsError } = await supabase
        .from('products')
        .select('*')
        .limit(10);
      
      console.log("🔍 TODOS os produtos:", allProducts, allProductsError);
      
      const { data: allOrders, error: allOrdersError } = await supabase
        .from('orders')
        .select('*')
        .limit(10);
      
      console.log("🔍 TODOS os pedidos:", allOrders, allOrdersError);
      
      const { data: allAnalytics, error: allAnalyticsError } = await supabase
        .from('analytics_daily_metrics')
        .select('*')
        .limit(10);
      
      console.log("🔍 TODAS as analytics:", allAnalytics, allAnalyticsError);
      
      setResults({
        sellerProfileId: sellerProfile?.id,
        productsByProfile: { data: productsByProfile, error: productsError },
        productsByUser: { data: productsByUser, error: productsUserError },
        ordersByProfile: { data: ordersByProfile, error: ordersError },
        ordersByUser: { data: ordersByUser, error: ordersUserError },
        analyticsByProfile: { data: analyticsByProfile, error: analyticsError },
        analyticsByUser: { data: analyticsByUser, error: analyticsUserError },
        allProducts: { data: allProducts, error: allProductsError },
        allOrders: { data: allOrders, error: allOrdersError },
        allAnalytics: { data: allAnalytics, error: allAnalyticsError }
      });
      
    } catch (error) {
      console.error("❌ Erro geral:", error);
      setResults({ error: error instanceof Error ? error.message : 'Erro desconhecido' });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Teste Direto do Supabase</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <button 
          onClick={testDirectQueries}
          disabled={loading}
          style={{ 
            padding: '10px 20px',
            backgroundColor: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Testando...' : 'Testar Queries Diretas'}
        </button>
      </div>

      {Object.keys(results).length > 0 && (
        <div>
          <h3>Resultados Detalhados:</h3>
          <pre style={{ 
            backgroundColor: '#f5f5f5', 
            padding: '10px', 
            borderRadius: '5px',
            overflow: 'auto',
            maxHeight: '600px',
            fontSize: '12px'
          }}>
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
