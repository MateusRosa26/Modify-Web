import { Reader, ReaderModel } from "@maxmind/geoip2-node";

let reader: ReaderModel | null = null;

async function load(): Promise<ReaderModel | null> {
  if (reader) return reader;
  try {
    const url = new URL("./geolite2.mmdb", import.meta.url);
    const buf = await Deno.readFile(url);
    // Reader.openBuffer expects a Node Buffer; Uint8Array is compatible at runtime.
    // deno-lint-ignore ban-ts-comment
    // @ts-ignore: Deno Uint8Array is structurally compatible with Node Buffer here.
    reader = Reader.openBuffer(buf);
    return reader;
  } catch {
    // No mmdb available (e.g. local dev without the file). Geo lookups become no-ops.
    return null;
  }
}

export interface GeoInfo {
  country?: string;
  region?: string;
  city?: string;
}

export async function geoLookup(ip: string): Promise<GeoInfo> {
  if (!ip || ip === "unknown") return {};
  const r = await load();
  if (!r) return {};
  try {
    const res = r.city(ip);
    return {
      country: res.country?.isoCode,
      region: res.subdivisions?.[0]?.isoCode,
      city: res.city?.names?.en,
    };
  } catch {
    return {};
  }
}
