import { ReadOnlyMemoryCache, sharedOfficialCache } from './cache';
import { CACHE_TTL_MS, OFFICIAL_HUB_SOURCES } from './config';

export interface SerieATeamRef {
  teamId: string;
  name: string;
  shortName: string;
  teamCode: string;
  crestUrl: string;
}

export type DisciplineCategory =
  | 'indisponibile'
  | 'in_dubbio'
  | 'squalificato'
  | 'diffidato'
  | 'altro';

export interface DisciplineEntry {
  playerName: string;
  detail: string | null;
  category: DisciplineCategory;
}

export interface RunoffEntry {
  leftPlayer: string;
  rightPlayer: string;
  leftPct: number | null;
  rightPct: number | null;
  raw: string;
}

export interface BenchedPlayerEntry {
  number: string | null;
  name: string;
}

export interface LineupPlayer {
  name: string;
  number: string | null;
  formationPlace: number;
}

export interface TeamLineupData {
  teamId: string;
  teamName: string;
  crestUrl: string;
  formationSchema: string;
  coach: string;
  description: string;
  players: LineupPlayer[];
  benched: BenchedPlayerEntry[];
  runoffs: RunoffEntry[];
  discipline: DisciplineEntry[];
}

export type MatchGoalType = 'Goal' | 'Penalty' | 'Own';

export interface MatchGoalEvent {
  playerName: string;
  formatName: string;
  minute: string;
  goalType: MatchGoalType;
}

export type MatchLineupAvailability = 'published' | 'unpublished' | 'error';

export interface HubMatchFixture {
  matchId: string;
  competitionDay: number;
  dateIso: string;
  utcDateIso: string;
  dateDay: string;
  timeLabel: string;
  venue: string | null;
  city: string | null;
  status: string;
  homeTeam: SerieATeamRef & { score: number | null; goals: MatchGoalEvent[] };
  awayTeam: SerieATeamRef & { score: number | null; goals: MatchGoalEvent[] };
  lineupAvailability: MatchLineupAvailability;
  publishedDateIso: string | null;
  isOfficialOpta: boolean;
  lineup: {
    homeTeam: TeamLineupData;
    awayTeam: TeamLineupData;
  } | null;
}

export interface HubMatchdayBundle {
  day: number;
  totalMatches: number;
  publishedLineupsCount: number;
  hasPublishedLineups: boolean;
  isActiveProbFormDay: boolean;
  probFormLastUpdateText: string | null;
  matches: HubMatchFixture[];
  fetchedAtIso: string;
}

export type QualificationType =
  | 'Champions_League'
  | 'Europa_Cup'
  | 'Conference_League_Qualifying'
  | 'Relegation';

export interface StandingsFormMatch {
  result: 'W' | 'D' | 'L';
  homeTeamName: string;
  awayTeamName: string;
  homeScore: string;
  awayScore: string;
  dateIso: string;
}

export interface SerieAStandingsRow {
  position: number;
  teamId: string;
  teamName: string;
  crestUrl: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsMade: number;
  goalsConceded: number;
  goalDiff: number;
  points: number;
  pointsDeduction: number | null;
  qualification: QualificationType | null;
  form: StandingsFormMatch[];
}

export interface HubStandingsData {
  competitionDay: number;
  lastUpdateIso: string | null;
  fetchedAtIso: string;
  general: SerieAStandingsRow[];
  home: SerieAStandingsRow[];
  away: SerieAStandingsRow[];
}

export interface HubCalendarSummary {
  seasonLabel: string;
  seasonName: string;
  currentDay: number;
  numberDays: number;
  teams: SerieATeamRef[];
  matchesByDay: Record<number, HubMatchFixture[]>;
  fetchedAtIso: string;
}

export interface HubOverviewPayload {
  ok: true;
  seasonLabel: string;
  seasonName: string;
  currentDay: number;
  activeProbFormDay: number;
  probFormLastUpdateText: string | null;
  numberDays: number;
  teams: SerieATeamRef[];
  calendarMatchdays: Record<number, HubMatchFixture[]>;
  activeMatchday: HubMatchdayBundle;
  standings: HubStandingsData;
  cacheHit: boolean;
  fetchedAtIso: string;
}

export interface ProbFormPageMetadata {
  activeDay: number | null;
  lastUpdateText: string | null;
  featuredMatchIds: string[];
}

export type PlayerRoleCode = 'P' | 'D' | 'C' | 'A';

export interface SeasonPlayerStatRow {
  playerId: string;
  cognome: string;
  nome: string;
  fullName: string;
  teamName: string;
  roleCode: PlayerRoleCode;
  roleLabel: string;
  shirtNumber: string | null;
  quotation: number | null;
  presenze: number;
  gol: number;
  assist: number;
  ammonizioni: number;
  espulsioni: number;
  mediaVoto: number | null;
  mediaMagicVoto: number | null;
  magicPunti: number | null;
}

export interface HubSeasonStatsData {
  seasonLabel: string;
  round: number | null;
  totalPlayers: number;
  players: SeasonPlayerStatRow[];
  fetchedAtIso: string;
}

export interface SerieAScorerRow {
  position: number;
  playerId: string;
  playerName: string;
  playerFullName: string;
  playerRole: string;
  teamId: string;
  teamName: string;
  crestUrl: string;
  goals: number;
  penalties: number;
  totalGames: number | null;
}

export interface HubScorersData {
  competitionDay: number | null;
  lastUpdateIso: string | null;
  totalScorers: number;
  scorers: SerieAScorerRow[];
  fetchedAtIso: string;
}

export type VotiBonusMalusKind = 'bonus' | 'malus';

export interface VotiBonusMalusItem {
  key: string;
  label: string;
  kind: VotiBonusMalusKind;
  count: number;
}

export interface VotiPlayerRow {
  playerName: string;
  roleCode: PlayerRoleCode | null;
  voto: string | null;
  fantavoto: string | null;
  bonusMalus: VotiBonusMalusItem[];
  subStatus: 'in' | 'out' | null;
}

export interface MatchVotiSummary {
  matchId: string;
  matchTitle: string;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number | null;
  awayScore: number | null;
  dateLabel: string | null;
  venue: string | null;
  status: 'available' | 'pending';
  homePlayers: VotiPlayerRow[];
  awayPlayers: VotiPlayerRow[];
}

export interface HubVotiData {
  available: boolean;
  reasonCode: 'OK' | 'SOURCE_ACCESS_UNAVAILABLE' | 'NO_VOTES_FOUND' | 'CORS_DIRECT_BLOCKED';
  reasonMessage: string;
  seasonLabel: string;
  round: number | null;
  availableRounds: number[];
  lastUpdateText: string | null;
  hasPagelleText: boolean;
  matches: MatchVotiSummary[];
  fetchedAtIso: string;
}

export interface SkyPlayerVote {
  id: string;
  fullName: string;
  role: string;
  vote: string | null;
  topPlayer: boolean;
  playerPageLink: string | null;
}

export interface SkyTeamVoti {
  name: string;
  teamId: string;
  goal: number | null;
  logoUrl: string | null;
  shortname: string | null;
  manager: SkyPlayerVote | null;
  startingLineup: SkyPlayerVote[];
  substitutes: SkyPlayerVote[];
}

export interface SkyMatchVotiSummary {
  matchId: string;
  matchTitle: string;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number | null;
  awayScore: number | null;
  dateIso: string;
  dateLabel: string | null;
  status: string;
  reportStatus: string;
  reportUrl: string | null;
  home: SkyTeamVoti;
  away: SkyTeamVoti;
}

export interface HubSkyVotiData {
  available: boolean;
  reasonCode: 'OK' | 'SOURCE_ACCESS_UNAVAILABLE' | 'NO_VOTES_FOUND';
  reasonMessage: string;
  seasonLabel: string;
  round: number | null;
  availableRounds: number[];
  reportsHomepageUrl: string;
  matches: SkyMatchVotiSummary[];
  fetchedAtIso: string;
}

export interface SkyMatchHighlightItem {
  matchId: string;
  round: number;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: number | null;
  awayScore: number | null;
  homeLogoUrl: string | null;
  awayLogoUrl: string | null;
  dateIso: string;
  dateLabel: string | null;
  status: string;
  videoTitle: string;
  officialVideoUrl: string;
  isEmbedAllowed: boolean;
}

export interface HubSkyHighlightsData {
  available: boolean;
  seasonLabel: string;
  round: number | null;
  availableRounds: number[];
  highlightsIndexUrl: string;
  matches: SkyMatchHighlightItem[];
  fetchedAtIso: string;
}

export interface UpstreamFetchResult {
  status: number;
  text: string;
  finalUrl?: string;
}

export type HubUpstreamFetcher = (url: string) => Promise<UpstreamFetchResult>;

const UPSTREAM_TIMEOUT_MS = 10_000;
const CALENDAR_MAX_CONCURRENCY = 6;
const LINEUP_MAX_CONCURRENCY = 5;
const ALLOWED_UPSTREAM_HOSTS = new Set([
  'www.gazzetta.it',
  'api2-mtc.gazzetta.it',
  'api-matches-lineups.gazzetta.it',
  'mc-public-api.gazzetta.it',
  'www.fantacalcio.it',
  'sport.sky.it',
]);

function assertAllowedUpstreamUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)) {
    throw new Error('URL sorgente non consentito.');
  }
  return parsed;
}

async function defaultHubFetcher(url: string): Promise<UpstreamFetchResult> {
  assertAllowedUpstreamUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/html;q=0.9, */*;q=0.5',
        'User-Agent': 'FICUP-Portal/1.0 (+https://ficup.web.app)',
      },
      signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, text, finalUrl: res.url };
  } finally {
    clearTimeout(timer);
  }
}

export function sanitizeEditorialText(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/\b(?:la\s+)?gazzetta(?:\s+dello\s+sport)?(?:\.it)?\b/gi, '')
    .replace(/\bfantacalcio\.it\b/gi, '')
    .replace(/\bfantacalcio\s*®/gi, '')
    .replace(/\brcs(?:\s+mediagroup)?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildTeamCrestUrl(teamId: string): string {
  const cleanId = String(teamId || '').replace(/[^0-9a-zA-Z_-]/g, '');
  if (!cleanId) return '';
  return `${OFFICIAL_HUB_SOURCES.crestImageBaseUrl}/${cleanId}.png`;
}

function asCleanStr(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (val === null || val === undefined) return fallback;
  return String(val).trim();
}

function asNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function asOptScore(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function splitCommaRespectingParens(raw: string): string[] {
  const cleaned = raw.replace(/\r?\n/g, ' ').trim();
  if (!cleaned) return [];
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (ch === '(') depth += 1;
    else if (ch === ')' && depth > 0) depth -= 1;

    if (ch === ',' && depth === 0) {
      const piece = current.trim();
      if (piece) parts.push(piece);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
}

function isNoneToken(val: string): boolean {
  const norm = val.trim().toLowerCase();
  return !norm || norm === 'nessuno' || norm === 'nessuna' || norm === '-' || norm === '--';
}

export function parseDisciplineField(
  raw: unknown,
  defaultCategory: DisciplineCategory
): DisciplineEntry[] {
  if (typeof raw !== 'string') return [];
  const chunks = splitCommaRespectingParens(raw);
  const out: DisciplineEntry[] = [];

  for (const chunk of chunks) {
    if (isNoneToken(chunk)) continue;
    const parenMatch = chunk.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    const playerName = sanitizeEditorialText(parenMatch ? parenMatch[1] : chunk);
    if (!playerName || isNoneToken(playerName)) continue;

    const detail = parenMatch ? sanitizeEditorialText(parenMatch[2]) : null;
    let category: DisciplineCategory = defaultCategory;
    if (defaultCategory === 'indisponibile' && detail && /da\s+valutare/i.test(detail)) {
      category = 'in_dubbio';
    }

    out.push({
      playerName,
      detail: detail || null,
      category,
    });
  }

  return out;
}

export function parseBenchedField(raw: unknown): BenchedPlayerEntry[] {
  if (typeof raw !== 'string') return [];
  const chunks = splitCommaRespectingParens(raw);
  const out: BenchedPlayerEntry[] = [];

  for (const chunk of chunks) {
    if (isNoneToken(chunk)) continue;
    const cleaned = sanitizeEditorialText(chunk);
    if (!cleaned) continue;
    const match = cleaned.match(/^(\d{1,3})\s+(.+)$/);
    if (match) {
      out.push({ number: match[1], name: match[2].trim() });
    } else {
      out.push({ number: null, name: cleaned });
    }
  }

  return out;
}

export function parseRunoffsField(raw: unknown): RunoffEntry[] {
  if (typeof raw !== 'string') return [];
  const chunks = splitCommaRespectingParens(raw);
  const out: RunoffEntry[] = [];

  for (const chunk of chunks) {
    if (isNoneToken(chunk)) continue;
    const cleaned = sanitizeEditorialText(chunk);
    if (!cleaned) continue;

    // Supports e.g. "Beukema-Rrahmani 60-40%" or "Soulé - Baldanzi 55%-45%"
    const fullMatch = cleaned.match(
      /^(.+?)\s*[-–/]\s*(.+?)\s+(\d{1,3})\s*%?\s*[-–/]\s*(\d{1,3})\s*%?$/
    );
    if (fullMatch) {
      out.push({
        leftPlayer: fullMatch[1].trim(),
        rightPlayer: fullMatch[2].trim(),
        leftPct: asNum(fullMatch[3]),
        rightPct: asNum(fullMatch[4]),
        raw: cleaned,
      });
      continue;
    }

    const interleavedMatch = cleaned.match(
      /^(.+?)\s+(\d{1,3})\s*%\s*[-–/]\s*(.+?)\s+(\d{1,3})\s*%$/
    );
    if (interleavedMatch) {
      out.push({
        leftPlayer: interleavedMatch[1].trim(),
        rightPlayer: interleavedMatch[3].trim(),
        leftPct: asNum(interleavedMatch[2]),
        rightPct: asNum(interleavedMatch[4]),
        raw: cleaned,
      });
      continue;
    }

    const playersOnlyMatch = cleaned.match(/^(.+?)\s*[-–/]\s*(.+)$/);
    if (playersOnlyMatch) {
      out.push({
        leftPlayer: playersOnlyMatch[1].trim(),
        rightPlayer: playersOnlyMatch[2].trim(),
        leftPct: null,
        rightPct: null,
        raw: cleaned,
      });
      continue;
    }

    out.push({
      leftPlayer: cleaned,
      rightPlayer: '',
      leftPct: null,
      rightPct: null,
      raw: cleaned,
    });
  }

  return out;
}

export function parseProbFormHtmlMetadata(html: string): ProbFormPageMetadata {
  if (!html || typeof html !== 'string') {
    return { activeDay: null, lastUpdateText: null, featuredMatchIds: [] };
  }

  const dayMatch = html.match(/(\d{1,2})\s*[°º]\s*Giornata/i);
  const parsedDay = dayMatch ? Number.parseInt(dayMatch[1], 10) : NaN;
  const activeDay = Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= 38 ? parsedDay : null;

  const updateMatch = html.match(/<span[^>]*class=["'][^"']*lastUpdate[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
  const rawUpdate = updateMatch
    ? updateMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : '';
  const lastUpdateText = rawUpdate ? sanitizeEditorialText(rawUpdate) : null;

  const featuredSet = new Set<string>();
  const linkRegex = /\/Calcio\/prob_form\/[a-z0-9-]+\/(\d+)/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null) {
    featuredSet.add(m[1]);
  }

  return {
    activeDay,
    lastUpdateText,
    featuredMatchIds: Array.from(featuredSet),
  };
}

function formatRomeTimeLabel(isoDate: string): string {
  if (!isoDate) return '';
  const m = isoDate.match(/T(\d{2}:\d{2})/);
  if (m) return m[1];
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  return new Intl.DateTimeFormat('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  }).format(new Date(ts));
}

function parseCalendarDayPayload(
  rawJson: unknown,
  requestedDay?: number
): {
  currentDay: number;
  numberDays: number;
  seasonLabel: string;
  seasonName: string;
  fixtures: HubMatchFixture[];
} {
  const root = (rawJson && typeof rawJson === 'object' ? rawJson : {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;

  const currentDay = Math.max(1, Math.min(38, Math.round(asNum(data.currentDay, requestedDay ?? 1))));
  const numberDays = Math.max(1, Math.min(38, Math.round(asNum(data.numberDays, 38))));
  const games = Array.isArray(data.games) ? data.games : [];

  let seasonLabel = '';
  let seasonName = '';
  const fixtures: HubMatchFixture[] = [];

  for (const group of games) {
    if (!group || typeof group !== 'object') continue;
    const gObj = group as Record<string, unknown>;
    const groupDate = asCleanStr(gObj.date);
    const rawMatches = Array.isArray(gObj.matches) ? gObj.matches : [];

    for (const rawMatch of rawMatches) {
      if (!rawMatch || typeof rawMatch !== 'object') continue;
      const m = rawMatch as Record<string, unknown>;
      const matchId = asCleanStr(m.matchId);
      if (!matchId) continue;

      const dayNum = Math.round(asNum(m.competitionDay, requestedDay ?? currentDay));
      const dateIso = asCleanStr(m.date);
      const utcDateIso = asCleanStr(m.utcDate);
      const dateDay = asCleanStr(m.dateDay) || groupDate || dateIso.slice(0, 10);
      const status = asCleanStr(m.status, 'PREMATCH').toUpperCase();

      if (!seasonLabel) {
        const fmt = asCleanStr(m.formatSeason);
        const sId = asCleanStr(m.seasonId);
        if (fmt) seasonLabel = fmt;
        else if (/^\d{4}$/.test(sId)) {
          const yr = Number.parseInt(sId, 10);
          seasonLabel = `${yr}/${String((yr + 1) % 100).padStart(2, '0')}`;
        }
      }
      if (!seasonName) {
        seasonName = asCleanStr(m.seasonName);
      }

      const stadium =
        m.stadium && typeof m.stadium === 'object' ? (m.stadium as Record<string, unknown>) : null;
      const venue = stadium ? asCleanStr(stadium.venue) || null : null;
      const city = stadium ? asCleanStr(stadium.city) || null : null;

      const homeRaw =
        m.homeTeam && typeof m.homeTeam === 'object'
          ? (m.homeTeam as Record<string, unknown>)
          : {};
      const awayRaw =
        m.awayTeam && typeof m.awayTeam === 'object'
          ? (m.awayTeam as Record<string, unknown>)
          : {};

      const homeId = asCleanStr(homeRaw.teamId);
      const awayId = asCleanStr(awayRaw.teamId);
      const homeName = asCleanStr(homeRaw.teamName, 'Squadra Casa');
      const awayName = asCleanStr(awayRaw.teamName, 'Squadra Trasferta');
      const isPrematch = status === 'PREMATCH';

      const extractGoals = (teamObj: Record<string, unknown>): MatchGoalEvent[] => {
        if (isPrematch) return [];
        const star =
          teamObj.starData && typeof teamObj.starData === 'object'
            ? (teamObj.starData as Record<string, unknown>)
            : null;
        const rawGoals = star && Array.isArray(star.goals) ? star.goals : [];
        const parsed: MatchGoalEvent[] = [];
        for (const rg of rawGoals) {
          if (!rg || typeof rg !== 'object') continue;
          const g = rg as Record<string, unknown>;
          const gp =
            g.goalPlayer && typeof g.goalPlayer === 'object'
              ? (g.goalPlayer as Record<string, unknown>)
              : {};
          const playerName = sanitizeEditorialText(asCleanStr(gp.playerName));
          const formatName = sanitizeEditorialText(asCleanStr(gp.formatName)) || playerName;
          const minute = asCleanStr(g.goalAbsoluteTime);
          if (!playerName && !formatName) continue;
          const rawType = asCleanStr(g.goalType, 'Goal');
          const goalType: MatchGoalType =
            rawType === 'Penalty' ? 'Penalty' : rawType === 'Own' ? 'Own' : 'Goal';
          parsed.push({
            playerName: playerName || formatName,
            formatName,
            minute,
            goalType,
          });
        }
        parsed.sort((a, b) => {
          const minA = Number.parseInt(a.minute, 10);
          const minB = Number.parseInt(b.minute, 10);
          if (Number.isFinite(minA) && Number.isFinite(minB)) return minA - minB;
          return 0;
        });
        return parsed;
      };

      fixtures.push({
        matchId,
        competitionDay: dayNum,
        dateIso,
        utcDateIso,
        dateDay,
        timeLabel: formatRomeTimeLabel(dateIso || utcDateIso),
        venue,
        city,
        status,
        homeTeam: {
          teamId: homeId,
          name: homeName,
          shortName: asCleanStr(homeRaw.shortTeamName, homeName.slice(0, 3).toUpperCase()),
          teamCode: asCleanStr(homeRaw.teamCode, homeName.slice(0, 3).toUpperCase()),
          crestUrl: buildTeamCrestUrl(homeId),
          score: isPrematch ? null : asOptScore(homeRaw.score),
          goals: extractGoals(homeRaw),
        },
        awayTeam: {
          teamId: awayId,
          name: awayName,
          shortName: asCleanStr(awayRaw.shortTeamName, awayName.slice(0, 3).toUpperCase()),
          teamCode: asCleanStr(awayRaw.teamCode, awayName.slice(0, 3).toUpperCase()),
          crestUrl: buildTeamCrestUrl(awayId),
          score: isPrematch ? null : asOptScore(awayRaw.score),
          goals: extractGoals(awayRaw),
        },
        lineupAvailability: 'unpublished',
        publishedDateIso: null,
        isOfficialOpta: false,
        lineup: null,
      });
    }
  }

  fixtures.sort((a, b) => {
    const tA = a.utcDateIso ? Date.parse(a.utcDateIso) : Date.parse(a.dateIso);
    const tB = b.utcDateIso ? Date.parse(b.utcDateIso) : Date.parse(b.dateIso);
    if (!Number.isNaN(tA) && !Number.isNaN(tB) && tA !== tB) return tA - tB;
    return a.matchId.localeCompare(b.matchId);
  });

  return {
    currentDay,
    numberDays,
    seasonLabel: seasonLabel || 'Serie A',
    seasonName: seasonName || 'Serie A',
    fixtures,
  };
}

function parseTeamLineupBlock(rawTeam: unknown, fallbackTeamId: string, fallbackName: string): TeamLineupData {
  const t = (rawTeam && typeof rawTeam === 'object' ? rawTeam : {}) as Record<string, unknown>;
  const teamId = asCleanStr(t.teamId, fallbackTeamId);
  const teamName = asCleanStr(t.teamName, fallbackName);

  const rawPlayers = Array.isArray(t.players) ? t.players : [];
  const players: LineupPlayer[] = rawPlayers
    .map((p): LineupPlayer | null => {
      if (!p || typeof p !== 'object') return null;
      const pObj = p as Record<string, unknown>;
      const name = sanitizeEditorialText(asCleanStr(pObj.name));
      if (!name) return null;
      const numRaw = asCleanStr(pObj.number);
      const place = Math.round(asNum(pObj.formationPlace, 0));
      return {
        name,
        number: numRaw || null,
        formationPlace: place,
      };
    })
    .filter((p): p is LineupPlayer => p !== null)
    .sort((a, b) => a.formationPlace - b.formationPlace);

  const discipline: DisciplineEntry[] = [
    ...parseDisciplineField(t.unavailable, 'indisponibile'),
    ...parseDisciplineField(t.disqualified, 'squalificato'),
    ...parseDisciplineField(t.banned, 'diffidato'),
    ...parseDisciplineField(t.others, 'altro'),
  ];

  return {
    teamId,
    teamName,
    crestUrl: buildTeamCrestUrl(teamId),
    formationSchema: asCleanStr(t.formationSchema, ''),
    coach: sanitizeEditorialText(asCleanStr(t.coach)),
    description: sanitizeEditorialText(t.description),
    players,
    benched: parseBenchedField(t.benched),
    runoffs: parseRunoffsField(t.runoffs),
    discipline,
  };
}

function parseLineupMatchResponse(
  rawJson: unknown,
  fixture: HubMatchFixture
): {
  publishedDateIso: string | null;
  isOfficialOpta: boolean;
  competitionDay: number | null;
  homeTeam: TeamLineupData;
  awayTeam: TeamLineupData;
} | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const obj = rawJson as Record<string, unknown>;
  const status = asCleanStr(obj.status).toLowerCase();
  if (status && status !== 'published') {
    return null;
  }

  const comp =
    obj.competition && typeof obj.competition === 'object'
      ? (obj.competition as Record<string, unknown>)
      : null;
  const compDayRaw = comp ? Number.parseInt(asCleanStr(comp.day), 10) : NaN;
  const competitionDay = Number.isInteger(compDayRaw) ? compDayRaw : null;

  const homeTeam = parseTeamLineupBlock(
    obj.homeTeam,
    fixture.homeTeam.teamId,
    fixture.homeTeam.name
  );
  const awayTeam = parseTeamLineupBlock(
    obj.awayTeam,
    fixture.awayTeam.teamId,
    fixture.awayTeam.name
  );

  if (homeTeam.players.length === 0 && awayTeam.players.length === 0) {
    return null;
  }

  return {
    publishedDateIso: asCleanStr(obj.publishedDate) || null,
    isOfficialOpta: Boolean(obj.opta),
    competitionDay,
    homeTeam,
    awayTeam,
  };
}

function normalizeQualification(rawQual: unknown): QualificationType | null {
  if (!rawQual || typeof rawQual !== 'object') return null;
  const q = asCleanStr((rawQual as Record<string, unknown>).qualify);
  if (
    q === 'Champions_League' ||
    q === 'Europa_Cup' ||
    q === 'Conference_League_Qualifying' ||
    q === 'Relegation'
  ) {
    return q;
  }
  return null;
}

function parseStandingsRow(
  teamObj: Record<string, unknown>,
  rankingKey: 'generalRanking' | 'homeRanking' | 'awayRanking'
): SerieAStandingsRow | null {
  const rankRaw = teamObj[rankingKey];
  if (!rankRaw || typeof rankRaw !== 'object') return null;
  const r = rankRaw as Record<string, unknown>;

  const teamId = asCleanStr(r.teamId ?? teamObj.teamId);
  const teamName = asCleanStr(r.teamName ?? teamObj.name);
  if (!teamName) return null;

  const goalsMade = Math.round(asNum(r.goalsMade));
  const goalsConceded = Math.round(asNum(r.goalsConceded));
  const pointsDeductionRaw = teamObj.pointsDeduction;
  const pointsDeduction =
    pointsDeductionRaw === null || pointsDeductionRaw === undefined
      ? null
      : asNum(pointsDeductionRaw);

  const rawForm = Array.isArray(r.form) ? r.form : [];
  const form: StandingsFormMatch[] = rawForm
    .map((entry): StandingsFormMatch | null => {
      if (!entry || typeof entry !== 'object') return null;
      const e = entry as Record<string, unknown>;
      const label = asCleanStr(e.label).toUpperCase();
      if (label !== 'W' && label !== 'D' && label !== 'L') return null;
      const m =
        e.match && typeof e.match === 'object' ? (e.match as Record<string, unknown>) : {};
      const h =
        m.homeTeam && typeof m.homeTeam === 'object'
          ? (m.homeTeam as Record<string, unknown>)
          : {};
      const a =
        m.awayTeam && typeof m.awayTeam === 'object'
          ? (m.awayTeam as Record<string, unknown>)
          : {};
      return {
        result: label,
        homeTeamName: asCleanStr(h.teamName),
        awayTeamName: asCleanStr(a.teamName),
        homeScore: asCleanStr(h.score),
        awayScore: asCleanStr(a.score),
        dateIso: asCleanStr(m.date),
      };
    })
    .filter((f): f is StandingsFormMatch => f !== null);

  return {
    position: Math.round(asNum(r.position)),
    teamId,
    teamName,
    crestUrl: buildTeamCrestUrl(teamId),
    played: Math.round(asNum(r.played)),
    won: Math.round(asNum(r.won)),
    drawn: Math.round(asNum(r.drawn)),
    lost: Math.round(asNum(r.lost)),
    goalsMade,
    goalsConceded,
    goalDiff: goalsMade - goalsConceded,
    points: Math.round(asNum(r.points)),
    pointsDeduction,
    qualification: normalizeQualification(r.qualification),
    form,
  };
}

export function parseStandingsResponse(rawJson: unknown): HubStandingsData {
  const root = (rawJson && typeof rawJson === 'object' ? rawJson : {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;

  const competitionDay = Math.max(1, Math.round(asNum(data.competitionDay, 1)));
  const lastUpdateIso = asCleanStr(data.lastUpdateTime) || null;
  const contents = Array.isArray(data.contents) ? data.contents : [];
  const firstContent =
    contents[0] && typeof contents[0] === 'object'
      ? (contents[0] as Record<string, unknown>)
      : {};
  const teams = Array.isArray(firstContent.competitionTeams)
    ? firstContent.competitionTeams
    : [];

  const general: SerieAStandingsRow[] = [];
  const home: SerieAStandingsRow[] = [];
  const away: SerieAStandingsRow[] = [];

  for (const item of teams) {
    if (!item || typeof item !== 'object') continue;
    const tObj = item as Record<string, unknown>;
    const gRow = parseStandingsRow(tObj, 'generalRanking');
    if (gRow) general.push(gRow);
    const hRow = parseStandingsRow(tObj, 'homeRanking');
    if (hRow) home.push(hRow);
    const aRow = parseStandingsRow(tObj, 'awayRanking');
    if (aRow) away.push(aRow);
  }

  const sortStandings = (a: SerieAStandingsRow, b: SerieAStandingsRow) => {
    if (a.position !== b.position) return a.position - b.position;
    if (b.points !== a.points) return b.points - a.points;
    return b.goalDiff - a.goalDiff;
  };

  general.sort(sortStandings);
  home.sort(sortStandings);
  away.sort(sortStandings);

  return {
    competitionDay,
    lastUpdateIso,
    fetchedAtIso: new Date().toISOString(),
    general,
    home,
    away,
  };
}

function asNullableFloat(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const trimmed = val.trim().replace(',', '.');
    if (!trimmed || trimmed === '-' || trimmed === '--') return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatTeamDisplayName(rawTeam: string): string {
  const clean = asCleanStr(rawTeam);
  if (!clean) return 'N.D.';
  if (clean !== clean.toUpperCase()) return clean;
  return clean
    .toLowerCase()
    .split(/\s+/)
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

function formatPlayerNameCase(rawName: string): string {
  const clean = asCleanStr(rawName);
  if (!clean) return '';
  if (clean !== clean.toUpperCase()) return clean;
  return clean
    .toLowerCase()
    .split(/(\s+|-|')/)
    .map((part) => (/^[a-zà-ü]/i.test(part) ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join('');
}

function normalizeRoleCode(rawCode: unknown, rawLabel: unknown): {
  roleCode: PlayerRoleCode;
  roleLabel: string;
} {
  const code = asCleanStr(rawCode).toUpperCase();
  if (code === 'P') return { roleCode: 'P', roleLabel: 'Portiere' };
  if (code === 'D') return { roleCode: 'D', roleLabel: 'Difensore' };
  if (code === 'C') return { roleCode: 'C', roleLabel: 'Centrocampista' };
  if (code === 'A') return { roleCode: 'A', roleLabel: 'Attaccante' };
  const label = asCleanStr(rawLabel).toLowerCase();
  if (label.includes('port')) return { roleCode: 'P', roleLabel: 'Portiere' };
  if (label.includes('dif')) return { roleCode: 'D', roleLabel: 'Difensore' };
  if (label.includes('cen')) return { roleCode: 'C', roleLabel: 'Centrocampista' };
  return { roleCode: 'A', roleLabel: 'Attaccante' };
}

export function parseSeasonStatsHtml(html: string): HubSeasonStatsData {
  if (!html || typeof html !== 'string') {
    throw new Error('Contenuto statistiche stagionali non disponibile.');
  }
  const match = html.match(/window\.__STATISTICS_PROPS__\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
  if (!match) {
    throw new Error('Dati statistici stagionali non trovati nella sorgente.');
  }

  const parsed = JSON.parse(match[1]) as Record<string, unknown>;
  const rawList = Array.isArray(parsed.statisticsData) ? parsed.statisticsData : [];
  if (rawList.length === 0) {
    throw new Error('Elenco statistiche giocatori vuoto.');
  }

  let detectedRound: number | null = null;
  const players: SeasonPlayerStatRow[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const info =
      row.anagraficaCalciatore && typeof row.anagraficaCalciatore === 'object'
        ? (row.anagraficaCalciatore as Record<string, unknown>)
        : {};
    const cal =
      row.calendario && typeof row.calendario === 'object'
        ? (row.calendario as Record<string, unknown>)
        : {};

    if (detectedRound === null) {
      const rNum = Math.round(asNum(cal.giornata, 0));
      if (rNum >= 1 && rNum <= 38) detectedRound = rNum;
    }

    const cognome = formatPlayerNameCase(sanitizeEditorialText(asCleanStr(info.cognome)));
    const nome = formatPlayerNameCase(sanitizeEditorialText(asCleanStr(info.nome)));
    const fullName = [nome, cognome].filter(Boolean).join(' ').trim();
    if (!fullName) continue;

    const { roleCode, roleLabel } = normalizeRoleCode(
      info.newRuoloDecode,
      info.ruoloPrincipaleDecode ?? info.ruoloDecode
    );

    const playerId = asCleanStr(row.codGiocatore ?? info.codGiocatore);
    const numRaw = asCleanStr(info.numeroMaglia);
    const shirtNumber = numRaw && numRaw !== '0' ? numRaw : null;
    const quotation = asNullableFloat(info.quotazione);

    players.push({
      playerId: playerId || fullName,
      cognome: cognome || fullName,
      nome,
      fullName,
      teamName: formatTeamDisplayName(sanitizeEditorialText(asCleanStr(info.squadra))),
      roleCode,
      roleLabel,
      shirtNumber,
      quotation: quotation !== null ? Math.round(quotation) : null,
      presenze: Math.max(0, Math.round(asNum(row.partGiocCasa) + asNum(row.partGiocFuori))),
      gol: Math.max(0, Math.round(asNum(row.goalSegnCasa) + asNum(row.goalSegnFuori))),
      assist: Math.max(0, Math.round(asNum(row.assistCasa) + asNum(row.assistFuori))),
      ammonizioni: Math.max(0, Math.round(asNum(row.ammCasa) + asNum(row.ammFuori))),
      espulsioni: Math.max(0, Math.round(asNum(row.espCasa) + asNum(row.espFuori))),
      mediaVoto: asNullableFloat(row.mediaVoto),
      mediaMagicVoto: asNullableFloat(row.mediaMagicVoto),
      magicPunti: asNullableFloat(row.magicPunti),
    });
  }

  players.sort((a, b) => {
    const mpDiff = (b.magicPunti ?? -999) - (a.magicPunti ?? -999);
    if (mpDiff !== 0) return mpDiff;
    if (b.gol !== a.gol) return b.gol - a.gol;
    return a.cognome.localeCompare(b.cognome, 'it');
  });

  const seasonObj =
    parsed.season && typeof parsed.season === 'object'
      ? (parsed.season as Record<string, unknown>)
      : {};
  const seasonLabel = asCleanStr(seasonObj.label || seasonObj.name) || '2026/27';

  return {
    seasonLabel,
    round: detectedRound,
    totalPlayers: players.length,
    players,
    fetchedAtIso: new Date().toISOString(),
  };
}

export function parseScorersResponse(rawJson: unknown): HubScorersData {
  const root = (rawJson && typeof rawJson === 'object' ? rawJson : {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;

  const compDayRaw = Math.round(asNum(data.competitionDay, 0));
  const competitionDay = compDayRaw >= 1 && compDayRaw <= 38 ? compDayRaw : null;
  const lastUpdateIso = asCleanStr(data.lastMatchCenterUpdate || data.lastUpdateTime) || null;
  const contents = Array.isArray(data.contents) ? data.contents : [];
  const firstContent =
    contents[0] && typeof contents[0] === 'object'
      ? (contents[0] as Record<string, unknown>)
      : {};
  const rawMarkers = Array.isArray(firstContent.competitionMarkers)
    ? firstContent.competitionMarkers
    : [];

  const scorers: SerieAScorerRow[] = [];
  for (let i = 0; i < rawMarkers.length; i += 1) {
    const item = rawMarkers[i];
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const playerName = sanitizeEditorialText(asCleanStr(m.playerName || m.playerKnowName));
    const playerFullName =
      sanitizeEditorialText(asCleanStr(m.playerKnowName || m.playerName)) || playerName;
    const teamName = sanitizeEditorialText(asCleanStr(m.teamName));
    if (!playerName || !teamName) continue;

    const teamId = asCleanStr(m.teamId);
    const goals = Math.max(0, Math.round(asNum(m.goals, 0)));
    const penalties = Math.max(0, Math.round(asNum(m.penalties, 0)));
    const rawPos = Math.round(asNum(m.position, i + 1));
    const totalGamesRaw = asOptScore(m.totalGames);

    scorers.push({
      position: rawPos > 0 ? rawPos : i + 1,
      playerId: asCleanStr(m.playerId, `${teamId}-${i}`),
      playerName,
      playerFullName,
      playerRole: sanitizeEditorialText(asCleanStr(m.playerRole)),
      teamId,
      teamName,
      crestUrl: buildTeamCrestUrl(teamId),
      goals,
      penalties,
      totalGames: totalGamesRaw !== null ? Math.round(totalGamesRaw) : null,
    });
  }

  return {
    competitionDay,
    lastUpdateIso,
    totalScorers: scorers.length,
    scorers,
    fetchedAtIso: new Date().toISOString(),
  };
}

function decodeBasicHtmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number.parseInt(dec, 10)))
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&deg;/gi, '°');
}

function stripTags(raw: string): string {
  return decodeBasicHtmlEntities(raw.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function formatGradeValue(raw: string): string | null {
  const clean = raw.trim().replace(',', '.');
  if (!clean || clean === '-' || clean === '--') return null;
  if (clean === '55' || clean.toLowerCase() === 'sv' || clean.toLowerCase() === 's.v.') {
    return 'S.V.';
  }
  const n = Number(clean);
  if (!Number.isFinite(n) || n <= 0 || n > 30) return null;
  return clean;
}

const BONUS_MALUS_LABELS: Record<string, string> = {
  'Gol segnati': 'Gol',
  'Gol subiti': 'Gol subiti',
  Autoreti: 'Autogol',
  'Rigori segnati': 'Rig. segnato',
  'Rigori sbagliati': 'Rig. sbagliato',
  'Rigori parati': 'Rig. parato',
  Assist: 'Assist',
  'Player of the match': 'MVP',
};

function parseVotiTeamRows(tableHtml: string): VotiPlayerRow[] {
  const tbodyMatch = tableHtml.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[1] : tableHtml;
  const rows = bodyHtml.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
  const players: VotiPlayerRow[] = [];

  for (const rowHtml of rows) {
    const roleMatch = rowHtml.match(/<span[^>]*class=["'][^"']*\brole\b[^"']*["'][^>]*data-value=["']([^"']+)["']/i);
    const roleChar = roleMatch ? roleMatch[1].trim().toUpperCase() : '';
    const roleCode: PlayerRoleCode | null =
      roleChar === 'P' || roleChar === 'D' || roleChar === 'C' || roleChar === 'A'
        ? roleChar
        : null;

    const nameMatch = rowHtml.match(
      /<a[^>]*class=["'][^"']*player-name[^"']*["'][^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/i
    );
    const playerName = sanitizeEditorialText(nameMatch ? stripTags(nameMatch[1]) : '');
    if (!playerName) continue;

    let subStatus: 'in' | 'out' | null = null;
    if (/title=["']Subentrato["']/i.test(rowHtml)) subStatus = 'in';
    else if (/title=["']Sostituito["']/i.test(rowHtml)) subStatus = 'out';

    // Pill #1 represents the official editorial vote column (Voto + Fantavoto)
    const firstPillMatch = rowHtml.match(
      /<div[^>]*class=["'][^"']*\bpill\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );
    let voto: string | null = null;
    let fantavoto: string | null = null;
    let hasYellowCard = false;
    let hasRedCard = false;

    if (firstPillMatch) {
      const pillHtml = firstPillMatch[1];
      const gradeMatch = pillHtml.match(
        /<span[^>]*class=["']([^"']*player-grade[^"']*)["'][^>]*data-value=["']([^"']*)["']/i
      );
      if (gradeMatch) {
        hasYellowCard = /\byellow-card\b/i.test(gradeMatch[1]);
        hasRedCard = /\bred-card\b/i.test(gradeMatch[1]);
        voto = formatGradeValue(gradeMatch[2]);
      }

      const fantaMatch = pillHtml.match(
        /<span[^>]*class=["'][^"']*player-fanta-grade[^"']*["'][^>]*data-value=["']([^"']*)["']/i
      );
      if (fantaMatch) {
        fantavoto = formatGradeValue(fantaMatch[1]);
      }
    }

    const bonusMalus: VotiBonusMalusItem[] = [];
    const bmRegex =
      /<span[^>]*class=["']([^"']*player-bonus[^"']*)["'][^>]*data-value=["']([^"']+)["'][^>]*title=["']([^"']+)["']/gi;
    let bmMatch: RegExpExecArray | null;
    while ((bmMatch = bmRegex.exec(rowHtml)) !== null) {
      const count = Math.round(asNum(bmMatch[2], 0));
      if (count <= 0) continue;
      const cls = bmMatch[1];
      const title = stripTags(bmMatch[3]);
      const kind: VotiBonusMalusKind = /\bmalus\b/i.test(cls) ? 'malus' : 'bonus';
      bonusMalus.push({
        key: title,
        label: BONUS_MALUS_LABELS[title] ?? title,
        kind,
        count,
      });
    }

    if (hasYellowCard) {
      bonusMalus.push({
        key: 'Ammonizione',
        label: 'Ammonito',
        kind: 'malus',
        count: 1,
      });
    }
    if (hasRedCard) {
      bonusMalus.push({
        key: 'Espulsione',
        label: 'Espulso',
        kind: 'malus',
        count: 1,
      });
    }

    players.push({
      playerName,
      roleCode,
      voto,
      fantavoto,
      bonusMalus,
      subStatus,
    });
  }

  return players;
}

export function parseFantacalcioVotiHtml(
  html: string,
  requestedDay?: number | null
): HubVotiData {
  const fetchedAtIso = new Date().toISOString();
  if (!html || typeof html !== 'string') {
    return {
      available: false,
      reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
      reasonMessage: 'I voti e fantavoti della giornata non sono al momento raggiungibili.',
      seasonLabel: '2026/27',
      round: requestedDay ?? null,
      availableRounds: [],
      lastUpdateText: null,
      hasPagelleText: false,
      matches: [],
      fetchedAtIso,
    };
  }

  const seasonOptMatch = html.match(
    /<select[^>]*id=["']season["'][\s\S]*?<option[^>]*value=["']([^"']+)["'][^>]*selected/i
  );
  const seasonFromTitle = html.match(/stagione\s+(\d{4}\/\d{2})/i);
  const seasonLabel = asCleanStr(seasonOptMatch?.[1] || seasonFromTitle?.[1], '2026/27');

  const roundSelectMatch = html.match(/<select[^>]*id=["']matchweek["'][^>]*>([\s\S]*?)<\/select>/i);
  let detectedRound: number | null = null;
  const availableRoundsSet = new Set<number>();

  if (roundSelectMatch) {
    const optRegex = /<option\b([^>]*)>([\s\S]*?)<\/option>/gi;
    let optMatch: RegExpExecArray | null;
    while ((optMatch = optRegex.exec(roundSelectMatch[1])) !== null) {
      const attrs = optMatch[1];
      const valMatch = attrs.match(/value=["'](\d{1,2})["']/i);
      if (!valMatch) continue;
      const dayNum = Number.parseInt(valMatch[1], 10);
      if (dayNum >= 1 && dayNum <= 38) {
        availableRoundsSet.add(dayNum);
        if (/\bselected\b/i.test(attrs)) {
          detectedRound = dayNum;
        }
      }
    }
  }

  if (detectedRound === null) {
    const titleDay = html.match(/Serie\s+A\s+(\d{1,2})\s+giornata/i);
    if (titleDay) {
      const parsed = Number.parseInt(titleDay[1], 10);
      if (parsed >= 1 && parsed <= 38) detectedRound = parsed;
    }
  }

  const finalRound = detectedRound ?? requestedDay ?? null;
  const availableRounds = Array.from(availableRoundsSet).sort((a, b) => a - b);

  // Extract team grade tables mapped by numeric teamId
  const teamPlayersById = new Map<string, { players: VotiPlayerRow[]; dateLabel: string | null }>();
  const teamMarkerRegex = /<li\s+id=["']team-(\d+)["']\s+class=["'][^"']*team-table[^"']*["'][^>]*>/gi;
  const teamMarkers: Array<{ teamId: string; startIdx: number }> = [];
  let tm: RegExpExecArray | null;
  while ((tm = teamMarkerRegex.exec(html)) !== null) {
    teamMarkers.push({ teamId: tm[1], startIdx: tm.index });
  }

  for (let i = 0; i < teamMarkers.length; i += 1) {
    const curr = teamMarkers[i];
    const nextStart =
      i + 1 < teamMarkers.length ? teamMarkers[i + 1].startIdx : Math.min(html.length, curr.startIdx + 120_000);
    const block = html.slice(curr.startIdx, nextStart);
    const tableEndIdx = block.indexOf('</table>');
    const slice = tableEndIdx !== -1 ? block.slice(0, tableEndIdx + 8) : block;
    const dateMatch = block.match(/<div[^>]*class=["'][^"']*match-date[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const dateLabel = dateMatch ? sanitizeEditorialText(stripTags(dateMatch[1])) || null : null;
    const players = parseVotiTeamRows(slice);
    if (players.length > 0) {
      teamPlayersById.set(curr.teamId, { players, dateLabel });
    }
  }

  // Extract match cards from #match-menu to map each team table to its exact fixture and matchday
  interface RawMenuMatch {
    matchId: string;
    homeTeamId: string;
    awayTeamId: string;
    homeTeamName: string;
    awayTeamName: string;
    homeScore: number | null;
    awayScore: number | null;
    dateLabel: string | null;
    venue: string | null;
    matchStatusCode: string;
  }

  const menuMatches: RawMenuMatch[] = [];
  const menuMarkerRegex =
    /<li\s+id=["']match-(\d+)["']\s+data-teams-id=["'](\d+)\|(\d+)["'][^>]*>/gi;
  const menuMarkers: Array<{
    matchId: string;
    homeTeamId: string;
    awayTeamId: string;
    startIdx: number;
  }> = [];
  let mm: RegExpExecArray | null;
  while ((mm = menuMarkerRegex.exec(html)) !== null) {
    menuMarkers.push({
      matchId: mm[1],
      homeTeamId: mm[2],
      awayTeamId: mm[3],
      startIdx: mm.index,
    });
  }

  for (let i = 0; i < menuMarkers.length; i += 1) {
    const curr = menuMarkers[i];
    const nextEnd =
      i + 1 < menuMarkers.length
        ? menuMarkers[i + 1].startIdx
        : Math.min(html.length, curr.startIdx + 8000);
    const block = html.slice(curr.startIdx, nextEnd);

    const statusMatch = block.match(/data-match-status=["']([^"']+)["']/i);
    const matchStatusCode = statusMatch ? statusMatch[1].trim() : '0';

    const homeBlockMatch = block.match(/<label[^>]*class=["'][^"']*team-home[^"']*["'][^>]*>([\s\S]*?)<\/label>/i);
    const awayBlockMatch = block.match(/<label[^>]*class=["'][^"']*team-away[^"']*["'][^>]*>([\s\S]*?)<\/label>/i);

    const homeMeta = homeBlockMatch?.[1].match(/<meta[^>]*itemprop=["']name["'][^>]*content=["']([^"']+)["']/i);
    const awayMeta = awayBlockMatch?.[1].match(/<meta[^>]*itemprop=["']name["'][^>]*content=["']([^"']+)["']/i);

    const homeTeamName = sanitizeEditorialText(
      decodeBasicHtmlEntities(homeMeta?.[1] || stripTags(homeBlockMatch?.[1] || ''))
    );
    const awayTeamName = sanitizeEditorialText(
      decodeBasicHtmlEntities(awayMeta?.[1] || stripTags(awayBlockMatch?.[1] || ''))
    );
    if (!homeTeamName || !awayTeamName) continue;

    const scoreHomeMatch = block.match(/<span[^>]*class=["'][^"']*score-home[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const scoreAwayMatch = block.match(/<span[^>]*class=["'][^"']*score-away[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const isScheduledOnly = matchStatusCode === '0';
    const homeScore = isScheduledOnly ? null : asOptScore(stripTags(scoreHomeMatch?.[1] || ''));
    const awayScore = isScheduledOnly ? null : asOptScore(stripTags(scoreAwayMatch?.[1] || ''));

    const daySpan = block.match(/<span[^>]*class=["'][^"']*\bday\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const hoursSpan = block.match(/<span[^>]*class=["'][^"']*\bhours\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const dayStr = daySpan ? stripTags(daySpan[1]) : '';
    const hoursStr = hoursSpan ? stripTags(hoursSpan[1]) : '';
    const dateLabel = [dayStr, hoursStr].filter(Boolean).join(' • ') || null;

    const stadiumMatch = block.match(/<span[^>]*class=["'][^"']*\bstadium\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const venue = stadiumMatch ? sanitizeEditorialText(stripTags(stadiumMatch[1])) || null : null;

    menuMatches.push({
      matchId: curr.matchId,
      homeTeamId: curr.homeTeamId,
      awayTeamId: curr.awayTeamId,
      homeTeamName,
      awayTeamName,
      homeScore,
      awayScore,
      dateLabel,
      venue,
      matchStatusCode,
    });
  }

  const matches: MatchVotiSummary[] = menuMatches.map((m) => {
    const homeEntry = teamPlayersById.get(m.homeTeamId);
    const awayEntry = teamPlayersById.get(m.awayTeamId);
    const homePlayers = homeEntry?.players ?? [];
    const awayPlayers = awayEntry?.players ?? [];
    const hasVotes = homePlayers.length > 0 || awayPlayers.length > 0;

    return {
      matchId: m.matchId,
      matchTitle: `${m.homeTeamName} - ${m.awayTeamName}`,
      homeTeamName: m.homeTeamName,
      awayTeamName: m.awayTeamName,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      dateLabel: homeEntry?.dateLabel || m.dateLabel,
      venue: m.venue,
      status: hasVotes ? 'available' : 'pending',
      homePlayers,
      awayPlayers,
    };
  });

  const availableMatchesCount = matches.filter((m) => m.status === 'available').length;

  if (matches.length === 0) {
    return {
      available: false,
      reasonCode: 'NO_VOTES_FOUND',
      reasonMessage:
        finalRound !== null
          ? `Nessun voto pubblicato per la ${finalRound}° Giornata al momento.`
          : 'Nessun voto disponibile per la giornata selezionata.',
      seasonLabel,
      round: finalRound,
      availableRounds,
      lastUpdateText: null,
      hasPagelleText: false,
      matches: [],
      fetchedAtIso,
    };
  }

  return {
    available: availableMatchesCount > 0,
    reasonCode: availableMatchesCount > 0 ? 'OK' : 'NO_VOTES_FOUND',
    reasonMessage:
      availableMatchesCount > 0
        ? ''
        : `I voti della ${finalRound ?? ''}${finalRound ? '° ' : ''}Giornata non sono ancora stati pubblicati.`,
    seasonLabel,
    round: finalRound,
    availableRounds,
    lastUpdateText: null,
    hasPagelleText: false,
    matches,
    fetchedAtIso,
  };
}

export function formatSkyDateLabel(isoString: string): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('it-IT', {
      timeZone: 'Europe/Rome',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function parseSkyPagelleHtml(
  html: string,
  requestedDay?: number | null
): HubSkyVotiData {
  const fetchedAtIso = new Date().toISOString();
  const scriptMatch = html.match(
    /<script type="application\/json" data-props="true">([\s\S]*?)<\/script>/
  );
  if (!scriptMatch) {
    return {
      available: false,
      reasonCode: 'NO_VOTES_FOUND',
      reasonMessage:
        'Nessun dato pagelle trovato nel contenuto della pagina Sky Sport.',
      seasonLabel: '2026/27',
      round: requestedDay ?? null,
      availableRounds: [],
      reportsHomepageUrl: 'https://sport.sky.it/calcio/serie-a/pagelle',
      matches: [],
      fetchedAtIso,
    };
  }

  try {
    const data = JSON.parse(scriptMatch[1]);
    const availableRounds: number[] = [];
    if (Array.isArray(data.gliderItems)) {
      for (const item of data.gliderItems) {
        const matchRound =
          item.href?.match(/giornata-(\d+)/i) ||
          item.label?.match(/G\s*(\d+)/i);
        if (matchRound) {
          const r = Number(matchRound[1]);
          if (!availableRounds.includes(r)) availableRounds.push(r);
        }
      }
    }
    availableRounds.sort((a, b) => a - b);

    const matchDayList = Array.isArray(data.matchDayList)
      ? data.matchDayList
      : [];
    const matches: SkyMatchVotiSummary[] = [];

    let rawMatches: any[] = [];
    let detectedRound = requestedDay ?? null;

    if (matchDayList.length > 0) {
      if (matchDayList[0].matchList && Array.isArray(matchDayList[0].matchList)) {
        const targetRoundObj = requestedDay
          ? matchDayList.find((r: any) => r.round === requestedDay) ||
            matchDayList[0]
          : matchDayList[0];
        if (targetRoundObj) {
          detectedRound = targetRoundObj.round ?? detectedRound;
          rawMatches = targetRoundObj.matchList || [];
        }
      } else {
        rawMatches = matchDayList;
      }
    }

    for (const raw of rawMatches) {
      if (!raw || typeof raw !== 'object') continue;
      const homeRaw = raw.home || {};
      const awayRaw = raw.away || {};
      const homeName = sanitizeEditorialText(homeRaw.name || 'Casa');
      const awayName = sanitizeEditorialText(awayRaw.name || 'Trasferta');

      const mapPlayer = (p: any): SkyPlayerVote => ({
        id: String(p?.id || ''),
        fullName: sanitizeEditorialText(p?.fullName || ''),
        role: String(p?.role || ''),
        vote:
          p?.vote !== null &&
          p?.vote !== undefined &&
          String(p.vote).trim() !== ''
            ? String(p.vote).trim()
            : null,
        topPlayer: Boolean(p?.topPlayer),
        playerPageLink: p?.playerPageLink ? String(p.playerPageLink) : null,
      });

      const homeManager = homeRaw.playerList?.manager
        ? mapPlayer(homeRaw.playerList.manager)
        : null;
      const awayManager = awayRaw.playerList?.manager
        ? mapPlayer(awayRaw.playerList.manager)
        : null;

      const homeStarters = Array.isArray(homeRaw.playerList?.startingLineup)
        ? homeRaw.playerList.startingLineup.map(mapPlayer)
        : [];
      const homeSubs = Array.isArray(homeRaw.playerList?.substitutes)
        ? homeRaw.playerList.substitutes.map(mapPlayer)
        : [];

      const awayStarters = Array.isArray(awayRaw.playerList?.startingLineup)
        ? awayRaw.playerList.startingLineup.map(mapPlayer)
        : [];
      const awaySubs = Array.isArray(awayRaw.playerList?.substitutes)
        ? awayRaw.playerList.substitutes.map(mapPlayer)
        : [];

      const matchId = String(raw.matchId || `${homeName}-${awayName}`);
      const homeScore = typeof homeRaw.goal === 'number' ? homeRaw.goal : null;
      const awayScore = typeof awayRaw.goal === 'number' ? awayRaw.goal : null;

      matches.push({
        matchId,
        matchTitle: `${homeName} - ${awayName}`,
        homeTeamName: homeName,
        awayTeamName: awayName,
        homeScore,
        awayScore,
        dateIso: raw.date || '',
        dateLabel: raw.date ? formatSkyDateLabel(raw.date) : null,
        status: raw.status || '',
        reportStatus: raw.reportStatus || '',
        reportUrl: raw.reportUrl || null,
        home: {
          name: homeName,
          teamId: String(homeRaw.teamId || ''),
          goal: homeScore,
          logoUrl: homeRaw.logoUrl || null,
          shortname: homeRaw.shortname || null,
          manager: homeManager,
          startingLineup: homeStarters,
          substitutes: homeSubs,
        },
        away: {
          name: awayName,
          teamId: String(awayRaw.teamId || ''),
          goal: awayScore,
          logoUrl: awayRaw.logoUrl || null,
          shortname: awayRaw.shortname || null,
          manager: awayManager,
          startingLineup: awayStarters,
          substitutes: awaySubs,
        },
      });
    }

    const available =
      matches.length > 0 &&
      matches.some(
        (m) =>
          m.home.startingLineup.length > 0 ||
          m.home.manager !== null ||
          m.reportStatus === 'Published'
      );

    return {
      available,
      reasonCode: available ? 'OK' : 'NO_VOTES_FOUND',
      reasonMessage: available
        ? ''
        : `I voti Sky per la ${detectedRound ?? ''}° Giornata non sono ancora disponibili.`,
      seasonLabel: '2026/27',
      round: detectedRound,
      availableRounds,
      reportsHomepageUrl:
        data.reportsHomepageUrl || 'https://sport.sky.it/calcio/serie-a/pagelle',
      matches,
      fetchedAtIso,
    };
  } catch {
    return {
      available: false,
      reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
      reasonMessage: 'Errore durante la lettura delle pagelle Sky Sport.',
      seasonLabel: '2026/27',
      round: requestedDay ?? null,
      availableRounds: [],
      reportsHomepageUrl: 'https://sport.sky.it/calcio/serie-a/pagelle',
      matches,
      fetchedAtIso,
    };
  }
}

export function parseSkyHighlightsHtml(
  risultatiHtml: string,
  requestedDay?: number | null
): HubSkyHighlightsData {
  const fetchedAtIso = new Date().toISOString();
  const scriptMatch = risultatiHtml.match(
    /<script type="application\/json" data-props="true">([\s\S]*?)<\/script>/
  );
  if (!scriptMatch) {
    return {
      available: false,
      seasonLabel: '2026/27',
      round: requestedDay ?? null,
      availableRounds: [],
      highlightsIndexUrl: 'https://sport.sky.it/calcio/serie-a/video/highlights',
      matches: [],
      fetchedAtIso,
    };
  }

  try {
    const data = JSON.parse(scriptMatch[1]);
    const competitionMatchList = Array.isArray(data.competitionMatchList)
      ? data.competitionMatchList
      : [];
    const availableRounds = competitionMatchList
      .map((c: any) => Number(c.round))
      .filter(Boolean);

    let targetRound = requestedDay ?? null;
    if (!targetRound) {
      for (let i = competitionMatchList.length - 1; i >= 0; i--) {
        const roundObj = competitionMatchList[i];
        const hasFinished = roundObj.matchDayList?.some((d: any) =>
          d.matchList?.some((m: any) => m.status === 'FullTime' || m.link)
        );
        if (hasFinished) {
          targetRound = Number(roundObj.round);
          break;
        }
      }
      if (!targetRound && availableRounds.length > 0) {
        targetRound = availableRounds[0];
      }
    }

    const roundData = competitionMatchList.find(
      (c: any) => Number(c.round) === targetRound
    );
    const matches: SkyMatchHighlightItem[] = [];

    if (roundData && Array.isArray(roundData.matchDayList)) {
      for (const dayItem of roundData.matchDayList) {
        if (!Array.isArray(dayItem.matchList)) continue;
        for (const m of dayItem.matchList) {
          const homeName = sanitizeEditorialText(m.home?.name || 'Casa');
          const awayName = sanitizeEditorialText(m.away?.name || 'Trasferta');
          const homeScore =
            typeof m.home?.goal === 'number' ? m.home.goal : null;
          const awayScore =
            typeof m.away?.goal === 'number' ? m.away.goal : null;
          const scoreText =
            homeScore !== null && awayScore !== null
              ? `${homeScore}-${awayScore}`
              : '';
          const videoTitle = `Highlights ${homeName}-${awayName}${
            scoreText ? ` ${scoreText}` : ''
          }`;
          const officialVideoUrl =
            m.link || `https://sport.sky.it/calcio/serie-a/video/highlights`;

          matches.push({
            matchId: String(m.id || `${homeName}-${awayName}`),
            round: Number(roundData.round),
            homeTeamName: homeName,
            awayTeamName: awayName,
            homeScore,
            awayScore,
            homeLogoUrl: m.home?.logoUrl || null,
            awayLogoUrl: m.away?.logoUrl || null,
            dateIso: m.date || '',
            dateLabel: m.date ? formatSkyDateLabel(m.date) : null,
            status: m.status || '',
            videoTitle,
            officialVideoUrl,
            isEmbedAllowed: false,
          });
        }
      }
    }

    return {
      available: matches.length > 0,
      seasonLabel: '2026/27',
      round: targetRound,
      availableRounds,
      highlightsIndexUrl: 'https://sport.sky.it/calcio/serie-a/video/highlights',
      matches,
      fetchedAtIso,
    };
  } catch {
    return {
      available: false,
      seasonLabel: '2026/27',
      round: requestedDay ?? null,
      availableRounds: [],
      highlightsIndexUrl: 'https://sport.sky.it/calcio/serie-a/video/highlights',
      matches: [],
      fetchedAtIso,
    };
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workerCount = Math.min(Math.max(1, limit), items.length || 1);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export class InvalidHubDayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidHubDayError';
  }
}

export class FantacalcioHubService {
  private readonly cache: ReadOnlyMemoryCache;
  private readonly fetcher: HubUpstreamFetcher;

  constructor(
    cache: ReadOnlyMemoryCache = sharedOfficialCache,
    fetcher: HubUpstreamFetcher = defaultHubFetcher
  ) {
    this.cache = cache;
    this.fetcher = fetcher;
  }

  public async getProbFormMetadata(bypassCache = false): Promise<ProbFormPageMetadata> {
    const cacheKey = 'hub:prob_form_meta_v1';
    if (bypassCache) {
      const fresh = await this.loadProbFormMetadata();
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubProbForm);
      return fresh;
    }
    const { value } = await this.cache.getOrLoad(cacheKey, CACHE_TTL_MS.hubProbForm, () =>
      this.loadProbFormMetadata()
    );
    return value;
  }

  private async loadProbFormMetadata(): Promise<ProbFormPageMetadata> {
    try {
      const res = await this.fetcher(OFFICIAL_HUB_SOURCES.probFormPageUrl);
      if (res.status < 200 || res.status >= 300) {
        return { activeDay: null, lastUpdateText: null, featuredMatchIds: [] };
      }
      return parseProbFormHtmlMetadata(res.text);
    } catch {
      return { activeDay: null, lastUpdateText: null, featuredMatchIds: [] };
    }
  }

  public async getCalendarSummary(bypassCache = false): Promise<{
    summary: HubCalendarSummary;
    cacheHit: boolean;
  }> {
    const cacheKey = 'hub:serie_a_calendar_all_v1';
    if (bypassCache) {
      const fresh = await this.loadFullCalendar();
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubCalendar);
      return { summary: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubCalendar,
      () => this.loadFullCalendar()
    );
    return { summary: value, cacheHit };
  }

  private async loadFullCalendar(): Promise<HubCalendarSummary> {
    const baseRes = await this.fetcher(OFFICIAL_HUB_SOURCES.calendarApiBaseUrl);
    if (baseRes.status < 200 || baseRes.status >= 300) {
      throw new Error(`Calendario campionato non disponibile (HTTP ${baseRes.status}).`);
    }
    const baseParsed = parseCalendarDayPayload(JSON.parse(baseRes.text));
    const totalDays = baseParsed.numberDays;

    const matchesByDay: Record<number, HubMatchFixture[]> = {
      [baseParsed.currentDay]: baseParsed.fixtures,
    };

    const remainingDays: number[] = [];
    for (let d = 1; d <= totalDays; d += 1) {
      if (d !== baseParsed.currentDay) remainingDays.push(d);
    }

    const dayResults = await mapWithConcurrency(
      remainingDays,
      CALENDAR_MAX_CONCURRENCY,
      async (day) => {
        const res = await this.fetcher(`${OFFICIAL_HUB_SOURCES.calendarApiBaseUrl}&day=${day}`);
        if (res.status < 200 || res.status >= 300) {
          throw new Error(`Calendario giornata ${day} non disponibile.`);
        }
        const parsed = parseCalendarDayPayload(JSON.parse(res.text), day);
        return { day, parsed };
      }
    );

    let seasonLabel = baseParsed.seasonLabel;
    let seasonName = baseParsed.seasonName;
    for (const item of dayResults) {
      matchesByDay[item.day] = item.parsed.fixtures;
      if (seasonLabel === 'Serie A' && item.parsed.seasonLabel !== 'Serie A') {
        seasonLabel = item.parsed.seasonLabel;
      }
      if (seasonName === 'Serie A' && item.parsed.seasonName !== 'Serie A') {
        seasonName = item.parsed.seasonName;
      }
    }

    const teamMap = new Map<string, SerieATeamRef>();
    for (const day of Object.keys(matchesByDay)) {
      const list = matchesByDay[Number(day)] ?? [];
      for (const m of list) {
        if (m.homeTeam.teamId && !teamMap.has(m.homeTeam.teamId)) {
          teamMap.set(m.homeTeam.teamId, {
            teamId: m.homeTeam.teamId,
            name: m.homeTeam.name,
            shortName: m.homeTeam.shortName,
            teamCode: m.homeTeam.teamCode,
            crestUrl: m.homeTeam.crestUrl,
          });
        }
        if (m.awayTeam.teamId && !teamMap.has(m.awayTeam.teamId)) {
          teamMap.set(m.awayTeam.teamId, {
            teamId: m.awayTeam.teamId,
            name: m.awayTeam.name,
            shortName: m.awayTeam.shortName,
            teamCode: m.awayTeam.teamCode,
            crestUrl: m.awayTeam.crestUrl,
          });
        }
      }
    }

    const teams = Array.from(teamMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'it'));

    return {
      seasonLabel,
      seasonName,
      currentDay: baseParsed.currentDay,
      numberDays: totalDays,
      teams,
      matchesByDay,
      fetchedAtIso: new Date().toISOString(),
    };
  }

  public async getStandings(bypassCache = false): Promise<{
    standings: HubStandingsData;
    cacheHit: boolean;
  }> {
    const cacheKey = 'hub:serie_a_standings_v1';
    if (bypassCache) {
      const fresh = await this.loadStandings();
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubStandings);
      return { standings: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubStandings,
      () => this.loadStandings()
    );
    return { standings: value, cacheHit };
  }

  private async loadStandings(): Promise<HubStandingsData> {
    const res = await this.fetcher(OFFICIAL_HUB_SOURCES.standingsApiUrl);
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Classifica ufficiale temporaneamente non raggiungibile (HTTP ${res.status}).`);
    }
    return parseStandingsResponse(JSON.parse(res.text));
  }

  public async getMatchdayBundle(
    rawDay: number | string,
    bypassCache = false
  ): Promise<{
    matchday: HubMatchdayBundle;
    cacheHit: boolean;
  }> {
    const day = Number(rawDay);
    if (!Number.isInteger(day) || day < 1 || day > 38) {
      throw new InvalidHubDayError('Numero giornata non valido (consentito da 1 a 38).');
    }

    const [calResult, probFormMeta] = await Promise.all([
      this.getCalendarSummary(bypassCache),
      this.getProbFormMetadata(bypassCache),
    ]);

    const activeDay = probFormMeta.activeDay ?? calResult.summary.currentDay;
    const isActive = day === activeDay;
    const ttl = isActive ? CACHE_TTL_MS.hubLineupsActive : CACHE_TTL_MS.hubLineupsArchive;
    const cacheKey = `hub:serie_a_matchday_bundle_v1:${day}`;

    if (bypassCache) {
      const fresh = await this.loadMatchdayBundleInternal(
        day,
        calResult.summary.matchesByDay[day] ?? [],
        isActive,
        isActive ? probFormMeta.lastUpdateText : null
      );
      this.cache.set(cacheKey, fresh, ttl);
      return { matchday: fresh, cacheHit: false };
    }

    const { value, cacheHit } = await this.cache.getOrLoad(cacheKey, ttl, () =>
      this.loadMatchdayBundleInternal(
        day,
        calResult.summary.matchesByDay[day] ?? [],
        isActive,
        isActive ? probFormMeta.lastUpdateText : null
      )
    );
    return { matchday: value, cacheHit };
  }

  private async loadMatchdayBundleInternal(
    day: number,
    baseFixtures: HubMatchFixture[],
    isActiveProbFormDay: boolean,
    probFormLastUpdateText: string | null
  ): Promise<HubMatchdayBundle> {
    const enrichedMatches = await mapWithConcurrency(
      baseFixtures,
      LINEUP_MAX_CONCURRENCY,
      async (fixture): Promise<HubMatchFixture> => {
        try {
          const url = `${OFFICIAL_HUB_SOURCES.lineupApiBaseUrl}/${encodeURIComponent(fixture.matchId)}`;
          const res = await this.fetcher(url);
          if (res.status === 404) {
            return {
              ...fixture,
              lineupAvailability: 'unpublished',
              lineup: null,
            };
          }
          if (res.status < 200 || res.status >= 300) {
            return {
              ...fixture,
              lineupAvailability: 'error',
              lineup: null,
            };
          }
          const parsedLineup = parseLineupMatchResponse(JSON.parse(res.text), fixture);
          if (!parsedLineup) {
            return {
              ...fixture,
              lineupAvailability: 'unpublished',
              lineup: null,
            };
          }
          if (parsedLineup.competitionDay !== null && parsedLineup.competitionDay !== day) {
            return {
              ...fixture,
              lineupAvailability: 'unpublished',
              lineup: null,
            };
          }
          return {
            ...fixture,
            lineupAvailability: 'published',
            publishedDateIso: parsedLineup.publishedDateIso,
            isOfficialOpta: parsedLineup.isOfficialOpta,
            lineup: {
              homeTeam: parsedLineup.homeTeam,
              awayTeam: parsedLineup.awayTeam,
            },
          };
        } catch {
          return {
            ...fixture,
            lineupAvailability: 'error',
            lineup: null,
          };
        }
      }
    );

    const publishedLineupsCount = enrichedMatches.filter(
      (m) => m.lineupAvailability === 'published'
    ).length;

    return {
      day,
      totalMatches: enrichedMatches.length,
      publishedLineupsCount,
      hasPublishedLineups: publishedLineupsCount > 0,
      isActiveProbFormDay,
      probFormLastUpdateText,
      matches: enrichedMatches,
      fetchedAtIso: new Date().toISOString(),
    };
  }

  public async getOverview(bypassCache = false): Promise<HubOverviewPayload> {
    const [calResult, standingsResult, probFormMeta] = await Promise.all([
      this.getCalendarSummary(bypassCache),
      this.getStandings(bypassCache),
      this.getProbFormMetadata(bypassCache),
    ]);

    const activeDay = probFormMeta.activeDay ?? calResult.summary.currentDay;
    const matchdayResult = await this.getMatchdayBundle(activeDay, bypassCache);

    return {
      ok: true,
      seasonLabel: calResult.summary.seasonLabel,
      seasonName: calResult.summary.seasonName,
      currentDay: calResult.summary.currentDay,
      activeProbFormDay: activeDay,
      probFormLastUpdateText: probFormMeta.lastUpdateText,
      numberDays: calResult.summary.numberDays,
      teams: calResult.summary.teams,
      calendarMatchdays: calResult.summary.matchesByDay,
      activeMatchday: matchdayResult.matchday,
      standings: standingsResult.standings,
      cacheHit: calResult.cacheHit && standingsResult.cacheHit && matchdayResult.cacheHit,
      fetchedAtIso: new Date().toISOString(),
    };
  }

  public async getSeasonStats(bypassCache = false): Promise<{
    stats: HubSeasonStatsData;
    cacheHit: boolean;
  }> {
    const cacheKey = 'hub:serie_a_season_stats_v1';
    if (bypassCache) {
      const fresh = await this.loadSeasonStats();
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubStats);
      return { stats: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubStats,
      () => this.loadSeasonStats()
    );
    return { stats: value, cacheHit };
  }

  private async loadSeasonStats(): Promise<HubSeasonStatsData> {
    const res = await this.fetcher(OFFICIAL_HUB_SOURCES.seasonStatsPageUrl);
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Statistiche stagionali non raggiungibili (HTTP ${res.status}).`);
    }
    return parseSeasonStatsHtml(res.text);
  }

  public async getScorers(bypassCache = false): Promise<{
    scorersData: HubScorersData;
    cacheHit: boolean;
  }> {
    const cacheKey = 'hub:serie_a_scorers_v1';
    if (bypassCache) {
      const fresh = await this.loadScorers();
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubScorers);
      return { scorersData: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubScorers,
      () => this.loadScorers()
    );
    return { scorersData: value, cacheHit };
  }

  private async loadScorers(): Promise<HubScorersData> {
    const res = await this.fetcher(OFFICIAL_HUB_SOURCES.scorersApiUrl);
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Classifica marcatori non raggiungibile (HTTP ${res.status}).`);
    }
    return parseScorersResponse(JSON.parse(res.text));
  }

  public async getSkyVoti(
    rawDay?: number | string,
    bypassCache = false
  ): Promise<{
    voti: HubSkyVotiData;
    cacheHit: boolean;
  }> {
    let day: number | null = null;
    if (rawDay !== undefined && rawDay !== null && String(rawDay).trim() !== '') {
      const parsed = Number(rawDay);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 38) {
        throw new InvalidHubDayError('Numero giornata non valido (consentito da 1 a 38).');
      }
      day = parsed;
    }

    const cacheKey = day !== null ? `hub:sky_voti_v1:day_${day}` : 'hub:sky_voti_v1:active';
    if (bypassCache) {
      const fresh = await this.loadSkyVotiForDay(day);
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubVoti);
      return { voti: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubVoti,
      () => this.loadSkyVotiForDay(day)
    );
    return { voti: value, cacheHit };
  }

  private async loadSkyVotiForDay(day: number | null): Promise<HubSkyVotiData> {
    const fetchedAtIso = new Date().toISOString();
    try {
      let targetUrl: string;
      if (day !== null) {
        targetUrl = `${OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl}/giornata-${day}`;
      } else {
        const baseRes = await this.fetcher(OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl);
        if (baseRes.status >= 200 && baseRes.status < 300) {
          const parsedBase = parseSkyPagelleHtml(baseRes.text, null);
          const latest =
            parsedBase.availableRounds.length > 0
              ? Math.max(...parsedBase.availableRounds)
              : parsedBase.round;
          if (latest) {
            targetUrl = `${OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl}/giornata-${latest}`;
            day = latest;
          } else {
            return parsedBase;
          }
        } else {
          return {
            available: false,
            reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
            reasonMessage: 'I voti Sky per la Serie A non sono al momento raggiungibili.',
            seasonLabel: '2026/27',
            round: null,
            availableRounds: [],
            reportsHomepageUrl: OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl,
            matches: [],
            fetchedAtIso,
          };
        }
      }

      const res = await this.fetcher(targetUrl);
      if (res.status < 200 || res.status >= 300) {
        return {
          available: false,
          reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
          reasonMessage: `I voti Sky della ${day ? `${day}° ` : ''}giornata non sono al momento raggiungibili.`,
          seasonLabel: '2026/27',
          round: day,
          availableRounds: [],
          reportsHomepageUrl: OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl,
          matches: [],
          fetchedAtIso,
        };
      }

      return parseSkyPagelleHtml(res.text, day);
    } catch {
      return {
        available: false,
        reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
        reasonMessage: 'Impossibile leggere i voti Sky della giornata al momento.',
        seasonLabel: '2026/27',
        round: day,
        availableRounds: [],
        reportsHomepageUrl: OFFICIAL_HUB_SOURCES.skyPagelleBaseUrl,
        matches: [],
        fetchedAtIso,
      };
    }
  }

  public async getSkyHighlights(
    rawDay?: number | string,
    bypassCache = false
  ): Promise<{
    highlights: HubSkyHighlightsData;
    cacheHit: boolean;
  }> {
    let day: number | null = null;
    if (rawDay !== undefined && rawDay !== null && String(rawDay).trim() !== '') {
      const parsed = Number(rawDay);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 38) {
        throw new InvalidHubDayError('Numero giornata non valido (consentito da 1 a 38).');
      }
      day = parsed;
    }

    const cacheKey = day !== null ? `hub:sky_highlights_v1:day_${day}` : 'hub:sky_highlights_v1:active';
    if (bypassCache) {
      const fresh = await this.loadSkyHighlightsForDay(day);
      this.cache.set(cacheKey, fresh, CACHE_TTL_MS.hubHighlights);
      return { highlights: fresh, cacheHit: false };
    }
    const { value, cacheHit } = await this.cache.getOrLoad(
      cacheKey,
      CACHE_TTL_MS.hubHighlights,
      () => this.loadSkyHighlightsForDay(day)
    );
    return { highlights: value, cacheHit };
  }

  private async loadSkyHighlightsForDay(day: number | null): Promise<HubSkyHighlightsData> {
    const fetchedAtIso = new Date().toISOString();
    try {
      const res = await this.fetcher(OFFICIAL_HUB_SOURCES.skyRisultatiUrl);
      if (res.status < 200 || res.status >= 300) {
        return {
          available: false,
          seasonLabel: '2026/27',
          round: day,
          availableRounds: [],
          highlightsIndexUrl: OFFICIAL_HUB_SOURCES.skyHighlightsIndexUrl,
          matches: [],
          fetchedAtIso,
        };
      }
      return parseSkyHighlightsHtml(res.text, day);
    } catch {
      return {
        available: false,
        seasonLabel: '2026/27',
        round: day,
        availableRounds: [],
        highlightsIndexUrl: OFFICIAL_HUB_SOURCES.skyHighlightsIndexUrl,
        matches: [],
        fetchedAtIso,
      };
    }
  }

  public async getVoti(
    rawDay?: number | string,
    bypassCache = false
  ): Promise<{
    voti: HubSkyVotiData;
    cacheHit: boolean;
  }> {
    return this.getSkyVoti(rawDay, bypassCache);
  }
}

export const defaultFantacalcioHubService = new FantacalcioHubService();
