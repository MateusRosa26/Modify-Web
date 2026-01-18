import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthSupabase } from './use-auth-supabase';
import { supabase } from '@lib/supabase';

interface AuthNavigationOptions {
  requireAuth?: boolean;
  redirectTo?: string;
  showAuthModal?: boolean;
}

export const useAuthNavigation = () => {
  const { isAuthenticated, user } = useAuthSupabase();
  const navigate = useNavigate();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);

  const navigateWithAuth = (
    route: string, 
    options: AuthNavigationOptions = {}
  ) => {
    const {
      requireAuth = false,
      redirectTo = route,
      showAuthModal = true
    } = options;

    // Se não requer autenticação ou usuário já está autenticado
    if (!requireAuth || isAuthenticated) {
      navigate(route);
      return;
    }

    // Se requer autenticação mas usuário não está logado
    if (showAuthModal) {
      setPendingNavigation(redirectTo);
      setShowAuthModal(true);
    } else {
      // Redirecionar para home (onde tem o modal de login)
      navigate('/');
    }
  };

  const handleAuthModalClose = () => {
    setShowAuthModal(false);
    setPendingNavigation(null);
  };

  const handleAuthSuccess = () => {
    setShowAuthModal(false);
    if (pendingNavigation) {
      navigate(pendingNavigation);
      setPendingNavigation(null);
    }
  };

  // Funções específicas para funcionalidades que requerem autenticação
  const navigateToProfile = async () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    // Se está autenticado, verificar o tipo de usuário
    try {
      const { data: userProfile, error } = await supabase
        .from("users")
        .select("user_type")
        .eq("id", user?.id)
        .single();

      if (error) {
        console.error('❌ Erro ao buscar tipo de usuário:', error);
        // Em caso de erro, tentar redirecionar para dados pessoais do usuário
        navigate("/user/personal-data");
        return;
      }

      // Redirecionar baseado no tipo de usuário
      if (userProfile?.user_type === "SELLER") {
        navigate("/area-do-vendedor");
      } else {
        navigate("/user/personal-data");
      }
    } catch (error) {
      navigate("/user/personal-data");
    }
  };

  const navigateToOrders = () => {
    navigateWithAuth('/user/orders', { requireAuth: true });
  };

  const navigateToWishlist = () => {
    navigateWithAuth('/wishlist', { requireAuth: true });
  };

  const navigateToCart = () => {
    navigateWithAuth('/cart', { requireAuth: true });
  };

  const navigateToCheckout = () => {
    navigateWithAuth('/checkout', { requireAuth: true });
  };

  const navigateToChats = () => {
    navigateWithAuth('/user/chats', { requireAuth: true });
  };

  const navigateToAddresses = () => {
    navigateWithAuth('/user/addresses', { requireAuth: true });
  };

  // Função para navegar sem login
  const navigateWithoutLogin = async (route: string) => {
    navigate(route);
  };

  return {
    // Estado
    isAuthenticated,
    user,
    showAuthModal,
    pendingNavigation,
    
    // Funções de navegação
    navigateWithAuth,
    navigateToProfile,
    navigateToOrders,
    navigateToWishlist,
    navigateToCart,
    navigateToCheckout,
    navigateToChats,
    navigateToAddresses,
    navigateWithoutLogin,
    
    // Controle do modal
    setShowAuthModal,
    handleAuthModalClose,
    handleAuthSuccess,
  };
};

