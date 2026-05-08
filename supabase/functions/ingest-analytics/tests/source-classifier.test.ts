import { assertEquals } from "jsr:@std/assert";
import { classifySource } from "../source-classifier.ts";

Deno.test("direct: empty referrer + no utm", () => {
  assertEquals(classifySource(null, {}), { source: '(direct)', medium: '(none)', channel_group: 'Direct' });
  assertEquals(classifySource('', {}), { source: '(direct)', medium: '(none)', channel_group: 'Direct' });
});

Deno.test("organic: google variations", () => {
  assertEquals(classifySource('https://www.google.com/', {}).channel_group, 'Organic');
  assertEquals(classifySource('https://google.com.br/search?q=x', {}).source, 'google');
  assertEquals(classifySource('https://www.bing.com/', {}).source, 'bing');
  assertEquals(classifySource('https://duckduckgo.com/', {}).source, 'duckduckgo');
  assertEquals(classifySource('https://search.yahoo.com/', {}).source, 'yahoo');
});

Deno.test("social: instagram, facebook, tiktok, twitter, youtube, whatsapp", () => {
  assertEquals(classifySource('https://l.instagram.com/?u=x', {}), { source: 'instagram', medium: 'social', channel_group: 'Social' });
  assertEquals(classifySource('https://m.facebook.com/', {}).source, 'facebook');
  assertEquals(classifySource('https://vm.tiktok.com/abc', {}).source, 'tiktok');
  assertEquals(classifySource('https://t.co/abc', {}).source, 'twitter');
  assertEquals(classifySource('https://x.com/user', {}).source, 'twitter');
  assertEquals(classifySource('https://youtu.be/xyz', {}).source, 'youtube');
  assertEquals(classifySource('https://wa.me/55', {}).source, 'whatsapp');
});

Deno.test("referral: linktree", () => {
  assertEquals(classifySource('https://linktr.ee/maria', {}), { source: 'linktree', medium: 'referral', channel_group: 'Referral' });
});

Deno.test("referral: unknown hostname keeps the host (without www.)", () => {
  const r = classifySource('https://www.example.com/path', {});
  assertEquals(r.source, 'example.com');
  assertEquals(r.medium, 'referral');
  assertEquals(r.channel_group, 'Referral');
});

Deno.test("self-referrer is treated as direct", () => {
  const r = classifySource('https://www.modifybr.com.br/loja/maria', {});
  assertEquals(r, { source: '(direct)', medium: '(none)', channel_group: 'Direct' });
});

Deno.test("utm overrides referrer", () => {
  const r = classifySource('https://google.com/', { source: 'newsletter', medium: 'email' });
  assertEquals(r, { source: 'newsletter', medium: 'email', channel_group: 'Email' });
});

Deno.test("paid: gclid present without utm", () => {
  const r = classifySource('', { gclid: 'abc' });
  assertEquals(r.channel_group, 'Paid');
});

Deno.test("paid: fbclid present without utm", () => {
  const r = classifySource(null, { fbclid: 'abc' });
  assertEquals(r.channel_group, 'Paid');
});

Deno.test("paid: utm_medium=cpc", () => {
  const r = classifySource(null, { source: 'google', medium: 'cpc' });
  assertEquals(r.channel_group, 'Paid');
});

Deno.test("organic via utm_medium", () => {
  const r = classifySource(null, { source: 'google', medium: 'organic' });
  assertEquals(r.channel_group, 'Organic');
});

Deno.test("social via utm source name (no medium)", () => {
  const r = classifySource(null, { source: 'instagram' });
  assertEquals(r.channel_group, 'Social');
});

Deno.test("malformed referrer falls back to direct", () => {
  const r = classifySource('not-a-url', {});
  assertEquals(r.channel_group, 'Direct');
});
