import React from 'react';
import s from './BotBadge.module.css';

interface BotBadgeProps {
  botSessions: number;
  humanSessions: number;
}

export const BotBadge: React.FC<BotBadgeProps> = ({ botSessions, humanSessions }) => {
  const total = botSessions + humanSessions;
  if (total === 0) return null;
  const pct = (100 * botSessions) / total;

  return (
    <div className={s['an-bot']} role="status">
      <span aria-hidden>🤖</span>
      <span>
        {pct.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 })}% das sessões foram identificadas como bots e filtradas (
        {botSessions.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')}).
      </span>
    </div>
  );
};
