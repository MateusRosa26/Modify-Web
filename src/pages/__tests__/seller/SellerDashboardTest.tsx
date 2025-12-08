import React from 'react';
import { useSellerDashboard } from '../../../hooks/seller/use-seller-dashboard';

export const SellerDashboardTest: React.FC = () => {
  console.log("🔍 SellerDashboardTest: Iniciando teste do useSellerDashboard");
  
  const {
    stats,
    recentOrders,
    products,
    isLoading,
    error,
    isLoadingStats,
    isLoadingOrders,
    isLoadingProducts
  } = useSellerDashboard();

  console.log("🔍 SellerDashboardTest: Dados recebidos", {
    stats,
    recentOrders,
    products,
    isLoading,
    error,
    isLoadingStats,
    isLoadingOrders,
    isLoadingProducts
  });

  return (
    <div style={{ padding: '20px' }}>
      <h1>Teste do useSellerDashboard</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <h3>Estados de Loading:</h3>
        <p><strong>isLoading:</strong> {isLoading ? 'Sim' : 'Não'}</p>
        <p><strong>isLoadingStats:</strong> {isLoadingStats ? 'Sim' : 'Não'}</p>
        <p><strong>isLoadingOrders:</strong> {isLoadingOrders ? 'Sim' : 'Não'}</p>
        <p><strong>isLoadingProducts:</strong> {isLoadingProducts ? 'Sim' : 'Não'}</p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Erro:</h3>
        <p><strong>Erro:</strong> {error ? error.message : 'Nenhum'}</p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Estatísticas:</h3>
        {stats ? (
          <div>
            <p><strong>Total de Vendas:</strong> R$ {stats.totalSales}</p>
            <p><strong>Total de Pedidos:</strong> {stats.totalOrders}</p>
            <p><strong>Produtos Ativos:</strong> {stats.activeProducts}</p>
            <p><strong>Pedidos Pendentes:</strong> {stats.pendingOrders}</p>
            <p><strong>Ticket Médio:</strong> R$ {stats.averageTicket}</p>
          </div>
        ) : (
          <p>Carregando estatísticas...</p>
        )}
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Pedidos Recentes:</h3>
        {recentOrders ? (
          <div>
            <p><strong>Quantidade:</strong> {recentOrders.length}</p>
            {recentOrders.length > 0 ? (
              <ul>
                {recentOrders.map(order => (
                  <li key={order.id}>
                    {order.customer_name} - {order.product_name} - R$ {order.value} - {order.status}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum pedido encontrado</p>
            )}
          </div>
        ) : (
          <p>Carregando pedidos...</p>
        )}
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Produtos:</h3>
        {products ? (
          <div>
            <p><strong>Quantidade:</strong> {products.length}</p>
            {products.length > 0 ? (
              <ul>
                {products.map(product => (
                  <li key={product.id}>
                    {product.name} - R$ {product.price} - Estoque: {product.stock} - {product.status}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum produto encontrado</p>
            )}
          </div>
        ) : (
          <p>Carregando produtos...</p>
        )}
      </div>
    </div>
  );
};
