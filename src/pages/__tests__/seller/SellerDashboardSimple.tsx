import React from 'react';

export const SellerDashboardSimple: React.FC = () => {
  console.log("🔍 SellerDashboardSimple: Componente carregado");

  return (
    <div style={{ padding: '20px' }}>
      <h1>Dashboard do Vendedor - Versão Simples</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <h3>Teste Básico:</h3>
        <p>✅ Componente carregado com sucesso!</p>
        <p>✅ Sem dependências externas</p>
        <p>✅ Pronto para testes</p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Próximos Passos:</h3>
        <ul>
          <li>Testar hook useAuthSupabase</li>
          <li>Testar hook useSellerDashboard</li>
          <li>Implementar interface completa</li>
        </ul>
      </div>
    </div>
  );
};
