/**
 * Hook para gerenciar upload e visualização de NF-Es de pedidos
 */

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { supabase } from '@lib/supabase';
import { uploadInvoiceFile, getOrderInvoices, deactivateInvoice } from '@utils/invoice-upload';

export interface OrderInvoiceUploaded {
  file_url: string;
  file_name: string;
  file_path: string;
}

export interface UseOrderInvoiceOptions {
  /** Chamado após o upload da NF-e ser concluído com sucesso (ex.: enviar email ao comprador, comprar etiqueta). */
  onUploadSuccess?: (orderId: string, invoice?: OrderInvoiceUploaded) => void | Promise<void>;
}

export function useOrderInvoice(orderId: string, options?: UseOrderInvoiceOptions) {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState(0);

  // Buscar NF-Es do pedido
  // refetchOnWindowFocus: false evita piscar ao mover o mouse para fora do modal (único modal com useQuery)
  const {
    data: invoices,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['order-invoices', orderId],
    queryFn: async () => {
      if (!orderId) return [];
      return await getOrderInvoices(orderId);
    },
    enabled: !!orderId,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000, // 1 min – evita refetch desnecessário ao sair/voltar no modal
  });

  // Mutation para upload de NF-E
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar seller_id do pedido
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .select('seller_id')
        .eq('id', orderId)
        .single();

      if (orderError || !orderData) {
        throw new Error('Erro ao buscar informações do pedido');
      }

      setUploadProgress(50);

      const result = await uploadInvoiceFile(
        file,
        orderId,
        orderData.seller_id,
        user.id
      );

      setUploadProgress(100);

      if (!result.success) {
        throw new Error(result.error || 'Erro ao fazer upload da NF-E');
      }

      return result.invoice!;
    },
    onSuccess: (invoice) => {
      // Invalidar cache para atualizar a lista de NF-Es
      queryClient.invalidateQueries({ queryKey: ['order-invoices', orderId] });
      queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
      setUploadProgress(0);
      options?.onUploadSuccess?.(orderId, invoice ? { 
        file_url: invoice.file_url, 
        file_name: invoice.file_name,
        file_path: invoice.file_path
      } : undefined);
    },
    onError: () => {
      setUploadProgress(0);
    },
  });

  // Mutation para remover NF-E
  const removeMutation = useMutation({
    mutationFn: async (invoiceId: string) => {
      return await deactivateInvoice(invoiceId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order-invoices', orderId] });
      queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
    },
  });

  const uploadInvoice = useCallback(
    (file: File) => {
      uploadMutation.mutate(file);
    },
    [uploadMutation]
  );

  const removeInvoice = useCallback(
    (invoiceId: string) => {
      removeMutation.mutate(invoiceId);
    },
    [removeMutation]
  );

  return {
    invoices: invoices || [],
    isLoading,
    error,
    refetch,
    uploadInvoice,
    removeInvoice,
    isUploading: uploadMutation.isPending,
    isRemoving: removeMutation.isPending,
    uploadProgress,
    uploadError: uploadMutation.error,
  };
}

