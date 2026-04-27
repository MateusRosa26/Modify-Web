import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { truncateIp, hashIp } from "../ip.ts";

Deno.test("truncateIp zeroes the 4th octet of IPv4", () => {
  assertEquals(truncateIp("189.45.12.42"), "189.45.12.0");
  assertEquals(truncateIp("1.2.3.4"), "1.2.3.0");
});

Deno.test("truncateIp returns input unchanged for IPv6 (no truncation rule yet)", () => {
  assertEquals(truncateIp("2001:db8::1"), "2001:db8::1");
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
