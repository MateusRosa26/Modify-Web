import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateSupportTicket } from '@hooks/support/use-support-tickets';
import { useUserSupportCategories } from '@hooks/support/use-support-tickets';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useProfile } from '@hooks/profile/use-profile';
import { formatCurrency } from '@utils/formatters';
import { FiX, FiSend, FiShoppingBag, FiUser, FiCreditCard, FiRotateCcw, FiAlertCircle, FiHelpCircle } from 'react-icons/fi';
import './UserNewTicket.css';

export const UserNewTicket: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  const { profile } = useProfile();
  const { data: categories = [] } = useUserSupportCategories();
  const { orders } = useUserOrders();
  const createTicket = useCreateSupportTicket();

  const [formData, setFormData] = useState({
    category_id: '',
    subject: '',
    description: '',
    order_id: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');

  // Obter ícone da categoria
  const getCategoryIcon = (iconName: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      'person-outline': <FiUser size={20} />,
      'bag-outline': <FiShoppingBag size={20} />,
      'card-outline': <FiCreditCard size={20} />,
      'return-up-back-outline': <FiRotateCcw size={20} />,
      'bug-outline': <FiAlertCircle size={20} />,
      'help-circle-outline': <FiHelpCircle size={20} />,
    };
    return iconMap[iconName] || <FiHelpCircle size={20} />;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));

    // Limpar erro do campo
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleCategorySelect = (categoryId: string) => {
    setFormData(prev => ({
      ...prev,
      category_id: categoryId,
    }));
  };

  const handleOrderSelect = (orderId: string) => {
    setSelectedOrderId(orderId);
    setFormData(prev => ({
      ...prev,
      order_id: orderId || '',
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.category_id) {
      newErrors.category_id = 'Categoria é obrigatória';
    }

    if (!formData.subject.trim()) {
      newErrors.subject = 'Assunto é obrigatório';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Descrição é obrigatória';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await createTicket.mutateAsync({
        category_id: formData.category_id,
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        order_id: formData.order_id || undefined,
        priority: formData.priority,
      });

      alert('Ticket criado com sucesso! Você receberá uma resposta por email.');
      navigate('/user/support');
    } catch (error: any) {
      console.error('Erro ao criar ticket:', error);
      alert('Erro ao criar ticket. Tente novamente.');
    }
  };

  // Formatar número do pedido
  const formatOrderNumber = (orderNumber: string | null, orderId: string) => {
    if (orderNumber) {
      return orderNumber.length > 8 ? orderNumber.substring(0, 8) : orderNumber;
    }
    return orderId.substring(0, 8).toUpperCase();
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

  const userName = profile?.first_name && profile?.last_name
    ? `${profile.first_name} ${profile.last_name}`
    : profile?.username || 'Usuário';
  const userEmail = profile?.email || user?.email || '';

  return (
    <div className="user-new-ticket">
      {/* Header */}
      <div className="ticket-header">
        <button 
          className="btn-close"
          onClick={() => navigate('/user/support')}
        >
          <FiX size={24} />
        </button>
        <h1 className="ticket-title">Novo Ticket</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="new-ticket-form">
        {/* User Data Section */}
        <div className="form-section">
          <p className="section-hint">Seus dados (preenchidos automaticamente)</p>
          <div className="user-data-display">
            <div className="user-data-item">
              <span className="data-label">Nome:</span>
              <span className="data-value">{userName}</span>
            </div>
            <div className="user-data-item">
              <span className="data-label">Email:</span>
              <span className="data-value">{userEmail}</span>
            </div>
          </div>
        </div>

        {/* Category Section */}
        <div className="form-section">
          <label className="form-label">
            Categoria <span className="required">*</span>
          </label>
          <div className="category-buttons">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`category-button ${formData.category_id === category.id ? 'selected' : ''}`}
                onClick={() => handleCategorySelect(category.id)}
                style={{
                  borderColor: formData.category_id === category.id ? category.color : '#e2e8f0',
                  backgroundColor: formData.category_id === category.id ? `${category.color}10` : '#ffffff',
                }}
              >
                <span className="category-icon" style={{ color: category.color }}>
                  {getCategoryIcon(category.icon || 'help-circle-outline')}
                </span>
                <span className="category-name">{category.name}</span>
              </button>
            ))}
          </div>
          {errors.category_id && <span className="error-message">{errors.category_id}</span>}
        </div>

        {/* Related Order Section */}
        {orders.length > 0 && (
          <div className="form-section">
            <label className="form-label">
              Pedido relacionado <span className="optional">(opcional)</span>
            </label>
            <div className="orders-scroll">
              {orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className={`order-card-select ${selectedOrderId === order.id ? 'selected' : ''}`}
                  onClick={() => handleOrderSelect(order.id)}
                >
                  <div className="order-card-info">
                    <span className="order-id">#{formatOrderNumber(order.order_number, order.id)}</span>
                    <span className="order-date">{formatDate(order.created_at)}</span>
                    <span className="order-total">{formatCurrency(order.total_amount)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Subject Field */}
        <div className="form-section">
          <label htmlFor="subject" className="form-label">
            Assunto <span className="required">*</span>
          </label>
          <input
            type="text"
            id="subject"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            placeholder="Descreva brevemente o problema"
            className={`form-input ${errors.subject ? 'error' : ''}`}
          />
          {errors.subject && <span className="error-message">{errors.subject}</span>}
        </div>

        {/* Description Field */}
        <div className="form-section">
          <label htmlFor="description" className="form-label">
            Descrição <span className="required">*</span>
          </label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Descreva detalhadamente o problema"
            rows={6}
            className={`form-textarea ${errors.description ? 'error' : ''}`}
          />
          {errors.description && <span className="error-message">{errors.description}</span>}
        </div>

        {/* Priority Field */}
        <div className="form-section">
          <label htmlFor="priority" className="form-label">
            Prioridade
          </label>
          <select
            id="priority"
            name="priority"
            value={formData.priority}
            onChange={handleChange}
            className="form-select"
          >
            <option value="low">Baixa</option>
            <option value="medium">Média</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>

        {/* Email Response Info */}
        <div className="form-section">
          <div className="email-info-card">
            <div className="email-info-header">
              <input
                type="checkbox"
                id="email_response"
                checked={true}
                readOnly
                className="email-checkbox"
              />
              <label htmlFor="email_response" className="email-label">
                Resposta por Email
              </label>
            </div>
            <p className="email-hint">
              Você receberá a resposta do nosso suporte no email cadastrado: <strong>{userEmail}</strong>
            </p>
          </div>
        </div>

        {/* Submit Button */}
        <div className="form-actions">
          <button
            type="submit"
            className="btn-submit"
            disabled={createTicket.isPending}
          >
            <FiSend size={18} />
            {createTicket.isPending ? 'Enviando...' : 'Enviar Ticket'}
          </button>
        </div>
      </form>
    </div>
  );
};

