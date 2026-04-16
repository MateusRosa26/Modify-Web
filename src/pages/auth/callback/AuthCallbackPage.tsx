import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const handleCallback = async () => {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error || !session?.user) {
        navigate('/entrar', { replace: true });
        return;
      }

      const user = session.user;

      const { data: userData, error: dbError } = await supabase
        .from('users')
        .select('user_type, is_email_verified')
        .eq('id', user.id)
        .maybeSingle();

      if (dbError || !userData) {
        const fullName = user.user_metadata?.full_name || user.user_metadata?.name || '';
        const nameParts = fullName.split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        navigate('/completar-perfil', {
          replace: true,
          state: {
            email: user.email,
            firstName,
            lastName,
            avatarUrl: user.user_metadata?.avatar_url || null,
          },
        });
        return;
      }

      if (userData.user_type === 'ADMIN') {
        navigate(ROUTES.ADMIN, { replace: true });
      } else if (userData.user_type === 'SELLER') {
        navigate(ROUTES.SELLER, { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <p>Autenticando...</p>
    </div>
  );
};
