import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSupportTickets, useUserSupportCategories } from '@hooks/support/use-support-tickets';
import { FAQ_DATA } from '@/data/faq-data';
import { FiArrowLeft, FiPlus, FiSearch, FiChevronDown, FiChevronUp, FiList } from 'react-icons/fi';
import './UserSupport.css';

export const UserSupport: React.FC = () => {
  const navigate = useNavigate();
  const { data: tickets = [], isLoading: ticketsLoading } = useSupportTickets();
  const { data: categories = [] } = useUserSupportCategories();

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

  // Tickets recentes (últimos 2)
  const recentTickets = tickets.slice(0, 2);

  // Filtrar categorias FAQ baseado nas categorias disponíveis
  const availableFAQCategories = FAQ_DATA.filter(faqCat => 
    categories.some(cat => 
      cat.name.toLowerCase().includes(faqCat.name.toLowerCase()) ||
      faqCat.name.toLowerCase().includes(cat.name.toLowerCase())
    )
  );

  const toggleCategory = (categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  const toggleQuestion = (questionId: string) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(questionId)) {
      newExpanded.delete(questionId);
    } else {
      newExpanded.add(questionId);
    }
    setExpandedQuestions(newExpanded);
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

  return (
    <div className="user-support">
      {/* Header */}
      <div className="support-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/user/profile')}
        >
          <FiArrowLeft size={20} />
          Voltar
        </button>
        <div className="header-content">
          <h1 className="support-title">Suporte</h1>
          <p className="support-subtitle">
            Encontre respostas rápidas ou entre em contato conosco
          </p>
        </div>
      </div>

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
      <div className="faq-section">
        <h2 className="section-title">Perguntas Frequentes</h2>
        <div className="faq-categories">
          {availableFAQCategories.map((category) => {
            const isExpanded = expandedCategories.has(category.id);
            const categoryData = categories.find(cat => 
              cat.name.toLowerCase().includes(category.name.toLowerCase()) ||
              category.name.toLowerCase().includes(cat.name.toLowerCase())
            );

            return (
              <div key={category.id} className="faq-category">
                <button
                  className="faq-category-header"
                  onClick={() => toggleCategory(category.id)}
                  style={{ borderLeftColor: categoryData?.color || category.color }}
                >
                  <div className="category-icon-wrapper" style={{ backgroundColor: `${categoryData?.color || category.color}20` }}>
                    <span className="category-icon" style={{ color: categoryData?.color || category.color }}>
                      {category.icon === 'person' && '👤'}
                      {category.icon === 'bag' && '🛍️'}
                      {category.icon === 'card' && '💳'}
                      {category.icon === 'return' && '↩️'}
                      {category.icon === 'bug' && '🐛'}
                    </span>
                  </div>
                  <span className="category-name">{category.name}</span>
                  {isExpanded ? (
                    <FiChevronUp size={20} className="chevron-icon" />
                  ) : (
                    <FiChevronDown size={20} className="chevron-icon" />
                  )}
                </button>
                {isExpanded && (
                  <div className="faq-questions">
                    {category.questions.map((question) => {
                      const questionId = `${category.id}-${question.id}`;
                      const isQuestionExpanded = expandedQuestions.has(questionId);

                      return (
                        <div key={question.id} className="faq-question-item">
                          <button
                            className="faq-question-header"
                            onClick={() => toggleQuestion(questionId)}
                          >
                            <span className="question-text">{question.question}</span>
                            {isQuestionExpanded ? (
                              <FiChevronUp size={18} className="chevron-icon" />
                            ) : (
                              <FiChevronDown size={18} className="chevron-icon" />
                            )}
                          </button>
                          {isQuestionExpanded && (
                            <div className="faq-answer">
                              <p>{question.answer}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* My Tickets Section */}
      <div className="tickets-section">
        <div className="section-header-row">
          <h2 className="section-title">Meus Tickets</h2>
          {tickets.length > 2 && (
            <button
              className="btn-view-all"
              onClick={() => navigate('/user/support/tickets')}
            >
              <FiList size={16} />
              Ver Todos
            </button>
          )}
        </div>

        {ticketsLoading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Carregando tickets...</p>
          </div>
        ) : recentTickets.length > 0 ? (
          <div className="tickets-list">
            {recentTickets.map((ticket) => (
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

