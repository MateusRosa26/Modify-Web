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
import { FiPlus, FiSearch, FiList, FiArrowLeft, FiCheck, FiTrash2, FiSend } from 'react-icons/fi';
import './UserSupport.css';

export const UserSupport: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved' | 'closed'>('all');
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');

  const { data: tickets = [], isLoading: ticketsLoading } = useSupportTickets();
  const { data: categories = [] } = useUserSupportCategories();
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

  // Filtrar categorias FAQ baseado nas categorias disponíveis
  const availableFAQCategories = FAQ_DATA.filter(faqCat => 
    categories.some(cat => 
      cat.name.toLowerCase().includes(faqCat.name.toLowerCase()) ||
      faqCat.name.toLowerCase().includes(cat.name.toLowerCase())
    )
  );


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
      'low': 'Prioridade Baixa',
      'medium': 'Prioridade Média',
      'high': 'Prioridade Alta',
      'urgent': 'Prioridade Urgente',
    };
    return priorityMap[priority] || priority;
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

  // Obter cor da prioridade (para badges)
  const getPriorityColor = (priority: string) => {
    const colorMap: Record<string, string> = {
      'low': '#10B981',
      'medium': '#F59E0B',
      'high': '#EF4444',
      'urgent': '#DC2626',
    };
    return colorMap[priority] || '#6B7280';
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
      <div className="user-support">
        <div className="ticket-detail-view">
          <div className="ticket-detail-header">
            <button className="back-button" onClick={() => setSelectedTicket(null)}>
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <h1>Ticket #{ticket.ticket_number}</h1>
            <div className="header-spacer"></div>
          </div>

          <div className="ticket-detail-content">
            <div className="ticket-info-card">
              <div className="ticket-header-info">
                <div>
                  <h2>{ticket.subject}</h2>
                  <div className="ticket-meta">
                    <span className="status-badge" style={{ backgroundColor: getStatusColor(ticket.status) }}>
                      {getStatusLabel(ticket.status)}
                    </span>
                    <span className="priority-badge" style={{ backgroundColor: getPriorityColor(ticket.priority) }}>
                      {getPriorityLabel(ticket.priority)}
                    </span>
                    {ticket.category && (
                      <span className="category-badge" style={{ backgroundColor: ticket.category.color || '#E6A57E' }}>
                        {ticket.category.name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="ticket-actions">
                  {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                    <button 
                      className="btn-resolved"
                      onClick={() => handleMarkResolved(ticket.id)}
                    >
                      <FiCheck /> Marcar como Resolvido
                    </button>
                  )}
                  <button 
                    className="btn-delete"
                    onClick={() => handleDeleteTicket(ticket.id)}
                  >
                    <FiTrash2 /> Deletar
                  </button>
                </div>
              </div>

              <div className="ticket-description-section">
                <h3>Descrição</h3>
                <p>{ticket.description}</p>
              </div>

              <div className="ticket-dates-section">
                <p><strong>Criado em:</strong> {formatSupportDate(ticket.created_at)}</p>
                {ticket.resolved_at && (
                  <p><strong>Resolvido em:</strong> {formatSupportDate(ticket.resolved_at)}</p>
                )}
                {ticket.resolution && (
                  <div className="ticket-resolution">
                    <h3>Resolução</h3>
                    <p>{ticket.resolution}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="messages-section">
              <h3>Mensagens</h3>
              <div className="messages-list">
                {messagesLoading ? (
                  <p>Carregando mensagens...</p>
                ) : messages.length === 0 ? (
                  <p className="no-messages">Nenhuma mensagem ainda.</p>
                ) : (
                  messages.map((message) => (
                    <div 
                      key={message.id} 
                      className={`message ${message.sender_type === 'user' ? 'user-message' : 'support-message'}`}
                    >
                      <div className="message-header">
                        <strong>{message.sender_type === 'user' ? 'Você' : 'Suporte'}</strong>
                        <span>{formatSupportDate(message.created_at)}</span>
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
    <div className="user-support">
      <h1>Suporte</h1>
      <p className="support-subtitle">
        Encontre respostas rápidas ou entre em contato conosco
      </p>

      {/* Search Bar */}
      <div className="search-section">
        <div className="search-bar">
          <FiSearch size={20} className="search-icon" />
          <input
            type="text"
            placeholder="Como posso te ajudar hoje?"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      {/* FAQ Section */}
      <FAQSection
        faqData={availableFAQCategories as FAQCategory[]}
        searchQuery={searchQuery}
        showDeadlines={false}
        getCategoryIcon={(iconName: string) => {
          const emojiMap: Record<string, string> = {
            'person': '👤',
            'bag': '🛍️',
            'card': '💳',
            'return': '↩️',
            'bug': '🐛',
          };
          return <span style={{ fontSize: '20px' }}>{emojiMap[iconName] || '❓'}</span>;
        }}
      />

      {/* My Tickets Section */}
      <div className="tickets-section">
        <div className="section-header-row">
          <h2 className="section-title">Meus Tickets</h2>
          {filteredTickets.length > 2 && (
            <button
              className="btn-view-all"
              onClick={() => navigate('/user/support/tickets')}
            >
              <FiList size={16} />
              Ver Todos
            </button>
          )}
        </div>

        {/* Status Filters */}
        <div className="status-filters">
          <button
            className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Todos
          </button>
          <button
            className={`filter-btn ${statusFilter === 'open' ? 'active' : ''}`}
            onClick={() => setStatusFilter('open')}
          >
            Abertos
          </button>
          <button
            className={`filter-btn ${statusFilter === 'in_progress' ? 'active' : ''}`}
            onClick={() => setStatusFilter('in_progress')}
          >
            Em Andamento
          </button>
          <button
            className={`filter-btn ${statusFilter === 'resolved' ? 'active' : ''}`}
            onClick={() => setStatusFilter('resolved')}
          >
            Resolvidos
          </button>
          <button
            className={`filter-btn ${statusFilter === 'closed' ? 'active' : ''}`}
            onClick={() => setStatusFilter('closed')}
          >
            Fechados
          </button>
        </div>

        {ticketsLoading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Carregando tickets...</p>
          </div>
        ) : recentTickets.length > 0 ? (
          <div className="tickets-list">
            {recentTickets.map((ticket) => (
              <div 
                key={ticket.id} 
                className="ticket-card"
                onClick={() => setSelectedTicket(ticket.id)}
                style={{ cursor: 'pointer' }}
              >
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
                    {ticket.category && (
                      <span 
                        className="category-tag" 
                        style={{ backgroundColor: ticket.category.color || '#E6A57E' }}
                      >
                        {ticket.category.name}
                      </span>
                    )}
                    {ticket.priority && (
                      <span className={`ticket-priority priority-${ticket.priority}`}>
                        {getPriorityLabel(ticket.priority)}
                      </span>
                    )}
                    <span className="ticket-date">{formatSupportDate(ticket.created_at)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>Você ainda não possui tickets de suporte.</p>
            <button
              className="btn-primary"
              onClick={() => navigate('/user/support/new')}
            >
              <FiPlus size={20} />
              Criar Novo Ticket
            </button>
          </div>
        )}
      </div>

      {/* Create Ticket Button */}
      <button
        className="fab"
        onClick={() => navigate('/user/support/new')}
        title="Criar novo ticket"
      >
        <FiPlus size={24} />
      </button>
    </div>
  );
};

