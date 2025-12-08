import { useAuth } from '../../contexts/AuthContext';

export const useAuthSupabase = () => {
  const auth = useAuth();
  console.log('🔐 useAuthSupabase:', { 
    hasUser: !!auth.user, 
    userId: auth.user?.id,
    isLoading: auth.loading 
  });
  return {
    user: auth.user,
    isAuthenticated: !!auth.user,
    isLoading: auth.loading
  };
};

