// src/components/checkout/CheckoutDeliveryDate.tsx

/**
 * Converts estimatedDays (from Melhor Envio delivery_time) into a human-readable
 * delivery date range in pt-BR: "Chega entre 1 e 4 de abril"
 */
export function formatDeliveryDate(estimatedDays: number | null | undefined): string {
  if (!estimatedDays || estimatedDays <= 0) return '';

  const maxDate = new Date(Date.now() + estimatedDays * 24 * 60 * 60 * 1000);
  const minDays = Math.max(1, estimatedDays - 2);
  const minDate = new Date(Date.now() + minDays * 24 * 60 * 60 * 1000);

  const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

  if (minDays === estimatedDays) {
    return `Chega em ${fmt(maxDate)}`;
  }

  // If same month, simplify: "entre 1 e 4 de abril"
  if (minDate.getMonth() === maxDate.getMonth()) {
    const minDay = minDate.getDate();
    return `Chega entre ${minDay} e ${fmt(maxDate)}`;
  }

  // Different months: "entre 28 de marco e 2 de abril"
  return `Chega entre ${fmt(minDate)} e ${fmt(maxDate)}`;
}

/**
 * Builds a one-line shipping summary for the collapsed accordion section.
 * Example: "PAC · Chega entre 1 e 4 de abril · R$ 18,90"
 */
export function formatShippingSummary(
  name: string | null,
  estimatedDays: number | null | undefined,
  cost: number,
): string {
  const parts: string[] = [];
  if (name) parts.push(name);

  const dateStr = formatDeliveryDate(estimatedDays);
  if (dateStr) parts.push(dateStr);

  if (cost === 0) {
    parts.push('Gratis');
  } else {
    parts.push(`R$ ${cost.toFixed(2).replace('.', ',')}`);
  }

  return parts.join(' · ');
}
