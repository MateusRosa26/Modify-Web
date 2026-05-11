export interface InventoryRow {
  id: string;
  size_name: string | null;
  color_name: string | null;
}

export type NSValue = string | Record<string, string> | null | undefined;

export interface NSVariant {
  id: number;
  values: NSValue[];
}

export function localizedNsValue(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    const obj = v as Record<string, string>;
    return obj.pt ?? obj['pt-BR'] ?? obj['pt_BR'] ?? obj.es ?? obj.en ?? Object.values(obj)[0] ?? null;
  }
  return String(v);
}

export function matchVariants(
  nsVariant: NSVariant,
  inventory: InventoryRow[],
  colorIndex: number,
  sizeIndex: number,
): InventoryRow | null {
  const nsColor = localizedNsValue(nsVariant.values[colorIndex]);
  const nsSize = localizedNsValue(nsVariant.values[sizeIndex]);

  if (nsColor === null && nsSize === null) return null;

  const exact = inventory.find(
    (r) => r.color_name === nsColor && r.size_name === nsSize,
  );
  if (exact) return exact;

  const ci = inventory.find(
    (r) =>
      r.color_name?.toLowerCase() === nsColor?.toLowerCase() &&
      r.size_name?.toLowerCase() === nsSize?.toLowerCase(),
  );
  if (ci) return ci;

  if (nsColor !== null) {
    const colorOnly = inventory.find(
      (r) => r.color_name?.toLowerCase() === nsColor.toLowerCase(),
    );
    if (colorOnly) return colorOnly;
  }

  return null;
}
