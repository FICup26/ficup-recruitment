import { resolveOfficialBridgeBaseUrl } from './officialFicupClient';

export interface OfficialRssFeedSource {
  id: string;
  name: string;
  url: string;
  isGeneralLast?: boolean;
}

export const OFFICIAL_GAZZETTA_FEEDS: readonly OfficialRssFeedSource[] = [
  { id: 'last', name: 'Tutte le notizie', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/last.xml', isGeneralLast: true },
  { id: 'calcio', name: 'Calcio', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio.xml' },
  { id: 'serie_a', name: 'Serie A', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio/Serie-A.xml' },
  { id: 'serie_b', name: 'Serie B', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio/Serie-B.xml' },
  { id: 'calciomercato', name: 'Calciomercato', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calciomercato.xml' },
  { id: 'estero', name: 'Calcio Estero', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio/Estero.xml' },
  { id: 'coppe', name: 'Coppe', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio/coppe.xml' },
  { id: 'nazionali', name: 'Nazionali', url: 'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio/nazionali.xml' },
] as const;

export const OFFICIAL_GAZZETTA_RSS_URL =
  'https://www.gazzetta.it/dynamic-feed/rss/section/Calcio.xml';
export const OFFICIAL_GAZZETTA_SOURCE_NAME = 'La Gazzetta dello Sport';
export const NEWS_AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const REQUEST_TIMEOUT_MS = 10_000;
const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;
const NEWS_STORAGE_KEY = 'ficup_news_cache_v2';
const MAX_STORED_ARTICLES = 250;

const ALLOWED_ARTICLE_HOST_SUFFIXES = ['.gazzetta.it'];
const ALLOWED_IMAGE_HOST_SUFFIXES = [
  '.gazzettaobjects.it',
  '.gazzetta.it',
  '.rcsobjects.it',
  '.rcs.it',
];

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

export interface OfficialNewsFeedPayload {
  sourceName: string;
  sourceFeedUrl: string;
  feedTitle: string;
  feedBuildDateIso: string | null;
  fetchedAtIso: string;
  cacheHit: boolean;
  via: 'cloud_functions' | 'rss_direct';
  totalArticles: number;
  articles: OfficialNewsArticle[];
}

export type NewsCategoryFilter =
  | 'tutte'
  | 'serie_a'
  | 'serie_b'
  | 'serie_c'
  | 'calciomercato'
  | 'coppe'
  | 'estero'
  | 'nazionali';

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

export function matchArticleCategoryFilter(
  article: OfficialNewsArticle,
  filter: NewsCategoryFilter
): boolean {
  if (filter === 'tutte') return true;
  const cats = article.categories.map((c) => c.toLowerCase());
  const link = (article.link || '').toLowerCase();
  const title = (article.title || '').toLowerCase();
  const combined = `${title} ${cats.join(' ')} ${link}`;

  if (filter === 'serie_c') {
    return /serie[- ]?c|lega[- ]?pro/i.test(combined);
  }
  if (filter === 'serie_b') {
    return /serie[- ]?b\b/i.test(combined) && !/serie[- ]?c/i.test(combined);
  }
  if (filter === 'serie_a') {
    return /serie[- ]?a\b/i.test(combined);
  }
  if (filter === 'calciomercato') {
    return /calciomercato|mercato\b/i.test(combined);
  }
  if (filter === 'coppe') {
    return /coppe|champions|europa league|conference league|coppa italia|supercoppa/i.test(combined);
  }
  if (filter === 'estero') {
    return /estero|premier league|la liga|liga\b|bundesliga|ligue 1|eredivisie/i.test(combined);
  }
  if (filter === 'nazionali') {
    return /nazionali|nazionale|mondiali|europei|nations league/i.test(combined);
  }
  return true;
}

export class NewsFeedError extends Error {
  public readonly code: string;
  public readonly status?: number;

  constructor(message: string, code: string, status?: number) {
    super(message);
    this.name = 'NewsFeedError';
    this.code = code;
    this.status = status;
  }
}

let memoryNewsCache: { value: OfficialNewsFeedPayload; expiresAt: number } | null = null;
let inFlightNewsPromise: Promise<OfficialNewsFeedPayload> | null = null;

function isAllowedHostname(hostname: string, suffixes: string[]): boolean {
  const lower = hostname.toLowerCase();
  return suffixes.some((suffix) => {
    const bare = suffix.startsWith('.') ? suffix.slice(1) : suffix;
    return lower === bare || lower.endsWith(suffix);
  });
}

export function sanitizeTrustedHttpsUrl(
  rawUrl: string | null | undefined,
  allowedSuffixes: string[]
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedHostname(parsed.hostname, allowedSuffixes)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildNewsDedupeKey(guid: string, link: string): string {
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

export function stripHtmlToCleanText(raw: string): string {
  if (!raw) return '';
  if (typeof DOMParser !== 'undefined') {
    try {
      const htmlDoc = new DOMParser().parseFromString(raw, 'text/html');
      const text = htmlDoc.body?.textContent ?? '';
      return text.replace(/\s+/g, ' ').trim();
    } catch {
      // Fall back to regex stripping below
    }
  }
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseDateIso(raw: string): string | null {
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

export function mergeDeduplicatedNews(
  existing: OfficialNewsArticle[],
  incoming: OfficialNewsArticle[]
): OfficialNewsArticle[] {
  const map = new Map<string, OfficialNewsArticle>();

  for (const item of incoming) {
    const key = buildNewsDedupeKey(item.guid, item.link) || item.id;
    if (!key) continue;
    map.set(key, {
      ...item,
      id: key,
    });
  }

  for (const prev of existing) {
    const key = buildNewsDedupeKey(prev.guid, prev.link) || prev.id;
    if (!key) continue;
    const current = map.get(key);
    if (!current) {
      map.set(key, { ...prev, id: key });
    } else {
      // Merge unique categories and preserve longest description/valid image
      const mergedCats = Array.from(new Set([...current.categories, ...prev.categories]));
      map.set(key, {
        ...current,
        categories: mergedCats,
        imageUrl: current.imageUrl || prev.imageUrl,
        description: current.description.length >= prev.description.length ? current.description : prev.description,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => {
      const tA = a.publishedAtIso ? Date.parse(a.publishedAtIso) : 0;
      const tB = b.publishedAtIso ? Date.parse(b.publishedAtIso) : 0;
      return tB - tA;
    })
    .slice(0, MAX_STORED_ARTICLES);
}

function getDirectChildText(parent: Element, tagName: string): string {
  const nodes = parent.getElementsByTagName(tagName);
  if (!nodes || nodes.length === 0) return '';
  return (nodes[0].textContent ?? '').trim();
}

function extractImageFromItemElement(itemEl: Element): string | null {
  const candidateTagNames = ['media:thumbnail', 'media:content', 'enclosure'];
  for (const tag of candidateTagNames) {
    const els = itemEl.getElementsByTagName(tag);
    for (let i = 0; i < els.length; i += 1) {
      const urlAttr = els[i].getAttribute('url');
      const sanitized = sanitizeTrustedHttpsUrl(urlAttr, ALLOWED_IMAGE_HOST_SUFFIXES);
      if (sanitized) return sanitized;
    }
  }

  const allChildren = itemEl.children;
  for (let i = 0; i < allChildren.length; i += 1) {
    const el = allChildren[i];
    if (
      el.localName === 'thumbnail' ||
      el.localName === 'content' ||
      el.localName === 'enclosure'
    ) {
      const sanitized = sanitizeTrustedHttpsUrl(
        el.getAttribute('url'),
        ALLOWED_IMAGE_HOST_SUFFIXES
      );
      if (sanitized) return sanitized;
    }
  }

  return null;
}

export function parseGazzettaRssXmlInBrowser(
  xmlText: string,
  options?: { isGeneralLast?: boolean }
): {
  feedTitle: string;
  feedBuildDateIso: string | null;
  articles: OfficialNewsArticle[];
} {
  if (!xmlText || !xmlText.includes('<rss')) {
    throw new NewsFeedError('Formato notizie non valido.', 'INVALID_RSS_XML');
  }

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
  const parserError = xmlDoc.getElementsByTagName('parsererror');
  if (parserError.length > 0) {
    throw new NewsFeedError('Impossibile leggere i dati delle notizie.', 'RSS_PARSE_ERROR');
  }

  const channel = xmlDoc.getElementsByTagName('channel')[0];
  if (!channel) {
    throw new NewsFeedError('Elenco notizie non trovato.', 'RSS_CHANNEL_MISSING');
  }

  const feedTitle = stripHtmlToCleanText(getDirectChildText(channel, 'title')) || 'Calcio';
  const feedBuildDateIso = parseDateIso(getDirectChildText(channel, 'lastBuildDate'));

  const rawItems = Array.from(channel.getElementsByTagName('item'));
  const seenKeys = new Set<string>();
  const articles: OfficialNewsArticle[] = [];

  for (const itemEl of rawItems) {
    const title = stripHtmlToCleanText(getDirectChildText(itemEl, 'title'));
    const rawLink = getDirectChildText(itemEl, 'link');
    const link = sanitizeTrustedHttpsUrl(rawLink, ALLOWED_ARTICLE_HOST_SUFFIXES);
    if (!title || !link) continue;

    const guid = getDirectChildText(itemEl, 'guid') || link;
    const dedupeKey = buildNewsDedupeKey(guid, link);
    if (!dedupeKey || seenKeys.has(dedupeKey)) continue;

    const categoryEls = Array.from(itemEl.getElementsByTagName('category'));
    const categories = Array.from(
      new Set(
        categoryEls
          .map((el) => stripHtmlToCleanText(el.textContent ?? ''))
          .filter(Boolean)
      )
    );

    if (options?.isGeneralLast && !isFootballArticle(title, link, categories)) {
      continue;
    }

    seenKeys.add(dedupeKey);

    const description = stripHtmlToCleanText(getDirectChildText(itemEl, 'description')).slice(0, 3000);
    const pubDateRaw = getDirectChildText(itemEl, 'pubDate');
    const publishedAtIso = parseDateIso(pubDateRaw);
    const author =
      stripHtmlToCleanText(getDirectChildText(itemEl, 'dc:creator')) ||
      stripHtmlToCleanText(getDirectChildText(itemEl, 'creator')) ||
      null;

    const imageUrl = extractImageFromItemElement(itemEl);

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
  }

  return {
    feedTitle,
    feedBuildDateIso,
    articles,
  };
}

export function readStaleNewsCache(): OfficialNewsFeedPayload | null {
  if (memoryNewsCache?.value) {
    return memoryNewsCache.value;
  }
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(NEWS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfficialNewsFeedPayload;
    if (!parsed || !Array.isArray(parsed.articles) || parsed.articles.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeNewsCache(payload: OfficialNewsFeedPayload): void {
  memoryNewsCache = {
    value: payload,
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(NEWS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

async function fetchViaCloudFunctions(bypassCache: boolean): Promise<OfficialNewsFeedPayload> {
  const baseUrl = resolveOfficialBridgeBaseUrl();
  if (!baseUrl) {
    throw new NewsFeedError('Bridge Cloud Functions non attivo.', 'BRIDGE_NOT_CONFIGURED');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const suffix = bypassCache ? '/news?refresh=true' : '/news';
    const res = await fetch(`${baseUrl}${suffix}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new NewsFeedError(
        `Endpoint notizie Cloud Functions HTTP ${res.status}.`,
        res.status === 404 ? 'ENDPOINT_NOT_DEPLOYED' : `HTTP_${res.status}`,
        res.status
      );
    }

    const body = (await res.json()) as {
      ok?: boolean;
      sourceName?: string;
      sourceFeedUrl?: string;
      feedTitle?: string;
      feedBuildDateIso?: string | null;
      fetchedAtIso?: string;
      cacheHit?: boolean;
      articles?: OfficialNewsArticle[];
    };

    if (!body || body.ok !== true || !Array.isArray(body.articles)) {
      throw new NewsFeedError('Risposta notizie dal backend non valida.', 'INVALID_API_RESPONSE');
    }

    const sanitizedArticles = body.articles
      .map((item): OfficialNewsArticle | null => {
        const link = sanitizeTrustedHttpsUrl(item.link, ALLOWED_ARTICLE_HOST_SUFFIXES);
        if (!item.title || !link) return null;
        const guid = item.guid || link;
        const id = buildNewsDedupeKey(guid, link);
        if (!id) return null;
        return {
          id,
          guid,
          title: item.title,
          description: item.description || '',
          link,
          publishedAtIso: item.publishedAtIso ?? null,
          pubDateRaw: item.pubDateRaw || '',
          sourceName: item.sourceName || OFFICIAL_GAZZETTA_SOURCE_NAME,
          author: item.author ?? null,
          categories: Array.isArray(item.categories) ? item.categories : [],
          imageUrl: sanitizeTrustedHttpsUrl(item.imageUrl, ALLOWED_IMAGE_HOST_SUFFIXES),
        };
      })
      .filter((item): item is OfficialNewsArticle => item !== null);

    return {
      sourceName: body.sourceName || OFFICIAL_GAZZETTA_SOURCE_NAME,
      sourceFeedUrl: body.sourceFeedUrl || OFFICIAL_GAZZETTA_RSS_URL,
      feedTitle: body.feedTitle || 'Calcio',
      feedBuildDateIso: body.feedBuildDateIso ?? null,
      fetchedAtIso: body.fetchedAtIso || new Date().toISOString(),
      cacheHit: Boolean(body.cacheHit),
      via: 'cloud_functions',
      totalArticles: sanitizedArticles.length,
      articles: sanitizedArticles,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchDirectOfficialRss(): Promise<OfficialNewsFeedPayload> {
  const fetchSingleFeed = async (feedMeta: (typeof OFFICIAL_GAZZETTA_FEEDS)[number]) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(feedMeta.url, {
        method: 'GET',
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const xml = await res.text();
      return parseGazzettaRssXmlInBrowser(xml, { isGeneralLast: Boolean(feedMeta.isGeneralLast) });
    } finally {
      window.clearTimeout(timer);
    }
  };

  const settled = await Promise.allSettled(
    OFFICIAL_GAZZETTA_FEEDS.map((f) => fetchSingleFeed(f))
  );

  const successful = settled.filter(
    (r): r is PromiseFulfilledResult<ReturnType<typeof parseGazzettaRssXmlInBrowser>> =>
      r.status === 'fulfilled'
  );

  if (successful.length === 0) {
    throw new NewsFeedError('Notizie calcio momentaneamente non raggiungibili.', 'RSS_NETWORK_ERROR');
  }

  const byDedupeKey = new Map<string, OfficialNewsArticle>();
  let latestBuildDate: string | null = null;

  for (const { value } of successful) {
    if (value.feedBuildDateIso && (!latestBuildDate || value.feedBuildDateIso > latestBuildDate)) {
      latestBuildDate = value.feedBuildDateIso;
    }
    for (const article of value.articles) {
      const existing = byDedupeKey.get(article.id);
      if (!existing) {
        byDedupeKey.set(article.id, { ...article });
      } else {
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
    sourceName: OFFICIAL_GAZZETTA_SOURCE_NAME,
    sourceFeedUrl: OFFICIAL_GAZZETTA_RSS_URL,
    feedTitle: 'Rassegna Calcistica',
    feedBuildDateIso: latestBuildDate,
    fetchedAtIso: new Date().toISOString(),
    cacheHit: false,
    via: 'rss_direct',
    totalArticles: mergedArticles.length,
    articles: mergedArticles.slice(0, MAX_STORED_ARTICLES),
  };
}

export async function fetchOfficialFootballNews(
  bypassCache = false
): Promise<OfficialNewsFeedPayload> {
  if (!bypassCache && memoryNewsCache && Date.now() < memoryNewsCache.expiresAt) {
    return {
      ...memoryNewsCache.value,
      cacheHit: true,
    };
  }

  if (inFlightNewsPromise) {
    return inFlightNewsPromise;
  }

  const task = (async (): Promise<OfficialNewsFeedPayload> => {
    let payload: OfficialNewsFeedPayload | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        payload = await fetchViaCloudFunctions(bypassCache);
      } catch {
        payload = await fetchDirectOfficialRss();
      }
    } else {
      payload = await fetchDirectOfficialRss();
    }

    const previous = readStaleNewsCache();
    const mergedArticles = previous
      ? mergeDeduplicatedNews(previous.articles, payload.articles)
      : mergeDeduplicatedNews([], payload.articles);

    const finalPayload: OfficialNewsFeedPayload = {
      ...payload,
      totalArticles: mergedArticles.length,
      articles: mergedArticles,
    };

    writeNewsCache(finalPayload);
    return finalPayload;
  })().finally(() => {
    inFlightNewsPromise = null;
  });

  inFlightNewsPromise = task;
  return task;
}
