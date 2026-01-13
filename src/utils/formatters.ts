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