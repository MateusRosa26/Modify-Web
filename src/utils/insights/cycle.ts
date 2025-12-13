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
 * Calcula a data da última segunda-feira às 7h BRT
 * Exportada para uso externo (ex: validação de cache)
 * 
 * IMPORTANTE: Retorna timestamp que representa 7h BRT da última segunda-feira
 * Usa timezone BRT para calcular corretamente o dia da semana
 */
export function getLastMonday(date: Date): Date {
  // Obter data atual em BRT para calcular corretamente o dia da semana
  const brtFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long'
  });
  
  const brtParts = brtFormatter.formatToParts(date);
  const brtYear = parseInt(brtParts.find(p => p.type === 'year')?.value || '0', 10);
  const brtMonth = parseInt(brtParts.find(p => p.type === 'month')?.value || '0', 10) - 1; // Month é 0-indexed
  const brtDay = parseInt(brtParts.find(p => p.type === 'day')?.value || '0', 10);
  const brtWeekday = brtParts.find(p => p.type === 'weekday')?.value || '';
  
  // Calcular dia da semana em BRT
  // Criar uma data temporária para calcular o dia da semana
  const tempDate = new Date(brtYear, brtMonth, brtDay);
  const dayOfWeek = tempDate.getDay(); // 0 = Domingo, 1 = Segunda, etc.
  
  // Calcular diferença para última segunda-feira
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  
  // Calcular data da última segunda-feira
  tempDate.setDate(tempDate.getDate() + diff);
  
  // Criar timestamp para 7h BRT da última segunda-feira
  // Como estamos comparando com timestamps ISO (UTC), precisamos converter
  // BRT é UTC-3, então 7h BRT ≈ 10h UTC (usar 10h como aproximação conservadora)
  const lastMonday = new Date(Date.UTC(
    tempDate.getFullYear(),
    tempDate.getMonth(),
    tempDate.getDate(),
    10, // 7h BRT ≈ 10h UTC (offset -3h)
    0,
    0,
    0
  ));
  
  return lastMonday;
}
