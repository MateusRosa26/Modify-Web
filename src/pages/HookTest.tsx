import React from 'react';
import { useAuthSupabase } from '../hooks/use-auth-supabase';

export const HookTest: React.FC = () => {
  console.log("🔍 HookTest: Iniciando teste dos hooks");
  
  // Testar useAuthSupabase
  const { user, isLoading: authLoading, error: authError } = useAuthSupabase();
  
  console.log("🔍 HookTest: useAuthSupabase resultado", {
    user,
    authLoading,
    authError
  });

  return (
    <div style={{ padding: '20px' }}>
      <h1>Teste de Hooks</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <h3>useAuthSupabase:</h3>
        <p><strong>Loading:</strong> {authLoading ? 'Sim' : 'Não'}</p>
        <p><strong>Erro:</strong> {authError ? authError.message : 'Nenhum'}</p>
        <p><strong>Usuário:</strong> {user ? `${user.email} (${user.id})` : 'Não logado'}</p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Próximo Teste:</h3>
        <p>Se useAuthSupabase funcionar, vamos testar useSellerDashboard</p>
      </div>
    </div>
  );
};
