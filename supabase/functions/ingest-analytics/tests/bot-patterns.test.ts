import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { detectBot } from "../bot-patterns.ts";

Deno.test("detectBot flags Playwright", () => {
  const r = detectBot("Mozilla/5.0 (Linux) HeadlessChrome/120 Playwright/1.40");
  assertEquals(r.is_bot, true);
});

Deno.test("detectBot flags GoogleBot", () => {
  const r = detectBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
  assertEquals(r.is_bot, true);
});

Deno.test("detectBot flags GPTBot, ClaudeBot, PerplexityBot", () => {
  assertEquals(detectBot("Mozilla/5.0 (compatible; GPTBot/1.0)").is_bot, true);
  assertEquals(detectBot("Mozilla/5.0 (compatible; ClaudeBot/1.0)").is_bot, true);
  assertEquals(detectBot("Mozilla/5.0 (compatible; PerplexityBot/1.0)").is_bot, true);
});

Deno.test("detectBot does NOT flag normal Chrome", () => {
  const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
  assertEquals(detectBot(ua).is_bot, false);
});

Deno.test("detectBot does NOT flag normal mobile Safari", () => {
  const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1";
  assertEquals(detectBot(ua).is_bot, false);
});

Deno.test("detectBot returns the matched reason", () => {
  const r = detectBot("Mozilla/5.0 (compatible; Googlebot/2.1)");
  assertEquals(typeof r.bot_reason, "string");
  assertEquals(r.bot_reason!.length > 0, true);
});

Deno.test("detectBot returns is_bot=true for empty UA", () => {
  assertEquals(detectBot("").is_bot, true);
});
