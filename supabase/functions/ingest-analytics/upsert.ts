import type { SupabaseClient } from "@supabase/supabase-js";
import type { IncomingEvent, IngestContext } from "./types.ts";
import { classifySource } from "./source-classifier.ts";

export function buildVisitorUpsert(ev: IncomingEvent, ctx: IngestContext) {
  const now = new Date().toISOString();
  const classified = classifySource(ev.referrer, {
    source: ev.utm_source ?? undefined,
    medium: ev.utm_medium ?? undefined,
    gclid: ev.gclid ?? undefined,
    fbclid: ev.fbclid ?? undefined,
  });
  return {
    visitor_id: ev.visitor_id,
    // session_id is consulted by upsert_visitor_profile to know whether this
    // event belongs to a brand-new session (and should bump total_sessions).
    session_id: ev.session_id,
    last_seen_at: now,
    // first-touch (the DB will keep the existing value via on conflict do update — see writeVisitor below)
    first_utm_source: ev.utm_source ?? classified.source,
    first_utm_medium: ev.utm_medium ?? classified.medium,
    first_utm_campaign: ev.utm_campaign ?? null,
    first_utm_term: ev.utm_term ?? null,
    first_utm_content: ev.utm_content ?? null,
    first_referrer: ev.referrer ?? null,
    first_landing_page: ev.page_url ?? null,
    first_gclid: ev.gclid ?? null,
    first_fbclid: ev.fbclid ?? null,
    first_channel_group: classified.channel_group,
    // last-touch
    last_utm_source: ev.utm_source ?? classified.source,
    last_utm_medium: ev.utm_medium ?? classified.medium,
    last_utm_campaign: ev.utm_campaign ?? null,
    last_utm_term: ev.utm_term ?? null,
    last_utm_content: ev.utm_content ?? null,
    last_referrer: ev.referrer ?? null,
    last_landing_page: ev.page_url ?? null,
    last_gclid: ev.gclid ?? null,
    last_fbclid: ev.fbclid ?? null,
    last_channel_group: classified.channel_group,
    last_device_type: ctx.ua.device_type,
    last_browser: ctx.ua.browser ?? null,
    last_os: ctx.ua.os ?? null,
    last_country: ctx.geo.country ?? null,
    last_region: ctx.geo.region ?? null,
    last_city: ctx.geo.city ?? null,
    user_id: ev.user_id ?? null,
    is_bot: ctx.is_bot,
    updated_at: now,
  };
}

export function buildSessionUpsert(ev: IncomingEvent, ctx: IngestContext) {
  const classified = classifySource(ev.referrer, {
    source: ev.utm_source ?? undefined,
    medium: ev.utm_medium ?? undefined,
    gclid: ev.gclid ?? undefined,
    fbclid: ev.fbclid ?? undefined,
  });
  return {
    session_id: ev.session_id,
    visitor_id: ev.visitor_id,
    user_id: ev.user_id ?? null,
    started_at: ev.occurred_at,
    ended_at: ev.occurred_at,
    ip_hash: ctx.ip_hash,
    ip_truncated: ctx.ip_truncated,
    country: ctx.geo.country ?? null,
    region: ctx.geo.region ?? null,
    city: ctx.geo.city ?? null,
    device_type: ctx.ua.device_type,
    browser: ctx.ua.browser ?? null,
    os: ctx.ua.os ?? null,
    landing_page: ev.page_url ?? null,
    exit_page: ev.page_url ?? null,
    pages_viewed: ev.event_type === "page_view" ? 1 : 0,
    events_count: 1,
    is_bounce: null,
    utm_source: ev.utm_source ?? classified.source,
    utm_medium: ev.utm_medium ?? classified.medium,
    utm_campaign: ev.utm_campaign ?? null,
    utm_term: ev.utm_term ?? null,
    utm_content: ev.utm_content ?? null,
    gclid: ev.gclid ?? null,
    fbclid: ev.fbclid ?? null,
    referrer: ev.referrer ?? null,
    channel_group: classified.channel_group,
    is_bot: ctx.is_bot,
    bot_reason: ctx.bot_reason ?? null,
  };
}

export function buildEventRows(events: IncomingEvent[], ctx: IngestContext) {
  return events.map((ev) => ({
    event_type: ev.event_type,
    session_id: ev.session_id,
    visitor_id: ev.visitor_id,
    seller_id: ev.seller_id ?? null,
    product_id: ev.product_id ?? null,
    page_url: ev.page_url ?? null,
    page_path: ev.page_path ?? null,
    page_title: ev.page_title ?? null,
    referrer: ev.referrer ?? null,
    duration_ms: ev.duration_ms ?? null,
    scroll_depth: ev.scroll_depth ?? null,
    cta_id: ev.cta_id ?? null,
    is_bot: ctx.is_bot,
    event_data: ev.event_data ?? {},
    created_at: ev.occurred_at,
  }));
}

// ---- DB writers (called from index.ts) ----
// All writers throw on PostgREST/RPC errors so the caller can return 500
// instead of silently swallowing failures and reporting bogus 200 OK.

export async function writeVisitor(db: SupabaseClient, payload: ReturnType<typeof buildVisitorUpsert>) {
  // Insert if missing; on conflict, update only last_*, last_seen_at, counters, and tech context.
  // first_* values are NEVER overwritten.
  const { error } = await db.rpc("upsert_visitor_profile", { p: payload });
  if (error) throw new Error(`upsert_visitor_profile failed: ${error.message}`);
}

export async function writeSession(db: SupabaseClient, payload: ReturnType<typeof buildSessionUpsert>, isPageView: boolean) {
  const { error } = await db.rpc("upsert_analytics_session", { p: payload, p_is_page_view: isPageView });
  if (error) throw new Error(`upsert_analytics_session failed: ${error.message}`);
}

export async function writeEvents(db: SupabaseClient, rows: ReturnType<typeof buildEventRows>) {
  if (rows.length === 0) return;
  const { error } = await db.from("analytics_events").insert(rows);
  if (error) throw new Error(`analytics_events insert failed: ${error.message}`);
}
