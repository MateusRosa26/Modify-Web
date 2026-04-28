import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { truncateIp, hashIp } from "../ip.ts";

Deno.test("truncateIp zeroes the 4th octet of IPv4", () => {
  assertEquals(truncateIp("189.45.12.42"), "189.45.12.0");
  assertEquals(truncateIp("1.2.3.4"), "1.2.3.0");
});

Deno.test("truncateIp keeps /48 prefix for IPv6 across zero-compression and IPv4-mapped tails", () => {
  assertEquals(truncateIp("2001:db8:1234:5678:90ab:cdef:1234:5678"), "2001:db8:1234::");
  assertEquals(truncateIp("2001:db8::1"), "2001:db8:0::");
  assertEquals(truncateIp("fe80::1"), "fe80:0:0::");
  assertEquals(truncateIp("::1"), "0:0:0::");
  assertEquals(truncateIp("::ffff:1.2.3.4"), "0:0:0::");
  assertEquals(truncateIp("2001:db8::ffff:1.2.3.4"), "2001:db8:0::");
  assertEquals(truncateIp("fe80::1%eth0"), "fe80:0:0::");
});

Deno.test("truncateIp returns 'unknown' for malformed input", () => {
  assertEquals(truncateIp(""), "unknown");
  assertEquals(truncateIp("not-an-ip"), "unknown");
});

Deno.test("hashIp is deterministic for same salt", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  const b = await hashIp("189.45.12.0", "salt-1");
  assertEquals(a, b);
});

Deno.test("hashIp differs across salts", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  const b = await hashIp("189.45.12.0", "salt-2");
  assertNotEquals(a, b);
});

Deno.test("hashIp output is base64 (44 chars for SHA256)", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  assertEquals(a.length, 44);
});
