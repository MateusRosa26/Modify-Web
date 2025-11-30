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