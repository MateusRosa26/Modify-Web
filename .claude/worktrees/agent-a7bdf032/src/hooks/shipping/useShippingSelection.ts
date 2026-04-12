// src/hooks/shipping/useShippingSelection.ts
import { useState, useCallback } from 'react';

const STORAGE_KEY = 'modify:shipping-selection';
const EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

export function computeCartHash(items: Array<{ id: string; quantity: number }>): string {
  const key = items
    .map(i => `${i.id}:${i.quantity}`)
    .sort()
    .join('|');
  try {
    return btoa(key).slice(0, 16);
  } catch {
    return String(key.length) + '-' + String(key.split('|').length);
  }
}

export interface ShippingSelectionEntry {
  sellerId: string;
  source: 'product' | 'cart';
  shippingType?: 'cheapest' | 'fastest';
  shippingId: string;
  cost: number;
  name: string;
  company: string;
  estimatedDays: number;
  cep: string;
  savedAt: number;
  cartHash: string; // hash of seller's cart items at selection time
}

export function readStorage(): ShippingSelectionEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ShippingSelectionEntry[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(e => now - e.savedAt < EXPIRY_MS);
  } catch {
    return [];
  }
}

function writeStorage(entries: ShippingSelectionEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch { /* localStorage full — ignore */ }
}

export function useShippingSelection() {
  const [selections, setSelections] = useState<ShippingSelectionEntry[]>(() => readStorage());

  const getSelection = useCallback((
    sellerId: string,
    currentSellerItems?: Array<{ id: string; quantity: number }>
  ): ShippingSelectionEntry | null => {
    const now = Date.now();
    const entry = selections.find(e => e.sellerId === sellerId);
    if (!entry) return null;
    if (now - entry.savedAt >= EXPIRY_MS) return null;
    if (currentSellerItems && entry.cartHash !== computeCartHash(currentSellerItems)) return null;
    return entry;
  }, [selections]);

  const selectShipping = useCallback((
    entry: Omit<ShippingSelectionEntry, 'savedAt'>,
  ) => {
    if (!entry.sellerId) return; // guard: no seller

    setSelections(prev => {
      const now = Date.now();
      const filtered = prev.filter(e => now - e.savedAt < EXPIRY_MS);

      // If source=product and cart selection exists for same seller, ignore
      const existing = filtered.find(e => e.sellerId === entry.sellerId);
      if (entry.source === 'product' && existing?.source === 'cart') return filtered;

      // Replace any existing entry for this seller
      const next = filtered.filter(e => e.sellerId !== entry.sellerId);
      next.push({ ...entry, savedAt: now });
      writeStorage(next);
      return next;
    });
  }, []);

  const clearSelection = useCallback((sellerId: string) => {
    setSelections(prev => {
      const next = prev.filter(e => e.sellerId !== sellerId);
      writeStorage(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    writeStorage([]);
    setSelections([]);
  }, []);

  const clearOnLogout = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
    setSelections([]);
  }, []);

  return { selections, getSelection, selectShipping, clearSelection, clearAll, clearOnLogout };
}
