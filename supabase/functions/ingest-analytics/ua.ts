import UAParser from "ua-parser-js";

export interface UAInfo {
  browser?: string;
  os?: string;
  device_type: "mobile" | "desktop" | "tablet";
}

export function parseUA(userAgent: string): UAInfo {
  const p = new UAParser(userAgent);
  const browser = p.getBrowser().name;
  const os = p.getOS().name;
  const dev = p.getDevice().type; // "mobile" | "tablet" | undefined
  const device_type: UAInfo["device_type"] =
    dev === "mobile" ? "mobile" : dev === "tablet" ? "tablet" : "desktop";
  return {
    browser: browser ? browser.toLowerCase() : undefined,
    os: os ? os.toLowerCase() : undefined,
    device_type,
  };
}
