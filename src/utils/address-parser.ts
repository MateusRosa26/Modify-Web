/**
 * Parser e helpers para endereços legados onde rua + número estão concatenados
 * em street_address (formato "Rua X, 123" ou "Rua X, 123, Apto 5").
 *
 * Usado:
 * - No load do form (separar campos para exibir)
 * - Na edge function me-shipping-purchase (montar payload para ME)
 *
 * NUNCA retorna string vazia em `number` quando há fallback possível —
 * o Melhor Envio imprime "NUMERO" como placeholder quando recebe vazio.
 */

export interface ParsedStreet {
  street: string;
  number: string;
}

function looksLikeNumber(part: string): boolean {
  return /\d/.test(part);
}

export function parseLegacyStreetAddress(
  raw: string | null | undefined
): ParsedStreet {
  if (!raw) return { street: '', number: '' };

  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return { street: '', number: '' };
  if (parts.length === 1) return { street: parts[0], number: '' };

  const secondPart = parts[1];
  if (!looksLikeNumber(secondPart)) {
    return { street: parts.join(', '), number: '' };
  }

  return { street: parts[0], number: secondPart };
}

interface AddressRowMinimal {
  number?: string | null;
  street_address?: string | null;
}

/** Retorna o melhor número possível para enviar ao Melhor Envio (nunca vazio). */
export function resolveAddressNumber(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim();
  if (direct) return direct;

  const parsed = parseLegacyStreetAddress(row.street_address);
  if (parsed.number) return parsed.number;

  return 'S/N';
}

/** Retorna o melhor street_address possível (sem o número, se este pôde ser extraído). */
export function resolveStreetAddress(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim();
  if (direct) return (row.street_address || '').trim();

  const parsed = parseLegacyStreetAddress(row.street_address);
  return parsed.street;
}
