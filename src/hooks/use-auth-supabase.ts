import { useAuth } from '../contexts/AuthContext';

export const useAuthSupabase = () => {
  const auth = useAuth();
  return {
    user: auth.user,
    isAuthenticated: !!auth.user,
    isLoading: auth.loading
  };
};