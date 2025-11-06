import { useAuthSupabase } from "../hooks/use-auth-supabase";
import { supabase } from '../lib/supabase';

export const useMPOAuth = () => {
    const { user } = useAuthSupabase();

    const getMPOAuthURL = async () => {
        // Verificar autenticação diretamente do Supabase (mais confiável)
        const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser();
        
        if (userError || !currentUser) {
            console.error('Erro: Usuário não autenticado', userError);
            return null;
        }

        console.log('✅ Usuário autenticado para OAuth:', currentUser.id);

        // Para web, usar window.location.origin
        const redirectUri = `${window.location.origin}/seller/signup/callback`;

        const { data, error } = await supabase.functions.invoke('mp-oauth-start-web', {
            body: {
                redirect_uri: redirectUri,
            }
        });
        
        console.log('📡 Resposta da Edge Function:', { data, error });

        if (error) {
            console.error('❌ Erro ao obter URL de OAuth:', error.message);
            return null;
        }

        const { auth_url: authURL } = data || {};
        return authURL || null;
    };

    return {
        getMPOAuthURL,
    };
};