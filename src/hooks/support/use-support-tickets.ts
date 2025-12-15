import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import EmailService from '@utils/email/EmailService';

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

// Categorias estáticas para vendedores
const SELLER_SUPPORT_CATEGORIES: Omit<SupportCategory, 'created_at' | 'updated_at'>[] = [
  {
    id: 'account-plan',
    name: 'Conta e Plano',
    description: 'Dúvidas sobre conta, planos e assinaturas',
    is_active: true,
    sort_order: 1,
    color: '#E6A57E'
  },
  {
    id: 'mercadopago-integration',
    name: 'Integração Mercado Pago',
    description: 'Problemas com integração e configuração do Mercado Pago',
    is_active: true,
    sort_order: 2,
    color: '#009EE3'
  },
  {
    id: 'product-management',
    name: 'Gestão de Produtos',
    description: 'Dúvidas sobre cadastro, edição e gestão de produtos',
    is_active: true,
    sort_order: 3,
    color: '#10B981'
  },
  {
    id: 'shipping-labels',
    name: 'Envios e Etiquetas',
    description: 'Problemas com etiquetas de envio e postagem',
    is_active: true,
    sort_order: 4,
    color: '#3B82F6'
  },
  {
    id: 'returns-disputes',
    name: 'Devoluções e Disputas',
    description: 'Questões sobre devoluções, trocas e disputas',
    is_active: true,
    sort_order: 5,
    color: '#F59E0B'
  },
  {
    id: 'payments-transfers',
    name: 'Pagamentos e Repasses',
    description: 'Dúvidas sobre pagamentos, repasses e comissões',
    is_active: true,
    sort_order: 6,
    color: '#8B5CF6'
  },
  {
    id: 'technical-issues',
    name: 'Problemas Técnicos',
    description: 'Bugs, erros e problemas técnicos da plataforma',
    is_active: true,
    sort_order: 7,
    color: '#EF4444'
  },
  {
    id: 'complaint-irregularity',
    name: 'Denúncia ou Irregularidade',
    description: 'Denúncias de irregularidades ou violações',
    is_active: true,
    sort_order: 8,
    color: '#DC2626'
  },
  {
    id: 'suggestions-feedback',
    name: 'Sugestões e Feedback',
    description: 'Sugestões de melhorias e feedback sobre a plataforma',
    is_active: true,
    sort_order: 9,
    color: '#06B6D4'
  },
  {
    id: 'others',
    name: 'Outros',
    description: 'Outras questões não categorizadas',
    is_active: true,
    sort_order: 10,
    color: '#6B7280'
  }
];

// Hook para buscar categorias de suporte para vendedores
export function useSellerSupportCategories() {
  return useQuery({
    queryKey: ['support-categories', 'seller'],
    queryFn: async () => {
      // Retorna categorias estáticas com timestamps
      const now = new Date().toISOString();
      return SELLER_SUPPORT_CATEGORIES.map(category => ({
        ...category,
        created_at: now,
        updated_at: now
      })) as SupportCategory[];
    },
  });
}

// Função helper para enriquecer tickets com categorias estáticas quando necessário
function enrichTicketWithStaticCategory(ticket: SupportTicket): SupportTicket {
  if (!ticket.category_id) {
    return ticket;
  }

  // Se a categoria não foi carregada do banco, buscar das estáticas
  if (!ticket.category) {
    const staticCategory = SELLER_SUPPORT_CATEGORIES.find(cat => cat.id === ticket.category_id);
    if (staticCategory) {
      const now = new Date().toISOString();
      ticket.category = {
        ...staticCategory,
        created_at: now,
        updated_at: now
      } as SupportCategory;
    }
  }

  return ticket;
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
      
      // Enriquecer tickets com categorias estáticas quando necessário
      return (data as SupportTicket[]).map(enrichTicketWithStaticCategory);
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
      
      // Enriquecer ticket com categoria estática quando necessário
      return enrichTicketWithStaticCategory(data as SupportTicket);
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

// Função para garantir que uma categoria estática existe no banco
async function ensureCategoryExists(categoryId: string): Promise<string> {
  // Buscar a categoria estática
  const staticCategory = SELLER_SUPPORT_CATEGORIES.find(cat => cat.id === categoryId);
  if (!staticCategory) {
    return categoryId; // Retorna o ID original se não encontrar
  }

  // Verificar se a categoria já existe no banco
  const { data: existingCategory } = await supabase
    .from('support_categories')
    .select('id')
    .eq('id', categoryId)
    .single();

  if (existingCategory) {
    return categoryId; // Já existe, retorna o ID
  }

  // Se não existe, criar no banco
  const now = new Date().toISOString();
  const categoryData: any = {
    id: staticCategory.id,
    name: staticCategory.name,
    description: staticCategory.description,
    icon: staticCategory.icon,
    color: staticCategory.color,
    is_active: staticCategory.is_active,
    sort_order: staticCategory.sort_order,
    created_at: now,
    updated_at: now
  };

  // Tentar adicionar user_type (pode não existir em todas as versões do schema)
  // Se a coluna não existir, o Supabase vai ignorar
  try {
    categoryData.user_type = 'seller';
  } catch (e) {
    // Ignora se não conseguir adicionar
  }

  const { data: newCategory, error } = await supabase
    .from('support_categories')
    .insert([categoryData])
    .select('id')
    .single();

  if (error) {
    // Se der erro ao criar (pode ser constraint ou outro problema), retorna o ID mesmo assim
    console.warn('Erro ao criar categoria no banco:', error);
    return categoryId;
  }

  return newCategory.id;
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

      // Garantir que a categoria existe no banco antes de criar o ticket
      let finalCategoryId = ticketData.category_id;
      if (ticketData.category_id) {
        try {
          finalCategoryId = await ensureCategoryExists(ticketData.category_id);
        } catch (error) {
          console.error('Erro ao garantir categoria:', error);
          // Continua com o ID original mesmo se der erro
        }
      }

      // Criar o ticket no banco
      const { data, error } = await supabase
        .from('support_tickets')
        .insert([{
          ...ticketData,
          category_id: finalCategoryId,
          user_id: user.id
        }])
        .select()
        .single();

      if (error) throw error;

      // Buscar nome da categoria (primeiro das estáticas, depois do banco)
      let categoryName = 'Geral';
      if (ticketData.category_id) {
        // Buscar nas categorias estáticas primeiro
        const staticCategory = SELLER_SUPPORT_CATEGORIES.find(cat => cat.id === ticketData.category_id);
        if (staticCategory) {
          categoryName = staticCategory.name;
        } else {
          // Se não encontrar nas estáticas, buscar no banco
          const { data: category } = await supabase
            .from('support_categories')
            .select('name')
            .eq('id', ticketData.category_id)
            .single();
          if (category) {
            categoryName = category.name;
          }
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
