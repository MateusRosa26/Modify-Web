import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { ROUTES } from '@constants/routes';

interface AuthProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Rota protegida que apenas verifica autenticação
 * Permite acesso para qualquer tipo de usuário autenticado (USER, SELLER, etc.)
 * Usado para rotas que devem ser acessíveis por todos os usuários autenticados, como checkout
 */
export const AuthProtectedRoute: React.FC<AuthProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};

