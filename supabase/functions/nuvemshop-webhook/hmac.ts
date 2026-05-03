// Mirror de src/utils/nuvemshop/sync/hmac.ts — manter em sync.
// Deno não compartilha node_modules com o frontend, então duplicamos
// a lógica HMAC-SHA256. WebCrypto é o mesmo nos dois ambientes.
export async function computeHmac(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function validateHmac(
  body: string,
  signatureHex: string,
  secret: string,
): Promise<boolean> {
  const expected = await computeHmac(body, secret);
  if (expected.length !== signatureHex.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return mismatch === 0;
}
