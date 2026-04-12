import React, { useState, useRef, useEffect } from 'react';
import { FiBell } from 'react-icons/fi';
import { useNotifications } from '@hooks/notifications/use-notifications';
import { NotificationItem } from './NotificationItem';
import s from './NotificationBell.module.css';

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, archive } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  const handleMarkRead = (id: string) => {
    markAsRead([id]);
  };

  return (
    <div className={s['bell-wrapper']} ref={wrapperRef}>
      <button
        type="button"
        className={s['bell-btn']}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Avisos"
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        <FiBell size={20} />
        <span className={s['bell-label']}>Avisos</span>
        {unreadCount > 0 && (
          <span className={s.badge}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className={s.dropdown} role="menu">
          <div className={s['dropdown-header']}>
            <h3 className={s['dropdown-title']}>Notificações</h3>
            <button
              type="button"
              className={s['mark-all-btn']}
              onClick={() => markAllAsRead()}
              disabled={unreadCount === 0}
            >
              Marcar todas como lidas
            </button>
          </div>

          <div className={s['dropdown-list']}>
            {notifications.length === 0 ? (
              <div className={s['dropdown-empty']}>
                <FiBell size={28} className={s['dropdown-empty-icon']} />
                <span className={s['dropdown-empty-text']}>Nenhuma notificação</span>
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onMarkRead={handleMarkRead}
                  onArchive={archive}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
