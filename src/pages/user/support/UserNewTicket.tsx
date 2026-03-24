import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateSupportTicket } from '@hooks/support/use-support-tickets';
import { useUserSupportCategories } from '@hooks/support/use-support-tickets';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useProfile } from '@hooks/profile/use-profile';
import { formatCurrency } from '@utils/formatters';
import { FiShoppingBag, FiUser, FiCreditCard, FiRotateCcw, FiAlertCircle, FiHelpCircle, FiArrowLeft } from 'react-icons/fi';
import s from './UserNewTicket.module.css';

export const UserNewTicket: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthSupabase();
  const { profile } = useProfile();
  const { data: categories = [] } = useUserSupportCategories();
  const { orders } = useUserOrders();
  const createTicket = useCreateSupportTicket();

  // Obter parâmetros da URL
  const orderIdFromUrl = searchParams.get('orderId');
  const productIdFromUrl = searchParams.get('productId');

  const [formData, setFormData] = useState({
    category_id: '',
    subject: '',
    description: '',
    order_id: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');

  // Formatar número do pedido
  const formatOrderNumber = (orderNumber: string | null, orderId: string) => {
    if (orderNumber) {
      return orderNumber.length > 8 ? orderNumber.substring(0, 8) : orderNumber;
    }
    return orderId.substring(0, 8).toUpperCase();
  };

  // Pré-preencher formulário quando há parâmetros na URL
  useEffect(() => {
    if (orderIdFromUrl) {
      // Verificar se o pedido existe
      const order = orders.find(o => o.id === orderIdFromUrl);
      if (order) {
        setSelectedOrderId(order.id);
        setFormData(prev => ({
          ...prev,
          order_id: order.id,
        }));

        // Se há productId, buscar informações do produto para pré-preencher o assunto e descrição
        if (productIdFromUrl) {
          const orderItem = order.items?.find(item => item.product_id === productIdFromUrl);
          if (orderItem && orderItem.product) {
            const productName = orderItem.product.name;
            const orderNumber = formatOrderNumber(order.order_number, order.id);
            
            // Pré-preencher assunto
            setFormData(prev => ({
              ...prev,
              subject: `Dúvida sobre o produto: ${productName}`,
              description: `Olá, preciso de ajuda com o produto "${productName}" do pedido #${orderNumber}.\n\nPor favor, descreva aqui sua dúvida ou problema:`,
            }));
          }
        } else {
          // Se não há productId, apenas pré-preencher com informações do pedido
          const orderNumber = formatOrderNumber(order.order_number, order.id);
          setFormData(prev => ({
            ...prev,
            subject: `Dúvida sobre o pedido #${orderNumber}`,
            description: `Olá, preciso de ajuda com o pedido #${orderNumber}.\n\nPor favor, descreva aqui sua dúvida ou problema:`,
          }));
        }
      }
    }
  }, [orderIdFromUrl, productIdFromUrl, orders]);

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
    // Se o pedido já está selecionado, deseleciona
    if (selectedOrderId === orderId) {
      setSelectedOrderId('');
      setFormData(prev => ({
        ...prev,
        order_id: '',
      }));
    } else {
      // Caso contrário, seleciona o novo pedido
      setSelectedOrderId(orderId);
      setFormData(prev => ({
        ...prev,
        order_id: orderId,
      }));
    }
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
      });

      alert('Ticket criado com sucesso! Você receberá uma resposta por email.');
      navigate('/user/support');
    } catch (error: any) {
      console.error('Erro ao criar ticket:', error);
      alert('Erro ao criar ticket. Tente novamente.');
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

  const userName = profile?.first_name && profile?.last_name
    ? `${profile.first_name} ${profile.last_name}`
    : profile?.username || 'Usuário';
  const userEmail = profile?.email || user?.email || '';

  // Verificar se veio da página de pedidos (tem orderId ou productId na URL)
  const cameFromOrders = !!(orderIdFromUrl || productIdFromUrl);

  return (
    <div className={s['user-new-ticket']}>
      {cameFromOrders && (
        <button
          className={s['btn-back-to-orders']}
          onClick={() => navigate('/user/orders')}
        >
          <FiArrowLeft size={18} />
          Voltar para Pedidos
        </button>
      )}
      <h1>Novo Ticket</h1>

      {/* Form */}
      <form onSubmit={handleSubmit} className={s['new-ticket-form']}>
        <h2>Criar Novo Ticket</h2>

        {/* User Data Section */}
        <div className={s['form-group']}>
          <label>Seus dados (preenchidos automaticamente)</label>
          <div className={s['user-data-display']}>
            <div className={s['user-data-item']}>
              <span className={s['data-label']}>Nome:</span>
              <span className={s['data-value']}>{userName}</span>
            </div>
            <div className={s['user-data-item']}>
              <span className={s['data-label']}>Email:</span>
              <span className={s['data-value']}>{userEmail}</span>
            </div>
          </div>
        </div>

        {/* Category Section */}
        <div className={s['form-group']}>
          <label>
            Categoria <span className={s.required}>*</span>
          </label>
          <div className={s['category-buttons']}>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`${s['category-button']} ${formData.category_id === category.id ? s.selected : ''}`}
                onClick={() => handleCategorySelect(category.id)}
                style={{
                  borderColor: formData.category_id === category.id ? category.color : '#e2e8f0',
                  backgroundColor: formData.category_id === category.id ? `${category.color}10` : '#ffffff',
                }}
              >
                <span className={s['category-icon']} style={{ color: category.color }}>
                  {getCategoryIcon(category.icon || 'help-circle-outline')}
                </span>
                <span className={s['category-name']}>{category.name}</span>
              </button>
            ))}
          </div>
          {errors.category_id && <span className={s['error-message']}>{errors.category_id}</span>}
        </div>

        {/* Related Order Section */}
        {orders.length > 0 && (
          <div className={s['form-group']}>
            <label>
              Pedido relacionado <span className={s.optional}>(opcional)</span>
            </label>
            <div className={s['orders-scroll']}>
              {orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className={`${s['order-card-select']} ${selectedOrderId === order.id ? s.selected : ''}`}
                  onClick={() => handleOrderSelect(order.id)}
                >
                  <div className={s['order-card-info']}>
                    <span className={s['order-id']}>#{formatOrderNumber(order.order_number, order.id)}</span>
                    <span className={s['order-date']}>{formatDate(order.created_at)}</span>
                    <span className={s['order-total']}>{formatCurrency(order.total_amount)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Subject Field */}
        <div className={s['form-group']}>
          <label htmlFor="subject">
            Assunto <span className={s.required}>*</span>
          </label>
          <input
            type="text"
            id="subject"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            placeholder="Descreva brevemente o problema"
            className={errors.subject ? s.error : ''}
            required
          />
          {errors.subject && <span className={s['error-message']}>{errors.subject}</span>}
        </div>

        {/* Description Field */}
        <div className={s['form-group']}>
          <label htmlFor="description">
            Descrição <span className={s.required}>*</span>
          </label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Descreva detalhadamente o problema"
            rows={6}
            className={errors.description ? s.error : ''}
            required
          />
          {errors.description && <span className={s['error-message']}>{errors.description}</span>}
        </div>

        {/* Form Actions */}
        <div className={s['form-actions']}>
          <button
            type="button"
            className={s['btn-cancel']}
            onClick={() => navigate('/user/support')}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={s['btn-submit']}
            disabled={createTicket.isPending}
          >
            {createTicket.isPending ? 'Enviando...' : 'Enviar Ticket'}
          </button>
        </div>

        {/* Email Response Info */}
        <div className={s['email-info']}>
          <p>📧 <strong>Resposta por Email</strong></p>
          <p>Você receberá a resposta do nosso suporte no email cadastrado: {userEmail}</p>
        </div>
      </form>
    </div>
  );
};

