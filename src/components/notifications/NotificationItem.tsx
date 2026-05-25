import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiShoppingBag, FiTruck, FiPackage, FiMessageSquare,
  FiAlertTriangle, FiXCircle, FiStar, FiX, FiShield, FiMail,
} from 'react-icons/fi';
import type { Notification, NotificationType } from '@/types/notification';
import s from './NotificationItem.module.css';

interface Props {
  notification: Notification;
  onMarkRead: (id: string) => void;
  onArchive: (id: string) => void;
}

const ICON_MAP: Record<NotificationType, { icon: React.ReactNode; variant: string }> = {
  new_order:          { icon: <FiShoppingBag size={15} />, variant: 'order' },
  payment_confirmed:  { icon: <FiShoppingBag size={15} />, variant: 'order' },
  order_shipped:      { icon: <FiTruck size={15} />,       variant: 'shipping' },
  order_delivered:    { icon: <FiPackage size={15} />,      variant: 'order' },
  order_cancelled:    { icon: <FiXCircle size={15} />,      variant: 'cancel' },
  ticket_reply:       { icon: <FiMessageSquare size={15} />, variant: 'ticket' },
  ticket_resolved:    { icon: <FiMessageSquare size={15} />, variant: 'ticket' },
  shipping_reminder:  { icon: <FiAlertTriangle size={15} />, variant: 'warning' },
  review_reminder:    { icon: <FiStar size={15} />,         variant: 'order' },
  product_removed:    { icon: <FiXCircle size={15} />,      variant: 'cancel' },
  admin_product_edit: { icon: <FiShield size={15} />, variant: 'admin' },
  admin_message:      { icon: <FiMail size={15} />,   variant: 'admin' },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export const NotificationItem: React.FC<Props> = ({ notification, onMarkRead, onArchive }) => {
  const navigate = useNavigate();
  const { icon, variant } = ICON_MAP[notification.type] ?? ICON_MAP.new_order;

  const handleClick = () => {
    if (!notification.read) {
      onMarkRead(notification.id);
    }
    if (notification.action_url) {
      navigate(notification.action_url);
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    onArchive(notification.id);
  };

  return (
    <div
      className={`${s.item}${!notification.read ? ` ${s['item--unread']}` : ''}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
    >
      <div className={`${s['icon-wrapper']} ${s[`icon-wrapper--${variant}`]}`}>
        {icon}
      </div>
      <div className={s.content}>
        <p className={s.title}>{notification.title}</p>
        {notification.body && <p className={s.body}>{notification.body}</p>}
        <span className={s.time}>{timeAgo(notification.created_at)}</span>
      </div>
      {!notification.read && <span className={s['unread-dot']} />}
      <button
        type="button"
        className={s['dismiss-btn']}
        onClick={handleDismiss}
        aria-label="Remover notificação"
      >
        <FiX size={12} />
      </button>
    </div>
  );
};
