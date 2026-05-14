#!/usr/bin/env node
/**
 * Sincroniza os templates de email da fonte canônica (src/utils/email/templates/)
 * para o diretório das Edge Functions (supabase/functions/_shared/email/templates/).
 *
 * Transformações:
 *  - CRLF → LF
 *  - imports `@utils/email/*` → relativos `../*.ts` (compat Deno)
 *
 * Uso:
 *   node scripts/sync-email-templates.mjs           # aplica sync
 *   node scripts/sync-email-templates.mjs --check   # falha (exit 1) se houver drift
 *
 * IMPORTANTE: src/utils/email/templates/ é fonte da verdade. Editar lá, depois rodar
 * este script. Não editar diretamente em supabase/functions/_shared/email/templates/.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src/utils/email/templates');
const DST = join(ROOT, 'supabase/functions/_shared/email/templates');

// Templates que existem em ambos os lados (consumidos por Edge Functions).
// Os demais em src/utils/email/templates (verification, welcome, etc.) são frontend-only.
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

export function transformSrcToShared(srcContent) {
  return srcContent
    .replace(/\r\n/g, '\n')
    .replace(/from '@utils\/email\/escape-html'/g, "from '../escape-html.ts'")
    .replace(/from '@utils\/email\/layout'/g, "from '../layout.ts'");
}

function run() {
  const isCheck = process.argv.includes('--check');
  const drifted = [];
  const synced = [];

  for (const name of TEMPLATES) {
    const srcPath = join(SRC, name);
    const dstPath = join(DST, name);

    if (!existsSync(srcPath)) {
      console.error(`[sync-email-templates] missing source: ${srcPath}`);
      process.exit(2);
    }

    const expected = transformSrcToShared(readFileSync(srcPath, 'utf8'));
    const actual = existsSync(dstPath) ? readFileSync(dstPath, 'utf8') : null;

    if (actual !== expected) {
      drifted.push(name);
      if (!isCheck) {
        writeFileSync(dstPath, expected, 'utf8');
        synced.push(name);
      }
    }
  }

  if (isCheck) {
    if (drifted.length > 0) {
      console.error('[sync-email-templates] DRIFT detected in:');
      drifted.forEach((n) => console.error(`  - ${n}`));
      console.error('\nRun `node scripts/sync-email-templates.mjs` to fix.');
      process.exit(1);
    }
    console.log(`[sync-email-templates] OK — ${TEMPLATES.length} templates em paridade.`);
    return;
  }

  if (synced.length === 0) {
    console.log(`[sync-email-templates] Nada a sincronizar — ${TEMPLATES.length} templates já em paridade.`);
    return;
  }

  console.log('[sync-email-templates] Sincronizados:');
  synced.forEach((n) => console.log(`  ✓ ${n}`));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run();
}
