import React from 'react';
import { useSellerDashboard } from '../../../hooks/seller/use-seller-dashboard';

export const DebugDashboard: React.FC = () => {
  console.log("🔍 DebugDashboard: Iniciando debug");
  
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

  console.log("🔍 DebugDashboard: Estados de loading", {
    isLoading,
    isLoadingStats,
    isLoadingOrders,
    isLoadingProducts
  });

  console.log("🔍 DebugDashboard: Dados brutos", {
    stats,
    recentOrders,
    products,
    error
  });

  return (
    <div style={{ padding: '20px' }}>
      <h1>Debug do Dashboard</h1>
      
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
        <h3>Estatísticas (Raw):</h3>
        <pre style={{ 
          backgroundColor: '#f5f5f5', 
          padding: '10px', 
          borderRadius: '5px',
          fontSize: '12px',
          maxHeight: '200px',
          overflow: 'auto'
        }}>
          {JSON.stringify(stats, null, 2)}
        </pre>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Pedidos (Raw):</h3>
        <pre style={{ 
          backgroundColor: '#f5f5f5', 
          padding: '10px', 
          borderRadius: '5px',
          fontSize: '12px',
          maxHeight: '200px',
          overflow: 'auto'
        }}>
          {JSON.stringify(recentOrders, null, 2)}
        </pre>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Produtos (Raw):</h3>
        <pre style={{ 
          backgroundColor: '#f5f5f5', 
          padding: '10px', 
          borderRadius: '5px',
          fontSize: '12px',
          maxHeight: '200px',
          overflow: 'auto'
        }}>
          {JSON.stringify(products, null, 2)}
        </pre>
      </div>
    </div>
  );
};
