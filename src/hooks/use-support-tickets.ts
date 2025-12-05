import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthSupabase } from './use-auth-supabase';
import EmailService from '../utils/email/EmailService';

export interface SupportCategory {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SupportTicket {
  id: string;
  ticket_number: string;
  user_id: string;
  category_id?: string;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  order_id?: string;
  assigned_to?: string;
  resolution?: string;
  resolved_at?: string;
  closed_at?: string;
  created_at: string;
  updated_at: string;
  category?: SupportCategory;
  messages_count?: number;
  last_message_at?: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_type: 'user' | 'support';
  message: string;
  is_internal: boolean;
  attachments: any[];
  created_at: string;
  updated_at: string;
}

export interface CreateTicketData {
  category_id: string;
  subject: string;
  description: string;
  order_id?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}

export interface CreateMessageData {
  ticket_id: string;
  message: string;
  attachments?: any[];
}

// Hook para buscar categorias de suporte (todas)
export function useSupportCategories() {
  return useQuery({
    queryKey: ['support-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as SupportCategory[];
    },
  });
}

// Hook para buscar categorias de suporte para usuários
export function useUserSupportCategories() {
  return useQuery({
    queryKey: ['support-categories', 'user'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_categories')
        .select('*')
        .eq('is_active', true)
        .in('user_type', ['user', 'both'])
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as SupportCategory[];
    },
  });
}

// Hook para buscar categorias de suporte para vendedores
export function useSellerSupportCategories() {
  return useQuery({
    queryKey: ['support-categories', 'seller'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_categories')
        .select('*')
        .eq('is_active', true)
        .in('user_type', ['seller', 'both'])
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as SupportCategory[];
    },
  });
}

// Hook para buscar tickets do usuário
export function useSupportTickets() {
  const { user } = useAuthSupabase();
  
  return useQuery({
    queryKey: ['support-tickets', user?.id],
    queryFn: async () => {
      if (!user?.id) {
        return [];
      }

      const { data, error } = await supabase
        .from('support_tickets')
        .select(`
          *,
          category:support_categories(*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as SupportTicket[];
    },
    enabled: !!user?.id,
  });
}

// Hook para buscar um ticket específico
export function useSupportTicket(ticketId: string) {
  return useQuery({
    queryKey: ['support-ticket', ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_tickets')
        .select(`
          *,
          category:support_categories(*)
        `)
        .eq('id', ticketId)
        .single();

      if (error) throw error;
      return data as SupportTicket;
    },
    enabled: !!ticketId,
  });
}

// Hook para buscar mensagens de um ticket
export function useSupportMessages(ticketId: string) {
  return useQuery({
    queryKey: ['support-messages', ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data as SupportMessage[];
    },
    enabled: !!ticketId,
  });
}

// Hook para criar um novo ticket
export function useCreateSupportTicket() {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  return useMutation({
    mutationFn: async (ticketData: CreateTicketData) => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar tipo de usuário
      const { data: userProfile } = await supabase
        .from('users')
        .select('user_type')
        .eq('id', user.id)
        .single();

      const userType = userProfile?.user_type === 'SELLER' ? 'Vendedor' : 'Usuário';

      // Criar o ticket no banco
      const { data, error } = await supabase
        .from('support_tickets')
        .insert([{
          ...ticketData,
          user_id: user.id
        }])
        .select()
        .single();

      if (error) throw error;

      // Buscar nome da categoria
      let categoryName = 'Geral';
      if (ticketData.category_id) {
        const { data: category } = await supabase
          .from('support_categories')
          .select('name')
          .eq('id', ticketData.category_id)
          .single();
        if (category) {
          categoryName = category.name;
        }
      }

      // Enviar email de notificação para contato@modifybr.com
      try {
        const emailService = EmailService.getInstance();
        await emailService.sendSupportTicketEmail({
          ticketNumber: data.ticket_number || data.id.slice(-8),
          subject: ticketData.subject,
          category: categoryName,
          priority: ticketData.priority || 'medium',
          userName: user.email || 'Usuário',
          userEmail: user.email || '',
          userType: userType,
          description: ticketData.description,
          orderId: ticketData.order_id
        });
      } catch (emailError) {
        console.error('Erro ao enviar email de ticket:', emailError);
        // Não falha o ticket se o email não for enviado
      }

      return data as SupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });
}

// Exportações explícitas de tipos para garantir compatibilidade
export type { SupportCategory, SupportTicket, SupportMessage, CreateTicketData, CreateMessageData };

// Hook para marcar ticket como resolvido
export function useMarkTicketResolved() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ticketId: string) => {
      const { data, error } = await supabase
        .from('support_tickets')
        .update({ 
          status: 'closed',
          closed_at: new Date().toISOString()
        })
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;
      return data as SupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });
}

// Exportações explícitas de tipos para garantir compatibilidade
export type { SupportCategory, SupportTicket, SupportMessage, CreateTicketData, CreateMessageData };

// Hook para deletar ticket
export function useDeleteTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ticketId: string) => {
      const { error } = await supabase
        .from('support_tickets')
        .delete()
        .eq('id', ticketId);

      if (error) throw error;
      return ticketId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });
}

// Exportações explícitas de tipos para garantir compatibilidade
export type { SupportCategory, SupportTicket, SupportMessage, CreateTicketData, CreateMessageData };

// Hook para criar uma nova mensagem
export function useCreateSupportMessage() {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  return useMutation({
    mutationFn: async (messageData: CreateMessageData) => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      const { data, error } = await supabase
        .from('support_messages')
        .insert([{
          ...messageData,
          sender_id: user.id,
          sender_type: 'user',
          is_internal: false,
        }])
        .select()
        .single();

      if (error) throw error;
      return data as SupportMessage;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['support-messages', variables.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });
}

// Hook para atualizar status do ticket
export function useUpdateTicketStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      ticketId, 
      status 
    }: { 
      ticketId: string; 
      status: SupportTicket['status'] 
    }) => {
      const updateData: any = { status };
      
      if (status === 'resolved') {
        updateData.resolved_at = new Date().toISOString();
      } else if (status === 'closed') {
        updateData.closed_at = new Date().toISOString();
      }

      const { data, error } = await supabase
        .from('support_tickets')
        .update(updateData)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;
      return data as SupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
  });
}

// Exportações explícitas de tipos para garantir compatibilidade
export type { SupportCategory, SupportTicket, SupportMessage, CreateTicketData, CreateMessageData };
