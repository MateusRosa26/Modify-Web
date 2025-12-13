// Funções para gerenciar o ciclo semanal de insights (segunda-feira 7h BRT)

import { getLastGeneration } from './localStorage';

/**
 * Verifica se deve marcar insights como gerados nesta semana (segunda-feira 7h BRT)
 * 
 * IMPORTANTE: Esta função não controla SE deve gerar insights, mas sim QUANDO marcar
 * como "gerado nesta semana". Os insights são sempre gerados quando necessário.
 * 
 * O ciclo semanal significa que:
 * - Novos insights são marcados como "gerados" toda segunda às 7h BRT
 * - Durante a semana, os mesmos insights permanecem (a menos que sejam resolvidos)
 * - Na primeira vez, sempre marca como gerado (para não gerar novamente imediatamente)
 */
export function shouldGenerateNewInsights(): boolean {
  try {
    const now = new Date();
    
    // Converter para horário de Brasília (GMT-3)
    // Usar Intl.DateTimeFormat para timezone correto
    const brtFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'long',
      hour: 'numeric',
      hour12: false
    });
    
    const brtParts = brtFormatter.formatToParts(now);
    const brtHour = parseInt(brtParts.find(p => p.type === 'hour')?.value || '0', 10);
    const brtDay = brtParts.find(p => p.type === 'weekday')?.value || '';
    
    // Verificar se é segunda-feira
    const isMonday = brtDay.toLowerCase() === 'monday';
    
    // Verificar se é 7h BRT (com tolerância de 1 hora para evitar problemas de timing)
    const is7AM = brtHour >= 7 && brtHour < 8;
    
    // Verificar última geração
    const lastGeneration = getLastGeneration();
    if (!lastGeneration) {
      // Primeira vez - sempre marcar como gerado (para não gerar novamente imediatamente)
      // Mas só se for segunda 7h, senão marcar na próxima segunda 7h
      return isMonday && is7AM;
    }
    
    try {
      const lastGenDate = new Date(lastGeneration);
      const lastMonday = getLastMonday(now);
      
      // Se já marcou como gerado nesta segunda-feira, não marcar novamente
      // Se passou da última segunda-feira, pode marcar novamente (nova semana)
      return lastGenDate < lastMonday && isMonday && is7AM;
    } catch (error) {
      console.warn('Erro ao processar data de última geração:', error);
      // Se data inválida, marcar como gerado se for segunda 7h
      return isMonday && is7AM;
    }
    
  } catch (error) {
    console.error('Erro ao verificar ciclo semanal:', error);
    // Em caso de erro, não marcar (evitar loops)
    return false;
  }
}

/**
 * Calcula a data da última segunda-feira
 */
function getLastMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  // Segunda-feira = 1, Domingo = 0
  const diff = day === 0 ? -6 : 1 - day; // Ajustar para segunda-feira
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}
