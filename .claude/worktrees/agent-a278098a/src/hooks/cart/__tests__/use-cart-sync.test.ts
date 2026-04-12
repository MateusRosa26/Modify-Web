import { describe, it, expect } from 'vitest';
import { mergeCartItems } from '../use-cart-sync';
import type { CartItem } from '@contexts/CartContext';

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 'prod1-Preto-M',
  productId: 'prod1',
  name: 'Camiseta Básica',
  price: 79.90,
  image: '/img.jpg',
  color: { name: 'Preto', hex: '#000000' },
  size: 'M',
  quantity: 1,
  sellerName: 'Loja X',
  sellerId: 'seller1',
  ...overrides,
});

describe('mergeCartItems', () => {
  it('returns localStorage items when server is empty', () => {
    const local = [makeItem()];
    const server: CartItem[] = [];
    const result = mergeCartItems(local, server);
    expect(result).toEqual(local);
  });

  it('returns server items when localStorage is empty', () => {
    const local: CartItem[] = [];
    const server = [makeItem()];
    const result = mergeCartItems(local, server);
    expect(result).toEqual(server);
  });

  it('localStorage prevails for duplicate items (all fields)', () => {
    const local = [makeItem({ price: 89.90, quantity: 3 })];
    const server = [makeItem({ price: 79.90, quantity: 1 })];
    const result = mergeCartItems(local, server);
    expect(result).toHaveLength(1);
    expect(result[0].price).toBe(89.90);
    expect(result[0].quantity).toBe(3);
  });

  it('merges unique items from both sources', () => {
    const local = [makeItem({ id: 'prod1-Preto-M', productId: 'prod1' })];
    const server = [makeItem({ id: 'prod2-Azul-G', productId: 'prod2', name: 'Calça' })];
    const result = mergeCartItems(local, server);
    expect(result).toHaveLength(2);
  });

  it('returns empty array when both are empty', () => {
    const result = mergeCartItems([], []);
    expect(result).toEqual([]);
  });
});
