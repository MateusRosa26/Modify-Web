export interface ClassifiedSource {
  source: string;
  medium: string;
  channel_group: 'Direct' | 'Organic' | 'Social' | 'Paid' | 'Referral' | 'Email';
}

export const SITE_HOSTNAMES = ['modifybr.com.br', 'www.modifybr.com.br', 'modifybr.com', 'www.modifybr.com'];

const ORGANIC_HOSTS: Array<[RegExp, string]> = [
  [/(^|\.)google\./i, 'google'],
  [/(^|\.)bing\./i, 'bing'],
  [/(^|\.)duckduckgo\./i, 'duckduckgo'],
  [/(^|\.)yahoo\./i, 'yahoo'],
];

const SOCIAL_HOSTS: Array<[RegExp, string]> = [
  [/(^|\.)instagram\.com$/i, 'instagram'],
  [/(^|\.)facebook\.com$/i, 'facebook'],
  [/(^|\.)tiktok\.com$/i, 'tiktok'],
  [/(^|\.)twitter\.com$|^x\.com$|^t\.co$/i, 'twitter'],
  [/(^|\.)youtube\.com$|^youtu\.be$/i, 'youtube'],
  [/(^|\.)whatsapp\.com$|^wa\.me$|^api\.whatsapp\.com$/i, 'whatsapp'],
];

const REFERRAL_HOSTS: Array<[RegExp, string]> = [
  [/^linktr\.ee$|(^|\.)linktr\.ee$/i, 'linktree'],
];

const SOCIAL_SOURCES = new Set(['instagram', 'facebook', 'tiktok', 'twitter', 'x', 'youtube', 'whatsapp']);
const PAID_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'paid-social', 'paidsocial']);

function hostnameOf(referrer: string): string | null {
  try {
    const url = new URL(referrer.startsWith('http') ? referrer : `https://${referrer}`);
    const host = url.hostname.toLowerCase();
    // Reject obviously non-host things (no dot)
    if (!host.includes('.')) return null;
    return host;
  } catch {
    return null;
  }
}

function utmChannel(source: string, medium: string, gclid?: string, fbclid?: string): ClassifiedSource['channel_group'] {
  if (gclid || fbclid || PAID_MEDIUMS.has(medium)) return 'Paid';
  if (medium === 'organic') return 'Organic';
  if (medium === 'social' || SOCIAL_SOURCES.has(source)) return 'Social';
  if (medium === 'email' || medium === 'newsletter') return 'Email';
  return 'Referral';
}

export function classifySource(
  referrer: string | null | undefined,
  utm: { source?: string; medium?: string; gclid?: string; fbclid?: string }
): ClassifiedSource {
  // 1. UTM source explícito ganha
  if (utm.source && utm.source.trim() !== '') {
    const source = utm.source.toLowerCase();
    const medium = (utm.medium || '').toLowerCase();
    return { source, medium: medium || '(none)', channel_group: utmChannel(source, medium, utm.gclid, utm.fbclid) };
  }
  // 2. Click ID sem UTM = Paid
  if (utm.gclid || utm.fbclid) {
    return { source: utm.gclid ? 'google' : 'facebook', medium: 'cpc', channel_group: 'Paid' };
  }
  // 3. Referrer ausente = Direct
  if (!referrer || referrer.trim() === '') {
    return { source: '(direct)', medium: '(none)', channel_group: 'Direct' };
  }
  const host = hostnameOf(referrer);
  if (!host) return { source: '(direct)', medium: '(none)', channel_group: 'Direct' };

  // 4. Self-referrer = Direct
  if (SITE_HOSTNAMES.some(h => host === h || host.endsWith('.' + h))) {
    return { source: '(direct)', medium: '(none)', channel_group: 'Direct' };
  }
  // 5. Organic
  for (const [re, name] of ORGANIC_HOSTS) if (re.test(host)) return { source: name, medium: 'organic', channel_group: 'Organic' };
  // 6. Social
  for (const [re, name] of SOCIAL_HOSTS) if (re.test(host)) return { source: name, medium: 'social', channel_group: 'Social' };
  // 7. Known referral
  for (const [re, name] of REFERRAL_HOSTS) if (re.test(host)) return { source: name, medium: 'referral', channel_group: 'Referral' };
  // 8. Default: hostname (sem www.) as referral
  const cleanHost = host.replace(/^www\./, '');
  return { source: cleanHost, medium: 'referral', channel_group: 'Referral' };
}
