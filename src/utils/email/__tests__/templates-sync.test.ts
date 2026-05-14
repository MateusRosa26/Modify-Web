/**
 * Garante que os 22 templates compartilhados em supabase/functions/_shared/email/templates/
 * estão em paridade com src/utils/email/templates/ (fonte da verdade).
 *
 * Se este teste falhar:
 *   1. Edite os templates SOMENTE em src/utils/email/templates/
 *   2. Rode: node scripts/sync-email-templates.mjs
 *   3. Commite os arquivos sincronizados em supabase/functions/_shared/email/templates/
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { transformSrcToShared } from '../../../../scripts/sync-email-templates.mjs';

const ROOT = join(__dirname, '../../../..');
const SRC = join(ROOT, 'src/utils/email/templates');
const DST = join(ROOT, 'supabase/functions/_shared/email/templates');

const TEMPLATES = [
  'buyer-abandoned-cart.ts',
  'buyer-order-confirmation.ts',
  'buyer-order-delivered.ts',
  'buyer-order-shipped.ts',
  'buyer-order-update-cancellation.ts',
  'buyer-pix-expired.ts',
  'buyer-pix-pending.ts',
  'buyer-reengagement.ts',
  'buyer-review-reminder.ts',
  'buyer-segment-coupon.ts',
  'buyer-ticket-resolved.ts',
  'seller-activation-nudge.ts',
  'seller-new-sale.ts',
  'seller-order-cancellation.ts',
  'seller-order-delivered.ts',
  'seller-post-reminder-urgent.ts',
  'seller-post-reminder.ts',
  'seller-reengagement.ts',
  'seller-shipment-confirmed.ts',
  'seller-shipping-label-reminder.ts',
  'seller-ticket-resolved.ts',
  'seller-welcome.ts',
];

describe('email templates sync (src/utils ↔ supabase/_shared)', () => {
  it.each(TEMPLATES)('%s está sincronizado', (name) => {
    const srcPath = join(SRC, name);
    const dstPath = join(DST, name);

    expect(existsSync(srcPath), `Fonte ausente: ${srcPath}`).toBe(true);
    expect(existsSync(dstPath), `Destino ausente: ${dstPath}`).toBe(true);

    const expected = transformSrcToShared(readFileSync(srcPath, 'utf8'));
    const actual = readFileSync(dstPath, 'utf8');

    expect(
      actual,
      `Drift em ${name}. Rode: node scripts/sync-email-templates.mjs`,
    ).toBe(expected);
  });
});
