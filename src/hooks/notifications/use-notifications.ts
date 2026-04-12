import { useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@hooks/auth';
import type { Notification } from '@/types/notification';

const NOTIFICATIONS_KEY = ['notifications'] as const;
const NOTIFICATIONS_LIMIT = 30;

/** Busca notificações ativas (não-arquivadas, não-expiradas) */
async function fetchNotifications(userId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .is('archived_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(NOTIFICATIONS_LIMIT);

  if (error) throw error;
  return (data ?? []) as Notification[];
}

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  // --- Query principal ---
  const query = useQuery({
    queryKey: [...NOTIFICATIONS_KEY, userId],
    queryFn: () => fetchNotifications(userId!),
    enabled: !!userId,
    staleTime: 2 * 60 * 1000, // 2 min — Realtime faz o refresh
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  // --- Supabase Realtime: invalidar cache ao receber INSERT ---
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  // --- Derivados ---
  const notifications = query.data ?? [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Mutations ---
  const markReadMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.rpc('mark_notifications_read', {
        notification_ids: ids,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_all_notifications_read');
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('archive_notification', {
        notification_id: id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_KEY, userId] });
    },
  });

  const markAsRead = useCallback(
    (ids: string[]) => markReadMutation.mutate(ids),
    [markReadMutation]
  );
  const markAllAsRead = useCallback(
    () => markAllReadMutation.mutate(),
    [markAllReadMutation]
  );
  const archive = useCallback(
    (id: string) => archiveMutation.mutate(id),
    [archiveMutation]
  );

  return {
    notifications,
    unreadCount,
    isLoading: query.isLoading,
    markAsRead,
    markAllAsRead,
    archive,
  };
}
