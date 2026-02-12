import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';

/** Tipo da função navigate do react-router (compatível com v6) */
type NavigateFn = (to: string, options?: { replace?: boolean }) => void;

/**
 * Verifica o tipo de usuário após login e redireciona vendedor ou admin para sua área.
 * Usado no modal de login (Header, HomePage) para que vendedor vá direto ao Dashboard.
 * @param userId - ID do usuário autenticado
 * @param navigate - função navigate do react-router
 * @returns true se redirecionou (SELLER → Dashboard, ADMIN → Admin), false para usuário comum
 */
export async function redirectSellerOrAdminAfterLogin(
  userId: string,
  navigate: NavigateFn
): Promise<boolean> {
  const { data: userData, error } = await supabase
    .from('users')
    .select('user_type')
    .eq('id', userId)
    .single();

  if (error || !userData) return false;

  if (userData.user_type === 'SELLER') {
    navigate(ROUTES.SELLER_DASHBOARD, { replace: true });
    return true;
  }

  if (userData.user_type === 'ADMIN') {
    navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
    return true;
  }

  return false;
}
