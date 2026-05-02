import { describe, it, expect } from 'vitest';
import { computeHmac, validateHmac } from '../hmac';

const SECRET = 'test-secret-123';
const BODY = '{"event":"order/paid","store_id":1,"id":42}';
// Pre-computado via:
//   echo -n '{"event":"order/paid","store_id":1,"id":42}' | openssl dgst -sha256 -hmac 'test-secret-123' -hex
// Verificado em 2026-05-02. Recomputar somente se BODY ou SECRET mudarem.
const EXPECTED_HEX = '743e14ec00cb7ccc86acd9811e5cad5f364d590e663e072101ff346acb5a28d1';

describe('computeHmac', () => {
  it('computes SHA256 HMAC of body with secret', async () => {
    const hex = await computeHmac(BODY, SECRET);
    expect(hex).toBe(EXPECTED_HEX);
  });

  it('produces different output for different body', async () => {
    const a = await computeHmac(BODY, SECRET);
    const b = await computeHmac(BODY + 'x', SECRET);
    expect(a).not.toBe(b);
  });

  it('produces different output for different secret', async () => {
    const a = await computeHmac(BODY, SECRET);
    const b = await computeHmac(BODY, SECRET + 'x');
    expect(a).not.toBe(b);
  });
});

describe('validateHmac', () => {
  it('returns true for valid signature', async () => {
    expect(await validateHmac(BODY, EXPECTED_HEX, SECRET)).toBe(true);
  });

  it('returns false for invalid signature', async () => {
    const wrong = '0'.repeat(64);
    expect(await validateHmac(BODY, wrong, SECRET)).toBe(false);
  });

  it('returns false on length mismatch (constant-time guard)', async () => {
    expect(await validateHmac(BODY, 'short', SECRET)).toBe(false);
  });

  it('returns false when body has been tampered', async () => {
    expect(await validateHmac(BODY + 'x', EXPECTED_HEX, SECRET)).toBe(false);
  });
});
