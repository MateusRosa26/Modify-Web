import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  useSupportTickets, 
  useMarkTicketResolved, 
  useDeleteTicket,
  useSupportTicket,
  useSupportMessages,
  useCreateSupportMessage
} from '@hooks/support/use-support-tickets';
import { FiArrowLeft, FiPlus, FiSearch, FiCheck, FiTrash2, FiSend, FiEye } from 'react-icons/fi';
import s from './UserSupportTickets.module.css';

export const UserSupportTickets: React.FC = () => {
  const navigate = useNavigate();
  const { data: tickets = [], isLoading } = useSupportTickets();
  const markResolved = useMarkTicketResolved();
  const deleteTicket = useDeleteTicket();
  const createMessage = useCreateSupportMessage();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'>('all');
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');

  const { data: ticket } = useSupportTicket(selectedTicket || '');
  const { data: messages = [] } = useSupportMessages(selectedTicket || '');

  // Filtrar tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      const matchesSearch = 
        ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ticket.ticket_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ticket.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [tickets, searchQuery, statusFilter]);

  // Estatísticas
  const stats = useMemo(() => {
    const active = tickets.filter(t => 
      t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_user'
    ).length;
    const resolved = tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
    const cancelled = tickets.filter(t => t.status === 'closed').length;
    
    return {
      active,
      resolved,
      cancelled,
      total: tickets.length,
    };
  }, [tickets]);

  const handleMarkResolved = async (ticketId: string) => {
    if (window.confirm('Tem certeza que deseja marcar este ticket como resolvido?')) {
      try {
        await markResolved.mutateAsync(ticketId);
      } catch (error) {
        console.error('Erro ao marcar ticket como resolvido:', error);
        alert('Erro ao marcar ticket como resolvido. Tente novamente.');
      }
    }
  };

  const handleDelete = async (ticketId: string) => {
    if (window.confirm('Tem certeza que deseja deletar este ticket? Esta ação não pode ser desfeita.')) {
      try {
        await deleteTicket.mutateAsync(ticketId);
        if (selectedTicket === ticketId) {
          setSelectedTicket(null);
        }
      } catch (error) {
        console.error('Erro ao deletar ticket:', error);
        alert('Erro ao deletar ticket. Tente novamente.');
      }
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

  // Formatar data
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

  // Se um ticket está selecionado, mostrar detalhes
  if (selectedTicket) {
    if (!ticket) {
      return (
        <div className={s['user-support-tickets']}>
          <div className={s['tickets-container']}>
            <div className={s['loading-state']}>
              <div className={s['loading-spinner']}></div>
              <p>Carregando detalhes do ticket...</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className={s['user-support-tickets']}>
        <div className={s['tickets-container']}>
          {/* Header */}
          <div className={s['tickets-header']}>
            <button
              className={s['btn-back']}
              onClick={() => setSelectedTicket(null)}
            >
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <div className={s['header-content']}>
              <h1 className={s['tickets-title']}>Ticket #{ticket.ticket_number}</h1>
              <p className={s['tickets-subtitle']}>{ticket.subject}</p>
            </div>
          </div>

          {/* Ticket Details */}
          <div className={s['ticket-detail-card']}>
            <div className={s['ticket-detail-top-row']}>
              <div className={s['ticket-detail-meta']}>
                <div className={s['ticket-detail-meta-row']}>
                  <span className={s['ticket-detail-label']}>Status</span>
                  <span className={`${s['ticket-status']} ${getStatusClass(ticket.status)}`}>
                    {getStatusLabel(ticket.status)}
                  </span>
                </div>
                {ticket.category && (
                  <div className={s['ticket-detail-meta-row']}>
                    <span className={s['ticket-detail-label']}>Categoria</span>
                    <span className={s['ticket-category']}>{ticket.category.name}</span>
                  </div>
                )}
                <div className={s['ticket-detail-meta-row']}>
                  <span className={s['ticket-detail-label']}>Criado em</span>
                  <span className={s['ticket-detail-value']}>{formatDate(ticket.created_at)}</span>
                </div>
                {ticket.resolved_at && (
                  <div className={s['ticket-detail-meta-row']}>
                    <span className={s['ticket-detail-label']}>Resolvido em</span>
                    <span className={s['ticket-detail-value']}>{formatDate(ticket.resolved_at)}</span>
                  </div>
                )}
                {ticket.closed_at && (
                  <div className={s['ticket-detail-meta-row']}>
                    <span className={s['ticket-detail-label']}>Fechado em</span>
                    <span className={s['ticket-detail-value']}>{formatDate(ticket.closed_at)}</span>
                  </div>
                )}
              </div>

              <div className={s['ticket-detail-actions']}>
              {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                <button
                  className={s['btn-resolved']}
                  onClick={() => handleMarkResolved(ticket.id)}
                >
                  <FiCheck size={16} />
                  Marcar como Resolvido
                </button>
              )}
              <button
                className={s['btn-delete']}
                onClick={() => handleDelete(ticket.id)}
              >
                <FiTrash2 size={16} />
                Deletar
              </button>
              </div>
            </div>

            <div className={s['ticket-description-section']}>
              <h3 className={s['ticket-detail-section-title']}>Descrição</h3>
              <div className={s['ticket-description-content']}>
                <p>{ticket.description}</p>
              </div>
            </div>

            {ticket.resolution && (
              <div className={s['ticket-resolution-section']}>
                <h3 className={s['ticket-detail-section-title']}>Resolução</h3>
                <div className={s['ticket-resolution-content']}>
                  <p>{ticket.resolution}</p>
                </div>
              </div>
            )}
          </div>

          {/* Messages Section */}
          <div className={s['messages-section']}>
            <h3>Mensagens</h3>
            <div className={s['messages-list']}>
              {messages.length === 0 ? (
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
                <FiSend size={16} />
                Enviar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={s['user-support-tickets']}>
        <div className={s['tickets-container']}>
          <div className={s['loading-state']}>
            <div className={s['loading-spinner']}></div>
            <p>Carregando tickets...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={s['user-support-tickets']}>
      <div className={s['tickets-container']}>
        {/* Header */}
        <div className={s['tickets-header']}>
          <button
            className={s['btn-back']}
            onClick={() => navigate('/user/support')}
          >
            <FiArrowLeft size={20} />
            Voltar
          </button>
          <div className={s['header-content']}>
            <h1 className={s['tickets-title']}>Todos os Tickets</h1>
            <p className={s['tickets-subtitle']}>
              Visualize e gerencie todos os seus tickets de suporte
            </p>
          </div>
        </div>

        {/* Statistics Cards - padronizado com suporte do vendedor */}
        <div className={s['stats-grid']}>
          <div className={s['stat-card']}>Ativos: {stats.active}</div>
          <div className={s['stat-card']}>Resolvidos: {stats.resolved}</div>
          <div className={s['stat-card']}>Fechados: {stats.cancelled}</div>
          <div className={s['stat-card']}>Total: {stats.total}</div>
        </div>

        {/* Filters + Search (como Seller) */}
        <div className={s['filters-section']}>
          <div className={s['search-input-wrapper']}>
            <FiSearch size={14} className={s['search-icon']} />
            <input
              type="text"
              placeholder="Buscar por assunto, descrição ou número..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={s['search-input']}
            />
          </div>
          <div className={s['filter-group']}>
            <span className={s['filter-label']}>Status:</span>
            <div className={s['filter-tabs']}>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'all' ? s.active : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Todos
              </button>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'open' ? s.active : ''}`}
                onClick={() => setStatusFilter('open')}
              >
                Abertos
              </button>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'in_progress' ? s.active : ''}`}
                onClick={() => setStatusFilter('in_progress')}
              >
                Em Andamento
              </button>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'waiting_user' ? s.active : ''}`}
                onClick={() => setStatusFilter('waiting_user')}
              >
                Aguardando
              </button>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'resolved' ? s.active : ''}`}
                onClick={() => setStatusFilter('resolved')}
              >
                Resolvidos
              </button>
              <button
                className={`${s['filter-tab']} ${statusFilter === 'closed' ? s.active : ''}`}
                onClick={() => setStatusFilter('closed')}
              >
                Fechados
              </button>
            </div>
          </div>
        </div>

        {/* Tickets List */}
        {filteredTickets.length > 0 ? (
          <div className={s['tickets-list']}>
            {filteredTickets.map((ticket) => (
              <div key={ticket.id} className={s['ticket-card']}>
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
                    <span className={s['ticket-date']}>{formatDate(ticket.created_at)}</span>
                    {ticket.category && (
                      <span className={s['ticket-category']}>
                        {ticket.category.name}
                      </span>
                    )}
                  </div>
                  <div className={s['ticket-actions']}>
                    <button
                      className={s['btn-view']}
                      onClick={() => setSelectedTicket(ticket.id)}
                    >
                      <FiEye size={16} />
                      Ver Detalhes
                    </button>
                    <button
                      className={s['btn-resolved']}
                      onClick={() => handleMarkResolved(ticket.id)}
                      disabled={ticket.status === 'resolved' || ticket.status === 'closed'}
                    >
                      <FiCheck size={16} />
                      Resolvido
                    </button>
                    <button
                      className={s['btn-delete']}
                      onClick={() => handleDelete(ticket.id)}
                    >
                      <FiTrash2 size={16} />
                      Deletar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={s['empty-state']}>
            <p>Nenhum ticket encontrado.</p>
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

      {/* Floating Action Button */}
      <button
        className={s.fab}
        onClick={() => navigate('/user/support/new')}
        title="Criar novo ticket"
      >
        <FiPlus size={24} />
      </button>
    </div>
  );
};
