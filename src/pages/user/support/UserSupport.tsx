import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  useSupportTickets, 
  useUserSupportCategories,
  useSupportTicket,
  useSupportMessages,
  useCreateSupportMessage,
  useMarkTicketResolved,
  useDeleteTicket
} from '@hooks/support/use-support-tickets';
import { FAQ_DATA } from '@/data/faq-data';
import { FAQSection, type FAQCategory } from '@components/support/FAQSection';
import { formatSupportDate } from '@utils/date/format-support-date';
import { FiPlus, FiSearch, FiList, FiArrowLeft, FiCheck, FiTrash2, FiSend, FiShoppingBag, FiCreditCard, FiRotateCcw, FiHelpCircle, FiPackage } from 'react-icons/fi';
import s from './UserSupport.module.css';

export const UserSupport: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved' | 'closed'>('all');
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');

  const { data: tickets = [], isLoading: ticketsLoading } = useSupportTickets();
  const { data: _categories = [] } = useUserSupportCategories();
  const { data: ticket } = useSupportTicket(selectedTicket || '');
  const { data: messages = [], isLoading: messagesLoading } = useSupportMessages(selectedTicket || '');
  
  const createMessage = useCreateSupportMessage();
  const markResolved = useMarkTicketResolved();
  const deleteTicket = useDeleteTicket();

  // Filtrar tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      const matchesSearch = ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           ticket.ticket_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           ticket.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tickets, searchQuery, statusFilter]);

  // Tickets recentes (últimos 2) - apenas para exibição inicial
  const recentTickets = filteredTickets.slice(0, 2);

  // Traduzir status
  const getStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      'open': 'Aberto',
      'in_progress': 'Em Andamento',
      'waiting_user': 'Aguardando',
      'resolved': 'Resolvido',
      'closed': 'Fechado',
    };
    return statusMap[status] || status;
  };

  // Obter classe CSS do status
  const getStatusClass = (status: string) => {
    const statusClassMap: Record<string, string> = {
      'open': s['status-open'],
      'in_progress': s['status-progress'],
      'waiting_user': s['status-waiting'],
      'resolved': s['status-resolved'],
      'closed': s['status-closed'],
    };
    return statusClassMap[status] || s['status-default'];
  };

  // Obter cor do status (para badges)
  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      'open': '#3B82F6',
      'in_progress': '#F59E0B',
      'waiting_user': '#8B5CF6',
      'resolved': '#10B981',
      'closed': '#6B7280',
    };
    return colorMap[status] || '#6B7280';
  };

  // Handlers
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

  // Renderizar visualização detalhada do ticket
  if (selectedTicket && ticket) {
    return (
      <div className={s['user-support']}>
        <div className={s['user-support-container']}>
        <div className={s['ticket-detail-view']}>
          <div className={s['ticket-detail-header']}>
            <button className={s['back-button']} onClick={() => setSelectedTicket(null)}>
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <h1>Ticket #{ticket.ticket_number}</h1>
            <div className={s['header-spacer']}></div>
          </div>

          <div className={s['ticket-detail-content']}>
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

              <div className={s['ticket-description-section']}>
                <h3>Descrição</h3>
                <p>{ticket.description}</p>
              </div>

              <div className={s['ticket-dates-section']}>
                <p><strong>Criado em:</strong> {formatSupportDate(ticket.created_at)}</p>
                {ticket.resolved_at && (
                  <p><strong>Resolvido em:</strong> {formatSupportDate(ticket.resolved_at)}</p>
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
                        <span>{formatSupportDate(message.created_at)}</span>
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
      </div>
    );
  }

  return (
    <div className={s['user-support']}>
      <div className={s['user-support-container']}>
        <h1>Central de Ajuda</h1>

        {/* Search Bar */}
        <div className={s['search-section']}>
          <div className={s['search-input-wrapper']}>
            <FiSearch size={20} className={s['search-icon']} />
            <input
              type="text"
              placeholder="Como posso te ajudar hoje?"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={s['search-input']}
            />
          </div>
        </div>

        {/* FAQ Section */}
        <FAQSection
          faqData={FAQ_DATA as FAQCategory[]}
          searchQuery={searchQuery}
          showDeadlines={true}
          deadlinesData={[
            { action: 'Devolução por arrependimento', deadline: '7 dias após receber' },
            { action: 'Defeito', deadline: '90 dias após receber' },
            { action: 'Postagem da etiqueta reversa', deadline: '7 dias após emissão' },
            { action: 'Reporte de avaria', deadline: '48h (recomendado)' },
            { action: 'Postagem pelo vendedor', deadline: 'até 7 dias corridos' },
          ]}
          getCategoryIcon={(iconName: string) => {
            const iconMap: Record<string, React.ReactNode> = {
              'bag': <FiShoppingBag size={24} />,
              'card': <FiCreditCard size={24} />,
              'return': <FiRotateCcw size={24} />,
              'package': <FiPackage size={24} />,
              'help-circle': <FiHelpCircle size={24} />,
            };
            return iconMap[iconName] || <FiHelpCircle size={24} />;
          }}
        />

        {/* My Tickets Section */}
        <div className={s['tickets-section']}>
          <h2 className={s['section-title']}>Meus Tickets</h2>

          {/* Status Filters */}
          <div className={s['status-filters']}>
            <button
              className={`${s['filter-btn']} ${statusFilter === 'all' ? s.active : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              Todos
            </button>
            <button
              className={`${s['filter-btn']} ${statusFilter === 'open' ? s.active : ''}`}
              onClick={() => setStatusFilter('open')}
            >
              Abertos
            </button>
            <button
              className={`${s['filter-btn']} ${statusFilter === 'in_progress' ? s.active : ''}`}
              onClick={() => setStatusFilter('in_progress')}
            >
              Em Andamento
            </button>
            <button
              className={`${s['filter-btn']} ${statusFilter === 'resolved' ? s.active : ''}`}
              onClick={() => setStatusFilter('resolved')}
            >
              Resolvidos
            </button>
            <button
              className={`${s['filter-btn']} ${statusFilter === 'closed' ? s.active : ''}`}
              onClick={() => setStatusFilter('closed')}
            >
              Fechados
            </button>
            {tickets.length > 0 && (
              <button
                className={s['btn-view-all']}
                onClick={() => navigate('/user/support/tickets')}
              >
                <FiList size={16} />
                Ver Todos
              </button>
            )}
            <button
              className={s['btn-new-ticket']}
              onClick={() => navigate('/user/support/new')}
            >
              <FiPlus size={16} />
              Criar Novo Ticket
            </button>
          </div>

            {ticketsLoading ? (
            <div className={s['loading-state']}>
              <div className={s['loading-spinner']}></div>
              <p>Carregando tickets...</p>
            </div>
          ) : recentTickets.length > 0 ? (
            <div className={s['tickets-list']}>
            {recentTickets.map((ticket) => (
              <div
                key={ticket.id}
                className={s['ticket-card']}
                onClick={() => setSelectedTicket(ticket.id)}
                style={{ cursor: 'pointer' }}
              >
                <div className={s['ticket-header']}>
                  <div className={s['ticket-info']}>
                    <h3 className={s['ticket-subject']}>{ticket.subject}</h3>
                    <p className={s['ticket-number']}>#{ticket.ticket_number}</p>
                  </div>
                  <span className={`${s['ticket-status']} ${getStatusClass(ticket.status)}`}>
                    {getStatusLabel(ticket.status)}
                  </span>
                </div>
                <p className={s['ticket-description']}>{ticket.description}</p>
                <div className={s['ticket-footer']}>
                  <div className={s['ticket-meta']}>
                    {ticket.category && (
                      <span
                        className={s['category-tag']}
                        style={{ backgroundColor: ticket.category.color || '#E6A57E' }}
                      >
                        {ticket.category.name}
                      </span>
                    )}
                    <span className={s['ticket-date']}>{formatSupportDate(ticket.created_at)}</span>
                  </div>
                </div>
              </div>
              ))}
            </div>
          ) : (
              <div className={s['empty-state']}>
              <p>Você ainda não possui tickets de suporte.</p>
              <button
                className={s['btn-primary']}
                onClick={() => navigate('/user/support/new')}
              >
                <FiPlus size={20} />
                Criar Novo Ticket
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

