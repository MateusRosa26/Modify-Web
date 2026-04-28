const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

// Expand IPv6 zero-compression ("::") into 8 hextets so the prefix is
// counted from the left correctly. "fe80::1" becomes ["fe80","0","0","0","0","0","0","1"].
function expandIpv6(ip: string): string[] {
  let s = ip;
  // Strip optional zone-id ("%eth0").
  const pct = s.indexOf("%");
  if (pct >= 0) s = s.slice(0, pct);
  // Handle the IPv4-mapped tail (e.g. "::ffff:1.2.3.4") by replacing
  // the dotted suffix with two hex hextets.
  const v4tail = s.match(/(.*:)(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (v4tail) {
    const m = v4tail[2].match(IPV4_RE)!;
    const a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    const c = parseInt(m[3], 10), d = parseInt(m[4], 10);
    s = `${v4tail[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  if (s.includes("::")) {
    const [left, right] = s.split("::");
    const leftParts = left ? left.split(":") : [];
    const rightParts = right ? right.split(":") : [];
    const fillCount = 8 - leftParts.length - rightParts.length;
    const middle = Array(Math.max(0, fillCount)).fill("0");
    return [...leftParts, ...middle, ...rightParts];
  }
  return s.split(":");
}

export function truncateIp(ip: string): string {
  if (!ip) return "unknown";
  const m = ip.match(IPV4_RE);
  if (m) return `${m[1]}.${m[2]}.${m[3]}.0`;
  // IPv6: keep first three hextets (/48), zero the rest. /48 is the prefix
  // size most ISPs allocate per customer, so it preserves the same LGPD
  // posture as truncating the last IPv4 octet.
  if (ip.includes(":")) {
    const parts = expandIpv6(ip);
    if (parts.length === 0) return "unknown";
    const head = parts.slice(0, 3).map((h) => (h ? h.toLowerCase() : "0"));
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
