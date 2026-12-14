import { ReadOnlyMemoryCache, sharedOfficialCache } from './cache';
import {
  CACHE_TTL_MS,
  OFFICIAL_GAZZETTA_FEEDS,
  OFFICIAL_GAZZETTA_RSS_URL,
  OFFICIAL_GAZZETTA_SOURCE_NAME,
} from './config';

export interface OfficialNewsArticle {
  id: string;
  guid: string;
  title: string;
  description: string;
  link: string;
  publishedAtIso: string | null;
  pubDateRaw: string;
  sourceName: string;
  author: string | null;
  categories: string[];
  imageUrl: string | null;
}

export interface OfficialNewsResponse {
  ok: true;
  sourceName: string;
  sourceFeedUrl: string;
  feedTitle: string;
  feedBuildDateIso: string | null;
  fetchedAtIso: string;
  cacheHit: boolean;
  totalArticles: number;
  articles: OfficialNewsArticle[];
}

export type RssXmlFetcher = (url: string) => Promise<string>;

const RSS_FETCH_TIMEOUT_MS = 9_000;
const MAX_NEWS_ARTICLES = 250;
const REFRESH_COOLDOWN_MS = 60_000;

const ALLOWED_IMAGE_HOST_SUFFIXES = [
  '.gazzettaobjects.it',
  '.gazzetta.it',
  '.rcsobjects.it',
  '.rcs.it',
];

const ALLOWED_ARTICLE_HOST_SUFFIXES = ['.gazzetta.it'];

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  euro: '€',
  agrave: 'à',
  egrave: 'è',
  eacute: 'é',
  igrave: 'ì',
  ograve: 'ò',
  ugrave: 'ù',
  Agrave: 'À',
  Egrave: 'È',
  Eacute: 'É',
  Igrave: 'Ì',
  Ograve: 'Ò',
  Ugrave: 'Ù',
};

export function decodeXmlEntities(input: string): string {
  if (!input) return '';
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : full;
    }
    if (entity.startsWith('#')) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : full;
    }
    return NAMED_HTML_ENTITIES[entity] ?? full;
  });
}

function unwrapCdata(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return match ? match[1] : trimmed;
}

export function stripHtmlToCleanText(raw: string): string {
  if (!raw) return '';
  const unwrapped = unwrapCdata(raw);
  const decodedFirst = decodeXmlEntities(unwrapped);
  const withoutTags = decodedFirst.replace(/<[^>]*>/g, ' ');
  return decodeXmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function extractTagValue(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

function extractAllTagValues(block: string, tagName: string): string[] {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi');
  const values: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    const cleaned = stripHtmlToCleanText(match[1]);
    if (cleaned) {
      values.push(cleaned);
    }
  }
  return values;
}

function extractMediaUrl(block: string): string | null {
  const patterns = [
    /<media:thumbnail\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
  ];
  for (const pattern of patterns) {
    const match = block.match(pattern);
    if (match?.[1]) {
      const sanitized = sanitizeHttpsUrl(decodeXmlEntities(match[1].trim()), ALLOWED_IMAGE_HOST_SUFFIXES);
      if (sanitized) return sanitized;
    }
  }
  return null;
}

function isAllowedHostname(hostname: string, suffixes: string[]): boolean {
  const lower = hostname.toLowerCase();
  return suffixes.some((suffix) => {
    const bare = suffix.startsWith('.') ? suffix.slice(1) : suffix;
    return lower === bare || lower.endsWith(suffix);
  });
}

function sanitizeHttpsUrl(rawUrl: string, allowedSuffixes: string[]): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedHostname(parsed.hostname, allowedSuffixes)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseRssDateIso(raw: string): string | null {
  if (!raw) return null;
  const ts = Date.parse(raw);
  if (Number.isNaN(ts)) return null;
  return new Date(ts).toISOString();
}

function buildDedupeKey(guid: string, link: string): string {
  const raw = (guid || link).trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    parsed.hash = '';
    return `${parsed.origin}${parsed.pathname}${parsed.search}`.toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

export function isFootballArticle(title: string, link: string, categories: string[]): boolean {
  const normLink = link.toLowerCase();
  if (normLink.includes('/calcio/') || normLink.includes('/calciomercato/')) {
    return true;
  }
  const normCombined = `${title} ${categories.join(' ')}`.toLowerCase();
  const footballKeywords = [
    'calcio',
    'serie a',
    'serie b',
    'serie c',
    'serie-c',
    'lega pro',
    'champions league',
    'europa league',
    'conference league',
    'coppa italia',
    'supercoppa',
    'mondiali',
    'europei',
    'nazionale',
    'fantanews',
    'calciomercato',
    'scudetto',
  ];
  return footballKeywords.some((kw) => normCombined.includes(kw));
}

export function parseGazzettaRssXml(
  xml: string,
  options?: { isGeneralLast?: boolean }
): {
  feedTitle: string;
  feedBuildDateIso: string | null;
  articles: OfficialNewsArticle[];
} {
  if (!xml || typeof xml !== 'string' || !xml.includes('<rss')) {
    throw new Error('Risposta RSS non valida dal feed ufficiale.');
  }

  const channelBlock = extractTagValue(xml, 'channel') || xml;
  const rawChannelHeader = channelBlock.split(/<item\b/i)[0] ?? channelBlock;
  const feedTitle = stripHtmlToCleanText(extractTagValue(rawChannelHeader, 'title')) || 'Gazzetta.it';
  const feedBuildDateIso = parseRssDateIso(
    stripHtmlToCleanText(extractTagValue(rawChannelHeader, 'lastBuildDate'))
  );

  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  const seenKeys = new Set<string>();
  const articles: OfficialNewsArticle[] = [];

  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(channelBlock)) !== null) {
    const itemXml = match[1];
    const title = stripHtmlToCleanText(extractTagValue(itemXml, 'title'));
    const rawLink = stripHtmlToCleanText(extractTagValue(itemXml, 'link'));
    const link = sanitizeHttpsUrl(rawLink, ALLOWED_ARTICLE_HOST_SUFFIXES);
    if (!title || !link) {
      continue;
    }

    const rawGuid = stripHtmlToCleanText(extractTagValue(itemXml, 'guid'));
    const guid = rawGuid || link;
    const dedupeKey = buildDedupeKey(guid, link);
    if (!dedupeKey || seenKeys.has(dedupeKey)) {
      continue;
    }

    const categories = Array.from(new Set(extractAllTagValues(itemXml, 'category')));

    if (options?.isGeneralLast && !isFootballArticle(title, link, categories)) {
      continue;
    }

    seenKeys.add(dedupeKey);

    const description = stripHtmlToCleanText(extractTagValue(itemXml, 'description')).slice(0, 3000);
    const pubDateRaw = stripHtmlToCleanText(extractTagValue(itemXml, 'pubDate'));
    const publishedAtIso = parseRssDateIso(pubDateRaw);
    const author = stripHtmlToCleanText(extractTagValue(itemXml, 'dc:creator')) || null;
    const imageUrl = extractMediaUrl(itemXml);

    articles.push({
      id: dedupeKey,
      guid,
      title,
      description,
      link,
      publishedAtIso,
      pubDateRaw,
      sourceName: OFFICIAL_GAZZETTA_SOURCE_NAME,
      author,
      categories,
      imageUrl,
    });

    if (articles.length >= MAX_NEWS_ARTICLES) {
      break;
    }
  }

  articles.sort((a, b) => {
    const tA = a.publishedAtIso ? Date.parse(a.publishedAtIso) : 0;
    const tB = b.publishedAtIso ? Date.parse(b.publishedAtIso) : 0;
    return tB - tA;
  });

  return {
    feedTitle,
    feedBuildDateIso,
    articles,
  };
}

async function defaultFetchRssXml(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RSS_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
        'User-Agent': 'FICUP-Portal/1.0 (+https://ficup.web.app)',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} dal feed RSS ufficiale Gazzetta.`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export class GazzettaNewsService {
  private readonly cache: ReadOnlyMemoryCache;
  private readonly fetcher: RssXmlFetcher;
  private lastUpstreamFetchMs = 0;

  constructor(
    cache: ReadOnlyMemoryCache = sharedOfficialCache,
    fetcher: RssXmlFetcher = defaultFetchRssXml
  ) {
    this.cache = cache;
    this.fetcher = fetcher;
  }

  public async getFootballNews(bypassCache = false): Promise<OfficialNewsResponse> {
    const cacheKey = 'official:rss:gazzetta_calcio_multi_v1';
    const existingCached = this.cache.get<Omit<OfficialNewsResponse, 'cacheHit'>>(cacheKey);

    if (bypassCache && existingCached) {
      const elapsed = Date.now() - this.lastUpstreamFetchMs;
      if (elapsed < REFRESH_COOLDOWN_MS) {
        return {
          ...existingCached,
          cacheHit: true,
        };
      }
    }

    if (bypassCache && (!existingCached || Date.now() - this.lastUpstreamFetchMs >= REFRESH_COOLDOWN_MS)) {
      const fresh = await this.fetchAndCacheFresh(cacheKey);
      return {
        ...fresh,
        cacheHit: false,
      };
    }

    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.news,
      async () => this.fetchFreshInternal()
    );

    return {
      ...value,
      cacheHit,
    };
  }

  private async fetchAndCacheFresh(
    cacheKey: string
  ): Promise<Omit<OfficialNewsResponse, 'cacheHit'>> {
    const value = await this.fetchFreshInternal();
    this.cache.set(cacheKey, value, CACHE_TTL_MS.news);
    return value;
  }

  private async fetchFreshInternal(): Promise<Omit<OfficialNewsResponse, 'cacheHit'>> {
    this.lastUpstreamFetchMs = Date.now();

    const results = await Promise.allSettled(
      OFFICIAL_GAZZETTA_FEEDS.map(async (feedMeta) => {
        const xml = await this.fetcher(feedMeta.url);
        const parsed = parseGazzettaRssXml(xml, { isGeneralLast: Boolean(feedMeta.isGeneralLast) });
        return { feedMeta, parsed };
      })
    );

    const successful = results.filter(
      (
        r
      ): r is PromiseFulfilledResult<{
        feedMeta: (typeof OFFICIAL_GAZZETTA_FEEDS)[number];
        parsed: ReturnType<typeof parseGazzettaRssXml>;
      }> => r.status === 'fulfilled'
    );

    if (successful.length === 0) {
      throw new Error('Tutti i feed ufficiali Gazzetta non sono al momento raggiungibili.');
    }

    const byDedupeKey = new Map<string, OfficialNewsArticle>();
    let latestBuildDate: string | null = null;

    for (const res of successful) {
      const { parsed } = res.value;
      if (parsed.feedBuildDateIso && (!latestBuildDate || parsed.feedBuildDateIso > latestBuildDate)) {
        latestBuildDate = parsed.feedBuildDateIso;
      }
      for (const article of parsed.articles) {
        const existing = byDedupeKey.get(article.id);
        if (!existing) {
          byDedupeKey.set(article.id, { ...article });
        } else {
          // Merge unique categories from all feeds
          const mergedCategories = Array.from(new Set([...existing.categories, ...article.categories]));
          byDedupeKey.set(article.id, {
            ...existing,
            categories: mergedCategories,
            imageUrl: existing.imageUrl || article.imageUrl,
            description:
              existing.description.length >= article.description.length
                ? existing.description
                : article.description,
          });
        }
      }
    }

    const mergedArticles = Array.from(byDedupeKey.values()).sort((a, b) => {
      const tA = a.publishedAtIso ? Date.parse(a.publishedAtIso) : 0;
      const tB = b.publishedAtIso ? Date.parse(b.publishedAtIso) : 0;
      return tB - tA;
    });

    return {
      ok: true,
      sourceName: OFFICIAL_GAZZETTA_SOURCE_NAME,
      sourceFeedUrl: OFFICIAL_GAZZETTA_RSS_URL,
      feedTitle: 'Rassegna Calcistica Gazzetta',
      feedBuildDateIso: latestBuildDate,
      fetchedAtIso: new Date().toISOString(),
      totalArticles: mergedArticles.length,
      articles: mergedArticles.slice(0, MAX_NEWS_ARTICLES),
    };
  }
}

export const defaultNewsService = new GazzettaNewsService();
