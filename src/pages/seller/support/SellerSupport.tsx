import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  useSupportTickets, 
  useSellerSupportCategories,
  useCreateSupportTicket,
  useSupportTicket,
  useSupportMessages,
  useCreateSupportMessage,
  useMarkTicketResolved,
  useDeleteTicket
} from '@hooks/support/use-support-tickets';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { FiPlus, FiCheck, FiTrash2, FiSend, FiSearch, FiArrowLeft, FiList } from 'react-icons/fi';
import { FAQSection, type FAQCategory } from '@components/support/FAQSection';
import { SELLER_FAQ_DATA } from '@/data/seller-faq-data';
import { 
  FiHome, 
  FiPackage, 
  FiTruck, 
  FiRotateCcw,
  FiCreditCard, 
  FiMessageCircle, 
  FiShield,
  FiHelpCircle,
} from 'react-icons/fi';
import s from './SellerSupport.module.css';

export const SellerSupport: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { orderId?: string; orderNumber?: string } | null;
  const { user } = useAuthSupabase();
  const [showNewTicket, setShowNewTicket] = useState(() => !!locationState?.orderId);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved' | 'closed'>('all');

  const { data: tickets = [], isLoading: ticketsLoading } = useSupportTickets();
  const { data: categories = [] } = useSellerSupportCategories();
  const { data: ticket } = useSupportTicket(selectedTicket || '');
  const { data: messages = [], isLoading: messagesLoading } = useSupportMessages(selectedTicket || '');
  
  const createTicket = useCreateSupportTicket();
  const createMessage = useCreateSupportMessage();
  const markResolved = useMarkTicketResolved();
  const deleteTicket = useDeleteTicket();

  // Formulário de novo ticket (pré-preenchido quando vindo de um pedido)
  const [newTicketForm, setNewTicketForm] = useState({
    category_id: '',
    subject: locationState?.orderNumber ? `Problema com o Pedido #${locationState.orderNumber}` : '',
    description: locationState?.orderNumber
      ? `Referente ao pedido #${locationState.orderNumber}.\n\n`
      : ''
  });

  // Formulário de nova mensagem
  const [newMessage, setNewMessage] = useState('');

  // Filtrar tickets
  const filteredTickets = tickets.filter(ticket => {
    const matchesSearch = ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         ticket.ticket_number.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicketForm.category_id || !newTicketForm.subject || !newTicketForm.description) {
      alert('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    try {
      const result = await createTicket.mutateAsync(newTicketForm);
      setShowNewTicket(false);
      setSelectedTicket(result.id);
      setNewTicketForm({ category_id: '', subject: '', description: '' });
      alert('Ticket criado com sucesso! Você receberá uma resposta por email.');
    } catch (error) {
      console.error('Erro ao criar ticket:', error);
      alert('Erro ao criar ticket. Tente novamente.');
    }
  };

  const handleSendMessage = async () => {
    if (!selectedTicket || !newMessage.trim()) return;

    try {
      await createMessage.mutateAsync({
        ticket_id: selectedTicket,
        message: newMessage
      });
      setNewMessage('');
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
      alert('Erro ao enviar mensagem. Tente novamente.');
    }
  };

  const handleMarkResolved = async (ticketId: string) => {
    if (window.confirm('Tem certeza que deseja marcar este ticket como resolvido?')) {
      try {
        await markResolved.mutateAsync(ticketId);
        alert('Ticket marcado como resolvido!');
      } catch (error) {
        console.error('Erro ao marcar ticket como resolvido:', error);
        alert('Erro ao atualizar ticket. Tente novamente.');
      }
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (window.confirm('Tem certeza que deseja deletar este ticket? Esta ação não pode ser desfeita.')) {
      try {
        await deleteTicket.mutateAsync(ticketId);
        if (selectedTicket === ticketId) {
          setSelectedTicket(null);
        }
        alert('Ticket deletado com sucesso!');
      } catch (error) {
        console.error('Erro ao deletar ticket:', error);
        alert('Erro ao deletar ticket. Tente novamente.');
      }
    }
  };

  const getStatusColor = (status: 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed') => {
    switch (status) {
      case 'open': return '#3B82F6';
      case 'in_progress': return '#F59E0B';
      case 'waiting_user': return '#8B5CF6';
      case 'resolved': return '#10B981';
      case 'closed': return '#6B7280';
      default: return '#6B7280';
    }
  };

  const getStatusLabel = (status: 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed') => {
    switch (status) {
      case 'open': return 'Aberto';
      case 'in_progress': return 'Em Andamento';
      case 'waiting_user': return 'Aguardando';
      case 'resolved': return 'Resolvido';
      case 'closed': return 'Fechado';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (selectedTicket && ticket) {
    return (
      <div className={s['seller-support']}>
        <div className={s['seller-support-container']}>
          <div className={s['support-header']}>
            <button className={s['back-button']} onClick={() => setSelectedTicket(null)}>
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <h1>Ticket #{ticket.ticket_number}</h1>
            <div className={s['header-spacer']}></div>
          </div>

        <div className={s['ticket-detail']}>
          <div className={s['ticket-info-card']}>
            <div className={s['ticket-header-info']}>
              <div>
                <h2>{ticket.subject}</h2>
                <div className={s['ticket-meta']}>
                  <span className={s['status-badge']} style={{ backgroundColor: getStatusColor(ticket.status) }}>
                    {getStatusLabel(ticket.status)}
                  </span>
                  {ticket.category && (
                    <span className={s['category-badge']} style={{ backgroundColor: ticket.category.color || '#E6A57E' }}>
                      {ticket.category.name}
                    </span>
                  )}
                </div>
              </div>
              <div className={s['ticket-actions']}>
                {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                  <button 
                    className={s['btn-resolved']}
                    onClick={() => handleMarkResolved(ticket.id)}
                  >
                    <FiCheck /> Marcar como Resolvido
                  </button>
                )}
                <button 
                  className={s['btn-delete']}
                  onClick={() => handleDeleteTicket(ticket.id)}
                >
                  <FiTrash2 /> Deletar
                </button>
              </div>
            </div>

            <div className={s['ticket-description']}>
              <h3>Descrição</h3>
              <p>{ticket.description}</p>
            </div>

            <div className={s['ticket-dates']}>
              <p><strong>Criado em:</strong> {formatDate(ticket.created_at)}</p>
              {ticket.resolved_at && (
                <p><strong>Resolvido em:</strong> {formatDate(ticket.resolved_at)}</p>
              )}
              {ticket.resolution && (
                <div className={s['ticket-resolution']}>
                  <h3>Resolução</h3>
                  <p>{ticket.resolution}</p>
                </div>
              )}
            </div>
          </div>

          <div className={s['messages-section']}>
            <h3>Mensagens</h3>
            <div className={s['messages-list']}>
              {messagesLoading ? (
                <p>Carregando mensagens...</p>
              ) : messages.length === 0 ? (
                <p className={s['no-messages']}>Nenhuma mensagem ainda.</p>
              ) : (
                messages.map((message) => (
                  <div 
                    key={message.id} 
                    className={`${s.message} ${message.sender_type === 'user' ? s['user-message'] : s['support-message']}`}
                  >
                    <div className={s['message-header']}>
                      <strong>{message.sender_type === 'user' ? 'Você' : 'Suporte'}</strong>
                      <span>{formatDate(message.created_at)}</span>
                    </div>
                    <div className={s['message-content']}>{message.message}</div>
                  </div>
                ))
              )}
            </div>

            <div className={s['new-message-form']}>
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Digite sua mensagem..."
                rows={4}
              />
              <button 
                className={s['btn-send']}
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || createMessage.isPending}
              >
                <FiSend /> Enviar
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className={s['seller-support']}>
      <div className={s['seller-support-container']}>
        <div className={s['support-header']}>
          <button className={s['btn-back']} onClick={() => navigate('/area-do-vendedor')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className={s['header-content']}>
            <div className={s['header-title-group']}>
              <h1>Central de Ajuda</h1>
            </div>
          </div>
          <div className={s['header-actions']}>
            {/* Ações futuras podem ser adicionadas aqui */}
          </div>
        </div>

        <div className={s['support-search']}>
          <div className={`${s['search-input-wrapper']} ${s['seller-support-search']}`}>
            <FiSearch className={s['search-icon']} />
            <input
              type="text"
              placeholder="Como posso te ajudar hoje?"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${s['search-input']} ${s['seller-support-search-input']}`}
            />
          </div>
        </div>

      <FAQSection
        faqData={SELLER_FAQ_DATA as FAQCategory[]}
        searchQuery={searchQuery}
        showDeadlines={true}
        deadlinesData={[
          {
            action: 'Postagem do pedido',
            deadline: 'até 2 dias úteis'
          },
          {
            action: 'Avaliar devolução recebida',
            deadline: '2 dias úteis (ou aceite automático)'
          },
          {
            action: 'Responder ticket de cliente',
            deadline: '24 horas úteis'
          },
          {
            action: 'Anexar NF-e',
            deadline: '2 dias úteis após pagamento'
          },
          {
            action: 'Validade da etiqueta',
            deadline: '7 dias corridos'
          }
        ]}
        getCategoryIcon={(iconName: string) => {
          const iconMap: Record<string, React.ReactNode> = {
            'store': <FiHome size={24} />,
            'package': <FiPackage size={24} />,
            'truck': <FiTruck size={24} />,
            'rotate-ccw': <FiRotateCcw size={24} />,
            'credit-card': <FiCreditCard size={24} />,
            'message-circle': <FiMessageCircle size={24} />,
            'shield': <FiShield size={24} />,
            'help-circle': <FiHelpCircle size={24} />,
          };
          return iconMap[iconName] || <FiHelpCircle size={24} />;
        }}
      />

      {showNewTicket ? (
        <div className={s['new-ticket-form']}>
          <h2>Criar Novo Ticket</h2>
          <form onSubmit={handleCreateTicket}>
            <div className={s['form-group']}>
              <label>Categoria *</label>
              <select
                value={newTicketForm.category_id}
                onChange={(e) => setNewTicketForm({ ...newTicketForm, category_id: e.target.value })}
                required
              >
                <option value="">Selecione uma categoria</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={s['form-group']}>
              <label>Assunto *</label>
              <input
                type="text"
                value={newTicketForm.subject}
                onChange={(e) => setNewTicketForm({ ...newTicketForm, subject: e.target.value })}
                placeholder="Descreva brevemente o problema"
                required
              />
            </div>

            <div className={s['form-group']}>
              <label>Descrição *</label>
              <textarea
                value={newTicketForm.description}
                onChange={(e) => setNewTicketForm({ ...newTicketForm, description: e.target.value })}
                placeholder="Descreva detalhadamente o problema"
                rows={6}
                required
              />
            </div>

            <div className={s['form-actions']}>
              <button type="button" className={s['btn-cancel']} onClick={() => setShowNewTicket(false)}>
                Cancelar
              </button>
              <button type="submit" className={s['btn-submit']} disabled={createTicket.isPending}>
                {createTicket.isPending ? 'Enviando...' : 'Enviar Ticket'}
              </button>
            </div>

            <div className={s['email-info']}>
              <p>📧 <strong>Resposta por Email</strong></p>
              <p>Você receberá a resposta do nosso suporte no email cadastrado: {user?.email}</p>
            </div>
          </form>
        </div>
      ) : (
        <>
          <h2 className={s['tickets-section-title']}>Meus Tickets</h2>

          <div className={s['status-filters']}>
            <div className={s['status-filters-left']}>
              <button 
                className={`${s['filter-btn']}${statusFilter === 'all' ? ` ${s.active}` : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Todos
              </button>
              <button
                className={`${s['filter-btn']}${statusFilter === 'open' ? ` ${s.active}` : ''}`}
                onClick={() => setStatusFilter('open')}
              >
                Abertos
              </button>
              <button
                className={`${s['filter-btn']}${statusFilter === 'in_progress' ? ` ${s.active}` : ''}`}
                onClick={() => setStatusFilter('in_progress')}
              >
                Em Andamento
              </button>
              <button
                className={`${s['filter-btn']}${statusFilter === 'resolved' ? ` ${s.active}` : ''}`}
                onClick={() => setStatusFilter('resolved')}
              >
                Resolvidos
              </button>
            </div>
            {tickets.length > 0 && (
              <button 
                className={s['btn-view-all']}
                onClick={() => navigate('/seller/support/tickets')}
              >
                <FiList size={16} />
                Ver Todos
              </button>
            )}
            <button className={s['btn-new-ticket']} onClick={() => setShowNewTicket(true)}>
              <FiPlus size={16} />
              Criar Novo Ticket
            </button>
          </div>

          {ticketsLoading ? (
            <div className={s.loading}>Carregando tickets...</div>
          ) : filteredTickets.length === 0 ? (
            <div className={s['no-tickets']}>
              <p>Nenhum ticket encontrado.</p>
              <button className={s['btn-new-ticket']} onClick={() => setShowNewTicket(true)}>
                <FiPlus /> Criar Primeiro Ticket
              </button>
            </div>
          ) : (
            <div className={s['tickets-list']}>
              {filteredTickets.map((ticket) => (
                <div 
                  key={ticket.id} 
                  className={s['ticket-card']}
                  onClick={() => setSelectedTicket(ticket.id)}
                >
                  <div className={s['ticket-card-header']}>
                    <div>
                      <h3>{ticket.subject}</h3>
                      <p className={s['ticket-number']}>#{ticket.ticket_number}</p>
                    </div>
                    <span className={s['status-badge']} style={{ backgroundColor: getStatusColor(ticket.status) }}>
                      {getStatusLabel(ticket.status)}
                    </span>
                  </div>
                  <p className={s['ticket-description-preview']}>{ticket.description}</p>
                  <div className={s['ticket-card-footer']}>
                    <div className={s['ticket-meta-info']}>
                      {ticket.category && (
                        <span className={s['category-tag']} style={{ backgroundColor: ticket.category.color || '#E6A57E' }}>
                          {ticket.category.name}
                        </span>
                      )}
                    </div>
                    <span className={s['ticket-date']}>{formatDate(ticket.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
        )}
      </div>
    </div>
  );
};


