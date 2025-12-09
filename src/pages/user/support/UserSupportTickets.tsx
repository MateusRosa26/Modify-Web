import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSupportTickets, useMarkTicketResolved, useDeleteTicket } from '@hooks/support/use-support-tickets';
import { FiArrowLeft, FiPlus, FiSearch, FiCheck, FiTrash2 } from 'react-icons/fi';
import './UserSupportTickets.css';

export const UserSupportTickets: React.FC = () => {
  const navigate = useNavigate();
  const { data: tickets = [], isLoading } = useSupportTickets();
  const markResolved = useMarkTicketResolved();
  const deleteTicket = useDeleteTicket();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'>('all');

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
    return {
      open: tickets.filter(t => t.status === 'open').length,
      in_progress: tickets.filter(t => t.status === 'in_progress').length,
      resolved: tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length,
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
      } catch (error) {
        console.error('Erro ao deletar ticket:', error);
        alert('Erro ao deletar ticket. Tente novamente.');
      }
    }
  };

  // Formatar data
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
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
      'low': 'Prioridade Baixa',
      'medium': 'Prioridade Média',
      'high': 'Prioridade Alta',
      'urgent': 'Prioridade Urgente',
    };
    return priorityMap[priority] || priority;
  };

  if (isLoading) {
    return (
      <div className="user-support-tickets">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-support-tickets">
      {/* Header */}
      <div className="tickets-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/user/support')}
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
                    <span className={`ticket-priority priority-${ticket.priority}`}>
                      {getPriorityLabel(ticket.priority)}
                    </span>
                  )}
                </div>
                <div className="ticket-actions">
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
            onClick={() => navigate('/user/support/new')}
          >
            <FiPlus size={20} />
            Criar Novo Ticket
          </button>
        </div>
      )}

      {/* Summary Section */}
      {tickets.length > 0 && (
        <div className="tickets-summary">
          <h3 className="summary-title">Resumo dos Tickets</h3>
          <div className="summary-grid">
            <div className="summary-item">
              <span className="summary-value">{stats.open}</span>
              <span className="summary-label">Abertos</span>
            </div>
            <div className="summary-item">
              <span className="summary-value">{stats.in_progress}</span>
              <span className="summary-label">Em Andamento</span>
            </div>
            <div className="summary-item">
              <span className="summary-value">{stats.resolved}</span>
              <span className="summary-label">Resolvidos</span>
            </div>
            <div className="summary-item total">
              <span className="summary-value">{stats.total}</span>
              <span className="summary-label">Total</span>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button */}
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

