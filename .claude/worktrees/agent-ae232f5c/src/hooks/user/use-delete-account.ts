import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

/**
 * Hook para deletar a conta do usuário
 * Deleta todos os dados relacionados e depois o usuário
 */
export function useDeleteAccount() {
  const { user } = useAuthSupabase();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      const userId = user.id;

      try {
        // 1. Deletar endereços do usuário
        const { error: addressesError } = await supabase
          .from('addresses')
          .delete()
          .eq('user_id', userId);

        if (addressesError) {
          console.warn('Aviso ao deletar endereços:', addressesError);
        }

        // 2. Deletar tickets de suporte do usuário
        const { error: ticketsError } = await supabase
          .from('support_tickets')
          .delete()
          .eq('user_id', userId);

        if (ticketsError) {
          console.warn('Aviso ao deletar tickets:', ticketsError);
        }

        // 3. Deletar mensagens de suporte do usuário
        const { error: messagesError } = await supabase
          .from('support_messages')
          .delete()
          .eq('sender_id', userId);

        if (messagesError) {
          console.warn('Aviso ao deletar mensagens:', messagesError);
        }

        // 4. Nota: Pedidos (orders) não devem ser deletados por questões legais/fiscais
        // Eles podem ser mantidos com user_id NULL ou mantidos para histórico

        // 5. Deletar dados do usuário na tabela public.users
        const { error: deleteError } = await supabase
          .from('users')
          .delete()
          .eq('id', userId);

        if (deleteError) {
          console.error('Erro ao deletar dados do usuário:', deleteError);
          throw new Error('Erro ao deletar dados do usuário');
        }

        // 6. Fazer logout (deleta a sessão)
        const { error: signOutError } = await supabase.auth.signOut();

        if (signOutError) {
          console.error('Erro ao fazer logout:', signOutError);
          // Mesmo se o logout falhar, a conta já foi deletada
        }

        return { success: true };
      } catch (error: any) {
        console.error('Erro ao deletar conta:', error);
        throw error;
      }
    },
  });
}

