const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function truncateIp(ip: string): string {
  if (!ip) return "unknown";
  const m = ip.match(IPV4_RE);
  if (m) return `${m[1]}.${m[2]}.${m[3]}.0`;
  // IPv6: keep first three hextets (/48), zero the rest. /48 is the prefix
  // size most ISPs allocate per customer, so it preserves the same LGPD
  // posture as truncating the last IPv4 octet.
  if (ip.includes(":")) {
    const head = ip.split(":").slice(0, 3).map((h) => h || "0");
    while (head.length < 3) head.push("0");
    return `${head.join(":")}::`;
  }
  return "unknown";
}

export async function hashIp(ipTruncated: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(salt),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(ipTruncated));
  const bytes = new Uint8Array(sig);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function extractClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  const first = xff.split(",")[0]?.trim();
  if (first) return first;
  return req.headers.get("x-real-ip") ?? "";
}
