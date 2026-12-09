export interface RawClubLogoEntry {
  name: string;
  country_or_territory: string | null;
  category: string;
  league: string | null;
  png_url: string;
  source_page: string;
}

export interface RawClubLogosDataset {
  metadata?: {
    title?: string;
    source?: string;
    license_url?: string;
    license_note?: string;
    entries?: number;
  };
  logos: RawClubLogoEntry[];
}

export interface CleanClubLogoEntry {
  name: string;
  cleanName: string;
  country: string;
  league: string | null;
  pngUrl: string;
  sourcePage: string;
  aliases: string[];
}

export interface ClubLogoMatch {
  name: string;
  cleanName: string;
  country: string;
  league: string | null;
  pngUrl: string;
  sourcePage: string;
  matchedTerm: string;
  matchedFrom: 'category' | 'title' | 'description';
}

export interface ClubLogoIndex {
  sourceLabel: string;
  licenseUrl: string;
  entries: CleanClubLogoEntry[];
  byToken: Map<string, Array<{ entry: CleanClubLogoEntry; isExactName: boolean }>>;
}

const EXCLUDED_NAME_VARIANT_RE =
  /\b(historical|anniversary|no text|unofficial|white color|black color|white logo|black logo|alt logo|old logo|retro)\b|\(\d{4}/i;

const COMPETITION_NAME_RE =
  /\b(serie\s+[abcd]|ligue\s+[12]|bundesliga|premier\s+league|la\s+liga|eredivisie|super\s+league(?:\s+\d+)?|pro\s+league|football\s+league|championship|a-league|primera\s+divisi[oó]n|premijer\s+liga|liga\s+de\s+ascenso|liga\s+nusantara|ekstraklasa|allsvenskan|eliteserien|campeonato|champions\s+league|europa\s+league|conference\s+league|world\s+cup|copa\s+del\s+rey|coppa\s+italia|dfb\s+pokal|fa\s+cup|carabao\s+cup|community\s+shield|french\s+cup|belgian\s+cup|danish\s+cup|supercup|supercoppa|supercopa)\b/i;

const GENERIC_CUP_LEAGUE_END_RE = /\b(cup|coppa|coupe|pokal|shield|trophy|ta[cç]a)\s*$/i;

const CLUB_TYPE_PREFIX_RE =
  /^(AC|AS|SS|SSC|ACF|US|FC|CF|CD|CA|SD|UD|RC|RCD|SC|SK|FK|NK|GNK|SV|TSG|VfB|VfL|SL|OGC|RC|Stade|AS\s+Monaco|Racing)\s+/i;

const CLUB_TYPE_SUFFIX_RE =
  /\s+(FC|CF|SC|Calcio|Eindhoven|United\s+FC)$/i;

const CLUB_YEAR_SUFFIX_RE = /\s+(18|19|20)\d{2}$/;

// Generic single words that must NEVER trigger a match on their own without full club name
const BANNED_SINGLE_TOKENS = new Set([
  'real',
  'inter',
  'sport',
  'sporting',
  'club',
  'city',
  'united',
  'athletic',
  'atletico',
  'racing',
  'olympic',
  'olympique',
  'dynamo',
  'dinamo',
  'spartak',
  'nacional',
  'national',
  'central',
  'america',
  'union',
  'aurora',
  'freedom',
  'liberty',
  'san',
  'santa',
  'saint',
  'porto',
  'benfica',
  'nice',
  'pau',
  'are',
  'solo',
  'prima',
  'nuova',
  'nuovo',
  'stella',
  'italia',
  'europa',
  'coppa',
  'lega',
  'serie',
  'calcio',
  'junior',
  'youth',
  'next',
  'next gen',
  'women',
  'femminile',
]);

// Explicit exact single-word clubs that ARE primary club names (still subject to country/league disambiguation)
const ALLOWED_EXACT_PRIMARY_SINGLE_WORDS = new Set([
  'inter',
  'milan',
  'juventus',
  'napoli',
  'atalanta',
  'lazio',
  'bologna',
  'fiorentina',
  'torino',
  'genoa',
  'cagliari',
  'parma',
  'udinese',
  'lecce',
  'sassuolo',
  'venezia',
  'empoli',
  'palermo',
  'sampdoria',
  'bari',
  'brescia',
  'modena',
  'pisa',
  'cremonese',
  'spezia',
  'catanzaro',
  'arsenal',
  'chelsea',
  'tottenham',
  'everton',
  'newcastle',
  'fulham',
  'brighton',
  'brentford',
  'bournemouth',
  'barcelona',
  'sevilla',
  'valencia',
  'villarreal',
  'betis',
  'osasuna',
  'getafe',
  'girona',
  'psg',
  'marseille',
  'lyon',
  'monaco',
  'lille',
  'lens',
  'rennes',
  'ajax',
  'feyenoord',
  'psv',
  'galatasaray',
  'fenerbahce',
  'besiktas',
  'celtic',
  'rangers',
]);

const GENERIC_RSS_CATEGORY_SEGMENTS = new Set([
  'calcio',
  'calciomercato',
  'serie a',
  'serie b',
  'serie c',
  'coppe',
  'champions league',
  'europa league',
  'conference league',
  'coppa italia',
  'supercoppa italiana',
  'estero',
  'premier league',
  'liga',
  'la liga',
  'bundesliga',
  'ligue 1',
  'nazionale',
  'mondiali',
  'europei',
  'arbitri',
  'moviola',
  'fantacalcio',
  'probabili formazioni',
  'pagelle',
  'storie',
  'video',
]);

function normalizeTextForCompare(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidHttpsFootballLogosUrl(url: string, requiredHost: string): boolean {
  if (!url || url === '--') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === requiredHost;
  } catch {
    return false;
  }
}

export function cleanClubLogoName(rawName: string): string {
  return rawName
    .replace(/\s+Logo$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isEligibleClubLogoEntry(entry: RawClubLogoEntry): boolean {
  if (!entry || entry.category !== 'club_or_other_logo') {
    return false;
  }
  if (
    !isValidHttpsFootballLogosUrl(entry.png_url, 'assets.football-logos.cc') ||
    !isValidHttpsFootballLogosUrl(entry.source_page, 'football-logos.cc')
  ) {
    return false;
  }

  // Variants, historical, monochrome, anniversary logos use `--` in football-logos.cc PNG filenames
  if (/--/.test(entry.png_url)) {
    return false;
  }

  const rawName = (entry.name || '').trim();
  if (!rawName || EXCLUDED_NAME_VARIANT_RE.test(rawName)) {
    return false;
  }

  const cleanName = cleanClubLogoName(rawName);
  if (!cleanName) {
    return false;
  }

  // Exclude league / competition entries whose name equals their league or competition title
  const normClean = normalizeTextForCompare(cleanName);
  const normLeague = entry.league ? normalizeTextForCompare(entry.league) : '';
  if (normLeague && (normClean === normLeague || normClean.endsWith(` ${normLeague}`))) {
    return false;
  }

  if (COMPETITION_NAME_RE.test(cleanName)) {
    return false;
  }
  if (GENERIC_CUP_LEAGUE_END_RE.test(cleanName) && !entry.league) {
    return false;
  }

  // Exclude reserve/youth/women teams from matching ambiguous club tokens by keeping full name only
  return true;
}

function extractSafeAliases(cleanName: string): string[] {
  const aliases = new Set<string>();
  const normFull = normalizeTextForCompare(cleanName);
  aliases.add(normFull);

  // Skip generating stripped aliases for B-teams / Youth / Next Gen / Women squads
  if (/\b(next gen|castilla|atlético b|b|ii|u23|u21|u19|women|ladies|femminile)\b/i.test(cleanName)) {
    return Array.from(aliases);
  }

  const variants = new Set<string>([cleanName]);

  const noPrefix = cleanName.replace(CLUB_TYPE_PREFIX_RE, '').trim();
  if (noPrefix && noPrefix !== cleanName) variants.add(noPrefix);

  const noSuffix = cleanName.replace(CLUB_TYPE_SUFFIX_RE, '').trim();
  if (noSuffix && noSuffix !== cleanName) variants.add(noSuffix);

  const noBoth = noPrefix.replace(CLUB_TYPE_SUFFIX_RE, '').trim();
  if (noBoth && noBoth !== cleanName) variants.add(noBoth);

  for (const v of Array.from(variants)) {
    const noYear = v.replace(CLUB_YEAR_SUFFIX_RE, '').trim();
    if (noYear && noYear !== v) variants.add(noYear);
  }

  // Italian shorthand: "Hellas Verona" -> "Verona"
  if (normFull === 'hellas verona') {
    variants.add('Verona');
  }

  for (const variant of variants) {
    const norm = normalizeTextForCompare(variant);
    if (!norm || norm.length < 3) continue;

    // Never register banned single generic tokens unless it's the exact full club name in the allowlist
    if (!norm.includes(' ') && BANNED_SINGLE_TOKENS.has(norm)) {
      if (norm === normFull && ALLOWED_EXACT_PRIMARY_SINGLE_WORDS.has(norm)) {
        aliases.add(norm);
      }
      continue;
    }

    aliases.add(norm);
  }

  return Array.from(aliases);
}

export function buildClubLogoIndex(dataset: RawClubLogosDataset): ClubLogoIndex {
  const rawLogos = Array.isArray(dataset?.logos) ? dataset.logos : [];
  const entries: CleanClubLogoEntry[] = [];
  const byToken = new Map<string, Array<{ entry: CleanClubLogoEntry; isExactName: boolean }>>();

  for (const raw of rawLogos) {
    if (!isEligibleClubLogoEntry(raw)) continue;

    const cleanName = cleanClubLogoName(raw.name);
    const normClean = normalizeTextForCompare(cleanName);
    const aliases = extractSafeAliases(cleanName);

    const cleanEntry: CleanClubLogoEntry = {
      name: raw.name,
      cleanName,
      country: (raw.country_or_territory || '').trim(),
      league: raw.league ? raw.league.trim() : null,
      pngUrl: raw.png_url,
      sourcePage: raw.source_page,
      aliases,
    };
    entries.push(cleanEntry);

    for (const token of aliases) {
      const list = byToken.get(token) ?? [];
      list.push({
        entry: cleanEntry,
        isExactName: token === normClean,
      });
      byToken.set(token, list);
    }
  }

  return {
    sourceLabel: dataset?.metadata?.source || 'football-logos.cc',
    licenseUrl: dataset?.metadata?.license_url || 'https://football-logos.cc/license/',
    entries,
    byToken,
  };
}

interface DisambiguationContext {
  countryHints: Set<string>;
  leagueHints: Set<string>;
  categoryClubTerms: string[];
}

function extractDisambiguationContext(
  title: string,
  description: string,
  categories: string[]
): DisambiguationContext {
  const countryHints = new Set<string>();
  const leagueHints = new Set<string>();
  const categoryClubTerms: string[] = [];

  for (const cat of categories) {
    const parts = cat
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      const normPart = normalizeTextForCompare(part);
      if (normPart === 'serie a' || normPart === 'serie b') {
        countryHints.add('Italy');
        leagueHints.add('Serie A');
        leagueHints.add('Serie B');
      } else if (normPart === 'coppa italia' || normPart === 'supercoppa italiana') {
        countryHints.add('Italy');
        leagueHints.add('Serie A');
        leagueHints.add('Serie B');
      } else if (normPart === 'premier league' || normPart === 'fa cup') {
        countryHints.add('England');
        leagueHints.add('English Premier League');
      } else if (normPart === 'liga' || normPart === 'la liga' || normPart === 'copa del rey') {
        countryHints.add('Spain');
        leagueHints.add('La Liga');
      } else if (normPart === 'bundesliga') {
        countryHints.add('Germany');
        leagueHints.add('Bundesliga');
      } else if (normPart === 'ligue 1') {
        countryHints.add('France');
        leagueHints.add('Ligue 1');
      } else if (!GENERIC_RSS_CATEGORY_SEGMENTS.has(normPart) && part.length >= 3) {
        categoryClubTerms.push(part);
      }
    }
  }

  const combined = normalizeTextForCompare(`${title} ${description} ${categories.join(' ')}`);
  if (/\bserie\s+a\b|\bserie\s+b\b|\bcoppa\s+italia\b|\bscudetto\b/.test(combined)) {
    countryHints.add('Italy');
    leagueHints.add('Serie A');
    leagueHints.add('Serie B');
  }
  if (/\bpremier\s+league\b|\bfa\s+cup\b/.test(combined)) {
    countryHints.add('England');
    leagueHints.add('English Premier League');
  }
  if (/\bla\s+liga\b|\bcopa\s+del\s+rey\b/.test(combined)) {
    countryHints.add('Spain');
    leagueHints.add('La Liga');
  }
  if (/\bbundesliga\b|\bdfb[\s-]+pokal\b/.test(combined)) {
    countryHints.add('Germany');
    leagueHints.add('Bundesliga');
  }
  if (/\bligue\s+1\b/.test(combined)) {
    countryHints.add('France');
    leagueHints.add('Ligue 1');
  }
  if (/\beredivisie\b/.test(combined)) {
    countryHints.add('Netherlands');
    leagueHints.add('Eredivisie');
  }

  return { countryHints, leagueHints, categoryClubTerms };
}

function resolveUnambiguousCandidate(
  candidates: Array<{ entry: CleanClubLogoEntry; isExactName: boolean }>,
  ctx: DisambiguationContext
): CleanClubLogoEntry | null {
  if (candidates.length === 0) return null;

  // Deduplicate by pngUrl
  const uniqueMap = new Map<string, { entry: CleanClubLogoEntry; isExactName: boolean }>();
  for (const item of candidates) {
    const existing = uniqueMap.get(item.entry.pngUrl);
    if (!existing || (item.isExactName && !existing.isExactName)) {
      uniqueMap.set(item.entry.pngUrl, item);
    }
  }
  const unique = Array.from(uniqueMap.values());

  // 1. Prefer exact primary club name matches when available (e.g., "Juventus" over "Juventus Next Gen")
  const exactOnly = unique.filter((c) => c.isExactName);
  const workingPool = exactOnly.length > 0 ? exactOnly : unique;

  if (workingPool.length === 1) {
    return workingPool[0].entry;
  }

  // 2. Disambiguate with country hints
  if (ctx.countryHints.size > 0) {
    const byCountry = workingPool.filter((c) => ctx.countryHints.has(c.entry.country));
    if (byCountry.length === 1) {
      return byCountry[0].entry;
    }
    if (byCountry.length > 1 && ctx.leagueHints.size > 0) {
      const byCountryAndLeague = byCountry.filter(
        (c) => c.entry.league !== null && ctx.leagueHints.has(c.entry.league)
      );
      if (byCountryAndLeague.length === 1) {
        return byCountryAndLeague[0].entry;
      }
    }
  }

  // 3. Disambiguate with league hints
  if (ctx.leagueHints.size > 0) {
    const byLeague = workingPool.filter(
      (c) => c.entry.league !== null && ctx.leagueHints.has(c.entry.league)
    );
    if (byLeague.length === 1) {
      return byLeague[0].entry;
    }
  }

  // Ambiguous: do not guess
  return null;
}

function findMatchedTokensInText(text: string): Array<{ raw: string; normalized: string; index: number }> {
  if (!text) return [];

  // Extract capitalized word sequences (up to 4 words) to avoid matching ordinary lowercase Italian words
  const matches: Array<{ raw: string; normalized: string; index: number }> = [];
  // Also run a sliding window across capitalized sequences so "Roma-Napoli" or "Inter, Milan e Juventus" split cleanly
  const segmentRegex = /[A-ZÀÈÉÌÒÙ][A-Za-zÀ-ÿ0-9'’]*(?:\s+(?:[A-ZÀÈÉÌÒÙ][A-Za-zÀ-ÿ0-9'’]*|\d{4}|da|de|del|di|e)){0,3}/g;

  const pushHit = (raw: string, index: number) => {
    const normalized = normalizeTextForCompare(raw);
    if (normalized.length >= 3) {
      matches.push({ raw, normalized, index });
    }
  };

  let m: RegExpExecArray | null;
  while ((m = segmentRegex.exec(text)) !== null) {
    const fullSpan = m[0];
    const startIndex = m.index;
    const tokens = fullSpan.split(/\s+/);
    // Try longest n-grams first inside this capitalized span
    for (let len = Math.min(tokens.length, 4); len >= 1; len -= 1) {
      for (let i = 0; i <= tokens.length - len; i += 1) {
        const sub = tokens.slice(i, i + len).join(' ');
        pushHit(sub, startIndex + i);
      }
    }
  }

  // Prefer earlier position in text, then longer phrase
  matches.sort((a, b) => {
    if (a.index !== b.index) return a.index - b.index;
    return b.normalized.length - a.normalized.length;
  });

  return matches;
}

export function matchClubLogoFromIndex(
  index: ClubLogoIndex,
  article: { title: string; description?: string; categories?: string[] }
): ClubLogoMatch | null {
  const title = (article.title || '').trim();
  const description = (article.description || '').trim();
  const categories = Array.isArray(article.categories) ? article.categories : [];
  const ctx = extractDisambiguationContext(title, description, categories);

  // 1. Check explicit RSS category club segment first (e.g., "Calcio/Serie A/Roma")
  for (const catTerm of ctx.categoryClubTerms) {
    const normTerm = normalizeTextForCompare(catTerm);
    const candidates = index.byToken.get(normTerm);
    if (!candidates) continue;
    const resolved = resolveUnambiguousCandidate(candidates, ctx);
    if (resolved) {
      return {
        name: resolved.name,
        cleanName: resolved.cleanName,
        country: resolved.country,
        league: resolved.league,
        pngUrl: resolved.pngUrl,
        sourcePage: resolved.sourcePage,
        matchedTerm: catTerm,
        matchedFrom: 'category',
      };
    }
  }

  // 2. Scan article title for unambiguous club match (earliest & most specific first)
  const titleCandidates = findMatchedTokensInText(title);
  for (const hit of titleCandidates) {
    const pool = index.byToken.get(hit.normalized);
    if (!pool) continue;
    const resolved = resolveUnambiguousCandidate(pool, ctx);
    if (resolved) {
      return {
        name: resolved.name,
        cleanName: resolved.cleanName,
        country: resolved.country,
        league: resolved.league,
        pngUrl: resolved.pngUrl,
        sourcePage: resolved.sourcePage,
        matchedTerm: hit.raw,
        matchedFrom: 'title',
      };
    }
  }

  // 3. Scan article description
  if (description) {
    const descCandidates = findMatchedTokensInText(description);
    for (const hit of descCandidates) {
      const pool = index.byToken.get(hit.normalized);
      if (!pool) continue;
      const resolved = resolveUnambiguousCandidate(pool, ctx);
      if (resolved) {
        return {
          name: resolved.name,
          cleanName: resolved.cleanName,
          country: resolved.country,
          league: resolved.league,
          pngUrl: resolved.pngUrl,
          sourcePage: resolved.sourcePage,
          matchedTerm: hit.raw,
          matchedFrom: 'description',
        };
      }
    }
  }

  return null;
}

let cachedIndexPromise: Promise<ClubLogoIndex> | null = null;
let resolvedIndex: ClubLogoIndex | null = null;

export function getClubLogosDatasetUrl(): string {
  const base = import.meta.env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/aistudio/jsonloghi_e53c652e.json`;
}

export async function loadClubLogoIndex(): Promise<ClubLogoIndex> {
  if (resolvedIndex) {
    return resolvedIndex;
  }
  if (cachedIndexPromise) {
    return cachedIndexPromise;
  }

  cachedIndexPromise = (async () => {
    const res = await fetch(getClubLogosDatasetUrl(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Impossibile caricare l'indice stemmi (HTTP ${res.status}).`);
    }
    const raw = (await res.json()) as RawClubLogosDataset;
    const idx = buildClubLogoIndex(raw);
    resolvedIndex = idx;
    return idx;
  })().catch((err) => {
    cachedIndexPromise = null;
    throw err;
  });

  return cachedIndexPromise;
}
