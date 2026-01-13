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
import './SellerSupportTickets.css';

export const SellerSupportTickets: React.FC = () => {
  const navigate = useNavigate();
  const { data: tickets = [], isLoading } = useSupportTickets();
  const markResolved = useMarkTicketResolved();
  const deleteTicket = useDeleteTicket();
  const createMessage = useCreateSupportMessage();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'low' | 'medium' | 'high' | 'urgent'>('all');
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
      const matchesPriority = priorityFilter === 'all' || ticket.priority === priorityFilter;
      
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tickets, searchQuery, statusFilter, priorityFilter]);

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
      'open': 'status-open',
      'in_progress': 'status-progress',
      'waiting_user': 'status-waiting',
      'resolved': 'status-resolved',
      'closed': 'status-closed',
    };
    return statusClassMap[status] || 'status-default';
  };

  // Traduzir prioridade
  const getPriorityLabel = (priority: string) => {
    const priorityMap: Record<string, string> = {
      'low': 'Baixa',
      'medium': 'Média',
      'high': 'Alta',
      'urgent': 'Urgente',
    };
    return priorityMap[priority] || priority;
  };

  // Obter classe CSS da prioridade
  const getPriorityClass = (priority: string) => {
    return `priority-${priority}`;
  };

  // Se um ticket está selecionado, mostrar detalhes
  if (selectedTicket && ticket) {
    return (
      <div className="seller-support-tickets">
        <div className="tickets-container">
          {/* Header */}
          <div className="tickets-header">
            <button 
              className="btn-back"
              onClick={() => setSelectedTicket(null)}
            >
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <div className="header-content">
              <h1 className="tickets-title">Ticket #{ticket.ticket_number}</h1>
              <p className="tickets-subtitle">{ticket.subject}</p>
            </div>
          </div>

          {/* Ticket Details */}
          <div className="ticket-detail-card">
            <div className="ticket-detail-header">
              <div className="ticket-detail-info">
                <div className="ticket-badges">
                  <span className={`ticket-status ${getStatusClass(ticket.status)}`}>
                    {getStatusLabel(ticket.status)}
                  </span>
                  <span className={`ticket-priority ${getPriorityClass(ticket.priority)}`}>
                    {getPriorityLabel(ticket.priority)}
                  </span>
                  {ticket.category && (
                    <span className="ticket-category">
                      {ticket.category.name}
                    </span>
                  )}
                </div>
                <div className="ticket-dates-info">
                  <p><strong>Criado em:</strong> {formatDate(ticket.created_at)}</p>
                  {ticket.resolved_at && (
                    <p><strong>Resolvido em:</strong> {formatDate(ticket.resolved_at)}</p>
                  )}
                  {ticket.closed_at && (
                    <p><strong>Fechado em:</strong> {formatDate(ticket.closed_at)}</p>
                  )}
                </div>
              </div>
              <div className="ticket-detail-actions">
                {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                  <button
                    className="btn-resolved"
                    onClick={() => handleMarkResolved(ticket.id)}
                  >
                    <FiCheck size={16} />
                    Marcar como Resolvido
                  </button>
                )}
                <button
                  className="btn-delete"
                  onClick={() => handleDelete(ticket.id)}
                >
                  <FiTrash2 size={16} />
                  Deletar
                </button>
              </div>
            </div>

            <div className="ticket-description-section">
              <h3>Descrição</h3>
              <p>{ticket.description}</p>
            </div>

            {ticket.resolution && (
              <div className="ticket-resolution-section">
                <h3>Resolução</h3>
                <p>{ticket.resolution}</p>
              </div>
            )}
          </div>

          {/* Messages Section */}
          <div className="messages-section">
            <h3>Mensagens</h3>
            <div className="messages-list">
              {messages.length === 0 ? (
                <p className="no-messages">Nenhuma mensagem ainda.</p>
              ) : (
                messages.map((message) => (
                  <div 
                    key={message.id} 
                    className={`message ${message.sender_type === 'user' ? 'user-message' : 'support-message'}`}
                  >
                    <div className="message-header">
                      <strong>{message.sender_type === 'user' ? 'Você' : 'Suporte'}</strong>
                      <span>{formatDate(message.created_at)}</span>
                    </div>
                    <div className="message-content">{message.message}</div>
                  </div>
                ))
              )}
            </div>

            <div className="new-message-form">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Digite sua mensagem..."
                rows={4}
              />
              <button 
                className="btn-send"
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
      <div className="seller-support-tickets">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="seller-support-tickets">
      <div className="tickets-container">
        {/* Header */}
        <div className="tickets-header">
          <button 
            className="btn-back"
            onClick={() => navigate('/seller/support')}
          >
            <FiArrowLeft size={20} />
            Voltar
          </button>
          <div className="header-content">
            <h1 className="tickets-title">Todos os Tickets</h1>
            <p className="tickets-subtitle">
              Visualize e gerencie todos os seus tickets de suporte
            </p>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="stats-grid">
          <div className="stat-card stat-active">
            <div className="stat-value">{stats.active}</div>
            <div className="stat-label">Ativos</div>
          </div>
          <div className="stat-card stat-resolved">
            <div className="stat-value">{stats.resolved}</div>
            <div className="stat-label">Resolvidos</div>
          </div>
          <div className="stat-card stat-cancelled">
            <div className="stat-value">{stats.cancelled}</div>
            <div className="stat-label">Cancelados</div>
          </div>
          <div className="stat-card stat-total">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total</div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="search-section">
          <div className="search-bar">
            <FiSearch size={20} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por assunto, descrição ou número do ticket"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="filters-section">
          <div className="filter-group">
            <label className="filter-label">Status:</label>
            <div className="filter-tabs">
              <button
                className={`filter-tab ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Todos
              </button>
              <button
                className={`filter-tab ${statusFilter === 'open' ? 'active' : ''}`}
                onClick={() => setStatusFilter('open')}
              >
                Abertos
              </button>
              <button
                className={`filter-tab ${statusFilter === 'in_progress' ? 'active' : ''}`}
                onClick={() => setStatusFilter('in_progress')}
              >
                Em Andamento
              </button>
              <button
                className={`filter-tab ${statusFilter === 'waiting_user' ? 'active' : ''}`}
                onClick={() => setStatusFilter('waiting_user')}
              >
                Aguardando
              </button>
              <button
                className={`filter-tab ${statusFilter === 'resolved' ? 'active' : ''}`}
                onClick={() => setStatusFilter('resolved')}
              >
                Resolvidos
              </button>
              <button
                className={`filter-tab ${statusFilter === 'closed' ? 'active' : ''}`}
                onClick={() => setStatusFilter('closed')}
              >
                Fechados
              </button>
            </div>
          </div>

          <div className="filter-group">
            <label className="filter-label">Prioridade:</label>
            <div className="filter-tabs">
              <button
                className={`filter-tab ${priorityFilter === 'all' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('all')}
              >
                Todas
              </button>
              <button
                className={`filter-tab ${priorityFilter === 'low' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('low')}
              >
                Baixa
              </button>
              <button
                className={`filter-tab ${priorityFilter === 'medium' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('medium')}
              >
                Média
              </button>
              <button
                className={`filter-tab ${priorityFilter === 'high' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('high')}
              >
                Alta
              </button>
              <button
                className={`filter-tab ${priorityFilter === 'urgent' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('urgent')}
              >
                Urgente
              </button>
            </div>
          </div>
        </div>

        {/* Tickets List */}
        {filteredTickets.length > 0 ? (
          <div className="tickets-list">
            {filteredTickets.map((ticket) => (
              <div key={ticket.id} className="ticket-card">
                <div className="ticket-header">
                  <div className="ticket-info">
                    <h3 className="ticket-subject">{ticket.subject}</h3>
                    <p className="ticket-number">#{ticket.ticket_number}</p>
                  </div>
                  <span className={`ticket-status ${getStatusClass(ticket.status)}`}>
                    {getStatusLabel(ticket.status)}
                  </span>
                </div>
                <p className="ticket-description">{ticket.description}</p>
                <div className="ticket-footer">
                  <div className="ticket-meta">
                    <span className="ticket-date">{formatDate(ticket.created_at)}</span>
                    {ticket.priority && (
                      <span className={`ticket-priority ${getPriorityClass(ticket.priority)}`}>
                        {getPriorityLabel(ticket.priority)}
                      </span>
                    )}
                    {ticket.category && (
                      <span className="ticket-category">
                        {ticket.category.name}
                      </span>
                    )}
                  </div>
                  <div className="ticket-actions">
                    <button
                      className="btn-view"
                      onClick={() => setSelectedTicket(ticket.id)}
                    >
                      <FiEye size={16} />
                      Ver Detalhes
                    </button>
                    <button
                      className="btn-resolved"
                      onClick={() => handleMarkResolved(ticket.id)}
                      disabled={ticket.status === 'resolved' || ticket.status === 'closed'}
                    >
                      <FiCheck size={16} />
                      Resolvido
                    </button>
                    <button
                      className="btn-delete"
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
          <div className="empty-state">
            <p>Nenhum ticket encontrado.</p>
            <button
              className="btn-primary"
              onClick={() => navigate('/seller/support')}
            >
              <FiPlus size={20} />
              Criar Novo Ticket
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

