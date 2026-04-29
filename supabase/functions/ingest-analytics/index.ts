import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import type { IncomingBatch, IngestContext } from "./types.ts";
import { extractClientIp, truncateIp, hashIp } from "./ip.ts";
import { detectBot } from "./bot-patterns.ts";
import { parseUA } from "./ua.ts";
import { getDailySalt } from "./salt.ts";
import { geoLookup } from "./geo.ts";
import { checkAndRecord } from "./rate-limit.ts";
import {
  buildVisitorUpsert, buildSessionUpsert, buildEventRows,
  writeVisitor, writeSession, writeEvents,
} from "./upsert.ts";

const ALLOWED_ORIGINS = [
  "http://localhost:8080",
  "https://www.modifybr.com.br",
  "https://modifybr.com.br",
  "https://www.modifybr.com",
  "https://modifybr.com",
];

const MAX_EVENTS = 50;
const MAX_BYTES = 100 * 1024;

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Content-Type": "application/json",
  };
  if (origin && ALLOWED_ORIGINS.some((a) => origin === a)) {
    h["Access-Control-Allow-Origin"] = origin;
  }
  return h;
}

function jsonResponse(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(origin) });
}

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } }
);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  // Body size guard
  const raw = await req.text();
  if (raw.length > MAX_BYTES) {
    return jsonResponse({ error: "payload_too_large" }, 413, origin);
  }

  let batch: IncomingBatch;
  try {
    batch = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, origin);
  }
  if (!batch?.events || !Array.isArray(batch.events) || batch.events.length === 0) {
    return jsonResponse({ error: "empty_batch" }, 400, origin);
  }
  if (batch.events.length > MAX_EVENTS) {
    return jsonResponse({ error: "too_many_events", max: MAX_EVENTS }, 400, origin);
  }

  // ---- Build context (one per request) ----
  const ipFull = extractClientIp(req);
  const ipTruncated = truncateIp(ipFull);
  const salt = await getDailySalt(db);
  const ipHashed = await hashIp(ipTruncated, salt);
  const userAgent = req.headers.get("user-agent") ?? "";
  const bot = detectBot(userAgent);
  const ua = parseUA(userAgent);
  const geo = await geoLookup(ipFull);

  const ctx: IngestContext = {
    ip_truncated: ipTruncated,
    ip_hash: ipHashed,
    geo,
    ua,
    is_bot: bot.is_bot,
    bot_reason: bot.bot_reason,
  };

  // ---- Rate limit per ip_hash ----
  const rl = await checkAndRecord(db, ipHashed);
  if (!rl.allowed) {
    return jsonResponse({ error: "rate_limited" }, 429, origin);
  }

  // ---- Process events ----
  const accepted: number[] = [];
  const skipped: Array<{ index: number; reason: string }> = [];

  const visitorsSeen = new Set<string>();

  for (let i = 0; i < batch.events.length; i++) {
    const ev = batch.events[i];
    if (!ev?.session_id || !ev?.visitor_id || !ev?.event_type || !ev?.occurred_at) {
      skipped.push({ index: i, reason: "missing_required_field" });
      continue;
    }
    try {
      // Visitor upsert: once per unique visitor in the batch.
      if (!visitorsSeen.has(ev.visitor_id)) {
        await writeVisitor(db, buildVisitorUpsert(ev, ctx));
        visitorsSeen.add(ev.visitor_id);
      }
      // Session upsert: once per event so events_count / pages_viewed / exit_page
      // accumulate correctly via the on-conflict logic in upsert_analytics_session.
      await writeSession(db, buildSessionUpsert(ev, ctx), ev.event_type === "page_view");
      accepted.push(i);
    } catch (e) {
      skipped.push({ index: i, reason: (e as Error).message ?? "upsert_failed" });
    }
  }

  // Bulk insert events that passed validation. On failure, fall back to per-row
  // inserts so a single bad row doesn't drop the whole batch (e.g. CHECK
  // violations on legacy event_type values are skipped and reported).
  const validEvents = accepted.map((i) => batch.events[i]);
  let insertedCount = accepted.length;
  try {
    await writeEvents(db, buildEventRows(validEvents, ctx));
  } catch {
    insertedCount = 0;
    for (let i = 0; i < accepted.length; i++) {
      try {
        await writeEvents(db, buildEventRows([validEvents[i]], ctx));
        insertedCount++;
      } catch (rowErr) {
        skipped.push({ index: accepted[i], reason: (rowErr as Error).message ?? "insert_failed" });
      }
    }
  }

  return jsonResponse(
    { ok: true, accepted: insertedCount, skipped, is_bot: ctx.is_bot, country: ctx.geo.country ?? null },
    200,
    origin
  );
});
