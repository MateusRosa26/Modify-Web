import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { FiSend } from 'react-icons/fi';
import { AlertModal } from '@components/common/AlertModal';
import type { AlertType } from '@components/common/AlertModal';
import s from './AdminNotificationsPage.module.css';

interface SellerOption {
  id: string;
  user_id: string;
  brand_name: string;
}

interface SentNotification {
  id: string;
  title: string;
  body: string | null;
  type: string;
  created_at: string;
  user_id: string;
}

function useApprovedSellers() {
  return useQuery({
    queryKey: ['admin', 'approved-sellers'],
    queryFn: async (): Promise<SellerOption[]> => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, user_id, brand_name')
        .eq('approval_status', 'approved')
        .order('brand_name', { ascending: true });
      if (error) throw error;
      return (data ?? []) as SellerOption[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

function useAdminNotificationHistory() {
  return useQuery({
    queryKey: ['admin', 'notification-history'],
    queryFn: async (): Promise<SentNotification[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, body, type, created_at, user_id')
        .in('type', ['admin_product_edit', 'admin_message'])
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as SentNotification[];
    },
    staleTime: 30 * 1000,
  });
}

export const AdminNotificationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: sellers = [] } = useApprovedSellers();
  const { data: history = [], isLoading: loadingHistory } = useAdminNotificationHistory();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [recipient, setRecipient] = useState<'all' | string>('all');
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    type: AlertType;
    title: string;
    message: string;
  }>({ isOpen: false, type: 'info', title: '', message: '' });

  const sendMutation = useMutation({
    mutationFn: async () => {
      const targetSellers =
        recipient === 'all'
          ? sellers
          : sellers.filter((sel) => sel.id === recipient);

      if (targetSellers.length === 0) throw new Error('Nenhum vendedor encontrado');

      const notifications = targetSellers.map((sel) => ({
        user_id: sel.user_id,
        type: 'admin_message' as const,
        title: title.trim(),
        body: body.trim() || null,
        action_url: null,
        metadata: { brand_name: sel.brand_name },
      }));

      const { error } = await supabase.from('notifications').insert(notifications);
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle('');
      setBody('');
      setRecipient('all');
      queryClient.invalidateQueries({ queryKey: ['admin', 'notification-history'] });
      setAlertModal({
        isOpen: true,
        type: 'success',
        title: 'Notificação enviada',
        message:
          recipient === 'all'
            ? `Notificação enviada para ${sellers.length} lojas.`
            : 'Notificação enviada para a loja selecionada.',
      });
    },
    onError: (err: Error) => {
      setAlertModal({
        isOpen: true,
        type: 'error',
        title: 'Erro ao enviar',
        message: err.message || 'Erro ao enviar notificação. Tente novamente.',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!body.trim()) return;

    const recipientLabel =
      recipient === 'all'
        ? `todas as ${sellers.length} lojas`
        : sellers.find((sel) => sel.id === recipient)?.brand_name ?? 'loja selecionada';

    if (!confirm(`Enviar notificação para ${recipientLabel}?`)) return;

    sendMutation.mutate();
  };

  const sellerByUserId = new Map(sellers.map((sel) => [sel.user_id, sel.brand_name]));

  return (
    <div className={s.page}>
      <h1 className={s.heading}>Notificações</h1>

      <form className={s.form} onSubmit={handleSubmit}>
        <h2 className={s['form-title']}>Enviar notificação</h2>

        <label className={s.label}>
          Destinatário
          <select
            className={s.select}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          >
            <option value="all">Todas as lojas ({sellers.length})</option>
            {sellers.map((sel) => (
              <option key={sel.id} value={sel.id}>
                {sel.brand_name}
              </option>
            ))}
          </select>
        </label>

        <label className={s.label}>
          Título
          <input
            className={s.input}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Campanha de inverno começa amanhã"
            maxLength={200}
            required
          />
        </label>

        <label className={s.label}>
          Mensagem
          <textarea
            className={s.textarea}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ex: Prepare seus produtos para a campanha. Produtos com desconto terão destaque na vitrine."
            maxLength={1000}
            rows={4}
            required
          />
        </label>

        <button
          type="submit"
          className={s['submit-btn']}
          disabled={sendMutation.isPending || !title.trim() || !body.trim()}
        >
          <FiSend size={16} />
          {sendMutation.isPending ? 'Enviando...' : 'Enviar Notificação'}
        </button>
      </form>

      <section className={s.history}>
        <h2 className={s['history-title']}>Histórico de envios</h2>

        {loadingHistory ? (
          <p className={s['history-loading']}>Carregando...</p>
        ) : history.length === 0 ? (
          <p className={s['history-empty']}>Nenhuma notificação enviada ainda.</p>
        ) : (
          <table className={s.table}>
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Título</th>
                <th>Destinatário</th>
              </tr>
            </thead>
            <tbody>
              {history.map((notif) => (
                <tr key={notif.id}>
                  <td className={s['table-date']}>
                    {new Date(notif.created_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td>
                    <span
                      className={`${s.badge} ${
                        notif.type === 'admin_message'
                          ? s['badge--message']
                          : s['badge--edit']
                      }`}
                    >
                      {notif.type === 'admin_message' ? 'Mensagem' : 'Edição'}
                    </span>
                  </td>
                  <td className={s['table-title']}>{notif.title}</td>
                  <td>{sellerByUserId.get(notif.user_id) ?? 'Vendedor'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <AlertModal
        isOpen={alertModal.isOpen}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
