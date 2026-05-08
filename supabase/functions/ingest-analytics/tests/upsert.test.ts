import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildVisitorUpsert, buildSessionUpsert, buildEventRows } from "../upsert.ts";
import type { IncomingEvent, IngestContext } from "../types.ts";

const ctx: IngestContext = {
  ip_truncated: "189.45.12.0",
  ip_hash: "deadbeef==",
  geo: { country: "BR", region: "SP", city: "São Paulo" },
  ua: { browser: "chrome", os: "ios", device_type: "mobile" },
  is_bot: false,
};

const baseEvent: IncomingEvent = {
  event_type: "page_view",
  session_id: "11111111-1111-1111-1111-111111111111",
  visitor_id: "22222222-2222-2222-2222-222222222222",
  page_url: "https://www.modifybr.com.br/produto/abc",
  page_path: "/produto/abc",
  page_title: "Produto ABC",
  referrer: "https://google.com/",
  utm_source: "google", utm_medium: "cpc", utm_campaign: "spring",
  occurred_at: "2026-04-26T12:00:00.000Z",
};

Deno.test("buildVisitorUpsert sets first_* and last_* on insert path", () => {
  const u = buildVisitorUpsert(baseEvent, ctx);
  assertEquals(u.visitor_id, baseEvent.visitor_id);
  assertEquals(u.first_utm_source, "google");
  assertEquals(u.last_utm_source, "google");
  assertEquals(u.first_landing_page, baseEvent.page_url);
  assertEquals(u.last_country, "BR");
  assertEquals(u.is_bot, false);
});

Deno.test("buildSessionUpsert seeds landing_page and UTMs", () => {
  const s = buildSessionUpsert(baseEvent, ctx);
  assertEquals(s.session_id, baseEvent.session_id);
  assertEquals(s.visitor_id, baseEvent.visitor_id);
  assertEquals(s.landing_page, baseEvent.page_url);
  assertEquals(s.utm_source, "google");
  assertEquals(s.utm_campaign, "spring");
  assertEquals(s.ip_hash, "deadbeef==");
  assertEquals(s.country, "BR");
  assertEquals(s.device_type, "mobile");
  assertEquals(s.is_bot, false);
});

Deno.test("buildEventRows propagates session_id, visitor_id, is_bot, page_path", () => {
  const rows = buildEventRows([baseEvent], ctx);
  assertEquals(rows.length, 1);
  assertEquals(rows[0].session_id, baseEvent.session_id);
  assertEquals(rows[0].visitor_id, baseEvent.visitor_id);
  assertEquals(rows[0].page_path, "/produto/abc");
  assertEquals(rows[0].is_bot, false);
  assertEquals(rows[0].event_type, "page_view");
});

Deno.test("buildEventRows preserves event_data JSONB for legacy fields", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    event_type: "cart_add",
    product_id: "prod-1",
    seller_id: "seller-1",
    event_data: { quantity: 2 },
  };
  const rows = buildEventRows([ev], ctx);
  assertEquals(rows[0].event_data.quantity, 2);
});

Deno.test("buildSessionUpsert applies classifier when UTM is missing — google referrer", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    utm_source: undefined, utm_medium: undefined, utm_campaign: undefined,
    referrer: "https://www.google.com/",
  };
  const s = buildSessionUpsert(ev, ctx) as any;
  assertEquals(s.utm_source, "google");
  assertEquals(s.utm_medium, "organic");
  assertEquals(s.channel_group, "Organic");
});

Deno.test("buildSessionUpsert preserves explicit UTM (no classifier override)", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    utm_source: "newsletter", utm_medium: "email", referrer: "https://google.com/",
  };
  const s = buildSessionUpsert(ev, ctx) as any;
  assertEquals(s.utm_source, "newsletter");
  assertEquals(s.utm_medium, "email");
  assertEquals(s.channel_group, "Email");
});

Deno.test("buildSessionUpsert classifies direct when nothing present", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    utm_source: undefined, utm_medium: undefined, referrer: undefined,
  };
  const s = buildSessionUpsert(ev, ctx) as any;
  assertEquals(s.utm_source, "(direct)");
  assertEquals(s.channel_group, "Direct");
});

Deno.test("buildVisitorUpsert applies classifier to first_* and last_* and sets channel_group", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    utm_source: undefined, utm_medium: undefined,
    referrer: "https://l.instagram.com/?u=x",
  };
  const u = buildVisitorUpsert(ev, ctx) as any;
  assertEquals(u.first_utm_source, "instagram");
  assertEquals(u.last_utm_source, "instagram");
  assertEquals(u.first_channel_group, "Social");
  assertEquals(u.last_channel_group, "Social");
});
