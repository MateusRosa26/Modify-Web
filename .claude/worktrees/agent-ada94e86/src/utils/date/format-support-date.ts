/**
 * Formata data para exibição em tickets de suporte
 * Formato: "dd/mm/aaaa às hh:mm"
 * 
 * @param dateString - Data em formato ISO string ou Date
 * @returns Data formatada em português brasileiro
 */
export function formatSupportDate(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Formata apenas a data (sem hora) para exibição
 * Formato: "dd/mm/aaaa"
 * 
 * @param dateString - Data em formato ISO string ou Date
 * @returns Data formatada em português brasileiro
 */
export function formatSupportDateOnly(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}
