// Each entry has a label (stored in bot_reason) and a case-insensitive regex.
// Maintain this list manually. Review weekly for the first 2 months in production.
const PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "playwright",    re: /playwright/i },
  { label: "puppeteer",     re: /puppeteer/i },
  { label: "selenium",      re: /selenium/i },
  { label: "headless",      re: /headless(chrome|firefox)?/i },
  { label: "googlebot",     re: /googlebot/i },
  { label: "bingbot",       re: /bingbot/i },
  { label: "yandex",        re: /yandex(bot|mobilebot|images|metrika)/i },
  { label: "duckduckbot",   re: /duckduckbot/i },
  { label: "baidu",         re: /baiduspider/i },
  { label: "facebook",      re: /facebookexternalhit|facebookcatalog/i },
  { label: "twitter",       re: /twitterbot/i },
  { label: "linkedin",      re: /linkedinbot/i },
  { label: "whatsapp",      re: /whatsapp/i },
  { label: "telegram",      re: /telegrambot/i },
  { label: "slack",         re: /slackbot/i },
  { label: "ai-crawler",    re: /(gpt|claude|perplexity|anthropic|openai|cohere|youbot|amazonbot)/i },
  { label: "generic-bot",   re: /\b(bot|crawler|spider|crawl)\b/i },
  { label: "http-tools",    re: /\b(curl|wget|python-requests|httpie|node-fetch|axios|got|insomnia|postman)\b/i },
  { label: "monitoring",    re: /(uptimerobot|pingdom|statuscake|datadog|newrelic|prometheus)/i },
];

export interface BotDetection {
  is_bot: boolean;
  bot_reason?: string;
}

export function detectBot(userAgent: string): BotDetection {
  if (!userAgent || userAgent.length < 10) {
    return { is_bot: true, bot_reason: "empty-or-suspicious-ua" };
  }
  for (const { label, re } of PATTERNS) {
    if (re.test(userAgent)) return { is_bot: true, bot_reason: label };
  }
  return { is_bot: false };
}
