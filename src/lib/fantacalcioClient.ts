import { resolveOfficialBridgeBaseUrl } from './officialFicupClient';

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

export interface HubOverviewPayload {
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

const HUB_SOURCES = {
  probFormPageUrl: 'https://www.gazzetta.it/Calcio/prob_form/',
  calendarApiBaseUrl: 'https://api2-mtc.gazzetta.it/api/v1/sports/calendar?sportId=1&competitionId=21',
  standingsApiUrl: 'https://api2-mtc.gazzetta.it/api/v1/standings/teams?sportId=1&competitionId=21',
  lineupApiBaseUrl: 'https://api-matches-lineups.gazzetta.it/api/lineups',
  crestImageBaseUrl: 'https://images2.gazzettaobjects.it/assets-mc/calcio/squadre/med',
  seasonStatsPageUrl: 'https://www.gazzetta.it/calcio/fantanews/lista-giocatori-fantacalcio-serie-a-2026-27/',
  scorersApiUrl: 'https://mc-public-api.gazzetta.it/api/sports/v1/standing/markers?sportId=1&competitionId=21',
} as const;

const ALLOWED_DIRECT_HOSTS = new Set([
  'www.gazzetta.it',
  'api2-mtc.gazzetta.it',
  'api-matches-lineups.gazzetta.it',
  'mc-public-api.gazzetta.it',
]);

const REQUEST_TIMEOUT_MS = 10_000;
const OVERVIEW_CACHE_TTL_MS = 3 * 60 * 1000;
const MATCHDAY_ACTIVE_TTL_MS = 3 * 60 * 1000;
const MATCHDAY_ARCHIVE_TTL_MS = 15 * 60 * 1000;
const CALENDAR_CACHE_TTL_MS = 15 * 60 * 1000;
const STATS_CACHE_TTL_MS = 15 * 60 * 1000;
const SCORERS_CACHE_TTL_MS = 5 * 60 * 1000;
const VOTI_CACHE_TTL_MS = 5 * 60 * 1000;
const HIGHLIGHTS_CACHE_TTL_MS = 5 * 60 * 1000;

const OVERVIEW_STORAGE_KEY = 'ficup_hub_overview_v2';
const MATCHDAY_STORAGE_PREFIX = 'ficup_hub_day_v2:';
const STATS_STORAGE_KEY = 'ficup_hub_stats_v1';
const SCORERS_STORAGE_KEY = 'ficup_hub_scorers_v1';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

let overviewCache: CacheEntry<HubOverviewPayload> | null = null;
let statsCache: CacheEntry<HubSeasonStatsData> | null = null;
let scorersCache: CacheEntry<HubScorersData> | null = null;
const votiCache = new Map<string, CacheEntry<HubVotiData>>();
const skyVotiCache = new Map<string, CacheEntry<HubSkyVotiData>>();
const highlightsCache = new Map<string, CacheEntry<HubSkyHighlightsData>>();
const matchdayCache = new Map<number, CacheEntry<HubMatchdayBundle>>();
const calendarDayCache = new Map<number, CacheEntry<HubMatchFixture[]>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let backgroundCalendarHydrationPromise: Promise<void> | null = null;

export class HubDataError extends Error {
  public readonly code: string;
  constructor(message: string, code: string) {
    super(sanitizeEditorialText(message) || 'Dati Serie A momentaneamente non disponibili.');
    this.name = 'HubDataError';
    this.code = code;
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
  return `${HUB_SOURCES.crestImageBaseUrl}/${cleanId}.png`;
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

function parseDisciplineField(raw: unknown, defaultCategory: DisciplineCategory): DisciplineEntry[] {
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
    out.push({ playerName, detail: detail || null, category });
  }
  return out;
}

function parseBenchedField(raw: unknown): BenchedPlayerEntry[] {
  if (typeof raw !== 'string') return [];
  const out: BenchedPlayerEntry[] = [];
  for (const chunk of splitCommaRespectingParens(raw)) {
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

function parseRunoffsField(raw: unknown): RunoffEntry[] {
  if (typeof raw !== 'string') return [];
  const out: RunoffEntry[] = [];
  for (const chunk of splitCommaRespectingParens(raw)) {
    if (isNoneToken(chunk)) continue;
    const cleaned = sanitizeEditorialText(chunk);
    if (!cleaned) continue;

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

    const playersOnly = cleaned.match(/^(.+?)\s*[-–/]\s*(.+)$/);
    if (playersOnly) {
      out.push({
        leftPlayer: playersOnly[1].trim(),
        rightPlayer: playersOnly[2].trim(),
        leftPct: null,
        rightPct: null,
        raw: cleaned,
      });
      continue;
    }

    out.push({ leftPlayer: cleaned, rightPlayer: '', leftPct: null, rightPct: null, raw: cleaned });
  }
  return out;
}

function parseProbFormHtmlMetadata(html: string): {
  activeDay: number | null;
  lastUpdateText: string | null;
} {
  if (!html) return { activeDay: null, lastUpdateText: null };
  const dayMatch = html.match(/(\d{1,2})\s*[°º]?\s*Giornata/i);
  const parsedDay = dayMatch ? Number.parseInt(dayMatch[1], 10) : NaN;
  const activeDay = Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= 38 ? parsedDay : null;

  const updateMatch = html.match(/<span[^>]*class=["'][^"']*lastUpdate[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
  const rawUpdate = updateMatch
    ? updateMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : '';
  const lastUpdateText = rawUpdate ? sanitizeEditorialText(rawUpdate) : null;

  return { activeDay, lastUpdateText };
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

function extractTeamGoals(
  teamObj: Record<string, unknown>,
  isPrematch: boolean
): MatchGoalEvent[] {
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
      if (!seasonName) seasonName = asCleanStr(m.seasonName);

      const stadium =
        m.stadium && typeof m.stadium === 'object' ? (m.stadium as Record<string, unknown>) : null;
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

      fixtures.push({
        matchId,
        competitionDay: dayNum,
        dateIso,
        utcDateIso,
        dateDay,
        timeLabel: formatRomeTimeLabel(dateIso || utcDateIso),
        venue: stadium ? asCleanStr(stadium.venue) || null : null,
        city: stadium ? asCleanStr(stadium.city) || null : null,
        status,
        homeTeam: {
          teamId: homeId,
          name: homeName,
          shortName: asCleanStr(homeRaw.shortTeamName, homeName.slice(0, 3).toUpperCase()),
          teamCode: asCleanStr(homeRaw.teamCode, homeName.slice(0, 3).toUpperCase()),
          crestUrl: buildTeamCrestUrl(homeId),
          score: isPrematch ? null : asOptScore(homeRaw.score),
          goals: extractTeamGoals(homeRaw, isPrematch),
        },
        awayTeam: {
          teamId: awayId,
          name: awayName,
          shortName: asCleanStr(awayRaw.shortTeamName, awayName.slice(0, 3).toUpperCase()),
          teamCode: asCleanStr(awayRaw.teamCode, awayName.slice(0, 3).toUpperCase()),
          crestUrl: buildTeamCrestUrl(awayId),
          score: isPrematch ? null : asOptScore(awayRaw.score),
          goals: extractTeamGoals(awayRaw, isPrematch),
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

function parseTeamLineupBlock(rawTeam: unknown, fallbackId: string, fallbackName: string): TeamLineupData {
  const t = (rawTeam && typeof rawTeam === 'object' ? rawTeam : {}) as Record<string, unknown>;
  const teamId = asCleanStr(t.teamId, fallbackId);
  const teamName = asCleanStr(t.teamName, fallbackName);

  const rawPlayers = Array.isArray(t.players) ? t.players : [];
  const players: LineupPlayer[] = rawPlayers
    .map((p): LineupPlayer | null => {
      if (!p || typeof p !== 'object') return null;
      const pObj = p as Record<string, unknown>;
      const name = sanitizeEditorialText(asCleanStr(pObj.name));
      if (!name) return null;
      const numRaw = asCleanStr(pObj.number);
      return {
        name,
        number: numRaw || null,
        formationPlace: Math.round(asNum(pObj.formationPlace, 0)),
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
  if (status && status !== 'published') return null;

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

  if (homeTeam.players.length === 0 && awayTeam.players.length === 0) return null;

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

function parseStandingsResponse(rawJson: unknown): HubStandingsData {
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

function parseSeasonStatsHtml(html: string): HubSeasonStatsData {
  if (!html || typeof html !== 'string') {
    throw new HubDataError('Contenuto statistiche stagionali non disponibile.', 'STATS_EMPTY');
  }
  const match = html.match(/window\.__STATISTICS_PROPS__\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
  if (!match) {
    throw new HubDataError('Statistiche stagionali non disponibili nella pagina.', 'STATS_UNREADABLE');
  }

  const parsed = JSON.parse(match[1]) as Record<string, unknown>;
  const rawList = Array.isArray(parsed.statisticsData) ? parsed.statisticsData : [];
  if (rawList.length === 0) {
    throw new HubDataError('Elenco statistiche stagionali vuoto.', 'STATS_EMPTY');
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

function parseScorersResponse(rawJson: unknown): HubScorersData {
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

async function fetchDirectText(url: string): Promise<{ status: number; text: string }> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_DIRECT_HOSTS.has(parsed.hostname)) {
    throw new HubDataError('Sorgente dati non consentita.', 'UNTRUSTED_HOST');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json, text/html;q=0.9, */*;q=0.5' },
      signal: controller.signal,
    });
    const text = await res.text();
    return { status: res.status, text };
  } finally {
    window.clearTimeout(timer);
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx]);
    }
  }

  const count = Math.min(Math.max(1, limit), items.length || 1);
  await Promise.all(Array.from({ length: count }, () => runWorker()));
  return results;
}

function readStorageJson<T>(key: string): CacheEntry<T> | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() >= parsed.expiresAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStorageJson<T>(key: string, entry: CacheEntry<T>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

async function loadLineupsForFixtures(
  day: number,
  fixtures: HubMatchFixture[],
  isActiveProbFormDay: boolean,
  probFormLastUpdateText: string | null
): Promise<HubMatchdayBundle> {
  const enriched = await mapWithConcurrency(fixtures, 5, async (fixture): Promise<HubMatchFixture> => {
    try {
      const res = await fetchDirectText(
        `${HUB_SOURCES.lineupApiBaseUrl}/${encodeURIComponent(fixture.matchId)}`
      );
      if (res.status === 404) {
        return { ...fixture, lineupAvailability: 'unpublished', lineup: null };
      }
      if (res.status < 200 || res.status >= 300) {
        return { ...fixture, lineupAvailability: 'error', lineup: null };
      }
      const parsed = parseLineupMatchResponse(JSON.parse(res.text), fixture);
      if (!parsed || (parsed.competitionDay !== null && parsed.competitionDay !== day)) {
        return { ...fixture, lineupAvailability: 'unpublished', lineup: null };
      }
      return {
        ...fixture,
        lineupAvailability: 'published',
        publishedDateIso: parsed.publishedDateIso,
        isOfficialOpta: parsed.isOfficialOpta,
        lineup: {
          homeTeam: parsed.homeTeam,
          awayTeam: parsed.awayTeam,
        },
      };
    } catch {
      return { ...fixture, lineupAvailability: 'error', lineup: null };
    }
  });

  const publishedLineupsCount = enriched.filter((m) => m.lineupAvailability === 'published').length;
  return {
    day,
    totalMatches: enriched.length,
    publishedLineupsCount,
    hasPublishedLineups: publishedLineupsCount > 0,
    isActiveProbFormDay,
    probFormLastUpdateText,
    matches: enriched,
    fetchedAtIso: new Date().toISOString(),
  };
}

function deriveTeamsFromOverviewData(
  matchesByDay: Record<number, HubMatchFixture[]>,
  standings: HubStandingsData
): SerieATeamRef[] {
  const map = new Map<string, SerieATeamRef>();
  for (const row of standings.general) {
    if (row.teamId && !map.has(row.teamId)) {
      map.set(row.teamId, {
        teamId: row.teamId,
        name: row.teamName,
        shortName: row.teamName.slice(0, 3).toUpperCase(),
        teamCode: row.teamName.slice(0, 3).toUpperCase(),
        crestUrl: row.crestUrl,
      });
    }
  }
  for (const list of Object.values(matchesByDay)) {
    for (const m of list) {
      if (m.homeTeam.teamId) {
        map.set(m.homeTeam.teamId, {
          teamId: m.homeTeam.teamId,
          name: m.homeTeam.name,
          shortName: m.homeTeam.shortName,
          teamCode: m.homeTeam.teamCode,
          crestUrl: m.homeTeam.crestUrl,
        });
      }
      if (m.awayTeam.teamId) {
        map.set(m.awayTeam.teamId, {
          teamId: m.awayTeam.teamId,
          name: m.awayTeam.name,
          shortName: m.awayTeam.shortName,
          teamCode: m.awayTeam.teamCode,
          crestUrl: m.awayTeam.crestUrl,
        });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

async function fetchDirectOverview(): Promise<HubOverviewPayload> {
  const [baseCalRes, standingsRes, probFormRes] = await Promise.all([
    fetchDirectText(HUB_SOURCES.calendarApiBaseUrl),
    fetchDirectText(HUB_SOURCES.standingsApiUrl),
    fetchDirectText(HUB_SOURCES.probFormPageUrl).catch(() => ({ status: 0, text: '' })),
  ]);

  if (baseCalRes.status < 200 || baseCalRes.status >= 300) {
    throw new HubDataError('Calendario Serie A temporaneamente non raggiungibile.', 'CALENDAR_UNAVAILABLE');
  }
  if (standingsRes.status < 200 || standingsRes.status >= 300) {
    throw new HubDataError('Classifica Serie A temporaneamente non raggiungibile.', 'STANDINGS_UNAVAILABLE');
  }

  const baseCalendar = parseCalendarDayPayload(JSON.parse(baseCalRes.text));
  const standings = parseStandingsResponse(JSON.parse(standingsRes.text));
  const probMeta =
    probFormRes.status >= 200 && probFormRes.status < 300
      ? parseProbFormHtmlMetadata(probFormRes.text)
      : { activeDay: null, lastUpdateText: null };

  const activeDay = probMeta.activeDay ?? baseCalendar.currentDay;

  let activeBaseFixtures = baseCalendar.fixtures;
  if (activeDay !== baseCalendar.currentDay) {
    const activeCalRes = await fetchDirectText(
      `${HUB_SOURCES.calendarApiBaseUrl}&day=${activeDay}`
    );
    if (activeCalRes.status >= 200 && activeCalRes.status < 300) {
      activeBaseFixtures = parseCalendarDayPayload(JSON.parse(activeCalRes.text), activeDay).fixtures;
    }
  }

  const activeMatchday = await loadLineupsForFixtures(
    activeDay,
    activeBaseFixtures,
    true,
    probMeta.lastUpdateText
  );

  const calendarMatchdays: Record<number, HubMatchFixture[]> = {
    [baseCalendar.currentDay]: baseCalendar.fixtures,
    [activeDay]: activeBaseFixtures,
  };
  calendarDayCache.set(baseCalendar.currentDay, {
    value: baseCalendar.fixtures,
    expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
  });
  calendarDayCache.set(activeDay, {
    value: activeBaseFixtures,
    expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
  });

  const payload: HubOverviewPayload = {
    seasonLabel: baseCalendar.seasonLabel,
    seasonName: baseCalendar.seasonName,
    currentDay: baseCalendar.currentDay,
    activeProbFormDay: activeDay,
    probFormLastUpdateText: probMeta.lastUpdateText,
    numberDays: baseCalendar.numberDays,
    teams: deriveTeamsFromOverviewData(calendarMatchdays, standings),
    calendarMatchdays,
    activeMatchday,
    standings,
    cacheHit: false,
    fetchedAtIso: new Date().toISOString(),
  };

  // Warm the remaining matchdays silently in background so switching days is instant
  void hydrateRemainingCalendarDaysInBackground(payload.numberDays, activeDay, baseCalendar.currentDay);

  return payload;
}

async function hydrateRemainingCalendarDaysInBackground(
  numberDays: number,
  activeDay: number,
  currentDay: number
): Promise<void> {
  if (backgroundCalendarHydrationPromise) {
    return backgroundCalendarHydrationPromise;
  }

  const daysToFetch: number[] = [];
  for (let d = 1; d <= numberDays; d += 1) {
    if (d !== activeDay && d !== currentDay && !calendarDayCache.has(d)) {
      daysToFetch.push(d);
    }
  }
  if (daysToFetch.length === 0) return;

  backgroundCalendarHydrationPromise = (async () => {
    try {
      await mapWithConcurrency(daysToFetch, 6, async (day) => {
        try {
          const res = await fetchDirectText(`${HUB_SOURCES.calendarApiBaseUrl}&day=${day}`);
          if (res.status < 200 || res.status >= 300) return;
          const parsed = parseCalendarDayPayload(JSON.parse(res.text), day);
          calendarDayCache.set(day, {
            value: parsed.fixtures,
            expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
          });
          if (overviewCache?.value) {
            overviewCache.value.calendarMatchdays[day] = parsed.fixtures;
          }
        } catch {
          // Non-fatal background warmup
        }
      });
    } finally {
      backgroundCalendarHydrationPromise = null;
    }
  })();

  return backgroundCalendarHydrationPromise;
}

async function fetchBridgeJson<T>(path: string): Promise<T> {
  const baseUrl = resolveOfficialBridgeBaseUrl();
  if (!baseUrl) {
    throw new HubDataError('Bridge non configurato.', 'BRIDGE_NOT_CONFIGURED');
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new HubDataError('Bridge non disponibile.', res.status === 404 ? 'BRIDGE_404' : `HTTP_${res.status}`);
    }
    const json = (await res.json()) as T & { ok?: boolean };
    if (!json || json.ok !== true) {
      throw new HubDataError('Risposta non valida.', 'INVALID_BRIDGE_RESPONSE');
    }
    return json;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchHubOverview(bypassCache = false): Promise<HubOverviewPayload> {
  if (!bypassCache && overviewCache && Date.now() < overviewCache.expiresAt) {
    return { ...overviewCache.value, cacheHit: true };
  }

  if (!bypassCache) {
    const stored = readStorageJson<HubOverviewPayload>(OVERVIEW_STORAGE_KEY);
    if (stored) {
      overviewCache = stored;
      matchdayCache.set(stored.value.activeMatchday.day, {
        value: stored.value.activeMatchday,
        expiresAt: stored.expiresAt,
      });
      return { ...stored.value, cacheHit: true };
    }
  }

  const key = bypassCache ? 'overview:refresh' : 'overview';
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<HubOverviewPayload>;

  const task = (async (): Promise<HubOverviewPayload> => {
    let payload: HubOverviewPayload;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const suffix = bypassCache ? '/hub/overview?refresh=1' : '/hub/overview';
        const bridgeRes = await fetchBridgeJson<HubOverviewPayload & { ok: true }>(suffix);
        payload = {
          seasonLabel: bridgeRes.seasonLabel,
          seasonName: bridgeRes.seasonName,
          currentDay: bridgeRes.currentDay,
          activeProbFormDay: bridgeRes.activeProbFormDay,
          probFormLastUpdateText: bridgeRes.probFormLastUpdateText,
          numberDays: bridgeRes.numberDays,
          teams: bridgeRes.teams,
          calendarMatchdays: bridgeRes.calendarMatchdays,
          activeMatchday: bridgeRes.activeMatchday,
          standings: bridgeRes.standings,
          cacheHit: Boolean(bridgeRes.cacheHit),
          fetchedAtIso: bridgeRes.fetchedAtIso,
        };
      } catch {
        payload = await fetchDirectOverview();
      }
    } else {
      payload = await fetchDirectOverview();
    }

    const expiresAt = Date.now() + OVERVIEW_CACHE_TTL_MS;
    overviewCache = { value: payload, expiresAt };
    matchdayCache.set(payload.activeMatchday.day, {
      value: payload.activeMatchday,
      expiresAt,
    });
    for (const [dStr, list] of Object.entries(payload.calendarMatchdays)) {
      calendarDayCache.set(Number(dStr), {
        value: list,
        expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
      });
    }
    writeStorageJson(OVERVIEW_STORAGE_KEY, { value: payload, expiresAt });
    writeStorageJson(`${MATCHDAY_STORAGE_PREFIX}${payload.activeMatchday.day}`, {
      value: payload.activeMatchday,
      expiresAt,
    });

    return payload;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, task);
  return task;
}

export async function fetchHubMatchdayBundle(
  day: number,
  options?: {
    bypassCache?: boolean;
    activeProbFormDay?: number;
    probFormLastUpdateText?: string | null;
    knownFixtures?: HubMatchFixture[];
  }
): Promise<HubMatchdayBundle> {
  const bypassCache = Boolean(options?.bypassCache);
  const activeDay = options?.activeProbFormDay ?? overviewCache?.value.activeProbFormDay ?? 1;
  const isActive = day === activeDay;
  const ttl = isActive ? MATCHDAY_ACTIVE_TTL_MS : MATCHDAY_ARCHIVE_TTL_MS;

  if (!bypassCache) {
    const mem = matchdayCache.get(day);
    if (mem && Date.now() < mem.expiresAt) {
      return mem.value;
    }
    const stored = readStorageJson<HubMatchdayBundle>(`${MATCHDAY_STORAGE_PREFIX}${day}`);
    if (stored) {
      matchdayCache.set(day, stored);
      return stored.value;
    }
  }

  const key = bypassCache ? `day:${day}:refresh` : `day:${day}`;
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<HubMatchdayBundle>;

  const task = (async (): Promise<HubMatchdayBundle> => {
    let bundle: HubMatchdayBundle | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const suffix = bypassCache
          ? `/hub/matchdays/${day}?refresh=1`
          : `/hub/matchdays/${day}`;
        const res = await fetchBridgeJson<{ ok: true; matchday: HubMatchdayBundle }>(suffix);
        bundle = res.matchday;
      } catch {
        bundle = null;
      }
    }

    if (!bundle) {
      let fixtures =
        options?.knownFixtures ??
        calendarDayCache.get(day)?.value ??
        overviewCache?.value.calendarMatchdays[day];

      if (!fixtures || fixtures.length === 0 || bypassCache) {
        const calRes = await fetchDirectText(`${HUB_SOURCES.calendarApiBaseUrl}&day=${day}`);
        if (calRes.status < 200 || calRes.status >= 300) {
          throw new HubDataError(`Giornata ${day} non disponibile.`, 'MATCHDAY_UNAVAILABLE');
        }
        const parsed = parseCalendarDayPayload(JSON.parse(calRes.text), day);
        fixtures = parsed.fixtures;
        calendarDayCache.set(day, {
          value: fixtures,
          expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
        });
        if (overviewCache?.value) {
          overviewCache.value.calendarMatchdays[day] = fixtures;
        }
      }

      bundle = await loadLineupsForFixtures(
        day,
        fixtures,
        isActive,
        isActive ? (options?.probFormLastUpdateText ?? overviewCache?.value.probFormLastUpdateText ?? null) : null
      );
    }

    const entry: CacheEntry<HubMatchdayBundle> = {
      value: bundle,
      expiresAt: Date.now() + ttl,
    };
    matchdayCache.set(day, entry);
    writeStorageJson(`${MATCHDAY_STORAGE_PREFIX}${day}`, entry);
    return bundle;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, task);
  return task;
}

export async function fetchHubCalendarDay(day: number): Promise<HubMatchFixture[]> {
  const clamped = Math.max(1, Math.min(38, Math.round(day)));

  const cachedCal = calendarDayCache.get(clamped);
  if (cachedCal && Date.now() < cachedCal.expiresAt && cachedCal.value.length > 0) {
    return cachedCal.value;
  }

  const fromOverview = overviewCache?.value.calendarMatchdays[clamped];
  if (fromOverview && fromOverview.length > 0) {
    calendarDayCache.set(clamped, {
      value: fromOverview,
      expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
    });
    return fromOverview;
  }

  const key = `cal:${clamped}`;
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<HubMatchFixture[]>;

  const task = (async (): Promise<HubMatchFixture[]> => {
    const calRes = await fetchDirectText(`${HUB_SOURCES.calendarApiBaseUrl}&day=${clamped}`);
    if (calRes.status < 200 || calRes.status >= 300) {
      throw new HubDataError(`Calendario ${clamped}° giornata non disponibile.`, 'CALENDAR_DAY_UNAVAILABLE');
    }
    const parsed = parseCalendarDayPayload(JSON.parse(calRes.text), clamped);
    calendarDayCache.set(clamped, {
      value: parsed.fixtures,
      expiresAt: Date.now() + CALENDAR_CACHE_TTL_MS,
    });
    if (overviewCache?.value) {
      overviewCache.value.calendarMatchdays[clamped] = parsed.fixtures;
    }
    return parsed.fixtures;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, task);
  return task;
}

export async function fetchHubSeasonStats(bypassCache = false): Promise<HubSeasonStatsData> {
  if (!bypassCache && statsCache && Date.now() < statsCache.expiresAt) {
    return statsCache.value;
  }
  if (!bypassCache) {
    const stored = readStorageJson<HubSeasonStatsData>(STATS_STORAGE_KEY);
    if (stored) {
      statsCache = stored;
      return stored.value;
    }
  }

  const key = bypassCache ? 'stats:refresh' : 'stats';
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<HubSeasonStatsData>;

  const task = (async (): Promise<HubSeasonStatsData> => {
    let payload: HubSeasonStatsData | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const suffix = bypassCache ? '/hub/stats?refresh=1' : '/hub/stats';
        const res = await fetchBridgeJson<{ ok: true; stats: HubSeasonStatsData }>(suffix);
        payload = res.stats;
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      const directRes = await fetchDirectText(HUB_SOURCES.seasonStatsPageUrl);
      if (directRes.status < 200 || directRes.status >= 300) {
        throw new HubDataError('Statistiche stagionali non disponibili al momento.', 'STATS_UNAVAILABLE');
      }
      payload = parseSeasonStatsHtml(directRes.text);
    }

    const entry: CacheEntry<HubSeasonStatsData> = {
      value: payload,
      expiresAt: Date.now() + STATS_CACHE_TTL_MS,
    };
    statsCache = entry;
    writeStorageJson(STATS_STORAGE_KEY, entry);
    return payload;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, task);
  return task;
}

export async function fetchHubScorers(bypassCache = false): Promise<HubScorersData> {
  if (!bypassCache && scorersCache && Date.now() < scorersCache.expiresAt) {
    return scorersCache.value;
  }
  if (!bypassCache) {
    const stored = readStorageJson<HubScorersData>(SCORERS_STORAGE_KEY);
    if (stored) {
      scorersCache = stored;
      return stored.value;
    }
  }

  const key = bypassCache ? 'scorers:refresh' : 'scorers';
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<HubScorersData>;

  const task = (async (): Promise<HubScorersData> => {
    let payload: HubScorersData | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const suffix = bypassCache ? '/hub/scorers?refresh=1' : '/hub/scorers';
        const res = await fetchBridgeJson<{ ok: true; scorersData: HubScorersData }>(suffix);
        payload = res.scorersData;
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      const directRes = await fetchDirectText(HUB_SOURCES.scorersApiUrl);
      if (directRes.status < 200 || directRes.status >= 300) {
        throw new HubDataError('Classifica marcatori non disponibile al momento.', 'SCORERS_UNAVAILABLE');
      }
      payload = parseScorersResponse(JSON.parse(directRes.text));
    }

    const entry: CacheEntry<HubScorersData> = {
      value: payload,
      expiresAt: Date.now() + SCORERS_CACHE_TTL_MS,
    };
    scorersCache = entry;
    writeStorageJson(SCORERS_STORAGE_KEY, entry);
    return payload;
  })().finally(() => {
    inFlightRequests.delete(key);
  });

  inFlightRequests.set(key, task);
  return task;
}

export async function fetchHubVoti(
  day?: number | null,
  bypassCache = false
): Promise<HubVotiData> {
  const dayKey = day && day >= 1 && day <= 38 ? `day:${day}` : 'active';
  if (!bypassCache) {
    const cached = votiCache.get(dayKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value;
    }
  }

  const reqKey = bypassCache ? `voti:${dayKey}:refresh` : `voti:${dayKey}`;
  const existing = inFlightRequests.get(reqKey);
  if (existing) return existing as Promise<HubVotiData>;

  const task = (async (): Promise<HubVotiData> => {
    let payload: HubVotiData | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const params = new URLSearchParams();
        if (day && day >= 1 && day <= 38) params.set('day', String(day));
        if (bypassCache) params.set('refresh', '1');
        const qs = params.toString();
        const suffix = qs ? `/hub/voti?${qs}` : '/hub/voti';
        const res = await fetchBridgeJson<{ ok: true; voti: HubVotiData }>(suffix);
        payload = res.voti;
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      // Public votes page sends Access-Control-Allow-Origin: null, so browser-direct cross-origin
      // reads require the official backend proxy (/api/official). Never fabricate grades or endpoints.
      payload = {
        available: false,
        reasonCode: resolveOfficialBridgeBaseUrl()
          ? 'SOURCE_ACCESS_UNAVAILABLE'
          : 'CORS_DIRECT_BLOCKED',
        reasonMessage: resolveOfficialBridgeBaseUrl()
          ? 'I voti e fantavoti della giornata non sono al momento raggiungibili dalla sorgente pubblica.'
          : 'I voti e fantavoti della giornata non sono leggibili direttamente dal browser senza il servizio backend ufficiale attivo.',
        seasonLabel: '2026/27',
        round: day ?? null,
        availableRounds: [],
        lastUpdateText: null,
        hasPagelleText: false,
        matches: [],
        fetchedAtIso: new Date().toISOString(),
      };
    }

    votiCache.set(dayKey, {
      value: payload,
      expiresAt: Date.now() + VOTI_CACHE_TTL_MS,
    });
    return payload;
  })().finally(() => {
    inFlightRequests.delete(reqKey);
  });

  inFlightRequests.set(reqKey, task);
  return task;
}

export async function fetchHubSkyVoti(
  day?: number | null,
  bypassCache = false
): Promise<HubSkyVotiData> {
  const dayKey = day && day >= 1 && day <= 38 ? `day:${day}` : 'active';
  if (!bypassCache) {
    const cached = skyVotiCache.get(dayKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value;
    }
  }

  const reqKey = bypassCache ? `sky_voti:${dayKey}:refresh` : `sky_voti:${dayKey}`;
  const existing = inFlightRequests.get(reqKey);
  if (existing) return existing as Promise<HubSkyVotiData>;

  const task = (async (): Promise<HubSkyVotiData> => {
    let payload: HubSkyVotiData | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const params = new URLSearchParams();
        if (day && day >= 1 && day <= 38) params.set('day', String(day));
        if (bypassCache) params.set('refresh', '1');
        const qs = params.toString();
        const suffix = qs ? `/hub/voti-sky?${qs}` : '/hub/voti-sky';
        const res = await fetchBridgeJson<{ ok: true; voti: HubSkyVotiData }>(suffix);
        payload = res.voti;
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      payload = {
        available: false,
        reasonCode: 'SOURCE_ACCESS_UNAVAILABLE',
        reasonMessage:
          'I voti Sky della giornata non sono al momento raggiungibili dalla sorgente ufficiale.',
        seasonLabel: '2026/27',
        round: day ?? null,
        availableRounds: [],
        reportsHomepageUrl: 'https://sport.sky.it/calcio/serie-a/pagelle',
        matches: [],
        fetchedAtIso: new Date().toISOString(),
      };
    }

    skyVotiCache.set(dayKey, {
      value: payload,
      expiresAt: Date.now() + VOTI_CACHE_TTL_MS,
    });
    return payload;
  })().finally(() => {
    inFlightRequests.delete(reqKey);
  });

  inFlightRequests.set(reqKey, task);
  return task;
}

export async function fetchHubSkyHighlights(
  day?: number | null,
  bypassCache = false
): Promise<HubSkyHighlightsData> {
  const dayKey = day && day >= 1 && day <= 38 ? `day:${day}` : 'active';
  if (!bypassCache) {
    const cached = highlightsCache.get(dayKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value;
    }
  }

  const reqKey = bypassCache ? `sky_highlights:${dayKey}:refresh` : `sky_highlights:${dayKey}`;
  const existing = inFlightRequests.get(reqKey);
  if (existing) return existing as Promise<HubSkyHighlightsData>;

  const task = (async (): Promise<HubSkyHighlightsData> => {
    let payload: HubSkyHighlightsData | null = null;

    if (resolveOfficialBridgeBaseUrl()) {
      try {
        const params = new URLSearchParams();
        if (day && day >= 1 && day <= 38) params.set('day', String(day));
        if (bypassCache) params.set('refresh', '1');
        const qs = params.toString();
        const suffix = qs ? `/hub/highlights?${qs}` : '/hub/highlights';
        const res = await fetchBridgeJson<{ ok: true; highlights: HubSkyHighlightsData }>(suffix);
        payload = res.highlights;
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      payload = {
        available: false,
        seasonLabel: '2026/27',
        round: day ?? null,
        availableRounds: [],
        highlightsIndexUrl: 'https://sport.sky.it/calcio/serie-a/video/highlights',
        matches: [],
        fetchedAtIso: new Date().toISOString(),
      };
    }

    highlightsCache.set(dayKey, {
      value: payload,
      expiresAt: Date.now() + HIGHLIGHTS_CACHE_TTL_MS,
    });
    return payload;
  })().finally(() => {
    inFlightRequests.delete(reqKey);
  });

  inFlightRequests.set(reqKey, task);
  return task;
}

export function clearHubClientCache(): void {
  overviewCache = null;
  statsCache = null;
  scorersCache = null;
  votiCache.clear();
  skyVotiCache.clear();
  highlightsCache.clear();
  matchdayCache.clear();
  calendarDayCache.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(OVERVIEW_STORAGE_KEY);
      window.localStorage.removeItem(STATS_STORAGE_KEY);
      window.localStorage.removeItem(SCORERS_STORAGE_KEY);
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(MATCHDAY_STORAGE_PREFIX)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}
