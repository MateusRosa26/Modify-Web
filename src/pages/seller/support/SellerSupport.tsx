import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import './SellerSupport.css';

export const SellerSupport: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  const [showNewTicket, setShowNewTicket] = useState(false);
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

  // Formulário de novo ticket
  const [newTicketForm, setNewTicketForm] = useState({
    category_id: '',
    subject: '',
    description: ''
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

  const getPriorityColor = (priority: 'low' | 'medium' | 'high' | 'urgent') => {
    switch (priority) {
      case 'low': return '#6B7280';
      case 'medium': return '#F59E0B';
      case 'high': return '#EF4444';
      case 'urgent': return '#DC2626';
      default: return '#6B7280';
    }
  };

  const getPriorityLabel = (priority: 'low' | 'medium' | 'high' | 'urgent') => {
    switch (priority) {
      case 'low': return 'Baixa';
      case 'medium': return 'Média';
      case 'high': return 'Alta';
      case 'urgent': return 'Urgente';
      default: return priority;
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
      <div className="seller-support">
        <div className="seller-support-container">
          <div className="support-header">
            <button className="back-button" onClick={() => setSelectedTicket(null)}>
              <FiArrowLeft size={20} />
              Voltar
            </button>
            <h1>Ticket #{ticket.ticket_number}</h1>
            <div className="header-spacer"></div>
          </div>

        <div className="ticket-detail">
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

            <div className="ticket-description">
              <h3>Descrição</h3>
              <p>{ticket.description}</p>
            </div>

            <div className="ticket-dates">
              <p><strong>Criado em:</strong> {formatDate(ticket.created_at)}</p>
              {ticket.resolved_at && (
                <p><strong>Resolvido em:</strong> {formatDate(ticket.resolved_at)}</p>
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
    <div className="seller-support">
      <div className="seller-support-container">
        <div className="support-header">
          <button className="btn-back" onClick={() => navigate('/area-do-vendedor')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Central de Ajuda</h1>
            </div>
          </div>
          <div className="header-actions">
            {/* Ações futuras podem ser adicionadas aqui */}
          </div>
        </div>

        <div className="support-search">
          <div className="search-input-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Como posso te ajudar hoje?"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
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
        <div className="new-ticket-form">
          <h2>Criar Novo Ticket</h2>
          <form onSubmit={handleCreateTicket}>
            <div className="form-group">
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

            <div className="form-group">
              <label>Assunto *</label>
              <input
                type="text"
                value={newTicketForm.subject}
                onChange={(e) => setNewTicketForm({ ...newTicketForm, subject: e.target.value })}
                placeholder="Descreva brevemente o problema"
                required
              />
            </div>

            <div className="form-group">
              <label>Descrição *</label>
              <textarea
                value={newTicketForm.description}
                onChange={(e) => setNewTicketForm({ ...newTicketForm, description: e.target.value })}
                placeholder="Descreva detalhadamente o problema"
                rows={6}
                required
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn-cancel" onClick={() => setShowNewTicket(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn-submit" disabled={createTicket.isPending}>
                {createTicket.isPending ? 'Enviando...' : 'Enviar Ticket'}
              </button>
            </div>

            <div className="email-info">
              <p>📧 <strong>Resposta por Email</strong></p>
              <p>Você receberá a resposta do nosso suporte no email cadastrado: {user?.email}</p>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div className="tickets-header">
            <div className="tickets-header-left">
              <h2>Meus Tickets de Suporte</h2>
            </div>
            <button className="btn-new-ticket" onClick={() => setShowNewTicket(true)}>
              <FiPlus /> Criar Novo Ticket
            </button>
          </div>

          <div className="status-filters">
            <div className="status-filters-left">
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
            </div>
            {tickets.length > 0 && (
              <button 
                className="btn-view-all"
                onClick={() => navigate('/seller/support/tickets')}
              >
                <FiList size={16} />
                Ver Todos
              </button>
            )}
          </div>

          {ticketsLoading ? (
            <div className="loading">Carregando tickets...</div>
          ) : filteredTickets.length === 0 ? (
            <div className="no-tickets">
              <p>Nenhum ticket encontrado.</p>
              <button className="btn-new-ticket" onClick={() => setShowNewTicket(true)}>
                <FiPlus /> Criar Primeiro Ticket
              </button>
            </div>
          ) : (
            <div className="tickets-list">
              {filteredTickets.map((ticket) => (
                <div 
                  key={ticket.id} 
                  className="ticket-card"
                  onClick={() => setSelectedTicket(ticket.id)}
                >
                  <div className="ticket-card-header">
                    <div>
                      <h3>{ticket.subject}</h3>
                      <p className="ticket-number">#{ticket.ticket_number}</p>
                    </div>
                    <span className="status-badge" style={{ backgroundColor: getStatusColor(ticket.status) }}>
                      {getStatusLabel(ticket.status)}
                    </span>
                  </div>
                  <p className="ticket-description-preview">{ticket.description}</p>
                  <div className="ticket-card-footer">
                    <div className="ticket-meta-info">
                      {ticket.category && (
                        <span className="category-tag" style={{ backgroundColor: ticket.category.color || '#E6A57E' }}>
                          {ticket.category.name}
                        </span>
                      )}
                      <span className="priority-tag" style={{ backgroundColor: getPriorityColor(ticket.priority) }}>
                        {getPriorityLabel(ticket.priority)}
                      </span>
                    </div>
                    <span className="ticket-date">{formatDate(ticket.created_at)}</span>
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


