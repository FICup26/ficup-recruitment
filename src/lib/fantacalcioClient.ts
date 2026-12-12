import { NEWS_AUTO_REFRESH_INTERVAL_MS } from './newsFeedClient';
import { resolveOfficialBridgeBaseUrl } from './officialFicupClient';

export type FantacalcioSectionKey = 'formazioni' | 'disponibilita' | 'classifiche';

export type FantacalcioRoleCode = 'P' | 'D' | 'C' | 'A';

export interface ProbFormStarter {
  number: number | null;
  name: string;
}

export interface ProbFormTeamSide {
  teamName: string;
  module: string | null;
  coach: string | null;
  starters: ProbFormStarter[];
  bench: string;
  ballottaggi: string;
  disqualified: string;
  unavailable: string;
  cautioned: string;
  notes: string;
}

export interface ProbFormMatch {
  id: string;
  giornata: number | null;
  status: 'probabile' | 'ufficiale';
  lastUpdatedText: string | null;
  kickoffText: string | null;
  detailUrl: string | null;
  home: ProbFormTeamSide;
  away: ProbFormTeamSide;
}

export interface IndisponibiliListaPlayer {
  name: string;
  slugName: string | null;
  roleLabel: string;
  category: 'infortunati' | 'squalificati';
  statusText: string;
  comment: string | null;
  isInDubbio: boolean;
  returnGiornata: number | null;
  photoUrl: string | null;
}

export interface IndisponibiliListaTeam {
  teamId: string;
  teamName: string;
  totalCount: number;
  players: IndisponibiliListaPlayer[];
}

export interface IndisponibiliListaResult {
  giornata: number | null;
  lastUpdatedText: string | null;
  sourceUrl: string;
  teams: IndisponibiliListaTeam[];
}

export interface SerieAStandingRow {
  position: number;
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsMade: number;
  goalsConceded: number;
  goalDifference: number;
  points: number;
  qualification: string | null;
  pointsDeduction: number | null;
}

export interface SerieAStandingsResult {
  competitionId: string;
  competitionName: string;
  giornata: number | null;
  lastUpdateIso: string | null;
  sourcePageUrl: string;
  sourceFeedUrl: string;
  rows: SerieAStandingRow[];
}

export interface SerieACalendarMatch {
  matchId: string;
  giornata: number;
  dateIso: string;
  dateDay: string;
  venue: string | null;
  status: string;
  homeTeamId: string;
  homeTeamName: string;
  homeShortName: string;
  homeScore: number | null;
  awayTeamId: string;
  awayTeamName: string;
  awayShortName: string;
  awayScore: number | null;
}

export interface SerieACalendarDayResult {
  giornata: number;
  totalGiornate: number;
  sourcePageUrl: string;
  sourceFeedUrl: string;
  matches: SerieACalendarMatch[];
}

export interface FantanewsSourceDiagnostics {
  fantanewsReachable: boolean;
  probFormReachable: boolean;
  indisponibiliListaReachable: boolean;
  standingsReachable: boolean;
  calendarReachable: boolean;
  rssFallbackUsed: boolean;
  reachablePages: string[];
  unavailablePages: string[];
  votiLiveAvailable: boolean;
  votiLiveNote: string;
}

export type FantanewsDataState =
  | 'ok'
  | 'partial'
  | 'not_published'
  | 'upstream_error'
  | 'network_error'
  | 'endpoint_missing';

export interface FantanewsClientDiagnostics {
  dataState: FantanewsDataState;
  endpointRequested: string | null;
  httpStatus: number | null;
  errorCode: string | null;
  errorDetail: string | null;
  expectedSerieATeams: number;
  receivedTeamsCount: number;
}

export interface FantanewsHubPayload {
  sourceName: string;
  sourcePageUrl: string;
  probFormPageUrl: string;
  indisponibiliListaUrl: string;
  standingsPageUrl: string;
  calendarPageUrl: string;
  fetchedAtIso: string;
  cacheHit: boolean;
  via: 'api_fantanews' | 'unavailable';
  currentGiornata: number | null;
  totalGiornate: number;
  totalMatches: number;
  sourceStatus: FantanewsSourceDiagnostics;
  matches: ProbFormMatch[];
  indisponibiliLista: IndisponibiliListaResult | null;
  serieAStandings: SerieAStandingsResult | null;
  calendarDay: SerieACalendarDayResult | null;
  clientDiagnostics?: FantanewsClientDiagnostics;
}

export interface CalendarDayResponse {
  ok: true;
  cacheHit: boolean;
  fetchedAtIso: string;
  calendarDay: SerieACalendarDayResult;
}

export const FANTANEWS_REFRESH_MS = NEWS_AUTO_REFRESH_INTERVAL_MS;
const STORAGE_KEY = 'ficup_fantanews_hub_cache_v2';
const LEGACY_STORAGE_KEY = 'ficup_fantanews_hub_cache_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 22_000;

let memoryHubCache: { value: FantanewsHubPayload; expiresAt: number } | null = null;
let inFlightHubPromise: Promise<FantanewsHubPayload> | null = null;
const memoryCalendarCache = new Map<number, { value: CalendarDayResponse; expiresAt: number }>();
const inFlightCalendarPromises = new Map<number, Promise<CalendarDayResponse>>();

function resolveOfficialApiEndpoint(pathWithQuery: string): string | null {
  const officialBase = resolveOfficialBridgeBaseUrl();
  if (officialBase) {
    return `${officialBase}${pathWithQuery}`;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    // Static GitHub Pages hosting has no /api/official rewrite; Vite dev, AI Studio preview, and Firebase Hosting origins support /api/official
    if (!host.endsWith('.github.io')) {
      return `/api/official${pathWithQuery}`;
    }
  }
  return null;
}

function isCacheableFantanewsPayload(
  payload: FantanewsHubPayload | null | undefined
): payload is FantanewsHubPayload {
  if (!payload || payload.via !== 'api_fantanews') return false;
  const hasMatches = Array.isArray(payload.matches) && payload.matches.length > 0;
  const hasIndisponibili = Boolean(payload.indisponibiliLista?.teams?.length);
  const hasStandings = Boolean(payload.serieAStandings?.rows?.length);
  const hasCalendar = Boolean(payload.calendarDay?.matches?.length);
  return hasMatches || hasIndisponibili || hasStandings || hasCalendar;
}

export function readStaleFantanewsCache(): FantanewsHubPayload | null {
  if (memoryHubCache?.value && isCacheableFantanewsPayload(memoryHubCache.value)) {
    return memoryHubCache.value;
  }
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    if (window.localStorage.getItem(LEGACY_STORAGE_KEY)) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FantanewsHubPayload;
    if (!isCacheableFantanewsPayload(parsed)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeFantanewsCache(payload: FantanewsHubPayload): void {
  if (!isCacheableFantanewsPayload(payload)) {
    return;
  }
  memoryHubCache = { value: payload, expiresAt: Date.now() + CACHE_TTL_MS };
  if (payload.calendarDay) {
    memoryCalendarCache.set(payload.calendarDay.giornata, {
      value: {
        ok: true,
        cacheHit: payload.cacheHit,
        fetchedAtIso: payload.fetchedAtIso,
        calendarDay: payload.calendarDay,
      },
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

class FantanewsBackendError extends Error {
  public readonly httpStatus: number | null;
  public readonly code: string;

  constructor(message: string, code: string, httpStatus: number | null = null) {
    super(message);
    this.name = 'FantanewsBackendError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

function sanitizeNeutralErrorMessage(raw: string | null | undefined, fallback: string): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/gazzetta|prob_form|strumenti-fantacalcio|https?:\/\//i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function deriveBackendDataState(
  body: Omit<FantanewsHubPayload, 'via' | 'clientDiagnostics'>
): FantanewsDataState {
  const receivedTeams = Array.isArray(body.matches) ? body.matches.length * 2 : 0;
  const hasAnyOfficialSource =
    receivedTeams > 0 ||
    Boolean(body.indisponibiliLista?.teams?.length) ||
    Boolean(body.serieAStandings?.rows?.length) ||
    Boolean(body.calendarDay?.matches?.length);

  if (!hasAnyOfficialSource) {
    return body.sourceStatus?.fantanewsReachable ? 'not_published' : 'upstream_error';
  }
  if (receivedTeams < 20 || (body.sourceStatus?.unavailablePages?.length ?? 0) > 0) {
    return 'partial';
  }
  return 'ok';
}

async function fetchFromBackendEndpoint(endpoint: string): Promise<FantanewsHubPayload> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const rawText = await res.text();
    let parsed: ({ ok?: boolean; error?: string; code?: string } & Omit<FantanewsHubPayload, 'via'>) | null = null;
    try {
      parsed = rawText
        ? (JSON.parse(rawText) as { ok?: boolean; error?: string; code?: string } & Omit<FantanewsHubPayload, 'via'>)
        : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const fallbackMsg = `Servizio dati temporaneamente non disponibile (HTTP ${res.status})`;
      throw new FantanewsBackendError(
        sanitizeNeutralErrorMessage(parsed?.error, fallbackMsg),
        parsed?.code || (res.status === 404 ? 'ENDPOINT_NOT_FOUND' : `HTTP_${res.status}`),
        res.status
      );
    }

    if (!parsed || parsed.ok !== true || !Array.isArray(parsed.matches)) {
      throw new FantanewsBackendError(
        'Risposta dati Serie A non valida.',
        'INVALID_API_RESPONSE',
        res.status
      );
    }

    const receivedTeamsCount = parsed.matches.length * 2;
    const dataState = deriveBackendDataState(parsed);

    return {
      ...parsed,
      totalGiornate: parsed.totalGiornate || parsed.calendarDay?.totalGiornate || 38,
      indisponibiliLista: parsed.indisponibiliLista ?? null,
      serieAStandings: parsed.serieAStandings ?? null,
      calendarDay: parsed.calendarDay ?? null,
      via: 'api_fantanews',
      clientDiagnostics: {
        dataState,
        endpointRequested: endpoint,
        httpStatus: res.status,
        errorCode:
          dataState === 'upstream_error'
            ? 'FEED_UNAVAILABLE'
            : !parsed.sourceStatus?.probFormReachable
              ? 'LINEUPS_UNAVAILABLE'
              : null,
        errorDetail:
          dataState === 'upstream_error'
            ? 'Aggiornamenti Serie A temporaneamente non raggiungibili.'
            : null,
        expectedSerieATeams: 20,
        receivedTeamsCount,
      },
    };
  } catch (err) {
    if (err instanceof FantanewsBackendError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new FantanewsBackendError(
        'Timeout durante il recupero dei dati di giornata.',
        'REQUEST_TIMEOUT',
        504
      );
    }
    throw new FantanewsBackendError(
      sanitizeNeutralErrorMessage(
        err instanceof Error ? err.message : null,
        'Errore di rete durante il caricamento dei dati.'
      ),
      'NETWORK_ERROR',
      null
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function buildUnavailablePayload(
  endpoint: string | null,
  backendErr: FantanewsBackendError | null
): FantanewsHubPayload {
  const httpStatus = backendErr?.httpStatus ?? null;
  const dataState: FantanewsDataState =
    httpStatus === 404 || !endpoint
      ? 'endpoint_missing'
      : httpStatus !== null && httpStatus >= 500 && httpStatus !== 504
        ? 'upstream_error'
        : 'network_error';

  return {
    sourceName: 'FICUP Serie A',
    sourcePageUrl: '',
    probFormPageUrl: '',
    indisponibiliListaUrl: '',
    standingsPageUrl: '',
    calendarPageUrl: '',
    fetchedAtIso: new Date().toISOString(),
    cacheHit: false,
    via: 'unavailable',
    currentGiornata: null,
    totalGiornate: 38,
    totalMatches: 0,
    sourceStatus: {
      fantanewsReachable: false,
      probFormReachable: false,
      indisponibiliListaReachable: false,
      standingsReachable: false,
      calendarReachable: false,
      rssFallbackUsed: false,
      reachablePages: [],
      unavailablePages: [
        'lineups',
        'availability',
        'standings',
        'calendar',
      ],
      votiLiveAvailable: false,
      votiLiveNote: '',
    },
    matches: [],
    indisponibiliLista: null,
    serieAStandings: null,
    calendarDay: null,
    clientDiagnostics: {
      dataState,
      endpointRequested: endpoint,
      httpStatus,
      errorCode: backendErr?.code || (endpoint ? 'DATA_UNAVAILABLE' : 'NO_BACKEND_ENDPOINT'),
      errorDetail:
        backendErr?.message ||
        'Servizio dati Serie A non configurato su questo dominio.',
      expectedSerieATeams: 20,
      receivedTeamsCount: 0,
    },
  };
}

export async function fetchFantanewsHub(bypassCache = false): Promise<FantanewsHubPayload> {
  if (
    !bypassCache &&
    memoryHubCache &&
    Date.now() < memoryHubCache.expiresAt &&
    isCacheableFantanewsPayload(memoryHubCache.value)
  ) {
    return { ...memoryHubCache.value, cacheHit: true };
  }
  if (inFlightHubPromise && !bypassCache) {
    return inFlightHubPromise;
  }

  const task = (async (): Promise<FantanewsHubPayload> => {
    const endpoint = resolveOfficialApiEndpoint(bypassCache ? '/fantanews?refresh=1' : '/fantanews');

    if (endpoint) {
      try {
        const payload = await fetchFromBackendEndpoint(endpoint);
        writeFantanewsCache(payload);
        return payload;
      } catch (err) {
        const backendErr =
          err instanceof FantanewsBackendError
            ? err
            : new FantanewsBackendError(
                sanitizeNeutralErrorMessage(
                  err instanceof Error ? err.message : null,
                  'Errore sconosciuto.'
                ),
                'UNKNOWN_ERROR',
                null
              );

        const validStale = readStaleFantanewsCache();
        if (validStale) {
          return {
            ...validStale,
            cacheHit: true,
            clientDiagnostics: {
              dataState: deriveBackendDataState(validStale),
              endpointRequested: endpoint,
              httpStatus: backendErr.httpStatus,
              errorCode: backendErr.code,
              errorDetail: `Ultimo dato ufficiale valido mantenuto (${backendErr.message}).`,
              expectedSerieATeams: 20,
              receivedTeamsCount: validStale.matches.length * 2,
            },
          };
        }

        return buildUnavailablePayload(endpoint, backendErr);
      }
    }

    return buildUnavailablePayload(null, null);
  })().finally(() => {
    inFlightHubPromise = null;
  });

  inFlightHubPromise = task;
  return task;
}

export async function fetchSerieACalendarDay(
  day: number,
  bypassCache = false
): Promise<CalendarDayResponse> {
  const safeDay = Math.max(1, Math.min(38, Math.trunc(day)));
  const cached = memoryCalendarCache.get(safeDay);
  if (!bypassCache && cached && Date.now() < cached.expiresAt) {
    return { ...cached.value, cacheHit: true };
  }
  const existingFlight = !bypassCache ? inFlightCalendarPromises.get(safeDay) : undefined;
  if (existingFlight) {
    return existingFlight;
  }

  const endpoint = resolveOfficialApiEndpoint(
    `/fantanews/calendar?day=${safeDay}${bypassCache ? '&refresh=1' : ''}`
  );
  if (!endpoint) {
    throw new FantanewsBackendError(
      'Endpoint calendario Serie A non disponibile su questo dominio.',
      'NO_BACKEND_ENDPOINT',
      null
    );
  }

  const task = (async (): Promise<CalendarDayResponse> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      const rawText = await res.text();
      const parsed = rawText
        ? (JSON.parse(rawText) as Partial<CalendarDayResponse> & { error?: string; code?: string })
        : null;
      if (!res.ok || !parsed?.ok || !parsed.calendarDay) {
        const fallbackCalErr = `Calendario giornata ${safeDay} non disponibile (HTTP ${res.status}).`;
        throw new FantanewsBackendError(
          sanitizeNeutralErrorMessage(parsed?.error, fallbackCalErr),
          parsed?.code || `HTTP_${res.status}`,
          res.status
        );
      }
      const responsePayload: CalendarDayResponse = {
        ok: true,
        cacheHit: Boolean(parsed.cacheHit),
        fetchedAtIso: parsed.fetchedAtIso || new Date().toISOString(),
        calendarDay: parsed.calendarDay,
      };
      memoryCalendarCache.set(safeDay, {
        value: responsePayload,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return responsePayload;
    } finally {
      window.clearTimeout(timer);
    }
  })().finally(() => {
    inFlightCalendarPromises.delete(safeDay);
  });

  inFlightCalendarPromises.set(safeDay, task);
  return task;
}
