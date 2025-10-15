import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useEffect } from "react";

export function useAuthSupabase() {
  const queryClient = useQueryClient();

  // Query para verificar se usuário está logado
  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "user"],
    queryFn: async () => {
      const {
        data: { user },
        error
      } = await supabase.auth.getUser();
      
      // Se há erro ou não há usuário, retorna null
      if (error || !user) {
        return null;
      }
      
      return user;
    },
    staleTime: 5 * 60 * 1000, // 5 minutos - cache inteligente
    retry: 1, // 1 tentativa em caso de erro de rede
    refetchOnMount: false, // Não refetch desnecessário
    refetchOnWindowFocus: false, // Não refetch a cada foco
    refetchOnReconnect: true, // Só refetch quando reconectar
  });

  // Função para logout
  const logout = async () => {
    await supabase.auth.signOut();
    queryClient.setQueryData(["auth", "user"], null);
    // Não limpar tudo, só invalidar queries relacionadas
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["addresses"] });
  };

  // Função para limpar cache de autenticação (usado quando usuário escolhe continuar sem login)
  const clearAuthCache = async () => {
    // Limpar dados do query client
    queryClient.setQueryData(["auth", "user"], null);
    
    // Fazer logout do Supabase para garantir
    try {
      await supabase.auth.signOut();
    } catch (error) {
      // Ignorar erros de logout
    }
    
    // Invalidar queries relacionadas à autenticação
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["addresses"] });
  };

  // Listener para mudanças de autenticação
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      // Só atualizar se realmente há mudança
      const currentUser = queryClient.getQueryData(["auth", "user"]);
      const newUser = session?.user || null;
      
      if ((currentUser as any)?.id !== (newUser as any)?.id) {
        queryClient.setQueryData(["auth", "user"], newUser);
        
        // Invalidar queries dependentes apenas quando necessário
        if (event === 'SIGNED_OUT') {
          queryClient.invalidateQueries({ queryKey: ["profile"] });
          queryClient.invalidateQueries({ queryKey: ["orders"] });
          queryClient.invalidateQueries({ queryKey: ["addresses"] });
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  // Função para forçar verificação de autenticação
  const forceAuthCheck = async () => {
    queryClient.invalidateQueries({ queryKey: ["auth", "user"] });
    await queryClient.refetchQueries({ queryKey: ["auth", "user"] });
  };

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    logout,
    clearAuthCache,
    forceAuthCheck,
  };
}
