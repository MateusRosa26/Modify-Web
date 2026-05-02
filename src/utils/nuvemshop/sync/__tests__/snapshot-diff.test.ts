import { describe, it, expect } from 'vitest';
import { diffOrderItems, type OrderItemSnapshot } from '../snapshot-diff';

describe('diffOrderItems', () => {
  it('returns empty when nothing changed', () => {
    const before: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    const after: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    expect(diffOrderItems(before, after)).toEqual([]);
  });

  it('detects partial refund', () => {
    const before: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    const after: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 1 }];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 1, refunded_delta: 1 },
    ]);
  });

  it('detects new item (initial sync, no prior snapshot row)', () => {
    const before: OrderItemSnapshot[] = [];
    const after: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 1, refunded_delta: 0 },
    ]);
  });

  it('detects multiple deltas across items', () => {
    const before: OrderItemSnapshot[] = [
      { variant_id: 1, quantity: 2, refunded_quantity: 0 },
      { variant_id: 2, quantity: 3, refunded_quantity: 1 },
    ];
    const after: OrderItemSnapshot[] = [
      { variant_id: 1, quantity: 2, refunded_quantity: 1 },
      { variant_id: 2, quantity: 3, refunded_quantity: 3 },
    ];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 1, refunded_delta: 1 },
      { variant_id: 2, refunded_delta: 2 },
    ]);
  });

  it('ignores items unchanged when others changed', () => {
    const before: OrderItemSnapshot[] = [
      { variant_id: 1, quantity: 2, refunded_quantity: 0 },
      { variant_id: 2, quantity: 3, refunded_quantity: 0 },
    ];
    const after: OrderItemSnapshot[] = [
      { variant_id: 1, quantity: 2, refunded_quantity: 0 },
      { variant_id: 2, quantity: 3, refunded_quantity: 1 },
    ];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 2, refunded_delta: 1 },
    ]);
  });
});
