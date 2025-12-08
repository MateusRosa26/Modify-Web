import React, { useState } from 'react';
import { supabase } from '../../../lib/supabase';

export const DirectSupabaseTest: React.FC = () => {
  const [results, setResults] = useState<any>({});
  const [loading, setLoading] = useState(false);

  const testDirectData = async () => {
    setLoading(true);
    const userId = "06608728-c005-42cc-855d-77795d77f2b9";
    
    try {
      console.log("🔍 Teste direto: Iniciando");
      
      // 1. Buscar seller_profile
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', userId)
        .single();
      
      console.log("🔍 Seller Profile:", sellerProfile, profileError);
      
      const sellerId = profileError || !sellerProfile ? userId : sellerProfile.id;
      console.log("🔍 SellerId final:", sellerId);
      
      // 2. Buscar pedidos
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select("id, total_amount, status, created_at")
        .eq("seller_id", sellerId);
      
      console.log("🔍 Pedidos:", orders, ordersError);
      
      // 3. Buscar produtos (usando sellerId do seller_profiles)
      const { data: products, error: productsError } = await supabase
        .from("products")
        .select("id, name, price, stock, is_active")
        .eq("seller_id", sellerId);
      
      console.log("🔍 Produtos (sellerId):", products, productsError);
      
      // 3b. Buscar produtos usando user.id diretamente
      const { data: productsByUser, error: productsUserError } = await supabase
        .from("products")
        .select("id, name, price, stock, is_active")
        .eq("seller_id", userId);
      
      console.log("🔍 Produtos (user.id):", productsByUser, productsUserError);
      
      // 4. Buscar analytics (usando sellerId do seller_profiles)
      const { data: analytics, error: analyticsError } = await supabase
        .from("analytics_daily_metrics")
        .select("*")
        .eq("seller_id", sellerId)
        .order("date", { ascending: false });
      
      console.log("🔍 Analytics (sellerId):", analytics, analyticsError);
      
      // 4b. Buscar analytics usando user.id diretamente
      const { data: analyticsByUser, error: analyticsUserError } = await supabase
        .from("analytics_daily_metrics")
        .select("*")
        .eq("seller_id", userId)
        .order("date", { ascending: false });
      
      console.log("🔍 Analytics (user.id):", analyticsByUser, analyticsUserError);
      
      console.log("🔍 Analytics:", analytics, analyticsError);
      
      // 5. Calcular estatísticas
      const totalOrders = orders?.length || 0;
      const totalSales = orders?.reduce((sum, order) => sum + (order.total_amount || 0), 0) || 0;
      
      // Usar produtos que funcionaram (sellerId ou user.id)
      const finalProducts = (products?.length || 0) > 0 ? products : productsByUser;
      const activeProducts = finalProducts?.filter((p) => p.is_active).length || 0;
      const pendingOrders = orders?.filter((o) => o.status === "pending").length || 0;
      
      // Usar analytics que funcionaram (sellerId ou user.id)
      const finalAnalytics = (analytics?.length || 0) > 0 ? analytics : analyticsByUser;
      
      // Analytics dos últimos 30 dias
      const last30Days = finalAnalytics?.filter(day => {
        const dayDate = new Date(day.date);
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        return dayDate >= thirtyDaysAgo;
      }) || [];
      
      const analyticsSales = last30Days.reduce((sum, day) => sum + (day.sales_revenue || 0), 0);
      const analyticsOrders = last30Days.reduce((sum, day) => sum + (day.sales_count || 0), 0);
      const analyticsViews = last30Days.reduce((sum, day) => sum + (day.product_views || 0) + (day.store_views || 0), 0);
      
      console.log("🔍 Cálculos:", {
        totalOrders,
        totalSales,
        analyticsSales,
        analyticsOrders,
        analyticsViews,
        activeProducts,
        pendingOrders
      });
      
      const finalTotalSales = analyticsSales > 0 ? analyticsSales : totalSales;
      const finalTotalOrders = analyticsOrders > 0 ? analyticsOrders : totalOrders;
      
      const result = {
        sellerId,
        orders: orders?.length || 0,
        products: finalProducts?.length || 0,
        analytics: finalAnalytics?.length || 0,
        totalSales: finalTotalSales,
        totalOrders: finalTotalOrders,
        activeProducts,
        pendingOrders,
        visits: analyticsViews,
        conversion: analyticsViews > 0 ? (finalTotalOrders / analyticsViews) * 100 : 0,
        debug: {
          productsBySellerId: products?.length || 0,
          productsByUserId: productsByUser?.length || 0,
          analyticsBySellerId: analytics?.length || 0,
          analyticsByUserId: analyticsByUser?.length || 0
        }
      };
      
      console.log("🔍 Resultado final:", result);
      setResults(result);
      
    } catch (error) {
      console.error("❌ Erro no teste direto:", error);
      setResults({ error: (error as Error).message });
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>Teste Direto do Supabase</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <button 
          onClick={testDirectData}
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
          {loading ? 'Testando...' : 'Testar Dados Diretos'}
        </button>
      </div>

      {Object.keys(results).length > 0 && (
        <div>
          <h3>Resultados Diretos:</h3>
          <div style={{ marginBottom: '20px' }}>
            <p><strong>SellerId:</strong> {results.sellerId}</p>
            <p><strong>Pedidos encontrados:</strong> {results.orders}</p>
            <p><strong>Produtos encontrados:</strong> {results.products}</p>
            <p><strong>Analytics encontrados:</strong> {results.analytics}</p>
          </div>
          
          {results.debug && (
            <div style={{ marginBottom: '20px', backgroundColor: '#f0f0f0', padding: '10px', borderRadius: '5px' }}>
              <h4>Debug - Comparação de IDs:</h4>
              <p><strong>Produtos (sellerId):</strong> {results.debug.productsBySellerId}</p>
              <p><strong>Produtos (user.id):</strong> {results.debug.productsByUserId}</p>
              <p><strong>Analytics (sellerId):</strong> {results.debug.analyticsBySellerId}</p>
              <p><strong>Analytics (user.id):</strong> {results.debug.analyticsByUserId}</p>
            </div>
          )}
          
          <div style={{ marginBottom: '20px' }}>
            <h4>Estatísticas Calculadas:</h4>
            <p><strong>Total de Vendas:</strong> R$ {results.totalSales}</p>
            <p><strong>Total de Pedidos:</strong> {results.totalOrders}</p>
            <p><strong>Produtos Ativos:</strong> {results.activeProducts}</p>
            <p><strong>Pedidos Pendentes:</strong> {results.pendingOrders}</p>
            <p><strong>Visitas:</strong> {results.visits}</p>
            <p><strong>Taxa de Conversão:</strong> {results.conversion?.toFixed(2)}%</p>
          </div>
          
          {results.error && (
            <div style={{ color: 'red' }}>
              <h4>Erro:</h4>
              <p>{results.error}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
