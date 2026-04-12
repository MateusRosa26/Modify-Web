import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

/**
 * Hook para deletar a conta do vendedor
 * Deleta todos os dados relacionados ao vendedor e depois o usuário
 */
export function useDeleteSellerAccount() {
  const { user } = useAuthSupabase();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      const userId = user.id;

      try {
        // 1. Buscar seller_profile para obter o seller_id
        const { data: sellerProfile, error: profileError } = await supabase
          .from('seller_profiles')
          .select('id')
          .eq('user_id', userId)
          .single();

        if (profileError && profileError.code !== 'PGRST116') {
          console.warn('Aviso ao buscar seller_profile:', profileError);
        }

        const sellerId = sellerProfile?.id;

        if (sellerId) {
          // 2. Deletar produtos do vendedor (cascata deleta product_images, product_inventory, etc)
          const { error: productsError } = await supabase
            .from('products')
            .delete()
            .eq('seller_id', sellerId);

          if (productsError) {
            console.warn('Aviso ao deletar produtos:', productsError);
          }

          // 3. Deletar pedidos do vendedor (cascata deleta order_items)
          const { error: ordersError } = await supabase
            .from('orders')
            .delete()
            .eq('seller_id', sellerId);

          if (ordersError) {
            console.warn('Aviso ao deletar pedidos:', ordersError);
          }

          // 4. Deletar credenciais de pagamento
          const { error: paymentCredentialsError } = await supabase
            .from('seller_payment_credentials')
            .delete()
            .eq('seller_id', sellerId);

          if (paymentCredentialsError) {
            console.warn('Aviso ao deletar credenciais de pagamento:', paymentCredentialsError);
          }

          // 5. Deletar cores customizadas do vendedor
          const { error: customColorsError } = await supabase
            .from('seller_custom_colors')
            .delete()
            .eq('seller_id', sellerId);

          if (customColorsError) {
            console.warn('Aviso ao deletar cores customizadas:', customColorsError);
          }

          // 6. Deletar seções da loja
          const { error: storeSectionsError } = await supabase
            .from('seller_store_sections')
            .delete()
            .eq('seller_id', sellerId);

          if (storeSectionsError) {
            console.warn('Aviso ao deletar seções da loja:', storeSectionsError);
          }

          // 7. Deletar endereços do vendedor
          const { error: sellerAddressesError } = await supabase
            .from('seller_addresses')
            .delete()
            .eq('seller_id', sellerId);

          if (sellerAddressesError) {
            console.warn('Aviso ao deletar endereços do vendedor:', sellerAddressesError);
          }

          // 8. Deletar tags do perfil
          const { error: profileTagsError } = await supabase
            .from('seller_profile_tags')
            .delete()
            .eq('seller_profile_id', sellerId);

          if (profileTagsError) {
            console.warn('Aviso ao deletar tags do perfil:', profileTagsError);
          }

          // 9. Deletar subscriptions do vendedor
          const { error: subscriptionsError } = await supabase
            .from('public_seller_subscriptions')
            .delete()
            .eq('seller_id', sellerId);

          if (subscriptionsError) {
            console.warn('Aviso ao deletar subscriptions:', subscriptionsError);
          }

          // 10. Deletar chats do vendedor
          const { error: chatsError } = await supabase
            .from('chats')
            .delete()
            .or(`seller_id.eq.${sellerId},designer_id.eq.${sellerId}`);

          if (chatsError) {
            console.warn('Aviso ao deletar chats:', chatsError);
          }

          // 11. Deletar carrinho do vendedor
          const { error: cartsError } = await supabase
            .from('carts')
            .delete()
            .eq('seller_id', sellerId);

          if (cartsError) {
            console.warn('Aviso ao deletar carrinhos:', cartsError);
          }

          // 12. Deletar seller_profile
          const { error: sellerProfileError } = await supabase
            .from('seller_profiles')
            .delete()
            .eq('id', sellerId);

          if (sellerProfileError) {
            console.warn('Aviso ao deletar seller_profile:', sellerProfileError);
          }
        }

        // 13. Deletar analytics (usando user_id)
        const { error: analyticsEventsError } = await supabase
          .from('analytics_events')
          .delete()
          .eq('seller_id', userId);

        if (analyticsEventsError) {
          console.warn('Aviso ao deletar analytics_events:', analyticsEventsError);
        }

        const { error: analyticsDailyError } = await supabase
          .from('analytics_daily_metrics')
          .delete()
          .eq('seller_id', userId);

        if (analyticsDailyError) {
          console.warn('Aviso ao deletar analytics_daily_metrics:', analyticsDailyError);
        }

        const { error: analyticsProductError } = await supabase
          .from('analytics_product_metrics')
          .delete()
          .eq('seller_id', userId);

        if (analyticsProductError) {
          console.warn('Aviso ao deletar analytics_product_metrics:', analyticsProductError);
        }

        const { error: analyticsInsightsError } = await supabase
          .from('analytics_insights')
          .delete()
          .eq('seller_id', userId);

        if (analyticsInsightsError) {
          console.warn('Aviso ao deletar analytics_insights:', analyticsInsightsError);
        }

        // 14. Deletar imagens do vendedor
        const { error: imageUploadsError } = await supabase
          .from('image_uploads')
          .delete()
          .eq('user_id', userId)
          .or(`seller_id.eq.${sellerId}`);

        if (imageUploadsError) {
          console.warn('Aviso ao deletar image_uploads:', imageUploadsError);
        }

        // 15. Deletar endereços do usuário
        const { error: addressesError } = await supabase
          .from('addresses')
          .delete()
          .eq('user_id', userId);

        if (addressesError) {
          console.warn('Aviso ao deletar endereços:', addressesError);
        }

        // 16. Deletar tickets de suporte do usuário
        const { error: ticketsError } = await supabase
          .from('support_tickets')
          .delete()
          .eq('user_id', userId);

        if (ticketsError) {
          console.warn('Aviso ao deletar tickets:', ticketsError);
        }

        // 17. Deletar mensagens de suporte do usuário
        const { error: messagesError } = await supabase
          .from('support_messages')
          .delete()
          .eq('sender_id', userId);

        if (messagesError) {
          console.warn('Aviso ao deletar mensagens:', messagesError);
        }

        // 18. Deletar dados do usuário na tabela public.users
        const { error: deleteError } = await supabase
          .from('users')
          .delete()
          .eq('id', userId);

        if (deleteError) {
          console.error('Erro ao deletar dados do usuário:', deleteError);
          throw new Error('Erro ao deletar dados do usuário');
        }

        // 19. Fazer logout (deleta a sessão)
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

