/**
 * Formata um valor numérico como moeda brasileira (BRL)
 * Sempre mostra 2 casas decimais
 * 
 * @param value - Valor numérico para formatar
 * @returns String formatada como "R$ 0,00"
 */
export const formatCurrency = (value: number | undefined | null): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return 'R$ 0,00';
  }
  
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

/**
 * Formata um valor numérico como porcentagem
 * Sempre mostra 2 casas decimais
 * 
 * @param value - Valor numérico para formatar
 * @returns String formatada como "0,00%"
 */
export const formatPercentage = (value: number | undefined | null): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '0,00%';
  }
  
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value / 100);
};

/**
 * Formata um número com separador de milhar
 * 
 * @param value - Valor numérico para formatar
 * @returns String formatada como "2.248"
 */
export const formatNumber = (value: number | undefined | null): string => {
  if (value === undefined || value === null || isNaN(value)) {
    return '0';
  }
  
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

/**
 * Formata texto em title case (primeira letra de cada palavra maiúscula)
 * Mantém palavras curtas (e, a, o, de, da, etc.) em minúsculas no meio do texto
 * 
 * @param str - String para formatar
 * @returns String formatada em title case
 */
export const toTitleCase = (str: string | undefined | null): string => {
  if (!str) return '';
  
  // Palavras que devem permanecer em minúsculas (exceto se forem a primeira palavra)
  const lowercaseWords = ['e', 'a', 'o', 'de', 'da', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'para', 'com', 'por', 'sem'];
  
  return str
    .toLowerCase()
    .split(' ')
    .map((word, index) => {
      // Se for a primeira palavra, sempre capitaliza
      if (index === 0) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }
      // Se for uma palavra que deve ficar em minúsculas, mantém minúscula
      if (lowercaseWords.includes(word)) {
        return word;
      }
      // Caso contrário, capitaliza
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

/**
 * Formata data para exibição relativa (ex.: "há 2h", "ontem", "28 jan")
 * @param dateIso - Data em ISO string ou Date
 * @returns String formatada
 */
export const formatRelativeDate = (dateIso: string | Date | undefined | null): string => {
  if (!dateIso) return '—';
  const date = typeof dateIso === 'string' ? new Date(dateIso) : dateIso;
  if (isNaN(date.getTime())) return '—';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  if (diffHours < 24) return `há ${diffHours}h`;
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 7) return `há ${diffDays} dias`;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date);
};

/**
 * Remove tags HTML de uma string, retornando apenas o texto.
 */
export const stripHtml = (html: string | undefined | null): string => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').trim();
};