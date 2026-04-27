#!/usr/bin/env node
/**
 * Downloads MaxMind GeoLite2-City.mmdb to supabase/functions/ingest-analytics/geolite2.mmdb.
 * Requires MAXMIND_LICENSE_KEY env var (free account at maxmind.com).
 * Run before each `supabase functions deploy ingest-analytics`.
 */
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { extract } from "tar-stream";
import { Readable } from "node:stream";

const LICENSE = process.env.MAXMIND_LICENSE_KEY;
if (!LICENSE) {
  console.error("Missing MAXMIND_LICENSE_KEY env var.");
  process.exit(1);
}

const URL_TGZ = `https://download.maxmind.com/app/geoip_download?edition_id=GeoLite2-City&license_key=${LICENSE}&suffix=tar.gz`;
const OUT = join("supabase", "functions", "ingest-analytics", "geolite2.mmdb");

await mkdir(dirname(OUT), { recursive: true });

const res = await fetch(URL_TGZ);
if (!res.ok) {
  console.error(`Download failed: ${res.status} ${res.statusText}`);
  process.exit(1);
}

const ext = extract();
let found = false;
ext.on("entry", (header, stream, next) => {
  if (header.name.endsWith(".mmdb") && !found) {
    found = true;
    pipeline(stream, createWriteStream(OUT)).then(next).catch(next);
  } else {
    stream.on("end", next);
    stream.resume();
  }
});

await pipeline(Readable.fromWeb(res.body), createGunzip(), ext);
console.log(`Wrote ${OUT}`);
