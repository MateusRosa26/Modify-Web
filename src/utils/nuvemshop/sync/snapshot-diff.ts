export interface OrderItemSnapshot {
  variant_id: number;
  quantity: number;
  refunded_quantity: number;
}

export interface ItemDiff {
  variant_id: number;
  refunded_delta: number;
}

export function diffOrderItems(
  before: OrderItemSnapshot[],
  after: OrderItemSnapshot[],
): ItemDiff[] {
  const beforeMap = new Map(before.map((i) => [i.variant_id, i]));
  const diffs: ItemDiff[] = [];
  for (const a of after) {
    const b = beforeMap.get(a.variant_id);
    if (!b) {
      diffs.push({ variant_id: a.variant_id, refunded_delta: a.refunded_quantity });
      continue;
    }
    if (a.refunded_quantity !== b.refunded_quantity) {
      diffs.push({
        variant_id: a.variant_id,
        refunded_delta: a.refunded_quantity - b.refunded_quantity,
      });
    }
  }
  return diffs;
}
