import { promises as dns } from 'node:dns';

/**
 * Verified search crawlers (NFR-SEC-012): the user agent alone is forgeable, so the IP must reverse-resolve
 * to the crawler's domain and that name must resolve back to the same IP (Google's and Bing's documented
 * method). ponytail: AI crawlers that publish IP lists instead (GPTBot, ClaudeBot) aren't recognised;
 * add their ranges if they ever need the search endpoint.
 */
const BOTS = [
  { ua: /Googlebot|Google-InspectionTool|GoogleOther/i, hosts: ['.googlebot.com', '.google.com'] },
  { ua: /bingbot/i, hosts: ['.search.msn.com'] },
  { ua: /Applebot/i, hosts: ['.applebot.apple.com'] },
  { ua: /YandexBot/i, hosts: ['.yandex.ru', '.yandex.net', '.yandex.com'] },
];

type Resolver = {
  reverse: (ip: string) => Promise<string[]>;
  lookup: (host: string, o: { all: true }) => Promise<{ address: string }[]>;
};

export async function isVerifiedCrawler(ip: string, userAgent: string, resolver: Resolver = dns) {
  const bot = BOTS.find((b) => b.ua.test(userAgent));
  if (!bot) return false;
  const names = await resolver.reverse(ip).catch(() => [] as string[]);
  for (const name of names) {
    if (!bot.hosts.some((h) => name.toLowerCase().endsWith(h))) continue;
    const addrs = await resolver.lookup(name, { all: true }).catch(() => []);
    if (addrs.some((a) => a.address === ip)) return true;
  }
  return false;
}
