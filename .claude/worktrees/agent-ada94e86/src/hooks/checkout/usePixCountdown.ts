// src/hooks/checkout/usePixCountdown.ts
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';

interface UsePixCountdownParams {
  expiresAt: string | null;
  orderId: string;
  enabled: boolean;
}

interface UsePixCountdownReturn {
  display: string;
  expired: boolean;
  secondsLeft: number;
  isPaid: boolean;
}

export function usePixCountdown({ expiresAt, orderId, enabled }: UsePixCountdownParams): UsePixCountdownReturn {
  const [display, setDisplay] = useState('--:--');
  const [expired, setExpired] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isPaid, setIsPaid] = useState(false);

  // Countdown ticker
  useEffect(() => {
    if (!enabled || !expiresAt || isPaid) return;
    const tick = () => {
      const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      if (diff <= 0) { setDisplay('Expirado'); setExpired(true); setSecondsLeft(0); return; }
      const minutes = Math.floor(diff / 60);
      const seconds = diff % 60;
      setDisplay(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`);
      setExpired(false);
      setSecondsLeft(diff);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, enabled, isPaid]);

  // Poll for payment confirmation every 5 seconds
  const pollPayment = useCallback(async () => {
    if (!orderId || isPaid) return;
    try {
      const { data } = await supabase.from('orders').select('payment_status').eq('id', orderId).maybeSingle();
      if (data?.payment_status === 'PAID') setIsPaid(true);
    } catch { /* ignore */ }
  }, [orderId, isPaid]);

  useEffect(() => {
    if (!enabled || isPaid || expired) return;
    const interval = setInterval(pollPayment, 5000);
    return () => clearInterval(interval);
  }, [enabled, isPaid, expired, pollPayment]);

  return { display, expired, secondsLeft, isPaid };
}
