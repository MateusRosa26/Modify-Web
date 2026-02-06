import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { ROUTES } from '@constants/routes';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.HOME, { replace: true });
  };

  return (
    <div className="admin-dashboard" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1rem 1.5rem',
          borderBottom: '1px solid #e5e7eb',
          backgroundColor: '#fff',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Modify Admin</h1>
        <button
          type="button"
          onClick={handleSignOut}
          style={{
            padding: '0.5rem 1rem',
            cursor: 'pointer',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            backgroundColor: '#fff',
            fontSize: '0.875rem',
          }}
        >
          Sair
        </button>
      </header>
      <main
        style={{
          flex: 1,
          padding: '2rem 1.5rem',
          maxWidth: '48rem',
          margin: '0 auto',
          width: '100%',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Painel administrativo</h2>
        <p style={{ color: '#6b7280', margin: 0 }}>
          O monitoramento de usuários, produtos, vendas e o funcionamento do site será implementado nos próximos passos.
        </p>
      </main>
    </div>
  );
};
