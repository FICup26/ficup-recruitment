import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Stethoscope,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FANTANEWS_REFRESH_MS,
  fetchFantanewsHub,
  fetchSerieACalendarDay,
  readStaleFantanewsCache,
  type FantanewsHubPayload,
  type IndisponibiliListaPlayer,
  type ProbFormMatch,
  type ProbFormTeamSide,
  type SerieACalendarDayResult,
  type SerieACalendarMatch,
} from '../lib/fantacalcioClient';
import {
  loadPlayerCatalog,
  matchPlayerInTeamStrict,
  matchPlayersForArticleStrict,
  normalizeIdentityText,
  normalizePlayerRole,
  resolvePublicAssetUrl,
  type CatalogPlayerEntry,
  type LoadedPlayerCatalog,
  type PlayerRoleCode,
} from '../lib/playerCatalog';

type HubMainSection = 'formazioni' | 'disponibilita' | 'classifiche';

export type AvailabilityCategoryKey =
  | 'infortunati'
  | 'in_dubbio'
  | 'recuperati'
  | 'squalificati'
  | 'diffidati';

interface FantacalcioHubSectionProps {
  onClose?: () => void;
}

interface TacticalCoord {
  x: number;
  y: number;
  rowCount: number;
}

interface PitchPlayerNode {
  id: string;
  fullName: string;
  pitchName: string;
  role: PlayerRoleCode | null;
  jerseyNumber: number | null;
  photoUrl: string | null;
  coord: TacticalCoord;
}

interface TeamPitchCardData {
  id: string;
  teamName: string;
  isHome: boolean;
  module: string;
  coach: string | null;
  teamCrestUrl: string | null;
  startersCount: number;
  nodes: PitchPlayerNode[];
  isDenseLayout: boolean;
  ballottaggi: string;
  bench: string;
  disqualified: string;
  unavailable: string;
  cautioned: string;
  notes: string;
}

interface MatchLineupCardData {
  id: string;
  giornata: number;
  homeTeamName: string;
  awayTeamName: string;
  homeShortName: string;
  awayShortName: string;
  homeCrestUrl: string | null;
  awayCrestUrl: string | null;
  kickoffLabel: string;
  kickoffTimeOnly: string | null;
  venue: string | null;
  calendarStatus: string;
  homeScore: number | null;
  awayScore: number | null;
  lastUpdatedText: string | null;
  probFormMatch: ProbFormMatch | null;
  homePitch: TeamPitchCardData | null;
  awayPitch: TeamPitchCardData | null;
}

interface AvailabilityPlayerEntry {
  id: string;
  fullName: string;
  teamName: string;
  teamCrestUrl: string | null;
  role: PlayerRoleCode | null;
  roleLabel: string;
  photoUrl: string | null;
  category: AvailabilityCategoryKey;
  statusBadge: string;
  detailText: string;
  returnHint: string | null;
  matchId: string;
  matchLabel: string;
  matchKickoff: string;
  giornata: number | null;
}

interface AvailabilityTeamGroup {
  teamKey: string;
  teamName: string;
  teamCrestUrl: string | null;
  matchId: string;
  matchLabel: string;
  matchKickoff: string;
  calendarStatus: string;
  giornata: number;
  items: AvailabilityPlayerEntry[];
}

const TEAMS_PER_PAGE = 4;

const CATEGORY_ORDER: Record<AvailabilityCategoryKey, number> = {
  infortunati: 0,
  in_dubbio: 1,
  recuperati: 2,
  squalificati: 3,
  diffidati: 4,
};

const ROLE_COLORS: Record<PlayerRoleCode, { ring: string; badge: string }> = {
  P: { ring: 'border-amber-400', badge: 'bg-amber-400 text-[#0B1F4D]' },
  D: { ring: 'border-emerald-400', badge: 'bg-emerald-500 text-white' },
  C: { ring: 'border-sky-400', badge: 'bg-sky-500 text-white' },
  A: { ring: 'border-rose-400', badge: 'bg-rose-500 text-white' },
};

const UNKNOWN_ROLE_STYLE = {
  ring: 'border-slate-300',
  badge: 'bg-slate-600 text-white',
};

const ROLE_EXTENDED_LABELS: Record<PlayerRoleCode, string> = {
  P: 'Portiere (P)',
  D: 'Difensore (D)',
  C: 'Centrocampista (C)',
  A: 'Attaccante (A)',
};

const CATEGORY_META: Record<
  AvailabilityCategoryKey,
  { label: string; shortLabel: string; textClass: string }
> = {
  infortunati: {
    label: 'Infortunati / Indisponibili',
    shortLabel: 'Infortunato',
    textClass: 'text-amber-800',
  },
  in_dubbio: {
    label: 'In dubbio',
    shortLabel: 'In dubbio',
    textClass: 'text-sky-800',
  },
  recuperati: {
    label: 'Recuperati',
    shortLabel: 'Recuperato',
    textClass: 'text-emerald-800',
  },
  squalificati: {
    label: 'Squalificati',
    shortLabel: 'Squalificato',
    textClass: 'text-rose-800',
  },
  diffidati: {
    label: 'Diffidati',
    shortLabel: 'Diffidato',
    textClass: 'text-[#C69214]',
  },
};

// Uniform portrait size across ALL lines, depths, and modules on the same screen (56–64px CSS on mobile)
const UNIFORM_PITCH_AVATAR_CLASS =
  'w-[56px] h-[56px] min-[390px]:w-[60px] min-[390px]:h-[60px] sm:w-[64px] sm:h-[64px] lg:w-[60px] lg:h-[60px] xl:w-[64px] xl:h-[64px]';

// Static Tailwind coordinate classes for all tactical positions inside the 3D perspective field
const LEFT_POS_CLASS: Record<number, string> = {
  12: 'left-[12%]',
  14: 'left-[14%]',
  17: 'left-[17%]',
  19: 'left-[19%]',
  21: 'left-[21%]',
  24: 'left-[24%]',
  28: 'left-[28%]',
  31: 'left-[31%]',
  33: 'left-[33%]',
  37: 'left-[37%]',
  50: 'left-[50%]',
  63: 'left-[63%]',
  67: 'left-[67%]',
  69: 'left-[69%]',
  72: 'left-[72%]',
  76: 'left-[76%]',
  79: 'left-[79%]',
  81: 'left-[81%]',
  83: 'left-[83%]',
  86: 'left-[86%]',
  88: 'left-[88%]',
};

const TOP_POS_CLASS: Record<number, string> = {
  10: 'top-[10%]',
  11: 'top-[11%]',
  12: 'top-[12%]',
  14: 'top-[14%]',
  16: 'top-[16%]',
  18: 'top-[18%]',
  27: 'top-[27%]',
  28: 'top-[28%]',
  30: 'top-[30%]',
  31: 'top-[31%]',
  32: 'top-[32%]',
  34: 'top-[34%]',
  35: 'top-[35%]',
  36: 'top-[36%]',
  37: 'top-[37%]',
  38: 'top-[38%]',
  39: 'top-[39%]',
  44: 'top-[44%]',
  45: 'top-[45%]',
  46: 'top-[46%]',
  48: 'top-[48%]',
  49: 'top-[49%]',
  51: 'top-[51%]',
  52: 'top-[52%]',
  53: 'top-[53%]',
  54: 'top-[54%]',
  55: 'top-[55%]',
  63: 'top-[63%]',
  64: 'top-[64%]',
  66: 'top-[66%]',
  68: 'top-[68%]',
  69: 'top-[69%]',
  70: 'top-[70%]',
  88: 'top-[88%]',
};

// Tactical coordinates tuned for 3D perspective trapezoid field + uniform 56–64px portraits with zero overlaps
const MODULE_COORDS: Record<string, TacticalCoord[]> = {
  '4-3-3': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 63, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 63, rowCount: 4 },
    { x: 21, y: 38, rowCount: 3 },
    { x: 50, y: 45, rowCount: 3 },
    { x: 79, y: 38, rowCount: 3 },
    { x: 19, y: 18, rowCount: 3 },
    { x: 50, y: 12, rowCount: 3 },
    { x: 81, y: 18, rowCount: 3 },
  ],
  '4-2-3-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 66, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 66, rowCount: 4 },
    { x: 33, y: 49, rowCount: 2 },
    { x: 67, y: 49, rowCount: 2 },
    { x: 17, y: 28, rowCount: 3 },
    { x: 50, y: 32, rowCount: 3 },
    { x: 83, y: 28, rowCount: 3 },
    { x: 50, y: 10, rowCount: 1 },
  ],
  '3-5-2': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 21, y: 68, rowCount: 3 },
    { x: 50, y: 70, rowCount: 3 },
    { x: 79, y: 68, rowCount: 3 },
    { x: 12, y: 35, rowCount: 5 },
    { x: 31, y: 52, rowCount: 5 },
    { x: 50, y: 35, rowCount: 5 },
    { x: 69, y: 52, rowCount: 5 },
    { x: 88, y: 35, rowCount: 5 },
    { x: 33, y: 12, rowCount: 2 },
    { x: 67, y: 16, rowCount: 2 },
  ],
  '3-4-2-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 21, y: 68, rowCount: 3 },
    { x: 50, y: 70, rowCount: 3 },
    { x: 79, y: 68, rowCount: 3 },
    { x: 12, y: 48, rowCount: 4 },
    { x: 37, y: 52, rowCount: 4 },
    { x: 63, y: 52, rowCount: 4 },
    { x: 88, y: 48, rowCount: 4 },
    { x: 31, y: 30, rowCount: 2 },
    { x: 69, y: 30, rowCount: 2 },
    { x: 50, y: 10, rowCount: 1 },
  ],
  '3-4-3': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 21, y: 66, rowCount: 3 },
    { x: 50, y: 69, rowCount: 3 },
    { x: 79, y: 66, rowCount: 3 },
    { x: 12, y: 38, rowCount: 4 },
    { x: 37, y: 45, rowCount: 4 },
    { x: 63, y: 45, rowCount: 4 },
    { x: 88, y: 38, rowCount: 4 },
    { x: 19, y: 18, rowCount: 3 },
    { x: 50, y: 12, rowCount: 3 },
    { x: 81, y: 18, rowCount: 3 },
  ],
  '4-4-2': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 63, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 63, rowCount: 4 },
    { x: 12, y: 38, rowCount: 4 },
    { x: 37, y: 45, rowCount: 4 },
    { x: 63, y: 45, rowCount: 4 },
    { x: 88, y: 38, rowCount: 4 },
    { x: 33, y: 12, rowCount: 2 },
    { x: 67, y: 16, rowCount: 2 },
  ],
  '4-4-1-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 66, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 66, rowCount: 4 },
    { x: 12, y: 48, rowCount: 4 },
    { x: 37, y: 52, rowCount: 4 },
    { x: 63, y: 52, rowCount: 4 },
    { x: 88, y: 48, rowCount: 4 },
    { x: 50, y: 30, rowCount: 1 },
    { x: 50, y: 10, rowCount: 1 },
  ],
  '5-3-2': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 52, rowCount: 5 },
    { x: 28, y: 70, rowCount: 5 },
    { x: 50, y: 52, rowCount: 5 },
    { x: 72, y: 70, rowCount: 5 },
    { x: 88, y: 52, rowCount: 5 },
    { x: 21, y: 34, rowCount: 3 },
    { x: 50, y: 35, rowCount: 3 },
    { x: 79, y: 34, rowCount: 3 },
    { x: 33, y: 12, rowCount: 2 },
    { x: 67, y: 16, rowCount: 2 },
  ],
  '5-4-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 52, rowCount: 5 },
    { x: 28, y: 70, rowCount: 5 },
    { x: 50, y: 52, rowCount: 5 },
    { x: 72, y: 70, rowCount: 5 },
    { x: 88, y: 52, rowCount: 5 },
    { x: 12, y: 31, rowCount: 4 },
    { x: 37, y: 35, rowCount: 4 },
    { x: 63, y: 35, rowCount: 4 },
    { x: 88, y: 31, rowCount: 4 },
    { x: 50, y: 11, rowCount: 1 },
  ],
  '4-3-1-2': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 66, rowCount: 4 },
    { x: 37, y: 70, rowCount: 4 },
    { x: 63, y: 70, rowCount: 4 },
    { x: 88, y: 66, rowCount: 4 },
    { x: 21, y: 46, rowCount: 3 },
    { x: 50, y: 46, rowCount: 3 },
    { x: 79, y: 46, rowCount: 3 },
    { x: 50, y: 27, rowCount: 1 },
    { x: 33, y: 10, rowCount: 2 },
    { x: 67, y: 10, rowCount: 2 },
  ],
  '4-3-2-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 66, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 66, rowCount: 4 },
    { x: 21, y: 48, rowCount: 3 },
    { x: 50, y: 51, rowCount: 3 },
    { x: 79, y: 48, rowCount: 3 },
    { x: 31, y: 30, rowCount: 2 },
    { x: 69, y: 30, rowCount: 2 },
    { x: 50, y: 10, rowCount: 1 },
  ],
  '3-4-1-2': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 21, y: 68, rowCount: 3 },
    { x: 50, y: 70, rowCount: 3 },
    { x: 79, y: 68, rowCount: 3 },
    { x: 12, y: 48, rowCount: 4 },
    { x: 37, y: 52, rowCount: 4 },
    { x: 63, y: 52, rowCount: 4 },
    { x: 88, y: 48, rowCount: 4 },
    { x: 50, y: 30, rowCount: 1 },
    { x: 33, y: 11, rowCount: 2 },
    { x: 67, y: 11, rowCount: 2 },
  ],
  '4-5-1': [
    { x: 50, y: 88, rowCount: 1 },
    { x: 12, y: 66, rowCount: 4 },
    { x: 37, y: 69, rowCount: 4 },
    { x: 63, y: 69, rowCount: 4 },
    { x: 88, y: 66, rowCount: 4 },
    { x: 12, y: 34, rowCount: 5 },
    { x: 31, y: 51, rowCount: 5 },
    { x: 50, y: 34, rowCount: 5 },
    { x: 69, y: 51, rowCount: 5 },
    { x: 88, y: 34, rowCount: 5 },
    { x: 50, y: 11, rowCount: 1 },
  ],
};

function sanitizeUiText(raw: string | null | undefined, fallback = ''): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/gazzetta|prob_form|strumenti-fantacalcio|https?:\/\//i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function formatItalianTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function formatMatchKickoff(iso: string | null | undefined, fallbackDay?: string): string {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      const weekday = new Intl.DateTimeFormat('it-IT', { weekday: 'short' }).format(d);
      const datePart = new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit' }).format(d);
      const timePart = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' }).format(d);
      return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)} ${datePart} · ${timePart}`;
    }
  }
  return fallbackDay || 'Orario da definire';
}

function extractKickoffTimeOnly(iso: string | null | undefined, fallbackLabel?: string | null): string | null {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' }).format(d);
    }
  }
  if (fallbackLabel) {
    const m = fallbackLabel.match(/\b(\d{1,2}[:.]\d{2})\b/);
    if (m) return m[1].replace('.', ':');
  }
  return null;
}

function getCompletePitchName(
  matchedFullName: string | null,
  matchedFantacalcioName: string | null,
  sourceStarterName: string
): string {
  const cleanSource = sourceStarterName.trim();
  const cleanFanta = matchedFantacalcioName?.trim() || '';
  if (cleanFanta) return cleanFanta;
  if (cleanSource && !/^[A-Z]\.\s+/.test(cleanSource)) return cleanSource;
  const cleanOfficial = matchedFullName?.trim() || cleanSource;
  if (!cleanOfficial) return '—';

  const parts = cleanOfficial.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return cleanOfficial;

  const surnameParticles = new Set([
    'de', 'di', 'da', 'del', 'della', 'dello', 'delle', 'degli',
    'van', 'von', 'la', 'le', 'el', 'dos', 'mc', 'mac',
  ]);
  if (parts.length >= 2 && surnameParticles.has(parts[parts.length - 2].toLowerCase())) {
    return `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
  }
  return parts.slice(1).join(' ');
}

function parseModuleSegments(moduleStr: string | null, startersCount: number): number[] {
  if (startersCount <= 0) return [];
  const rawNums = (moduleStr || '')
    .split(/[-–/]/)
    .map((x) => Number.parseInt(x.trim(), 10))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 6);

  const outfieldSum = rawNums.reduce((a, b) => a + b, 0);
  if (rawNums.length >= 2 && outfieldSum + 1 === startersCount) {
    return [1, ...rawNums];
  }
  if (startersCount === 11) {
    return [1, 4, 3, 3];
  }

  const out: number[] = [1];
  let remaining = startersCount - 1;
  for (const chunk of [4, 3, 3]) {
    if (remaining <= 0) break;
    const take = Math.min(chunk, remaining);
    out.push(take);
    remaining -= take;
  }
  if (remaining > 0) out.push(remaining);
  return out;
}

function getStaggeredRowCoords(
  count: number,
  rowIndexFromBottom: number,
  totalRows: number
): TacticalCoord[] {
  if (rowIndexFromBottom === 0) return [{ x: 50, y: 88, rowCount: 1 }];
  const isDefense = rowIndexFromBottom === 1;
  const isAttack = rowIndexFromBottom === totalRows - 1;
  const isTrequarti = totalRows >= 5 && rowIndexFromBottom === totalRows - 2;

  if (isDefense) {
    if (count === 3) return [{ x: 21, y: 66, rowCount: 3 }, { x: 50, y: 69, rowCount: 3 }, { x: 79, y: 66, rowCount: 3 }];
    if (count === 4) return [{ x: 12, y: 63, rowCount: 4 }, { x: 37, y: 69, rowCount: 4 }, { x: 63, y: 69, rowCount: 4 }, { x: 88, y: 63, rowCount: 4 }];
    if (count === 5) return [{ x: 12, y: 52, rowCount: 5 }, { x: 28, y: 70, rowCount: 5 }, { x: 50, y: 52, rowCount: 5 }, { x: 72, y: 70, rowCount: 5 }, { x: 88, y: 52, rowCount: 5 }];
  }
  if (isAttack) {
    if (count === 1) return [{ x: 50, y: 11, rowCount: 1 }];
    if (count === 2) return [{ x: 33, y: 12, rowCount: 2 }, { x: 67, y: 16, rowCount: 2 }];
    if (count === 3) return [{ x: 19, y: 18, rowCount: 3 }, { x: 50, y: 12, rowCount: 3 }, { x: 81, y: 18, rowCount: 3 }];
  }
  if (isTrequarti) {
    if (count === 1) return [{ x: 50, y: 30, rowCount: 1 }];
    if (count === 2) return [{ x: 31, y: 30, rowCount: 2 }, { x: 69, y: 30, rowCount: 2 }];
    if (count === 3) return [{ x: 17, y: 28, rowCount: 3 }, { x: 50, y: 32, rowCount: 3 }, { x: 83, y: 28, rowCount: 3 }];
  }
  if (count === 1) return [{ x: 50, y: 45, rowCount: 1 }];
  if (count === 2) return [{ x: 33, y: 51, rowCount: 2 }, { x: 67, y: 51, rowCount: 2 }];
  if (count === 3) return [{ x: 21, y: 38, rowCount: 3 }, { x: 50, y: 45, rowCount: 3 }, { x: 79, y: 38, rowCount: 3 }];
  if (count === 4) return [{ x: 12, y: 38, rowCount: 4 }, { x: 37, y: 45, rowCount: 4 }, { x: 63, y: 45, rowCount: 4 }, { x: 88, y: 38, rowCount: 4 }];
  if (count === 5) {
    return [
      { x: 12, y: 35, rowCount: 5 },
      { x: 31, y: 53, rowCount: 5 },
      { x: 50, y: 35, rowCount: 5 },
      { x: 69, y: 53, rowCount: 5 },
      { x: 88, y: 35, rowCount: 5 },
    ];
  }
  return Array.from({ length: count }, (_, i) => ({ x: i % 2 === 0 ? 33 : 67, y: 45, rowCount: count }));
}

function resolveTacticalCoordinates(
  moduleStr: string | null,
  startersCount: number
): { coords: TacticalCoord[]; isDenseLayout: boolean } {
  const cleanKey = (moduleStr || '').trim().replace(/[–/]/g, '-').replace(/\s+/g, '');
  const preset = MODULE_COORDS[cleanKey];
  if (preset && preset.length === startersCount) {
    const distinctRows = new Set(preset.map((c) => Math.round(c.y / 14))).size;
    const maxRowCount = Math.max(...preset.map((c) => c.rowCount), 1);
    return {
      coords: preset,
      isDenseLayout: maxRowCount >= 5 || distinctRows >= 5 || cleanKey.split('-').length >= 4,
    };
  }

  const segments = parseModuleSegments(moduleStr, startersCount);
  const coords: TacticalCoord[] = [];
  segments.forEach((count, rowIdxFromBottom) => {
    coords.push(...getStaggeredRowCoords(count, rowIdxFromBottom, segments.length));
  });
  const maxRowCount = Math.max(...segments, 1);
  return {
    coords: coords.slice(0, startersCount),
    isDenseLayout: maxRowCount >= 5 || segments.length >= 5,
  };
}

export function buildTeamSlideNodes(
  side: ProbFormTeamSide,
  catalog: LoadedPlayerCatalog | null
): { moduleLabel: string; nodes: PitchPlayerNode[]; isDenseLayout: boolean } {
  const starters = side.starters.slice(0, 11);
  const resolvedModule = side.module || '4-3-3';
  const { coords: rawModuleCoords, isDenseLayout } = resolveTacticalCoordinates(
    resolvedModule,
    starters.length
  );

  const nodes: PitchPlayerNode[] = starters.map((st, idx) => {
    const matched = catalog ? matchPlayerInTeamStrict(catalog, side.teamName, st.name, st.number) : null;
    const verifiedRole = matched ? normalizePlayerRole(matched.ruolo, matched.ruolo_esteso) : null;
    const photoUrl = matched?.resolvedImageUrl || null;
    const fullName = matched ? matched.nome_visualizzato || matched.nome_ufficiale : st.name;
    const pitchName = getCompletePitchName(
      matched?.nome_ufficiale || null,
      matched?.nome_fantacalcio || null,
      st.name
    );

    const coord = rawModuleCoords[idx] || { x: 50, y: 45, rowCount: 3 };

    return {
      id: `${side.teamName}-${idx}-${st.name}`,
      fullName,
      pitchName,
      role: verifiedRole,
      jerseyNumber: st.number ?? matched?.numero_maglia ?? null,
      photoUrl,
      coord,
    };
  });

  return {
    moduleLabel: side.module || 'N.D.',
    nodes,
    isDenseLayout,
  };
}

function isMeaningfulFieldText(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return Boolean(trimmed && !/^nessun[oa]?$/i.test(trimmed));
}

function matchPlayerWithSlugFallback(
  catalog: LoadedPlayerCatalog | null,
  teamName: string,
  playerName: string,
  slugName?: string | null
): CatalogPlayerEntry | null {
  if (!catalog) return null;
  const direct = matchPlayerInTeamStrict(catalog, teamName, playerName);
  if (direct) return direct;
  if (slugName) {
    const cleanSlug = slugName.replace(/-/g, ' ');
    const bySlug = matchPlayerInTeamStrict(catalog, teamName, cleanSlug);
    if (bySlug) return bySlug;
  }
  return null;
}

function normalizeTeamLookupKey(raw: string): string {
  const norm = normalizeIdentityText(raw);
  if (norm === 'verona') return 'hellas verona';
  return norm;
}

function resolveCatalogOrRawRole(
  matched: CatalogPlayerEntry | null,
  rawRoleLabel?: string | null
): { role: PlayerRoleCode | null; roleLabel: string } {
  if (matched) {
    const code = normalizePlayerRole(matched.ruolo, matched.ruolo_esteso);
    if (code) return { role: code, roleLabel: ROLE_EXTENDED_LABELS[code] };
  }
  if (rawRoleLabel) {
    const code = normalizePlayerRole(null, rawRoleLabel);
    if (code) return { role: code, roleLabel: ROLE_EXTENDED_LABELS[code] };
  }
  return { role: null, roleLabel: 'Ruolo non disponibile' };
}

function renderClubCrest(url: string | null, name: string, sizeClass = 'w-6 h-6'): React.ReactNode {
  if (!url) {
    return (
      <span
        className={`${sizeClass} rounded-full bg-[#0B1F4D] text-[#D4AF37] font-display text-[10px] font-black inline-flex items-center justify-center shrink-0`}
      >
        {name.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={`Stemma ${name}`}
      referrerPolicy="no-referrer"
      className={`${sizeClass} object-contain shrink-0`}
    />
  );
}

function CompactPitchTeamView({
  pitch,
  sideLabel,
  matchId,
}: {
  pitch: TeamPitchCardData;
  sideLabel: 'Casa' | 'Trasferta';
  matchId: string;
}) {
  const svgInstanceId = `${matchId}-${pitch.isHome ? 'home' : 'away'}`.replace(/[^a-zA-Z0-9_-]/g, '_');

  // Generous 5:8 mobile field aspect guarantees 0 clipping and 0 overlap across 320px+ even for 2-line surnames and 5-player lines
  const fieldAspectClass = 'aspect-[5/8] sm:aspect-[4/5]';

  return (
    <div className="space-y-3 min-w-0">
      {/* Centered Team Header — No enclosing card/box */}
      <div className="flex flex-col items-center text-center gap-1 px-1">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {renderClubCrest(pitch.teamCrestUrl, pitch.teamName, 'w-7 h-7 sm:w-8 sm:h-8')}
          <h3 className="font-display text-base sm:text-lg font-black uppercase text-[#0B1F4D] tracking-tight">
            {pitch.teamName}
          </h3>
          <span className="font-mono-tabular text-xs sm:text-sm font-black text-[#C69214]">
            {pitch.module}
          </span>
        </div>
        <p className="text-xs text-slate-600 font-medium">
          {sideLabel} · All. {pitch.coach || 'N.D.'} · {pitch.startersCount}/11 titolari
        </p>
      </div>

      {/* Full-Width 3D Perspective Pitch — Zero outer boxes, zero inner scroll, uniform portraits */}
      <div
        className={`relative w-full ${fieldAspectClass} rounded-2xl bg-[#104424] shadow-[0_14px_34px_-14px_rgba(7,20,54,0.36)] overflow-hidden`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 680 880"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          <defs>
            <linearGradient id={`ficup-turf-${svgInstanceId}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0E4423" />
              <stop offset="45%" stopColor="#176A38" />
              <stop offset="100%" stopColor="#12512A" />
            </linearGradient>
            <radialGradient id={`ficup-glow-${svgInstanceId}`} cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.22)" />
            </radialGradient>
            <clipPath id={`ficup-trapezoid-${svgInstanceId}`}>
              <polygon points="68,24 612,24 664,856 16,856" />
            </clipPath>
          </defs>

          {/* Outer stadium dark turf apron */}
          <rect x="0" y="0" width="680" height="880" fill="#0B331B" />

          {/* 3D Perspective Trapezoid Turf & Mowed Bands */}
          <polygon points="68,24 612,24 664,856 16,856" fill={`url(#ficup-turf-${svgInstanceId})`} />
          <g clipPath={`url(#ficup-trapezoid-${svgInstanceId})`}>
            <rect x="0" y="24" width="680" height="84" fill="#1F8548" fillOpacity="0.22" />
            <rect x="0" y="192" width="680" height="84" fill="#1F8548" fillOpacity="0.22" />
            <rect x="0" y="360" width="680" height="84" fill="#1F8548" fillOpacity="0.22" />
            <rect x="0" y="528" width="680" height="84" fill="#1F8548" fillOpacity="0.22" />
            <rect x="0" y="696" width="680" height="84" fill="#1F8548" fillOpacity="0.22" />
            <rect x="0" y="0" width="680" height="880" fill={`url(#ficup-glow-${svgInstanceId})`} />
          </g>

          {/* 3D Perspective Pitch Markings */}
          <polygon
            points="68,24 612,24 664,856 16,856"
            fill="none"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2.5"
          />
          <line x1="42" y1="440" x2="638" y2="440" stroke="rgba(255,255,255,0.72)" strokeWidth="2.2" />
          <ellipse
            cx="340"
            cy="440"
            rx="82"
            ry="56"
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="2.2"
          />
          <circle cx="340" cy="440" r="4" fill="rgba(255,255,255,0.9)" />

          {/* Top 3D Penalty Area (Attack end) */}
          <polygon
            points="196,24 484,24 500,144 180,144"
            fill="none"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth="2.2"
          />
          <polygon
            points="268,24 412,24 420,66 260,66"
            fill="none"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth="2.2"
          />
          <path d="M 278 144 A 76 46 0 0 0 402 144" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="2.2" />

          {/* Bottom 3D Penalty Area (Goalkeeper end) */}
          <polygon
            points="164,718 516,718 536,856 144,856"
            fill="none"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth="2.2"
          />
          <polygon
            points="254,804 426,804 436,856 244,856"
            fill="none"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth="2.2"
          />
          <path d="M 272 718 A 82 50 0 0 1 408 718" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="2.2" />
        </svg>

        {/* Player Nodes Overlay */}
        <div className="relative z-10 w-full h-full">
          {pitch.nodes.map((player) => {
            const colors = player.role ? ROLE_COLORS[player.role] : UNKNOWN_ROLE_STYLE;
            const leftClass = LEFT_POS_CLASS[player.coord.x] || 'left-[50%]';
            const topClass = TOP_POS_CLASS[player.coord.y] || 'top-[45%]';
            const initials = player.fullName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('');

            return (
              <div
                key={player.id}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${leftClass} ${topClass} flex flex-col items-center text-center`}
                title={player.fullName}
              >
                {/* Identical Portrait Size for ALL players across lines, depths, and modules */}
                <div
                  className={`relative aspect-square rounded-full overflow-hidden border-2 bg-white shrink-0 ${UNIFORM_PITCH_AVATAR_CLASS} shadow-[0_6px_16px_rgba(0,0,0,0.5)] ${colors.ring}`}
                >
                  {player.photoUrl ? (
                    <img
                      src={player.photoUrl}
                      alt={player.fullName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#0B1F4D] flex items-center justify-center font-display text-xs font-black text-[#FDE68A]">
                      {initials || player.role || '?'}
                    </div>
                  )}
                </div>

                {/* Centered Role Badge & Jersey Number */}
                <div className="-mt-2 z-10 inline-flex items-center justify-center rounded overflow-hidden border border-white/30 shadow-xs">
                  <span className={`px-1 py-[1px] text-[9px] font-black leading-none ${colors.badge}`}>
                    {player.role ?? 'N.D.'}
                  </span>
                  {player.jerseyNumber != null && (
                    <span className="px-1 py-[1px] bg-[#071436] text-white font-mono-tabular text-[9px] font-bold leading-none">
                      {player.jerseyNumber}
                    </span>
                  )}
                </div>

                {/* Centered Legible Nameplate (wraps up to 2 short lines if needed without cutting text) */}
                <div className="mt-0.5 px-1.5 py-[1.5px] rounded bg-[#071436]/92 shadow-sm max-w-[74px] min-[390px]:max-w-[84px] sm:max-w-[100px]">
                  <p className="text-[9px] min-[390px]:text-[9.5px] sm:text-[10.5px] font-bold text-white leading-[1.12] text-center break-words">
                    {player.pitchName}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Centered Tactical Notes — Unboxed, concise */}
      <div className="px-1 pt-2 border-t border-slate-200/80 text-xs text-slate-700 space-y-1 text-center">
        {isMeaningfulFieldText(pitch.ballottaggi) && (
          <p className="leading-snug">
            <strong className="text-[#153985]">Ballottaggi:</strong> {pitch.ballottaggi}
          </p>
        )}
        {isMeaningfulFieldText(pitch.bench) && (
          <p className="text-slate-600 leading-snug">
            <strong className="text-[#0B1F4D]">Panchina:</strong> {pitch.bench}
          </p>
        )}
        {isMeaningfulFieldText(pitch.disqualified) && (
          <p className="text-rose-800 leading-snug">
            <strong className="text-rose-900">Squalificati:</strong> {pitch.disqualified}
          </p>
        )}
        {isMeaningfulFieldText(pitch.unavailable) && (
          <p className="text-amber-900 leading-snug">
            <strong className="text-amber-950">Indisponibili:</strong> {pitch.unavailable}
          </p>
        )}
        {isMeaningfulFieldText(pitch.cautioned) && (
          <p className="text-slate-700 leading-snug">
            <strong className="text-[#C69214]">Diffidati:</strong> {pitch.cautioned}
          </p>
        )}
        {isMeaningfulFieldText(pitch.notes) && (
          <p className="text-slate-700 leading-snug pt-0.5">
            <strong className="text-[#0B1F4D]">Note squadra:</strong> {pitch.notes}
          </p>
        )}
      </div>
    </div>
  );
}

export function FantacalcioHubSection({ onClose }: FantacalcioHubSectionProps = {}) {
  const [activeSection, setActiveSection] = useState<HubMainSection>('formazioni');
  const [hubData, setHubData] = useState<FantanewsHubPayload | null>(() => readStaleFantanewsCache());
  const [loading, setLoading] = useState<boolean>(() => !readStaleFantanewsCache());
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<LoadedPlayerCatalog | null>(null);

  const [selectedGiornata, setSelectedGiornata] = useState<number | null>(() => {
    const cached = readStaleFantanewsCache();
    return cached?.currentGiornata ?? null;
  });
  const [calendarByDay, setCalendarByDay] = useState<Record<number, SerieACalendarDayResult>>(() => {
    const cached = readStaleFantanewsCache();
    if (cached?.calendarDay) {
      return { [cached.calendarDay.giornata]: cached.calendarDay };
    }
    return {};
  });
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const [availabilityCategory, setAvailabilityCategory] = useState<AvailabilityCategoryKey | 'TUTTE'>('TUTTE');
  const [availabilitySearch, setAvailabilitySearch] = useState('');
  const [availabilityTeam, setAvailabilityTeam] = useState('TUTTE');
  const [availabilityRole, setAvailabilityRole] = useState<PlayerRoleCode | 'TUTTI'>('TUTTI');
  const [currentAvailabilityPage, setCurrentAvailabilityPage] = useState(1);
  const availabilityTopRef = useRef<HTMLDivElement | null>(null);

  const loadAllData = useCallback(async (bypassCache: boolean) => {
    if (bypassCache) setRefreshing(true);
    try {
      const [loadedCatalog, payload] = await Promise.all([
        loadPlayerCatalog(),
        fetchFantanewsHub(bypassCache),
      ]);
      setCatalog(loadedCatalog);
      setHubData(payload);
      if (payload.calendarDay) {
        setCalendarByDay((prev) => ({
          ...prev,
          [payload.calendarDay!.giornata]: payload.calendarDay!,
        }));
      }
      if (payload.currentGiornata) {
        setSelectedGiornata((prev) => prev ?? payload.currentGiornata);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        sanitizeUiText(
          err instanceof Error ? err.message : null,
          'Aggiornamento dati Serie A momentaneamente non disponibile.'
        )
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(false);
    const intervalId = window.setInterval(() => {
      loadAllData(true);
    }, FANTANEWS_REFRESH_MS);
    return () => window.clearInterval(intervalId);
  }, [loadAllData]);

  const activeGiornata = selectedGiornata ?? hubData?.currentGiornata ?? 15;
  const currentActiveGiornata = hubData?.currentGiornata ?? null;
  const totalGiornate = hubData?.totalGiornate ?? 38;
  const isViewingActiveGiornata =
    currentActiveGiornata === null || activeGiornata === currentActiveGiornata;

  useEffect(() => {
    if (!hubData || calendarByDay[activeGiornata]) {
      setCalendarError(null);
      return;
    }
    let cancelled = false;
    setCalendarLoading(true);
    setCalendarError(null);
    fetchSerieACalendarDay(activeGiornata)
      .then((res) => {
        if (cancelled) return;
        setCalendarByDay((prev) => ({ ...prev, [res.calendarDay.giornata]: res.calendarDay }));
      })
      .catch((err) => {
        if (cancelled) return;
        setCalendarError(
          sanitizeUiText(
            err instanceof Error ? err.message : null,
            `Calendario giornata ${activeGiornata} non disponibile.`
          )
        );
      })
      .finally(() => {
        if (!cancelled) setCalendarLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeGiornata, hubData, calendarByDay]);

  const activeCalendarDay: SerieACalendarDayResult | null = calendarByDay[activeGiornata] || null;

  useEffect(() => {
    setActiveMatchIndex(0);
    if (carouselRef.current) {
      carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [activeGiornata]);

  useEffect(() => {
    setCurrentAvailabilityPage(1);
  }, [availabilityCategory, availabilityTeam, availabilityRole, availabilitySearch, activeGiornata]);

  const matchCards = useMemo<MatchLineupCardData[]>(() => {
    if (!hubData) return [];

    const probMatchByTeamPair = new Map<string, ProbFormMatch>();
    for (const pm of hubData.matches) {
      const hKey = normalizeTeamLookupKey(pm.home.teamName);
      const aKey = normalizeTeamLookupKey(pm.away.teamName);
      probMatchByTeamPair.set(`${hKey}__${aKey}`, pm);
    }

    const buildTeamCard = (side: ProbFormTeamSide, isHome: boolean, matchKey: string): TeamPitchCardData => {
      const meta = catalog?.teamsByNormalizedName.get(normalizeTeamLookupKey(side.teamName));
      const crest = resolvePublicAssetUrl(meta?.stemma_locale);
      const built = buildTeamSlideNodes(side, catalog);
      return {
        id: `${matchKey}-${isHome ? 'home' : 'away'}`,
        teamName: meta?.nome || side.teamName,
        isHome,
        module: built.moduleLabel,
        coach: side.coach,
        teamCrestUrl: crest,
        startersCount: side.starters.length,
        nodes: built.nodes,
        isDenseLayout: built.isDenseLayout,
        ballottaggi: side.ballottaggi,
        bench: side.bench,
        disqualified: side.disqualified,
        unavailable: side.unavailable,
        cautioned: side.cautioned,
        notes: side.notes,
      };
    };

    const cards: MatchLineupCardData[] = [];
    const usedProbIds = new Set<string>();

    if (activeCalendarDay && activeCalendarDay.matches.length > 0) {
      for (const cal of activeCalendarDay.matches) {
        const hKey = normalizeTeamLookupKey(cal.homeTeamName);
        const aKey = normalizeTeamLookupKey(cal.awayTeamName);
        const matchedProb =
          isViewingActiveGiornata ? probMatchByTeamPair.get(`${hKey}__${aKey}`) ?? null : null;
        if (matchedProb) usedProbIds.add(matchedProb.id);

        const homeMeta = catalog?.teamsByNormalizedName.get(hKey);
        const awayMeta = catalog?.teamsByNormalizedName.get(aKey);
        const homeName = homeMeta?.nome || cal.homeTeamName;
        const awayName = awayMeta?.nome || cal.awayTeamName;
        const kickoffLabel = formatMatchKickoff(cal.dateIso, cal.dateDay);

        cards.push({
          id: cal.matchId || `${activeGiornata}-${hKey}-${aKey}`,
          giornata: activeGiornata,
          homeTeamName: homeName,
          awayTeamName: awayName,
          homeShortName: cal.homeShortName || homeName.slice(0, 3).toUpperCase(),
          awayShortName: cal.awayShortName || awayName.slice(0, 3).toUpperCase(),
          homeCrestUrl: resolvePublicAssetUrl(homeMeta?.stemma_locale),
          awayCrestUrl: resolvePublicAssetUrl(awayMeta?.stemma_locale),
          kickoffLabel,
          kickoffTimeOnly: extractKickoffTimeOnly(cal.dateIso, kickoffLabel),
          venue: cal.venue,
          calendarStatus: cal.status,
          homeScore: cal.homeScore,
          awayScore: cal.awayScore,
          lastUpdatedText: matchedProb?.lastUpdatedText || formatItalianTimestamp(hubData.fetchedAtIso),
          probFormMatch: matchedProb,
          homePitch: matchedProb ? buildTeamCard(matchedProb.home, true, cal.matchId) : null,
          awayPitch: matchedProb ? buildTeamCard(matchedProb.away, false, cal.matchId) : null,
        });
      }
    }

    if (isViewingActiveGiornata) {
      for (const pm of hubData.matches) {
        if (usedProbIds.has(pm.id)) continue;
        const hKey = normalizeTeamLookupKey(pm.home.teamName);
        const aKey = normalizeTeamLookupKey(pm.away.teamName);
        const homeMeta = catalog?.teamsByNormalizedName.get(hKey);
        const awayMeta = catalog?.teamsByNormalizedName.get(aKey);
        const homeName = homeMeta?.nome || pm.home.teamName;
        const awayName = awayMeta?.nome || pm.away.teamName;
        const kickoffLabel = pm.kickoffText || 'Orario in aggiornamento';
        cards.push({
          id: pm.id,
          giornata: pm.giornata || activeGiornata,
          homeTeamName: homeName,
          awayTeamName: awayName,
          homeShortName: homeName.slice(0, 3).toUpperCase(),
          awayShortName: awayName.slice(0, 3).toUpperCase(),
          homeCrestUrl: resolvePublicAssetUrl(homeMeta?.stemma_locale),
          awayCrestUrl: resolvePublicAssetUrl(awayMeta?.stemma_locale),
          kickoffLabel,
          kickoffTimeOnly: extractKickoffTimeOnly(null, kickoffLabel),
          venue: null,
          calendarStatus: 'PREMATCH',
          homeScore: null,
          awayScore: null,
          lastUpdatedText: pm.lastUpdatedText || formatItalianTimestamp(hubData.fetchedAtIso),
          probFormMatch: pm,
          homePitch: buildTeamCard(pm.home, true, pm.id),
          awayPitch: buildTeamCard(pm.away, false, pm.id),
        });
      }
    }

    return cards;
  }, [hubData, catalog, activeCalendarDay, activeGiornata, isViewingActiveGiornata]);

  const scrollToMatchSlide = useCallback(
    (index: number) => {
      const container = carouselRef.current;
      if (!container || matchCards.length === 0) return;
      const bounded = Math.max(0, Math.min(matchCards.length - 1, index));
      setActiveMatchIndex(bounded);
      container.scrollTo({
        left: bounded * container.clientWidth,
        behavior: 'smooth',
      });
    },
    [matchCards.length]
  );

  const handleCarouselScroll = useCallback(() => {
    const container = carouselRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    if (idx !== activeMatchIndex && idx >= 0 && idx < matchCards.length) {
      setActiveMatchIndex(idx);
    }
  }, [activeMatchIndex, matchCards.length]);

  useEffect(() => {
    if (activeMatchIndex >= matchCards.length && matchCards.length > 0) {
      setActiveMatchIndex(0);
    }
  }, [activeMatchIndex, matchCards.length]);

  const availabilitySummary = useMemo<{
    entries: AvailabilityPlayerEntry[];
    teamGroups: AvailabilityTeamGroup[];
    counts: Record<AvailabilityCategoryKey, number>;
  }>(() => {
    const emptyCounts: Record<AvailabilityCategoryKey, number> = {
      infortunati: 0,
      in_dubbio: 0,
      recuperati: 0,
      squalificati: 0,
      diffidati: 0,
    };
    if (!hubData || !isViewingActiveGiornata) {
      return { entries: [], teamGroups: [], counts: emptyCounts };
    }

    const matchByTeam = new Map<
      string,
      { matchId: string; matchLabel: string; matchKickoff: string; calendarStatus: string }
    >();

    const calList: SerieACalendarMatch[] = activeCalendarDay?.matches ?? [];
    for (const cal of calList) {
      const hKey = normalizeTeamLookupKey(cal.homeTeamName);
      const aKey = normalizeTeamLookupKey(cal.awayTeamName);
      const homeMeta = catalog?.teamsByNormalizedName.get(hKey);
      const awayMeta = catalog?.teamsByNormalizedName.get(aKey);
      const info = {
        matchId: cal.matchId,
        matchLabel: `${homeMeta?.nome || cal.homeTeamName} – ${awayMeta?.nome || cal.awayTeamName}`,
        matchKickoff: formatMatchKickoff(cal.dateIso, cal.dateDay),
        calendarStatus: cal.status,
      };
      matchByTeam.set(hKey, info);
      matchByTeam.set(aKey, info);
    }

    for (const pm of hubData.matches) {
      const hKey = normalizeTeamLookupKey(pm.home.teamName);
      const aKey = normalizeTeamLookupKey(pm.away.teamName);
      if (!matchByTeam.has(hKey) || !matchByTeam.has(aKey)) {
        const homeMeta = catalog?.teamsByNormalizedName.get(hKey);
        const awayMeta = catalog?.teamsByNormalizedName.get(aKey);
        const info = {
          matchId: pm.id,
          matchLabel: `${homeMeta?.nome || pm.home.teamName} – ${awayMeta?.nome || pm.away.teamName}`,
          matchKickoff: pm.kickoffText || 'Orario da definire',
          calendarStatus: 'PREMATCH',
        };
        if (!matchByTeam.has(hKey)) matchByTeam.set(hKey, info);
        if (!matchByTeam.has(aKey)) matchByTeam.set(aKey, info);
      }
    }

    const getMatchContext = (teamName: string) => {
      return (
        matchByTeam.get(normalizeTeamLookupKey(teamName)) || {
          matchId: `team-${normalizeTeamLookupKey(teamName)}`,
          matchLabel: teamName,
          matchKickoff: 'Turno di campionato',
          calendarStatus: 'PREMATCH',
        }
      );
    };

    const entriesMap = new Map<string, AvailabilityPlayerEntry>();
    const unavailableOrSuspendedKeys = new Set<string>();
    const seenTeams = new Map<string, { teamName: string; teamCrestUrl: string | null }>();

    const registerTeam = (rawTeamName: string) => {
      const tKey = normalizeTeamLookupKey(rawTeamName);
      if (seenTeams.has(tKey)) return tKey;
      const meta = catalog?.teamsByNormalizedName.get(tKey);
      seenTeams.set(tKey, {
        teamName: meta?.nome || rawTeamName,
        teamCrestUrl: resolvePublicAssetUrl(meta?.stemma_locale),
      });
      return tKey;
    };

    for (const cal of calList) {
      registerTeam(cal.homeTeamName);
      registerTeam(cal.awayTeamName);
    }
    for (const team of hubData.indisponibiliLista?.teams ?? []) {
      registerTeam(team.teamName);
    }

    const addEntry = (entry: AvailabilityPlayerEntry, dedupCategoryKey: string) => {
      const key = `${dedupCategoryKey}::${normalizeTeamLookupKey(entry.teamName)}::${normalizeIdentityText(entry.fullName)}`;
      if (!entriesMap.has(key)) {
        entriesMap.set(key, entry);
      }
    };

    for (const team of hubData.indisponibiliLista?.teams ?? []) {
      const teamMeta = catalog?.teamsByNormalizedName.get(normalizeTeamLookupKey(team.teamName));
      const resolvedTeamName = teamMeta?.nome || team.teamName;
      const teamCrestUrl = resolvePublicAssetUrl(teamMeta?.stemma_locale);
      const matchCtx = getMatchContext(resolvedTeamName);

      for (const pl of team.players as IndisponibiliListaPlayer[]) {
        const matched = matchPlayerWithSlugFallback(catalog, resolvedTeamName, pl.name, pl.slugName);
        const fullName = matched ? matched.nome_visualizzato || matched.nome_ufficiale : pl.name;
        const { role, roleLabel } = resolveCatalogOrRawRole(matched, pl.roleLabel);
        const photoUrl = matched?.resolvedImageUrl || pl.photoUrl || null;

        let category: AvailabilityCategoryKey = 'infortunati';
        if (pl.category === 'squalificati') {
          category = 'squalificati';
        } else if (pl.isInDubbio) {
          category = 'in_dubbio';
        }

        const returnHint = pl.returnGiornata ? `Rientro stimato: ${pl.returnGiornata}ª giornata` : null;
        const detailParts = [pl.statusText, pl.comment].filter(Boolean);

        unavailableOrSuspendedKeys.add(
          `${normalizeTeamLookupKey(resolvedTeamName)}::${normalizeIdentityText(fullName)}`
        );

        addEntry(
          {
            id: `lista-${category}-${resolvedTeamName}-${fullName}`,
            fullName,
            teamName: resolvedTeamName,
            teamCrestUrl,
            role,
            roleLabel,
            photoUrl,
            category,
            statusBadge: CATEGORY_META[category].shortLabel,
            detailText: detailParts.join(' — ') || pl.statusText,
            returnHint,
            matchId: matchCtx.matchId,
            matchLabel: matchCtx.matchLabel,
            matchKickoff: matchCtx.matchKickoff,
            giornata: hubData.indisponibiliLista?.giornata ?? activeGiornata,
          },
          category
        );
      }
    }

    for (const pm of hubData.matches) {
      for (const side of [pm.home, pm.away]) {
        registerTeam(side.teamName);
        const teamMeta = catalog?.teamsByNormalizedName.get(normalizeTeamLookupKey(side.teamName));
        const resolvedTeamName = teamMeta?.nome || side.teamName;
        const teamCrestUrl = resolvePublicAssetUrl(teamMeta?.stemma_locale);
        const matchCtx = getMatchContext(resolvedTeamName);

        if (isMeaningfulFieldText(side.disqualified)) {
          for (const token of side.disqualified.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
            const mParen = token.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
            const rawName = (mParen ? mParen[1] : token).trim();
            const paren = mParen ? mParen[2].trim() : null;
            if (!rawName || /^nessun[oa]?$/i.test(rawName)) continue;

            const matched = matchPlayerWithSlugFallback(catalog, resolvedTeamName, rawName);
            const fullName = matched ? matched.nome_visualizzato || matched.nome_ufficiale : rawName;
            const { role, roleLabel } = resolveCatalogOrRawRole(matched);
            const pKey = `${normalizeTeamLookupKey(resolvedTeamName)}::${normalizeIdentityText(fullName)}`;
            unavailableOrSuspendedKeys.add(pKey);

            addEntry(
              {
                id: `pf-sq-${resolvedTeamName}-${fullName}`,
                fullName,
                teamName: resolvedTeamName,
                teamCrestUrl,
                role,
                roleLabel,
                photoUrl: matched?.resolvedImageUrl || null,
                category: 'squalificati',
                statusBadge: 'Squalificato',
                detailText: paren ? `Squalifica (${paren})` : 'Squalifica disciplinare per questo turno',
                returnHint: null,
                matchId: matchCtx.matchId,
                matchLabel: matchCtx.matchLabel,
                matchKickoff: matchCtx.matchKickoff,
                giornata: pm.giornata || activeGiornata,
              },
              'squalificati'
            );
          }
        }

        if (isMeaningfulFieldText(side.unavailable)) {
          for (const token of side.unavailable.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
            const mParen = token.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
            const rawName = (mParen ? mParen[1] : token).trim();
            const paren = mParen ? mParen[2].trim() : null;
            if (!rawName || /^nessun[oa]?$/i.test(rawName)) continue;

            const matched = matchPlayerWithSlugFallback(catalog, resolvedTeamName, rawName);
            const fullName = matched ? matched.nome_visualizzato || matched.nome_ufficiale : rawName;
            const { role, roleLabel } = resolveCatalogOrRawRole(matched);
            const isDubbio = Boolean(paren && /da valutare|dubbio/i.test(paren));
            const pKey = `${normalizeTeamLookupKey(resolvedTeamName)}::${normalizeIdentityText(fullName)}`;
            if (unavailableOrSuspendedKeys.has(pKey)) continue;
            unavailableOrSuspendedKeys.add(pKey);

            const cat: AvailabilityCategoryKey = isDubbio ? 'in_dubbio' : 'infortunati';
            addEntry(
              {
                id: `pf-unav-${resolvedTeamName}-${fullName}`,
                fullName,
                teamName: resolvedTeamName,
                teamCrestUrl,
                role,
                roleLabel,
                photoUrl: matched?.resolvedImageUrl || null,
                category: cat,
                statusBadge: CATEGORY_META[cat].shortLabel,
                detailText: paren ? paren.charAt(0).toUpperCase() + paren.slice(1) : 'Indisponibile',
                returnHint: null,
                matchId: matchCtx.matchId,
                matchLabel: matchCtx.matchLabel,
                matchKickoff: matchCtx.matchKickoff,
                giornata: pm.giornata || activeGiornata,
              },
              cat
            );
          }
        }

        if (isMeaningfulFieldText(side.cautioned)) {
          for (const rawName of side.cautioned.split(/[,;]+/).map((t) => t.trim()).filter(Boolean)) {
            if (/^nessun[oa]?$/i.test(rawName)) continue;
            const matched = matchPlayerWithSlugFallback(catalog, resolvedTeamName, rawName);
            const fullName = matched ? matched.nome_visualizzato || matched.nome_ufficiale : rawName;
            const { role, roleLabel } = resolveCatalogOrRawRole(matched);

            addEntry(
              {
                id: `pf-diff-${resolvedTeamName}-${fullName}`,
                fullName,
                teamName: resolvedTeamName,
                teamCrestUrl,
                role,
                roleLabel,
                photoUrl: matched?.resolvedImageUrl || null,
                category: 'diffidati',
                statusBadge: 'Diffidato',
                detailText: 'In diffida: squalifica al prossimo cartellino giallo',
                returnHint: null,
                matchId: matchCtx.matchId,
                matchLabel: matchCtx.matchLabel,
                matchKickoff: matchCtx.matchKickoff,
                giornata: pm.giornata || activeGiornata,
              },
              'diffidati'
            );
          }
        }

        if (catalog && side.notes) {
          const clauses = side.notes
            .split(/[.!;]+|\b(?:mentre|ma|invece)\b/i)
            .map((s) => s.trim())
            .filter(Boolean);
          for (const clause of clauses) {
            if (
              /\b(?:non avrà|resta out|ancora ai box|ancora out|si ferma|salta|squalificato)\b/i.test(
                clause
              ) ||
              !/\b(?:rientra|rientrano|recupera|recuperato|recuperati|tornano|tornati|è tornato|torna\s+(?:in\s+gruppo|a\s+disposizione|in\s+panchina|dal\s+primo\s+minuto))\b/i.test(
                clause
              )
            ) {
              continue;
            }
            const hits = matchPlayersForArticleStrict(catalog, clause, '', [resolvedTeamName]);
            const seenHitIds = new Set(hits.map((h) => h.id));
            const candidates =
              clause.match(/\b[A-ZÀ-Ü][a-zà-ü'’-]{2,}(?:\s+[A-ZÀ-Ü][a-zà-ü'’-]{2,})?\b/g) || [];
            for (const cand of candidates) {
              const p = matchPlayerInTeamStrict(catalog, resolvedTeamName, cand);
              if (p && !seenHitIds.has(p.id)) {
                seenHitIds.add(p.id);
                hits.push(p);
              }
            }
            for (const p of hits) {
              const fullName = p.nome_visualizzato || p.nome_ufficiale;
              const pKey = `${normalizeTeamLookupKey(resolvedTeamName)}::${normalizeIdentityText(fullName)}`;
              if (unavailableOrSuspendedKeys.has(pKey)) continue;
              const { role, roleLabel } = resolveCatalogOrRawRole(p);

              addEntry(
                {
                  id: `pf-rec-${resolvedTeamName}-${fullName}`,
                  fullName,
                  teamName: resolvedTeamName,
                  teamCrestUrl,
                  role,
                  roleLabel,
                  photoUrl: p.resolvedImageUrl || null,
                  category: 'recuperati',
                  statusBadge: 'Recuperato',
                  detailText: clause,
                  returnHint: null,
                  matchId: matchCtx.matchId,
                  matchLabel: matchCtx.matchLabel,
                  matchKickoff: matchCtx.matchKickoff,
                  giornata: pm.giornata || activeGiornata,
                },
                'recuperati'
              );
            }
          }
        }
      }
    }

    const entries = Array.from(entriesMap.values());
    const counts: Record<AvailabilityCategoryKey, number> = { ...emptyCounts };
    const entriesByTeamKey = new Map<string, AvailabilityPlayerEntry[]>();

    for (const item of entries) {
      counts[item.category] += 1;
      const tKey = normalizeTeamLookupKey(item.teamName);
      const list = entriesByTeamKey.get(tKey) || [];
      list.push(item);
      entriesByTeamKey.set(tKey, list);
    }

    const teamGroups: AvailabilityTeamGroup[] = Array.from(seenTeams.entries())
      .map(([tKey, meta]) => {
        const matchCtx = getMatchContext(meta.teamName);
        const items = (entriesByTeamKey.get(tKey) || []).slice().sort((a, b) => {
          return (
            CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] ||
            a.fullName.localeCompare(b.fullName, 'it')
          );
        });
        return {
          teamKey: tKey,
          teamName: meta.teamName,
          teamCrestUrl: meta.teamCrestUrl,
          matchId: matchCtx.matchId,
          matchLabel: matchCtx.matchLabel,
          matchKickoff: matchCtx.matchKickoff,
          calendarStatus: matchCtx.calendarStatus,
          giornata: activeGiornata,
          items,
        };
      })
      .sort((a, b) => a.teamName.localeCompare(b.teamName, 'it'));

    return { entries, teamGroups, counts };
  }, [hubData, catalog, activeCalendarDay, activeGiornata, isViewingActiveGiornata]);

  const availabilityTeamsOptions = useMemo(() => {
    return availabilitySummary.teamGroups.map((g) => g.teamName);
  }, [availabilitySummary.teamGroups]);

  const hasActiveAvailabilityFilters =
    availabilityCategory !== 'TUTTE' ||
    availabilityTeam !== 'TUTTE' ||
    availabilityRole !== 'TUTTI' ||
    availabilitySearch.trim() !== '';

  const filteredAvailabilityTeamGroups = useMemo(() => {
    const q = availabilitySearch.trim().toLowerCase();
    return availabilitySummary.teamGroups
      .filter((group) => {
        if (availabilityTeam !== 'TUTTE' && group.teamName !== availabilityTeam) return false;
        return true;
      })
      .map((group) => {
        const filteredItems = group.items.filter((item) => {
          if (availabilityCategory !== 'TUTTE' && item.category !== availabilityCategory) return false;
          if (availabilityRole !== 'TUTTI' && item.role !== availabilityRole) return false;
          if (
            q &&
            !`${item.fullName} ${item.teamName} ${item.detailText} ${group.matchLabel}`
              .toLowerCase()
              .includes(q)
          ) {
            return false;
          }
          return true;
        });
        return { ...group, items: filteredItems };
      })
      .filter((group) => {
        if (!hasActiveAvailabilityFilters) return true;
        if (
          availabilityTeam !== 'TUTTE' &&
          availabilityCategory === 'TUTTE' &&
          availabilityRole === 'TUTTI' &&
          !q
        ) {
          return true;
        }
        return group.items.length > 0;
      });
  }, [
    availabilitySummary.teamGroups,
    availabilityCategory,
    availabilityTeam,
    availabilityRole,
    availabilitySearch,
    hasActiveAvailabilityFilters,
  ]);

  const totalAvailabilityPages = Math.max(
    1,
    Math.ceil(filteredAvailabilityTeamGroups.length / TEAMS_PER_PAGE)
  );
  const safeAvailabilityPage = Math.min(currentAvailabilityPage, totalAvailabilityPages);
  const pagedAvailabilityTeams = useMemo(() => {
    const start = (safeAvailabilityPage - 1) * TEAMS_PER_PAGE;
    return filteredAvailabilityTeamGroups.slice(start, start + TEAMS_PER_PAGE);
  }, [filteredAvailabilityTeamGroups, safeAvailabilityPage]);

  const pageRangeStart =
    filteredAvailabilityTeamGroups.length === 0 ? 0 : (safeAvailabilityPage - 1) * TEAMS_PER_PAGE + 1;
  const pageRangeEnd = Math.min(
    safeAvailabilityPage * TEAMS_PER_PAGE,
    filteredAvailabilityTeamGroups.length
  );

  const goToAvailabilityPage = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(totalAvailabilityPages, nextPage));
    setCurrentAvailabilityPage(bounded);
    availabilityTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const resetAvailabilityFilters = () => {
    setAvailabilityCategory('TUTTE');
    setAvailabilityTeam('TUTTE');
    setAvailabilityRole('TUTTI');
    setAvailabilitySearch('');
    setCurrentAvailabilityPage(1);
  };

  const cleanDiagnosticError = sanitizeUiText(hubData?.clientDiagnostics?.errorDetail, '');
  const cleanAvailabilityTimestamp = sanitizeUiText(
    hubData?.indisponibiliLista?.lastUpdatedText,
    `Aggiornamento ${formatItalianTimestamp(hubData?.fetchedAtIso)}`
  );

  return (
    <section
      id="fantacalcio-hub"
      className="bg-[#F8FAFC] text-[#0B1F4D] min-h-[75vh] pb-10 sm:pb-14 overflow-x-clip"
    >
      {/* Top Return Bar */}
      <div className="bg-white border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-3 py-2 rounded-lg text-[#0B1F4D] font-display text-xs sm:text-sm font-bold hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#C69214] shrink-0" />
            <span>TORNA ALLA HOME</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi Hub Fantacalcio"
              className="min-h-[42px] px-3 py-2 rounded-lg text-slate-700 hover:text-[#0B1F4D] hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Chiudi</span>
            </button>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        {/* Centered Editorial Header */}
        <header className="text-center space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C69214]">
            Fanta Italia Cup · Serie A
          </p>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-[#0B1F4D]">
            HUB FANTACALCIO FICUP
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
            Probabili formazioni, indisponibili e situazione disciplinare, classifica ufficiale della Serie A.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
              <span>Aggiornato: {formatItalianTimestamp(hubData?.fetchedAtIso)}</span>
            </span>

            <button
              type="button"
              onClick={() => loadAllData(true)}
              disabled={refreshing}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0B1F4D] text-white font-display text-xs sm:text-sm font-bold hover:bg-[#153985] disabled:opacity-60 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Aggiorno…' : 'Aggiorna'}</span>
            </button>
          </div>
        </header>

        {/* Clean Error Banner (Zero source names/links) */}
        {(errorMsg || (!loading && cleanDiagnosticError)) && (
          <div className="py-2.5 px-3 text-center border-y border-amber-300 bg-amber-50/90 text-xs sm:text-sm text-amber-950 space-y-1">
            <p className="font-bold inline-flex items-center justify-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#C69214] shrink-0" />
              <span>{errorMsg || 'Avviso durante il caricamento dei dati'}</span>
            </p>
            {cleanDiagnosticError && <p className="text-xs text-amber-900">{cleanDiagnosticError}</p>}
          </div>
        )}

        {/* Strictly 3 Sections Navigation Bar (Zero Duplicates) */}
        <div
          role="tablist"
          aria-label="Sezioni Hub Fantacalcio"
          className="w-full flex items-center justify-start sm:justify-center gap-1.5 p-1 rounded-xl bg-slate-200/80 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {(
            [
              {
                id: 'formazioni' as const,
                label: 'Probabili formazioni',
                count: matchCards.filter((m) => Boolean(m.probFormMatch)).length,
                icon: Users,
              },
              {
                id: 'disponibilita' as const,
                label: 'Indisponibili e disciplina',
                count: availabilitySummary.entries.length,
                icon: Stethoscope,
              },
              {
                id: 'classifiche' as const,
                label: 'Classifica Serie A',
                count: hubData?.serieAStandings?.rows.length ?? 0,
                icon: Trophy,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveSection(tab.id)}
                className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0B1F4D] text-white'
                    : 'text-slate-700 hover:bg-white/80 hover:text-[#0B1F4D]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#D4AF37]' : 'text-[#C69214]'}`} />
                <span className="font-display tracking-tight">{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`font-mono-tabular text-[11px] font-extrabold ${
                      isActive ? 'text-[#D4AF37]' : 'text-slate-500'
                    }`}
                  >
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Centered Matchday Switcher */}
        {activeSection !== 'classifiche' && (
          <div className="py-2.5 border-y border-slate-200 flex flex-col items-center justify-center gap-2 text-center">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-[#C69214] shrink-0" />
              <span className="font-display text-sm sm:text-base font-black text-[#0B1F4D]">
                {activeGiornata}ª Giornata · Serie A
              </span>
              <span className="text-xs text-slate-500">
                {isViewingActiveGiornata
                  ? '· Turno corrente'
                  : currentActiveGiornata
                    ? `· Turno corrente: ${currentActiveGiornata}ª`
                    : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedGiornata(Math.max(1, activeGiornata - 1))}
                disabled={activeGiornata <= 1}
                aria-label="Giornata precedente"
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prec.</span>
              </button>

              <select
                value={activeGiornata}
                onChange={(e) => setSelectedGiornata(Number.parseInt(e.target.value, 10))}
                aria-label="Seleziona giornata di Serie A"
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-bold text-[#0B1F4D]"
              >
                {Array.from({ length: totalGiornate }, (_, i) => i + 1).map((dayNum) => (
                  <option key={dayNum} value={dayNum}>
                    {dayNum}ª Giornata{dayNum === currentActiveGiornata ? ' (Attuale)' : ''}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSelectedGiornata(Math.min(totalGiornate, activeGiornata + 1))}
                disabled={activeGiornata >= totalGiornate}
                aria-label="Giornata successiva"
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Succ.</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              {!isViewingActiveGiornata && currentActiveGiornata && (
                <button
                  type="button"
                  onClick={() => setSelectedGiornata(currentActiveGiornata)}
                  className="min-h-[40px] px-3 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#153985] cursor-pointer"
                >
                  Vai a {currentActiveGiornata}ª
                </button>
              )}
            </div>
          </div>
        )}

        {/* SEZIONE 1: PROBABILI FORMAZIONI (CAROSELLO ORIZZONTALE 1 PARTITA PER SCHERMATA) */}
        {activeSection === 'formazioni' && (
          <div className="space-y-3.5">
            {!isViewingActiveGiornata && (
              <div className="py-2 px-3 text-center text-xs sm:text-sm text-sky-950 bg-sky-50/90 border-y border-sky-200 space-y-0.5">
                <p className="font-bold">
                  Probabili formazioni non disponibili per la {activeGiornata}ª giornata
                </p>
                <p className="text-xs text-sky-900">
                  Le formazioni previsionali riguardano il turno corrente ({currentActiveGiornata}ª giornata). Qui trovi calendario e risultati ufficiali della {activeGiornata}ª giornata.
                </p>
              </div>
            )}

            {loading || calendarLoading ? (
              <div className="h-[460px] rounded-2xl bg-slate-200/60 animate-pulse" />
            ) : calendarError ? (
              <div className="py-6 text-center space-y-2">
                <AlertTriangle className="w-6 h-6 text-[#C69214] mx-auto" />
                <p className="text-sm font-bold text-[#0B1F4D]">{calendarError}</p>
              </div>
            ) : matchCards.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Users className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="font-display text-base font-bold text-[#0B1F4D]">
                  Nessuna partita disponibile per la {activeGiornata}ª giornata.
                </p>
              </div>
            ) : (
              <>
                {/* Rapid Match Jump Strip */}
                <div className="flex items-center justify-start lg:justify-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {matchCards.map((m, idx) => {
                    const isCurrent = idx === activeMatchIndex;
                    return (
                      <button
                        key={`pill-${m.id}`}
                        type="button"
                        onClick={() => scrollToMatchSlide(idx)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#0B1F4D] border-[#0B1F4D] text-white'
                            : 'bg-white border-slate-200 text-[#0B1F4D] hover:border-[#C69214]'
                        }`}
                      >
                        {m.homeCrestUrl && (
                          <img
                            src={m.homeCrestUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 object-contain"
                          />
                        )}
                        <span>
                          {m.homeShortName} - {m.awayShortName}
                        </span>
                        {m.awayCrestUrl && (
                          <img
                            src={m.awayCrestUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 object-contain"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Carousel Controls & Centered Counter ("1 di 10") */}
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => scrollToMatchSlide(activeMatchIndex - 1)}
                    disabled={activeMatchIndex === 0}
                    aria-label="Partita precedente"
                    className="min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span>Precedente</span>
                  </button>

                  <div className="text-center min-w-0">
                    <p className="font-mono-tabular text-xs sm:text-sm font-black text-[#0B1F4D]">
                      {activeMatchIndex + 1} di {matchCards.length}
                    </p>
                    <p className="text-[11px] font-semibold text-[#C69214]">
                      {activeGiornata}ª Giornata
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollToMatchSlide(activeMatchIndex + 1)}
                    disabled={activeMatchIndex >= matchCards.length - 1}
                    aria-label="Partita successiva"
                    className="min-h-[42px] px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#153985] disabled:opacity-35 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Successiva</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>

                {/* Horizontal Swipe Carousel — ONE match per viewport, zero outer decorative cards */}
                <div
                  ref={carouselRef}
                  onScroll={handleCarouselScroll}
                  role="region"
                  aria-label="Carosello probabili formazioni per partita"
                  className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {matchCards.map((matchCard) => {
                    const hasScore =
                      matchCard.homeScore !== null &&
                      matchCard.awayScore !== null &&
                      matchCard.calendarStatus !== 'PREMATCH';

                    const statusLabel =
                      matchCard.calendarStatus === 'FULLTIME'
                        ? 'Finale'
                        : matchCard.calendarStatus === 'PREMATCH'
                          ? 'In attesa'
                          : 'In corso';

                    return (
                      <div key={matchCard.id} className="w-full shrink-0 snap-center space-y-4">
                        {/* Centered Symmetrical Match Header — No "VS", consistent across states */}
                        <header className="text-center space-y-2 pb-3 border-b border-slate-200">
                          <p className="text-[11px] sm:text-xs font-medium text-slate-600 leading-relaxed">
                            <span className="font-bold text-[#C69214]">{matchCard.giornata}ª Giornata</span>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                            <span>{matchCard.kickoffLabel}</span>
                            {matchCard.venue && (
                              <>
                                <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                                <span>{matchCard.venue}</span>
                              </>
                            )}
                            {matchCard.lastUpdatedText && (
                              <>
                                <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                                <span className="font-mono-tabular">Agg. {matchCard.lastUpdatedText}</span>
                              </>
                            )}
                          </p>

                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 max-w-2xl mx-auto px-1">
                            <div className="flex flex-col sm:flex-row items-center sm:justify-end gap-1.5 sm:gap-2.5 min-w-0">
                              {renderClubCrest(matchCard.homeCrestUrl, matchCard.homeTeamName, 'w-8 h-8 sm:w-9 sm:h-9')}
                              <span className="font-display text-sm sm:text-lg font-black text-[#0B1F4D] leading-tight text-center sm:text-right break-words">
                                {matchCard.homeTeamName}
                              </span>
                            </div>

                            <div className="flex flex-col items-center justify-center min-w-[60px] sm:min-w-[82px]">
                              <span className="font-mono-tabular text-lg sm:text-2xl font-black tracking-tight text-[#0B1F4D]">
                                {hasScore
                                  ? `${matchCard.homeScore} - ${matchCard.awayScore}`
                                  : matchCard.kickoffTimeOnly || '—'}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C69214]">
                                {statusLabel}
                              </span>
                            </div>

                            <div className="flex flex-col sm:flex-row-reverse items-center sm:justify-end gap-1.5 sm:gap-2.5 min-w-0">
                              {renderClubCrest(matchCard.awayCrestUrl, matchCard.awayTeamName, 'w-8 h-8 sm:w-9 sm:h-9')}
                              <span className="font-display text-sm sm:text-lg font-black text-[#0B1F4D] leading-tight text-center sm:text-left break-words">
                                {matchCard.awayTeamName}
                              </span>
                            </div>
                          </div>
                        </header>

                        {/* Home & Away Lineups — OR compact centered score/notice if not available */}
                        {matchCard.homePitch && matchCard.awayPitch ? (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
                            <CompactPitchTeamView
                              pitch={matchCard.homePitch}
                              sideLabel="Casa"
                              matchId={matchCard.id}
                            />
                            <CompactPitchTeamView
                              pitch={matchCard.awayPitch}
                              sideLabel="Trasferta"
                              matchId={matchCard.id}
                            />
                          </div>
                        ) : (
                          <div className="py-5 px-3 text-center space-y-1.5">
                            {hasScore && (
                              <p className="font-mono-tabular text-xl sm:text-2xl font-black text-[#0B1F4D]">
                                Risultato finale: {matchCard.homeScore} - {matchCard.awayScore}
                              </p>
                            )}
                            <p className="font-display text-sm sm:text-base font-bold text-[#0B1F4D]">
                              {matchCard.calendarStatus === 'FULLTIME'
                                ? 'Partita già conclusa — probabile formazione non più disponibile'
                                : isViewingActiveGiornata
                                  ? 'Probabile formazione non ancora disponibile per questa gara'
                                  : `Probabile formazione non ancora pubblicata per la ${matchCard.giornata}ª giornata`}
                            </p>
                            <p className="text-xs text-slate-600">
                              {matchCard.kickoffLabel}
                              {matchCard.venue ? ` · ${matchCard.venue}` : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Dots indicator */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1" aria-label="Indicatori partite">
                  {matchCards.map((m, idx) => (
                    <button
                      key={`dot-${m.id}`}
                      type="button"
                      onClick={() => scrollToMatchSlide(idx)}
                      aria-label={`Vai a ${m.homeTeamName} - ${m.awayTeamName}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === activeMatchIndex ? 'w-6 bg-[#0B1F4D]' : 'w-2 bg-slate-300 hover:bg-[#C69214]'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* SEZIONE 2: INDISPONIBILI E SITUAZIONE DISCIPLINARE (MAX 4 SQUADRE/PAGINA, SENZA RIQUADRI) */}
        {activeSection === 'disponibilita' && (
          <div ref={availabilityTopRef} className="space-y-4">
            {!isViewingActiveGiornata ? (
              <div className="py-5 px-3 text-center space-y-1.5 text-sky-950 bg-sky-50/90 border-y border-sky-200">
                <p className="font-display text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2">
                  <Info className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    Indisponibili e disciplina disponibili solo per la {currentActiveGiornata}ª giornata
                  </span>
                </p>
                <p className="text-xs sm:text-sm text-sky-900">
                  Per la {activeGiornata}ª giornata questi dati non sono pubblicati. Seleziona la {currentActiveGiornata}ª giornata per consultare l&apos;elenco aggiornato.
                </p>
              </div>
            ) : (
              <>
                {/* Centered Summary Line (Zero pills, zero source credits) */}
                <div className="text-center space-y-0.5 py-1">
                  <p className="font-display text-sm sm:text-base font-bold text-[#0B1F4D]">
                    Situazione {activeGiornata}ª Giornata · {availabilitySummary.teamGroups.length} squadre
                  </p>
                  <p className="text-xs text-slate-500">
                    {cleanAvailabilityTimestamp} · Squadre {pageRangeStart}–{pageRangeEnd} di {filteredAvailabilityTeamGroups.length}
                  </p>
                </div>

                {/* 5 Category Filter Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAvailabilityCategory('TUTTE')}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                      availabilityCategory === 'TUTTE'
                        ? 'bg-[#0B1F4D] border-[#0B1F4D] text-white'
                        : 'bg-white border-slate-200 text-[#0B1F4D] hover:border-[#0B1F4D]/40'
                    }`}
                  >
                    Tutte ({availabilitySummary.entries.length})
                  </button>

                  {(
                    [
                      { key: 'infortunati' as const, icon: Stethoscope, accent: 'text-amber-500' },
                      { key: 'in_dubbio' as const, icon: Info, accent: 'text-sky-500' },
                      { key: 'recuperati' as const, icon: CheckCircle2, accent: 'text-emerald-500' },
                      { key: 'squalificati' as const, icon: ShieldAlert, accent: 'text-rose-500' },
                      { key: 'diffidati' as const, icon: AlertTriangle, accent: 'text-[#C69214]' },
                    ] as const
                  ).map(({ key, icon: CatIcon, accent }) => {
                    const isSelected = availabilityCategory === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAvailabilityCategory(key)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#0B1F4D] border-[#0B1F4D] text-white'
                            : 'bg-white border-slate-200 text-[#0B1F4D] hover:border-[#C69214]'
                        }`}
                      >
                        <CatIcon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#D4AF37]' : accent}`} />
                        <span>
                          {CATEGORY_META[key].label} ({availabilitySummary.counts[key]})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Search / Squad / Role Filters */}
                <div className="space-y-2 py-2 border-y border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={availabilitySearch}
                        onChange={(e) => setAvailabilitySearch(e.target.value)}
                        placeholder="Cerca calciatore o partita..."
                        aria-label="Cerca calciatore o partita"
                        className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0B1F4D]/20"
                      />
                    </div>

                    <select
                      value={availabilityTeam}
                      onChange={(e) => setAvailabilityTeam(e.target.value)}
                      aria-label="Filtra per squadra"
                      className="min-h-[42px] px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4D]"
                    >
                      <option value="TUTTE">Tutte le squadre ({availabilityTeamsOptions.length})</option>
                      {availabilityTeamsOptions.map((team) => (
                        <option key={team} value={team}>
                          {team}
                        </option>
                      ))}
                    </select>

                    <select
                      value={availabilityRole}
                      onChange={(e) => setAvailabilityRole(e.target.value as PlayerRoleCode | 'TUTTI')}
                      aria-label="Filtra per ruolo"
                      className="min-h-[42px] px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4D]"
                    >
                      <option value="TUTTI">Tutti i ruoli (P, D, C, A)</option>
                      <option value="P">Portieri (P)</option>
                      <option value="D">Difensori (D)</option>
                      <option value="C">Centrocampisti (C)</option>
                      <option value="A">Attaccanti (A)</option>
                    </select>
                  </div>

                  {hasActiveAvailabilityFilters && (
                    <div className="flex justify-center pt-0.5">
                      <button
                        type="button"
                        onClick={resetAvailabilityFilters}
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs text-[#0B1F4D] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#C69214]" />
                        <span>Reimposta filtri</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Paginated Teams (MAX 4 Teams per Page, Clean Unboxed Dividers) */}
                {loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-44 rounded-xl bg-slate-200/60 animate-pulse" />
                    ))}
                  </div>
                ) : pagedAvailabilityTeams.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <ShieldAlert className="w-6 h-6 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-[#0B1F4D]">
                      Nessuna squadra o calciatore trovato con i filtri selezionati.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
                      {pagedAvailabilityTeams.map((teamGroup) => (
                        <section
                          key={teamGroup.teamKey}
                          className="pb-4 border-b border-slate-200 space-y-2.5"
                        >
                          <header className="text-center pb-2 border-b border-slate-200/70 space-y-0.5">
                            <div className="flex items-center justify-center gap-2">
                              {renderClubCrest(teamGroup.teamCrestUrl, teamGroup.teamName, 'w-7 h-7')}
                              <h3 className="font-display text-base font-black text-[#0B1F4D]">
                                {teamGroup.teamName}
                              </h3>
                              <span className="font-mono-tabular text-xs font-bold text-[#C69214]">
                                ({teamGroup.items.length})
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {teamGroup.matchLabel} · {teamGroup.matchKickoff}
                            </p>
                          </header>

                          {teamGroup.items.length === 0 ? (
                            <p className="text-xs text-slate-500 py-3 text-center">
                              Nessun calciatore segnalato per questo turno.
                            </p>
                          ) : (
                            <ul className="divide-y divide-slate-200/70">
                              {teamGroup.items.map((item) => {
                                const meta = CATEGORY_META[item.category];
                                const roleStyle = item.role ? ROLE_COLORS[item.role] : UNKNOWN_ROLE_STYLE;
                                const initials = item.fullName
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .map((w) => w[0]?.toUpperCase() || '')
                                  .join('');

                                return (
                                  <li
                                    key={item.id}
                                    className="py-2.5 flex items-start gap-3"
                                  >
                                    <div className="relative shrink-0 pt-0.5">
                                      <div
                                        className={`w-12 h-12 rounded-full overflow-hidden border-2 ${roleStyle.ring} bg-white`}
                                      >
                                        {item.photoUrl ? (
                                          <img
                                            src={item.photoUrl}
                                            alt={item.fullName}
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                            className="w-full h-full object-cover object-top"
                                          />
                                        ) : (
                                          <div className="w-full h-full bg-[#0B1F4D] flex items-center justify-center font-display text-xs font-black text-[#FDE68A]">
                                            {initials || 'FC'}
                                          </div>
                                        )}
                                      </div>
                                      {item.role && (
                                        <span
                                          className={`absolute -bottom-0.5 -left-0.5 px-1 py-[1px] rounded text-[8.5px] font-black uppercase ${roleStyle.badge}`}
                                        >
                                          {item.role}
                                        </span>
                                      )}
                                    </div>

                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                        <h4 className="font-display text-sm font-black text-[#0B1F4D] leading-snug break-words">
                                          {item.fullName}
                                        </h4>
                                        <span className={`text-[11px] font-extrabold uppercase tracking-wider ${meta.textClass}`}>
                                          {item.statusBadge}
                                        </span>
                                      </div>
                                      <p className="text-xs text-slate-700 leading-snug break-words">
                                        {item.detailText}
                                      </p>
                                      {item.returnHint && (
                                        <p className="text-[11px] font-semibold text-[#0B1F4D]">
                                          {item.returnHint}
                                        </p>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </section>
                      ))}
                    </div>

                    {/* Pagination Bar: Precedente / Page Numbers / Successiva / Counter */}
                    <nav
                      aria-label="Paginazione squadre indisponibili"
                      className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => goToAvailabilityPage(safeAvailabilityPage - 1)}
                        disabled={safeAvailabilityPage <= 1}
                        className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span>Precedente</span>
                      </button>

                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {Array.from({ length: totalAvailabilityPages }, (_, i) => i + 1).map((pageNum) => (
                            <button
                              key={`av-page-${pageNum}`}
                              type="button"
                              onClick={() => goToAvailabilityPage(pageNum)}
                              aria-label={`Pagina ${pageNum}`}
                              aria-current={pageNum === safeAvailabilityPage ? 'page' : undefined}
                              className={`min-w-[36px] h-[36px] px-2 rounded-lg text-xs font-mono-tabular font-bold transition-colors cursor-pointer ${
                                pageNum === safeAvailabilityPage
                                  ? 'bg-[#0B1F4D] text-[#D4AF37]'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {pageNum}
                            </button>
                          ))}
                        </div>
                        <p className="font-mono-tabular text-[11px] font-bold text-slate-600">
                          Pagina {safeAvailabilityPage} di {totalAvailabilityPages} · {pageRangeStart}–{pageRangeEnd} di {filteredAvailabilityTeamGroups.length} squadre
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => goToAvailabilityPage(safeAvailabilityPage + 1)}
                        disabled={safeAvailabilityPage >= totalAvailabilityPages}
                        className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#153985] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Successiva</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </button>
                    </nav>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* SEZIONE 3: CLASSIFICA UFFICIALE SERIE A (ZERO SCROLL ORIZZONTALE SU TUTTI I DISPOSITIVI) */}
        {activeSection === 'classifiche' && (
          <div className="space-y-4">
            <header className="text-center pb-3 border-b border-slate-200 space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-black text-[#0B1F4D] inline-flex items-center justify-center gap-2">
                <Trophy className="w-5 h-5 text-[#D4AF37]" />
                <span>CLASSIFICA UFFICIALE SERIE A</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Classifica del campionato reale ·{' '}
                {hubData?.serieAStandings?.giornata
                  ? `${hubData.serieAStandings.giornata}ª Giornata`
                  : 'Stagione in corso'}
                {hubData?.serieAStandings?.lastUpdateIso
                  ? ` · Agg. ${formatItalianTimestamp(hubData.serieAStandings.lastUpdateIso)}`
                  : ''}
              </p>
            </header>

            {loading ? (
              <div className="h-96 rounded-2xl bg-slate-200/60 animate-pulse" />
            ) : !hubData?.serieAStandings || hubData.serieAStandings.rows.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Trophy className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-[#0B1F4D]">
                  Classifica Serie A temporaneamente non disponibile.
                </p>
                <p className="text-xs text-slate-500">
                  Premi &quot;Aggiorna&quot; in alto per ricaricare i dati della classifica.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Compact 2-Row List (ZERO Horizontal Scroll on 320px–767px) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {hubData.serieAStandings.rows.map((row) => {
                    const teamMeta = catalog?.teamsByNormalizedName.get(
                      normalizeTeamLookupKey(row.teamName)
                    );
                    const crest = resolvePublicAssetUrl(teamMeta?.stemma_locale);
                    const qualLower = (row.qualification || '').toLowerCase();
                    const zoneColor = qualLower.includes('champions')
                      ? 'bg-sky-500'
                      : qualLower.includes('europa')
                        ? 'bg-amber-500'
                        : qualLower.includes('conference')
                          ? 'bg-emerald-500'
                          : qualLower.includes('retrocess') || row.position >= 18
                            ? 'bg-rose-500'
                            : 'bg-slate-300';

                    return (
                      <div key={`mob-${row.teamId || row.teamName}`} className="py-2.5 space-y-1.5">
                        {/* Row 1: Pos + Crest + Name + Points */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-1.5 h-5 rounded-full shrink-0 ${zoneColor}`} />
                            <span className="font-mono-tabular text-sm font-black text-[#0B1F4D] w-5 text-center shrink-0">
                              {row.position}
                            </span>
                            {renderClubCrest(crest, teamMeta?.nome || row.teamName, 'w-6 h-6')}
                            <span className="font-display text-sm font-bold text-[#0B1F4D] leading-tight break-words">
                              {teamMeta?.nome || row.teamName}
                            </span>
                            {row.pointsDeduction && (
                              <span className="text-[10px] font-bold text-rose-700 shrink-0">
                                (-{row.pointsDeduction})
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1 shrink-0 pl-2">
                            <span className="font-mono-tabular text-base font-black text-[#0B1F4D]">
                              {row.points}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-slate-500">PT</span>
                          </div>
                        </div>

                        {/* Row 2: Evenly Distributed Match Stats */}
                        <div className="grid grid-cols-7 gap-1 text-center font-mono-tabular pt-0.5">
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">G</span>
                            <span className="text-[11.5px] font-semibold text-slate-700">{row.played}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">V</span>
                            <span className="text-[11.5px] font-semibold text-emerald-700">{row.won}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">P</span>
                            <span className="text-[11.5px] font-semibold text-slate-600">{row.drawn}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">S</span>
                            <span className="text-[11.5px] font-semibold text-rose-700">{row.lost}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">GF</span>
                            <span className="text-[11.5px] font-semibold text-slate-600">{row.goalsMade}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">GS</span>
                            <span className="text-[11.5px] font-semibold text-slate-600">{row.goalsConceded}</span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold text-slate-400">DR</span>
                            <span className="text-[11.5px] font-bold text-slate-700">
                              {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet & Desktop Full Table (Fits cleanly at 768px / 1024px / 1440px without horizontal scroll) */}
                <div className="hidden md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-1.5 lg:px-2.5 w-12 text-center">Pos</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5">Squadra</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center text-[#0B1F4D]">PT</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">G</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">V</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">P</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">S</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">GF</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">GS</th>
                        <th className="py-2.5 px-1.5 lg:px-2.5 text-center">DR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 text-xs lg:text-sm">
                      {hubData.serieAStandings.rows.map((row) => {
                        const teamMeta = catalog?.teamsByNormalizedName.get(
                          normalizeTeamLookupKey(row.teamName)
                        );
                        const crest = resolvePublicAssetUrl(teamMeta?.stemma_locale);
                        const qualLower = (row.qualification || '').toLowerCase();
                        const zoneColor = qualLower.includes('champions')
                          ? 'bg-sky-500'
                          : qualLower.includes('europa')
                            ? 'bg-amber-500'
                            : qualLower.includes('conference')
                              ? 'bg-emerald-500'
                              : qualLower.includes('retrocess') || row.position >= 18
                                ? 'bg-rose-500'
                                : 'bg-slate-300';

                        return (
                          <tr
                            key={`dt-${row.teamId || row.teamName}`}
                            className="hover:bg-slate-100/60 transition-colors"
                          >
                            <td className="py-2.5 px-1.5 lg:px-2.5 font-mono-tabular font-bold text-[#0B1F4D]">
                              <div className="flex items-center justify-center gap-1.5">
                                <span
                                  className={`w-1.5 h-5 rounded-full ${zoneColor}`}
                                  title={row.qualification || undefined}
                                />
                                <span>{row.position}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5">
                              <div className="flex items-center gap-2">
                                {renderClubCrest(crest, teamMeta?.nome || row.teamName, 'w-6 h-6')}
                                <span className="font-display font-bold text-[#0B1F4D]">
                                  {teamMeta?.nome || row.teamName}
                                </span>
                                {row.pointsDeduction && (
                                  <span className="text-[10px] font-bold text-rose-700">
                                    (-{row.pointsDeduction} pt)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular font-black text-[#0B1F4D] bg-slate-100/70">
                              {row.points}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-slate-700">
                              {row.played}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-emerald-700 font-semibold">
                              {row.won}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-slate-600">
                              {row.drawn}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-rose-700">
                              {row.lost}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-slate-600">
                              {row.goalsMade}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular text-slate-600">
                              {row.goalsConceded}
                            </td>
                            <td className="py-2.5 px-1.5 lg:px-2.5 text-center font-mono-tabular font-semibold text-slate-700">
                              {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Centered Zone Legend */}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-200 text-[11px] text-slate-600 text-center">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Champions League (1ª–4ª)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Europa League (5ª)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Conference League (6ª)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Retrocessione (18ª–20ª)
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
