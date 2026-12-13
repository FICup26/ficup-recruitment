import {
  Activity,
  AlertTriangle,
  Award,
  Ban,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileCheck2,
  Lock,
  MapPin,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Stethoscope,
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchHubCalendarDay,
  fetchHubMatchdayBundle,
  fetchHubOverview,
  fetchHubScorers,
  fetchHubSeasonStats,
  fetchHubSkyHighlights,
  fetchHubSkyVoti,
  fetchHubVoti,
  type DisciplineCategory,
  type HubMatchdayBundle,
  type HubMatchFixture,
  type HubOverviewPayload,
  type HubScorersData,
  type HubSeasonStatsData,
  type HubSkyHighlightsData,
  type HubSkyVotiData,
  type HubVotiData,
  type LineupPlayer,
  type PlayerRoleCode,
  type QualificationType,
  type SerieAStandingsRow,
  type SkyMatchHighlightItem,
  type SkyMatchVotiSummary,
  type SkyPlayerVote,
  type TeamLineupData,
  type VotiPlayerRow,
} from '../lib/fantacalcioClient';
import {
  loadPlayerPhotosIndex,
  resolvePlayerPhotoUrl,
  type PlayerPhotosIndex,
} from '../lib/playerPhotos';

type HubTab =
  | 'probabili'
  | 'calendario'
  | 'indisponibili'
  | 'classifica'
  | 'voti'
  | 'highlights'
  | 'statistiche'
  | 'marcatori';
type DisciplineFilter = 'tutti' | DisciplineCategory;
type StandingsScope = 'general' | 'home' | 'away';
type StatsSortKey =
  | 'magicPunti'
  | 'mediaMagicVoto'
  | 'mediaVoto'
  | 'gol'
  | 'assist'
  | 'presenze'
  | 'ammonizioni'
  | 'espulsioni';

const DISCIPLINE_META: Record<
  DisciplineCategory,
  { label: string; shortLabel: string; textClass: string; icon: typeof Stethoscope }
> = {
  indisponibile: {
    label: 'Indisponibili',
    shortLabel: 'Indisponibile',
    textClass: 'text-rose-700',
    icon: Stethoscope,
  },
  in_dubbio: {
    label: 'In dubbio',
    shortLabel: 'In dubbio',
    textClass: 'text-amber-700',
    icon: AlertTriangle,
  },
  squalificato: {
    label: 'Squalificati',
    shortLabel: 'Squalificato',
    textClass: 'text-red-800',
    icon: Ban,
  },
  diffidato: {
    label: 'Diffidati',
    shortLabel: 'Diffidato',
    textClass: 'text-sky-800',
    icon: ShieldAlert,
  },
  altro: {
    label: 'Altri / Fuori lista',
    shortLabel: 'Fuori lista',
    textClass: 'text-slate-600',
    icon: Users,
  },
};

const QUALIFICATION_META: Record<
  QualificationType,
  { label: string; barClass: string; dotClass: string }
> = {
  Champions_League: {
    label: 'Champions League',
    barClass: 'bg-[#0284C7]',
    dotClass: 'bg-[#0284C7]',
  },
  Europa_Cup: {
    label: 'Europa League',
    barClass: 'bg-[#C69214]',
    dotClass: 'bg-[#C69214]',
  },
  Conference_League_Qualifying: {
    label: 'Conference League',
    barClass: 'bg-teal-600',
    dotClass: 'bg-teal-600',
  },
  Relegation: {
    label: 'Retrocessione in Serie B',
    barClass: 'bg-rose-600',
    dotClass: 'bg-rose-600',
  },
};

function TeamCrest({
  crestUrl,
  teamName,
  shortName,
  size = 'md',
}: {
  crestUrl: string;
  teamName: string;
  shortName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [crestUrl]);

  const dims =
    size === 'xs'
      ? 'w-5 h-5 text-[8px]'
      : size === 'sm'
        ? 'w-6 h-6 text-[9px]'
        : size === 'lg'
          ? 'w-10 h-10 text-xs'
          : 'w-8 h-8 text-[10px]';

  const mono = (shortName || teamName.slice(0, 3)).slice(0, 3).toUpperCase();

  if (!crestUrl || imgFailed) {
    return (
      <span
        aria-hidden="true"
        className={`${dims} rounded-full bg-slate-100 border border-slate-300 text-[#0B1F4D] font-mono-tabular font-bold inline-flex items-center justify-center shrink-0`}
      >
        {mono}
      </span>
    );
  }

  return (
    <img
      src={crestUrl}
      alt={teamName}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${dims} object-contain shrink-0`}
      loading="lazy"
    />
  );
}

function PlayerPortraitThumb({
  photoUrl,
  playerName,
  shirtNumber,
  size = 'sm',
}: {
  photoUrl: string | null;
  playerName: string;
  shirtNumber?: string | null;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const boxClass = size === 'md' ? 'w-8 h-8 text-[10px]' : 'w-6 h-6 text-[9px]';
  const initials = playerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (!photoUrl || failed) {
    return (
      <span
        aria-hidden="true"
        className={`${boxClass} rounded-full border border-slate-200 bg-slate-100 text-[#0B1F4D] font-mono-tabular font-bold inline-flex items-center justify-center shrink-0`}
      >
        {shirtNumber || initials || '•'}
      </span>
    );
  }

  return (
    <span
      className={`${boxClass} rounded-full border border-slate-200 bg-slate-100 overflow-hidden inline-flex items-center justify-center shrink-0`}
    >
      <img
        src={photoUrl}
        alt={playerName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        loading="lazy"
        className="w-full h-full object-cover object-top scale-110"
      />
    </span>
  );
}

function PitchPlayerToken({
  player,
  teamName,
  photosIndex,
  kitVariant,
}: {
  player: LineupPlayer;
  teamName: string;
  photosIndex: PlayerPhotosIndex | null;
  kitVariant: 'home' | 'away';
}) {
  const photoUrl = useMemo(
    () =>
      resolvePlayerPhotoUrl(photosIndex, {
        teamName,
        playerName: player.name,
        shirtNumber: player.number,
      }),
    [photosIndex, teamName, player.name, player.number]
  );

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const ringClass =
    kitVariant === 'home'
      ? 'border-[#D4AF37] bg-[#0B1F4D] text-white'
      : 'border-[#0284C7] bg-white text-[#0B1F4D]';

  const numberPillClass =
    kitVariant === 'home'
      ? 'bg-[#0B1F4D] text-[#FDE68A] border-white'
      : 'bg-[#0284C7] text-white border-white';

  const jerseyNum = player.number || String(player.formationPlace);
  const showPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div className="relative flex flex-col items-center max-w-[80px] sm:max-w-[96px]">
      <div className="relative shrink-0">
        {showPhoto ? (
          <div
            className={`w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full border-2 shadow-md overflow-hidden bg-slate-100 ${
              kitVariant === 'home' ? 'border-[#D4AF37]' : 'border-[#0284C7]'
            }`}
          >
            <img
              src={photoUrl as string}
              alt={player.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              loading="lazy"
              className="w-full h-full object-cover object-top scale-110"
            />
          </div>
        ) : (
          <span
            className={`w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full border-2 shadow-md font-mono-tabular text-xs sm:text-sm font-extrabold inline-flex items-center justify-center ${ringClass}`}
          >
            {jerseyNum}
          </span>
        )}

        {showPhoto && jerseyNum && (
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-full border text-[9px] sm:text-[10px] font-mono-tabular font-extrabold inline-flex items-center justify-center shadow-xs ${numberPillClass}`}
          >
            {jerseyNum}
          </span>
        )}
      </div>

      <span className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/90 text-white text-[10px] sm:text-[11px] font-bold leading-tight text-center truncate max-w-full shadow-xs">
        {player.name}
      </span>
    </div>
  );
}

function formatFixtureDateShort(dateIso: string, timeLabel: string): string {
  if (!dateIso) return timeLabel || 'Data da definire';
  const ts = Date.parse(dateIso);
  if (Number.isNaN(ts)) return timeLabel || dateIso;
  const dayLabel = new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Rome',
  }).format(new Date(ts));
  return timeLabel ? `${dayLabel} • ${timeLabel}` : dayLabel;
}

function formatCalendarDayHeading(dateIso: string, dateDay: string): string {
  const source = dateIso || (dateDay ? `${dateDay}T12:00:00Z` : '');
  if (!source) return 'Data da definire';
  const ts = Date.parse(source);
  if (Number.isNaN(ts)) return dateDay || 'Data da definire';
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Rome',
  }).format(new Date(ts));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatMatchStatusLabel(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'FULL' || s === 'FT' || s === 'ENDED') return 'Finale';
  if (s === 'LIVE' || s === 'IN_PROGRESS' || s === '1H' || s === '2H' || s === 'HT') {
    return 'In corso';
  }
  if (s === 'POSTPONED') return 'Rinviata';
  if (s === 'SUSPENDED') return 'Sospesa';
  return 'In programma';
}

function parseSchemaCounts(schema: string, totalPlayers: number): number[] {
  const digits = schema
    .split(/[^0-9]+/)
    .map((n) => Number.parseInt(n, 10))
    .filter((n) => Number.isInteger(n) && n > 0);
  const outfieldCount = Math.max(0, totalPlayers - 1);
  const sum = digits.reduce((acc, v) => acc + v, 0);

  if (digits.length > 0 && sum === outfieldCount) {
    return [1, ...digits];
  }
  if (totalPlayers === 11) {
    return [1, 4, 3, 3];
  }
  if (totalPlayers <= 1) {
    return totalPlayers === 1 ? [1] : [];
  }
  return [1, outfieldCount];
}

interface PositionedPlayer {
  player: LineupPlayer;
  xPct: number;
  yPct: number;
}

function computePitchCoordinates(players: LineupPlayer[], schema: string): PositionedPlayer[] {
  if (players.length === 0) return [];
  const lines = parseSchemaCounts(schema, players.length);
  const result: PositionedPlayer[] = [];
  let cursor = 0;

  const lineCount = lines.length;
  for (let lineIdx = 0; lineIdx < lineCount; lineIdx += 1) {
    const count = lines[lineIdx];
    const linePlayers = players.slice(cursor, cursor + count);
    cursor += count;

    let yPct = 86;
    if (lineIdx > 0) {
      const outfieldTotal = Math.max(1, lineCount - 1);
      const outfieldStep = lineIdx - 1;
      yPct = outfieldTotal === 1 ? 44 : 68 - (outfieldStep / (outfieldTotal - 1)) * 50;
    }

    const t = yPct / 100;
    const edgeInset = 13 - t * 8;
    const safePadding = 7.5;
    let minX = edgeInset + safePadding;
    let maxX = 100 - edgeInset - safePadding;

    // When a team plays with 2 forwards on the top attacking line, bring the two strikers
    // closer together toward the center of the pitch instead of spreading them wide.
    const isTwoStrikersLine =
      lineCount >= 3 && lineIdx === lineCount - 1 && linePlayers.length === 2;
    if (isTwoStrikersLine) {
      minX = 36;
      maxX = 64;
    }

    for (let colIdx = 0; colIdx < linePlayers.length; colIdx += 1) {
      const frac = linePlayers.length === 1 ? 0.5 : colIdx / (linePlayers.length - 1);
      const xPct = minX + frac * (maxX - minX);
      result.push({
        player: linePlayers[colIdx],
        xPct,
        yPct,
      });
    }
  }

  return result;
}

function TacticalPitchPanel({
  team,
  sideLabel,
  kitVariant,
  photosIndex,
}: {
  team: TeamLineupData;
  sideLabel: 'Casa' | 'Trasferta';
  kitVariant: 'home' | 'away';
  photosIndex: PlayerPhotosIndex | null;
}) {
  const positioned = useMemo(
    () => computePitchCoordinates(team.players, team.formationSchema),
    [team.players, team.formationSchema]
  );

  return (
    <div className="bg-white border-t border-b border-slate-200 overflow-hidden">
      {/* Team header */}
      <div className="px-2 sm:px-3 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <TeamCrest crestUrl={team.crestUrl} teamName={team.teamName} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0B1F4D] truncate">
                {team.teamName}
              </h4>
              <span className="text-[11px] font-semibold text-slate-500">
                {sideLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 truncate">
              All.: <span className="font-semibold text-[#0B1F4D]">{team.coach || 'N.D.'}</span>
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="text-[11px] font-semibold text-slate-500 block">
            Modulo
          </span>
          <span className="font-mono-tabular text-sm sm:text-base font-extrabold text-[#0B1F4D]">
            {team.formationSchema || 'N.D.'}
          </span>
        </div>
      </div>

      {/* Full-width 3D Perspective Pitch without outer boxed frame or clipping */}
      <div className="py-1.5 sm:py-2.5 px-0 sm:px-1 bg-gradient-to-b from-slate-100/70 to-white">
        <div className="relative w-full aspect-[4/4.8] sm:aspect-[4/4.4] select-none">
          <svg
            viewBox="0 0 400 450"
            className="w-full h-full block drop-shadow-sm"
            aria-label={`Schieramento tattico ${team.teamName}`}
            role="img"
          >
            <defs>
              <linearGradient id={`turf-${kitVariant}-${team.teamId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14532D" />
                <stop offset="50%" stopColor="#166534" />
                <stop offset="100%" stopColor="#15803D" />
              </linearGradient>
              <clipPath id={`pitchClip-${kitVariant}-${team.teamId}`}>
                <polygon points="48,14 352,14 388,434 12,434" />
              </clipPath>
            </defs>

            <polygon points="12,434 388,434 384,444 16,444" fill="#0A361C" opacity="0.6" />

            <polygon
              points="48,14 352,14 388,434 12,434"
              fill={`url(#turf-${kitVariant}-${team.teamId})`}
              stroke="#FFFFFF"
              strokeOpacity="0.85"
              strokeWidth="2.5"
            />

            <g clipPath={`url(#pitchClip-${kitVariant}-${team.teamId})`} opacity="0.14">
              <rect x="0" y="14" width="400" height="45" fill="#FFFFFF" />
              <rect x="0" y="104" width="400" height="45" fill="#FFFFFF" />
              <rect x="0" y="194" width="400" height="45" fill="#FFFFFF" />
              <rect x="0" y="284" width="400" height="45" fill="#FFFFFF" />
              <rect x="0" y="374" width="400" height="45" fill="#FFFFFF" />
            </g>

            <g stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.75" fill="none">
              <polygon points="48,14 352,14 388,434 12,434" />
              <polygon points="125,14 275,14 282,78 118,78" />
              <polygon points="164,14 236,14 238,38 162,38" />
              <line x1="30" y1="218" x2="370" y2="218" />
              <ellipse cx="200" cy="218" rx="52" ry="38" />
              <circle cx="200" cy="218" r="2.5" fill="#FFFFFF" />
              <polygon points="104,360 296,360 304,434 96,434" />
              <polygon points="154,402 246,402 248,434 152,434" />
              <path d="M 155 360 Q 200 334 245 360" />
            </g>
          </svg>

          {positioned.map(({ player, xPct, yPct }) => (
            <div
              key={`${player.formationPlace}-${player.name}`}
              style={{
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute pointer-events-auto"
            >
              <PitchPlayerToken
                player={player}
                teamName={team.teamName}
                photosIndex={photosIndex}
                kitVariant={kitVariant}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Lineup Details: Bench with Photos, Runoffs with Photos, Team Notes */}
      <div className="px-2 sm:px-3 pb-3 pt-2.5 border-t border-slate-100 space-y-3.5 text-xs">
        {/* Panchina */}
        <div>
          <p className="text-xs font-bold text-slate-500 mb-2">
            Panchina ({team.benched.length})
          </p>
          {team.benched.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2.5 gap-y-2">
              {team.benched.map((b, idx) => {
                const photoUrl = resolvePlayerPhotoUrl(photosIndex, {
                  teamName: team.teamName,
                  playerName: b.name,
                  shirtNumber: b.number,
                });
                return (
                  <div
                    key={`${b.name}-${idx}`}
                    className="flex items-center gap-2 min-w-0 py-0.5"
                  >
                    <PlayerPortraitThumb
                      photoUrl={photoUrl}
                      playerName={b.name}
                      shirtNumber={b.number}
                      size="sm"
                    />
                    <span className="truncate text-slate-700 font-medium">
                      {b.number && (
                        <span className="font-mono-tabular font-bold text-[#0B1F4D] mr-1">
                          {b.number}
                        </span>
                      )}
                      {b.name}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-400">Nessun panchinaro indicato</p>
          )}
        </div>

        {/* Ballottaggi */}
        <div>
          <p className="text-xs font-bold text-slate-500 mb-2">
            Ballottaggi ({team.runoffs.length})
          </p>
          {team.runoffs.length > 0 ? (
            <div className="space-y-2">
              {team.runoffs.map((r, idx) => {
                const leftPhoto = resolvePlayerPhotoUrl(photosIndex, {
                  teamName: team.teamName,
                  playerName: r.leftPlayer,
                });
                const rightPhoto = r.rightPlayer
                  ? resolvePlayerPhotoUrl(photosIndex, {
                      teamName: team.teamName,
                      playerName: r.rightPlayer,
                    })
                  : null;

                return (
                  <div
                    key={`${r.raw}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2"
                  >
                    {r.leftPct !== null && r.rightPct !== null && r.rightPlayer ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0B1F4D]">
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <PlayerPortraitThumb
                              photoUrl={leftPhoto}
                              playerName={r.leftPlayer}
                              size="sm"
                            />
                            <span className="truncate">
                              {r.leftPlayer}{' '}
                              <span className="font-mono-tabular text-[#0284C7]">
                                {r.leftPct}%
                              </span>
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 min-w-0 justify-end text-right">
                            <span className="truncate">
                              <span className="font-mono-tabular text-slate-600">
                                {r.rightPct}%
                              </span>{' '}
                              {r.rightPlayer}
                            </span>
                            <PlayerPortraitThumb
                              photoUrl={rightPhoto}
                              playerName={r.rightPlayer}
                              size="sm"
                            />
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
                          <div
                            style={{ width: `${Math.max(5, Math.min(95, r.leftPct))}%` }}
                            className="h-full bg-[#0284C7]"
                          />
                          <div
                            style={{ width: `${Math.max(5, Math.min(95, r.rightPct))}%` }}
                            className="h-full bg-[#C69214]"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <PlayerPortraitThumb
                          photoUrl={leftPhoto}
                          playerName={r.leftPlayer}
                          size="sm"
                        />
                        <span className="font-medium text-[#0B1F4D]">{r.raw}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-400">Nessun ballottaggio segnalato</p>
          )}
        </div>

        {/* Note tattiche */}
        {team.description && (
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-[#0B1F4D] mb-1">Note squadra</p>
            <p className="text-slate-700 leading-relaxed">{team.description}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function MatchLineupCard({
  match,
  photosIndex,
}: {
  match: HubMatchFixture;
  photosIndex: PlayerPhotosIndex | null;
}) {
  const [mobilePitchSide, setMobilePitchSide] = useState<'home' | 'away'>('home');
  const hasScore =
    match.status !== 'PREMATCH' &&
    match.homeTeam.score !== null &&
    match.awayTeam.score !== null;

  return (
    <article className="space-y-3">
      <div className="border-t border-b border-slate-200 bg-slate-50/70 px-2 sm:px-3 py-2.5 space-y-1.5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4 w-full">
          <div className="flex items-center justify-start gap-2 sm:gap-2.5 min-w-0">
            <TeamCrest
              crestUrl={match.homeTeam.crestUrl}
              teamName={match.homeTeam.name}
              shortName={match.homeTeam.shortName}
              size="md"
            />
            <span className="font-display text-sm sm:text-xl font-black text-[#0B1F4D] truncate">
              {match.homeTeam.name}
            </span>
          </div>

          <span className="font-mono-tabular text-sm sm:text-lg font-black text-slate-400 px-1.5 shrink-0">
            {hasScore ? `${match.homeTeam.score} - ${match.awayTeam.score}` : 'vs'}
          </span>

          <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
            <span className="font-display text-sm sm:text-xl font-black text-[#0B1F4D] truncate text-right">
              {match.awayTeam.name}
            </span>
            <TeamCrest
              crestUrl={match.awayTeam.crestUrl}
              teamName={match.awayTeam.name}
              shortName={match.awayTeam.shortName}
              size="md"
            />
          </div>
        </div>

        <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 border-t border-slate-200/70">
          <span>
            {match.competitionDay}° Giornata •{' '}
            {formatFixtureDateShort(match.dateIso, match.timeLabel)}
          </span>
          {match.venue && (
            <span className="text-slate-500">
              {match.venue}
              {match.city ? ` (${match.city})` : ''}
            </span>
          )}
        </div>
      </div>

      {match.lineupAvailability === 'published' && match.lineup ? (
        <>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 lg:hidden">
            <button
              type="button"
              onClick={() => setMobilePitchSide('home')}
              className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                mobilePitchSide === 'home'
                  ? 'bg-white text-[#0B1F4D] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <TeamCrest
                crestUrl={match.homeTeam.crestUrl}
                teamName={match.homeTeam.name}
                shortName={match.homeTeam.shortName}
                size="xs"
              />
              <span className="truncate">{match.homeTeam.name}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePitchSide('away')}
              className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                mobilePitchSide === 'away'
                  ? 'bg-white text-[#0B1F4D] shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <TeamCrest
                crestUrl={match.awayTeam.crestUrl}
                teamName={match.awayTeam.name}
                shortName={match.awayTeam.shortName}
                size="xs"
              />
              <span className="truncate">{match.awayTeam.name}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            <div className={mobilePitchSide === 'home' ? 'block' : 'hidden lg:block'}>
              <TacticalPitchPanel
                team={match.lineup.homeTeam}
                sideLabel="Casa"
                kitVariant="home"
                photosIndex={photosIndex}
              />
            </div>
            <div className={mobilePitchSide === 'away' ? 'block' : 'hidden lg:block'}>
              <TacticalPitchPanel
                team={match.lineup.awayTeam}
                sideLabel="Trasferta"
                kitVariant="away"
                photosIndex={photosIndex}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="border-t border-b border-slate-200 bg-slate-50/60 p-5 text-center space-y-1.5">
          <Activity className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="font-display text-sm sm:text-base font-bold text-[#0B1F4D]">
            Formazioni non ancora disponibili per {match.homeTeam.name} - {match.awayTeam.name}
          </p>
          <p className="text-xs text-slate-600">
            Gli schieramenti saranno mostrati appena pubblicati.
          </p>
        </div>
      )}
    </article>
  );
}

interface GroupedDisciplineTeam {
  teamId: string;
  teamName: string;
  crestUrl: string;
  opponentName: string;
  matchDateLabel: string;
  entries: Array<{
    playerName: string;
    detail: string | null;
    category: DisciplineCategory;
  }>;
}

export function FantacalcioHubSection() {
  const [activeTab, setActiveTab] = useState<HubTab>('probabili');
  const [overview, setOverview] = useState<HubOverviewPayload | null>(null);
  const [photosIndex, setPhotosIndex] = useState<PlayerPhotosIndex | null>(null);

  // Probabili & Indisponibili matchday state
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [matchdaysMap, setMatchdaysMap] = useState<Record<number, HubMatchdayBundle>>({});
  const [lineupMatchFilter, setLineupMatchFilter] = useState<string>('ALL');

  // Dedicated Calendar tab state
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number>(1);
  const [calendarDaysMap, setCalendarDaysMap] = useState<Record<number, HubMatchFixture[]>>({});
  const [loadingCalendarDay, setLoadingCalendarDay] = useState<boolean>(false);

  const [loadingOverview, setLoadingOverview] = useState<boolean>(true);
  const [loadingDay, setLoadingDay] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Indisponibili tab filters
  const [disciplineFilter, setDisciplineFilter] = useState<DisciplineFilter>('tutti');
  const [teamQuery, setTeamQuery] = useState<string>('');
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('ALL');

  // Standings tab state
  const [standingsScope, setStandingsScope] = useState<StandingsScope>('general');

  // Lineups horizontal carousel state
  const lineupsCarouselRef = useRef<HTMLDivElement | null>(null);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState<number>(0);

  // Voti e fantavoti tab state
  const [votiData, setVotiData] = useState<HubVotiData | null>(null);
  const [selectedVotiDay, setSelectedVotiDay] = useState<number | null>(null);
  const [selectedVotiMatchId, setSelectedVotiMatchId] = useState<string>('ALL');
  const [votiSearchQuery, setVotiSearchQuery] = useState<string>('');
  const [loadingVoti, setLoadingVoti] = useState<boolean>(false);

  // Statistiche stagionali tab state
  const [statsData, setStatsData] = useState<HubSeasonStatsData | null>(null);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statsQuery, setStatsQuery] = useState<string>('');
  const [statsTeamFilter, setStatsTeamFilter] = useState<string>('ALL');
  const [statsRoleFilter, setStatsRoleFilter] = useState<'ALL' | PlayerRoleCode>('ALL');
  const [statsSortKey, setStatsSortKey] = useState<StatsSortKey>('magicPunti');
  const [statsVisibleLimit, setStatsVisibleLimit] = useState<number>(50);

  // Marcatori tab state
  const [scorersData, setScorersData] = useState<HubScorersData | null>(null);
  const [loadingScorers, setLoadingScorers] = useState<boolean>(false);
  const [scorersError, setScorersError] = useState<string | null>(null);
  const [scorersQuery, setScorersQuery] = useState<string>('');
  const [scorersTeamFilter, setScorersTeamFilter] = useState<string>('ALL');

  useEffect(() => {
    let active = true;
    loadPlayerPhotosIndex()
      .then((idx) => {
        if (active) setPhotosIndex(idx);
      })
      .catch(() => {
        // Non-fatal: medallions gracefully show jersey numbers if photo dataset fails
      });
    return () => {
      active = false;
    };
  }, []);

  const loadInitialOverview = useCallback(async (bypassCache = false) => {
    if (bypassCache) {
      setRefreshing(true);
    } else {
      setLoadingOverview(true);
    }
    setErrorMsg(null);

    try {
      const data = await fetchHubOverview(bypassCache);
      setOverview(data);
      setMatchdaysMap((prev) => ({
        ...prev,
        [data.activeMatchday.day]: data.activeMatchday,
      }));
      setCalendarDaysMap((prev) => ({
        ...prev,
        ...data.calendarMatchdays,
      }));

      if (!bypassCache) {
        setSelectedDay(data.activeProbFormDay);
        setSelectedCalendarDay(data.currentDay || data.activeProbFormDay);
      }

      if (bypassCache) {
        setSelectedDay((currDay) => {
          if (currDay !== data.activeProbFormDay) {
            void fetchHubMatchdayBundle(currDay, {
              bypassCache: true,
              activeProbFormDay: data.activeProbFormDay,
              probFormLastUpdateText: data.probFormLastUpdateText,
              knownFixtures: data.calendarMatchdays[currDay],
            })
              .then((bundle) => {
                setMatchdaysMap((prev) => ({ ...prev, [currDay]: bundle }));
              })
              .catch(() => null);
          }
          return currDay;
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossibile caricare i dati ufficiali della Serie A.'
      );
    } finally {
      setLoadingOverview(false);
      setRefreshing(false);
    }
  }, []);

  const loadSeasonStats = useCallback(async (bypassCache = false) => {
    setLoadingStats(true);
    setStatsError(null);
    try {
      const data = await fetchHubSeasonStats(bypassCache);
      setStatsData(data);
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : 'Statistiche stagionali non disponibili.'
      );
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadScorers = useCallback(async (bypassCache = false) => {
    setLoadingScorers(true);
    setScorersError(null);
    try {
      const data = await fetchHubScorers(bypassCache);
      setScorersData(data);
    } catch (err) {
      setScorersError(
        err instanceof Error ? err.message : 'Classifica marcatori non disponibile.'
      );
    } finally {
      setLoadingScorers(false);
    }
  }, []);

  const loadVoti = useCallback(async (day?: number | null, bypassCache = false) => {
    setLoadingVoti(true);
    try {
      const data = await fetchHubVoti(day ?? null, bypassCache);
      setVotiData(data);
      if (data.round !== null) {
        setSelectedVotiDay(data.round);
      }
      setSelectedVotiMatchId('ALL');
    } finally {
      setLoadingVoti(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialOverview(false);
  }, [loadInitialOverview]);

  useEffect(() => {
    if (activeTab === 'statistiche' && !statsData && !loadingStats) {
      void loadSeasonStats(false);
    }
    if (activeTab === 'marcatori' && !scorersData && !loadingScorers) {
      void loadScorers(false);
    }
    if (activeTab === 'voti' && !votiData && !loadingVoti) {
      void loadVoti(selectedVotiDay, false);
    }
  }, [
    activeTab,
    statsData,
    loadingStats,
    loadSeasonStats,
    scorersData,
    loadingScorers,
    loadScorers,
    votiData,
    loadingVoti,
    loadVoti,
    selectedVotiDay,
  ]);

  const handleSelectDay = useCallback(
    async (day: number) => {
      if (!overview) return;
      const clamped = Math.max(1, Math.min(overview.numberDays || 38, day));
      setSelectedDay(clamped);
      setLineupMatchFilter('ALL');

      const cachedBundle = matchdaysMap[clamped];
      if (cachedBundle) {
        return;
      }

      setLoadingDay(true);
      try {
        const bundle = await fetchHubMatchdayBundle(clamped, {
          activeProbFormDay: overview.activeProbFormDay,
          probFormLastUpdateText: overview.probFormLastUpdateText,
          knownFixtures: calendarDaysMap[clamped] ?? overview.calendarMatchdays[clamped],
        });
        setMatchdaysMap((prev) => ({ ...prev, [clamped]: bundle }));
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : `Dati della ${clamped}° giornata non disponibili.`
        );
      } finally {
        setLoadingDay(false);
      }
    },
    [overview, matchdaysMap, calendarDaysMap]
  );

  const handleSelectCalendarDay = useCallback(
    async (day: number) => {
      if (!overview) return;
      const clamped = Math.max(1, Math.min(overview.numberDays || 38, day));
      setSelectedCalendarDay(clamped);

      const existing = calendarDaysMap[clamped] ?? overview.calendarMatchdays[clamped];
      if (existing && existing.length > 0) {
        return;
      }

      setLoadingCalendarDay(true);
      try {
        const fixtures = await fetchHubCalendarDay(clamped);
        setCalendarDaysMap((prev) => ({ ...prev, [clamped]: fixtures }));
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : `Calendario della ${clamped}° giornata non disponibile.`
        );
      } finally {
        setLoadingCalendarDay(false);
      }
    },
    [overview, calendarDaysMap]
  );

  const currentBundle: HubMatchdayBundle | null = matchdaysMap[selectedDay] ?? null;

  const visibleLineupMatches: HubMatchFixture[] = useMemo(() => {
    if (!currentBundle) return [];
    const base = currentBundle.matches.filter(
      (m) => m.lineupAvailability === 'published' && m.lineup !== null
    );
    const list = base.length > 0 ? base : currentBundle.matches;
    if (lineupMatchFilter === 'ALL') return list;
    return list.filter((m) => m.matchId === lineupMatchFilter);
  }, [currentBundle, lineupMatchFilter]);

  useEffect(() => {
    setActiveCarouselIdx(0);
    if (lineupsCarouselRef.current) {
      lineupsCarouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [selectedDay, lineupMatchFilter]);

  const scrollLineupCarouselTo = useCallback(
    (targetIdx: number) => {
      const total = visibleLineupMatches.length;
      if (total === 0) return;
      const clamped = Math.max(0, Math.min(total - 1, targetIdx));
      setActiveCarouselIdx(clamped);
      const container = lineupsCarouselRef.current;
      if (!container) return;
      const slide = container.children.item(clamped) as HTMLElement | null;
      if (slide) {
        container.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' });
      }
    },
    [visibleLineupMatches.length]
  );

  const handleCarouselScroll = useCallback(() => {
    const container = lineupsCarouselRef.current;
    if (!container || container.clientWidth === 0) return;
    const width = container.clientWidth;
    const nextIdx = Math.round(container.scrollLeft / width);
    const clamped = Math.max(0, Math.min(visibleLineupMatches.length - 1, nextIdx));
    setActiveCarouselIdx((prev) => (prev !== clamped ? clamped : prev));
  }, [visibleLineupMatches.length]);

  const activeCalendarFixtures: HubMatchFixture[] = useMemo(() => {
    const fromState = calendarDaysMap[selectedCalendarDay];
    if (fromState && fromState.length > 0) return fromState;
    return overview?.calendarMatchdays[selectedCalendarDay] ?? [];
  }, [calendarDaysMap, overview, selectedCalendarDay]);

  const groupedCalendarDays = useMemo(() => {
    const groups: Array<{ dateKey: string; heading: string; matches: HubMatchFixture[] }> = [];
    const byKey = new Map<string, HubMatchFixture[]>();
    const headingByKey = new Map<string, string>();

    for (const fixture of activeCalendarFixtures) {
      const key = fixture.dateDay || fixture.dateIso.slice(0, 10) || 'tbd';
      if (!byKey.has(key)) {
        byKey.set(key, []);
        headingByKey.set(key, formatCalendarDayHeading(fixture.dateIso, fixture.dateDay));
      }
      byKey.get(key)?.push(fixture);
    }

    for (const [key, matches] of byKey.entries()) {
      groups.push({
        dateKey: key,
        heading: headingByKey.get(key) || 'Data da definire',
        matches,
      });
    }
    return groups;
  }, [activeCalendarFixtures]);

  // Flatten and group discipline items for the selected matchday
  const disciplineData = useMemo(() => {
    const counts: Record<DisciplineCategory, number> = {
      indisponibile: 0,
      in_dubbio: 0,
      squalificato: 0,
      diffidato: 0,
      altro: 0,
    };
    const grouped: GroupedDisciplineTeam[] = [];

    if (!currentBundle) {
      return { counts, grouped, totalCount: 0 };
    }

    for (const match of currentBundle.matches) {
      if (match.lineupAvailability !== 'published' || !match.lineup) continue;

      const dateLabel = formatFixtureDateShort(match.dateIso, match.timeLabel);
      const sides: Array<{ team: TeamLineupData; opponent: string }> = [
        { team: match.lineup.homeTeam, opponent: `vs ${match.awayTeam.name} (Casa)` },
        { team: match.lineup.awayTeam, opponent: `@ ${match.homeTeam.name} (Trasf.)` },
      ];

      for (const { team, opponent } of sides) {
        for (const item of team.discipline) {
          counts[item.category] += 1;
        }
        grouped.push({
          teamId: team.teamId,
          teamName: team.teamName,
          crestUrl: team.crestUrl,
          opponentName: opponent,
          matchDateLabel: dateLabel,
          entries: team.discipline,
        });
      }
    }

    grouped.sort((a, b) => a.teamName.localeCompare(b.teamName, 'it'));
    const totalCount = Object.values(counts).reduce((sum, n) => sum + n, 0);

    return { counts, grouped, totalCount };
  }, [currentBundle]);

  const filteredDisciplineGroups = useMemo(() => {
    const query = teamQuery.trim().toLowerCase();
    return disciplineData.grouped
      .filter((team) => {
        if (selectedTeamFilter !== 'ALL' && team.teamId !== selectedTeamFilter) {
          return false;
        }
        return true;
      })
      .map((team) => {
        const filteredEntries = team.entries.filter((entry) => {
          if (disciplineFilter !== 'tutti' && entry.category !== disciplineFilter) {
            return false;
          }
          if (query) {
            const hay = `${team.teamName} ${entry.playerName} ${entry.detail || ''}`.toLowerCase();
            return hay.includes(query);
          }
          return true;
        });
        return { ...team, entries: filteredEntries };
      })
      .filter((team) => team.entries.length > 0);
  }, [disciplineData.grouped, disciplineFilter, selectedTeamFilter, teamQuery]);

  const standingsRows: SerieAStandingsRow[] = useMemo(() => {
    if (!overview?.standings) return [];
    if (standingsScope === 'home') return overview.standings.home;
    if (standingsScope === 'away') return overview.standings.away;
    return overview.standings.general;
  }, [overview, standingsScope]);

  const deductionNotes = useMemo(() => {
    if (!overview?.standings.general) return [];
    return overview.standings.general
      .filter((row) => row.pointsDeduction !== null && row.pointsDeduction !== 0)
      .map((row) => ({
        teamName: row.teamName,
        deduction: row.pointsDeduction as number,
      }));
  }, [overview]);

  const teamCrestByNormalizedName = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of overview?.teams ?? []) {
      map.set(t.name.trim().toLowerCase(), t.crestUrl);
    }
    return map;
  }, [overview]);

  const statsTeamOptions = useMemo(() => {
    if (!statsData) return [];
    return Array.from(new Set(statsData.players.map((p) => p.teamName))).sort((a, b) =>
      a.localeCompare(b, 'it')
    );
  }, [statsData]);

  const filteredStatsRows = useMemo(() => {
    if (!statsData) return [];
    const q = statsQuery.trim().toLowerCase();
    const filtered = statsData.players.filter((p) => {
      if (statsTeamFilter !== 'ALL' && p.teamName !== statsTeamFilter) return false;
      if (statsRoleFilter !== 'ALL' && p.roleCode !== statsRoleFilter) return false;
      if (q) {
        const hay = `${p.fullName} ${p.cognome} ${p.teamName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const valA = a[statsSortKey] ?? -999;
      const valB = b[statsSortKey] ?? -999;
      if (valB !== valA) return valB - valA;
      return a.cognome.localeCompare(b.cognome, 'it');
    });

    return sorted;
  }, [statsData, statsQuery, statsTeamFilter, statsRoleFilter, statsSortKey]);

  const scorersTeamOptions = useMemo(() => {
    if (!scorersData) return [];
    return Array.from(new Set(scorersData.scorers.map((s) => s.teamName))).sort((a, b) =>
      a.localeCompare(b, 'it')
    );
  }, [scorersData]);

  const filteredScorersRows = useMemo(() => {
    if (!scorersData) return [];
    const q = scorersQuery.trim().toLowerCase();
    return scorersData.scorers.filter((s) => {
      if (scorersTeamFilter !== 'ALL' && s.teamName !== scorersTeamFilter) return false;
      if (q) {
        const hay = `${s.playerFullName} ${s.playerName} ${s.teamName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scorersData, scorersQuery, scorersTeamFilter]);

  const renderMatchdaySelectorBar = (showLineupFilter = false) => {
    if (!overview) return null;
    const totalDays = overview.numberDays || 38;
    const isAtActiveDay = selectedDay === overview.activeProbFormDay;
    const publishedMatches =
      currentBundle?.matches.filter((m) => m.lineupAvailability === 'published' && m.lineup) ?? [];

    return (
      <div className="space-y-3">
        <div className="border-t border-b border-slate-200 bg-slate-50/70 py-2.5 px-2 sm:px-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => void handleSelectDay(selectedDay - 1)}
              disabled={selectedDay <= 1 || loadingDay}
              aria-label="Giornata precedente"
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 sm:flex-initial min-w-0">
              <label htmlFor="hub-giornata-select" className="sr-only">
                Seleziona giornata di Serie A
              </label>
              <select
                id="hub-giornata-select"
                value={selectedDay}
                onChange={(e) => void handleSelectDay(Number(e.target.value))}
                disabled={loadingDay}
                className="w-full sm:w-auto min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-display text-sm font-bold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              >
                {Array.from({ length: totalDays }, (_, idx) => idx + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}° Giornata{d === overview.activeProbFormDay ? ' (Attuale)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handleSelectDay(selectedDay + 1)}
              disabled={selectedDay >= totalDays || loadingDay}
              aria-label="Giornata successiva"
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {showLineupFilter && publishedMatches.length > 1 && (
              <div className="w-full sm:w-auto min-w-0 sm:ml-2">
                <label htmlFor="hub-partita-filter" className="sr-only">
                  Filtra partita
                </label>
                <select
                  id="hub-partita-filter"
                  value={lineupMatchFilter}
                  onChange={(e) => setLineupMatchFilter(e.target.value)}
                  className="w-full sm:w-auto min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                >
                  <option value="ALL">Tutte le formazioni ({publishedMatches.length})</option>
                  {publishedMatches.map((m) => (
                    <option key={m.matchId} value={m.matchId}>
                      {m.homeTeam.name} - {m.awayTeam.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 text-xs">
            {currentBundle && (
              <span className="font-mono-tabular font-semibold text-slate-600">
                {currentBundle.publishedLineupsCount}/{currentBundle.totalMatches} formazioni
                pubblicate
              </span>
            )}
            {!isAtActiveDay && (
              <button
                type="button"
                onClick={() => void handleSelectDay(overview.activeProbFormDay)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white font-semibold hover:bg-[#153985] transition-colors cursor-pointer"
              >
                Vai al turno attuale ({overview.activeProbFormDay}°)
              </button>
            )}
          </div>
        </div>

        {currentBundle && !loadingDay && currentBundle.publishedLineupsCount === 0 && (
          <div className="border-t border-b border-amber-200 bg-amber-50/70 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-950">
                <p className="font-bold">
                  Formazioni e lista indisponibili non ancora pubblicate per la {selectedDay}° Giornata
                </p>
                <p className="mt-0.5 text-amber-900/90">
                  I dati tattici vengono mostrati esclusivamente per le giornate già pubblicate.
                </p>
              </div>
            </div>
            {!isAtActiveDay && (
              <button
                type="button"
                onClick={() => void handleSelectDay(overview.activeProbFormDay)}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-amber-900 text-white text-xs font-bold hover:bg-amber-800 transition-colors shrink-0 cursor-pointer"
              >
                Torna alla {overview.activeProbFormDay}° Giornata
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      id="hub-fantacalcio"
      aria-label="Hub Fantacalcio Serie A"
      className="py-4 sm:py-6 bg-white min-h-[70vh] w-full overflow-x-hidden"
    >
      <div className="w-full px-2 sm:px-4 space-y-4 sm:space-y-5">
        {/* Clean Full-Width Header */}
        <div className="border-b border-slate-200 pb-4 flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold tracking-wide text-[#C69214]">
              Area Tecnica Serie A
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-[#0B1F4D] text-balance">
              Hub Fantacalcio
            </h1>
            {overview && (
              <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-[#0B1F4D]">
                  Stagione {overview.seasonLabel}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  •
                </span>
                <span>Turno attivo: {overview.activeProbFormDay}° Giornata</span>
                {overview.probFormLastUpdateText && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      •
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-500">
                      {overview.probFormLastUpdateText}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void loadInitialOverview(true);
                if (activeTab === 'statistiche') void loadSeasonStats(true);
                if (activeTab === 'marcatori') void loadScorers(true);
                if (activeTab === 'voti') void loadVoti(selectedVotiDay, true);
              }}
              disabled={refreshing || loadingOverview}
              className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-[#0B1F4D] text-xs sm:text-sm font-semibold hover:bg-slate-100 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Aggiornamento...' : 'Aggiorna dati'}</span>
            </button>
          </div>
        </div>

        {/* Dedicated 7-Tab Navigation (flat, full-width, zero truncated labels on 320px+) */}
        <div
          role="tablist"
          aria-label="Sezioni Hub Fantacalcio"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1 border-t border-b border-slate-200 bg-slate-50/70 py-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'probabili'}
            onClick={() => setActiveTab('probabili')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'probabili'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0284C7] shrink-0" />
            <span>Probabili formazioni</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calendario'}
            onClick={() => setActiveTab('calendario')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'calendario'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0B1F4D] shrink-0" />
            <span>Calendario</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'indisponibili'}
            onClick={() => setActiveTab('indisponibili')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'indisponibili'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 shrink-0" />
            <span>Indisponibili</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'classifica'}
            onClick={() => setActiveTab('classifica')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'classifica'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C69214] shrink-0" />
            <span>Classifica Serie A</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'voti'}
            onClick={() => setActiveTab('voti')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'voti'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0" />
            <span>Voti e fantavoti</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'statistiche'}
            onClick={() => setActiveTab('statistiche')}
            className={`min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'statistiche'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0284C7] shrink-0" />
            <span>Statistiche stagionali</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'marcatori'}
            onClick={() => setActiveTab('marcatori')}
            className={`col-span-2 sm:col-span-2 lg:col-span-1 min-h-[42px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold leading-tight inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
              activeTab === 'marcatori'
                ? 'bg-white text-[#0B1F4D] shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-[#0B1F4D]'
            }`}
          >
            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C69214] shrink-0" />
            <span>Marcatori</span>
          </button>
        </div>

        {/* Error notice */}
        {errorMsg && (
          <div className="border-t border-b border-rose-200 bg-rose-50 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadInitialOverview(true)}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 cursor-pointer shrink-0"
            >
              Riprova
            </button>
          </div>
        )}

        {/* Initial loading skeleton */}
        {loadingOverview && !overview && (
          <div className="space-y-4 py-4">
            <div className="h-16 bg-slate-100 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="h-96 bg-slate-100 animate-pulse" />
              <div className="h-96 bg-slate-100 animate-pulse" />
            </div>
          </div>
        )}

        {/* TAB 1: PROBABILI FORMAZIONI (Solo formazioni in carosello orizzontale verso destra) */}
        {overview && activeTab === 'probabili' && (
          <div role="tabpanel" className="space-y-4">
            {renderMatchdaySelectorBar(true)}

            {loadingDay ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-80 bg-slate-100 animate-pulse" />
                <div className="h-80 bg-slate-100 animate-pulse" />
              </div>
            ) : currentBundle && currentBundle.publishedLineupsCount > 0 ? (
              <div className="space-y-3">
                {visibleLineupMatches.length > 1 && (
                  <div className="border-t border-b border-slate-200 bg-slate-50/70 py-2 px-2 sm:px-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => scrollLineupCarouselTo(activeCarouselIdx - 1)}
                        disabled={activeCarouselIdx <= 0}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0B1F4D] text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Prec</span>
                      </button>

                      <span className="font-mono-tabular text-xs font-bold text-[#0B1F4D] text-center">
                        Partita {activeCarouselIdx + 1} di {visibleLineupMatches.length}
                      </span>

                      <button
                        type="button"
                        onClick={() => scrollLineupCarouselTo(activeCarouselIdx + 1)}
                        disabled={activeCarouselIdx >= visibleLineupMatches.length - 1}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0B1F4D] text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        <span>Succ</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {visibleLineupMatches.map((m, idx) => {
                        const isSelected = idx === activeCarouselIdx;
                        return (
                          <button
                            key={`pill-${m.matchId}`}
                            type="button"
                            onClick={() => scrollLineupCarouselTo(idx)}
                            className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <span className="font-mono-tabular">
                              {m.homeTeam.shortName || m.homeTeam.teamCode}
                            </span>
                            <span className="opacity-60">-</span>
                            <span className="font-mono-tabular">
                              {m.awayTeam.shortName || m.awayTeam.teamCode}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div
                  ref={lineupsCarouselRef}
                  onScroll={handleCarouselScroll}
                  aria-label="Carosello orizzontale probabili formazioni"
                  className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth gap-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {visibleLineupMatches.map((match) => (
                    <div
                      key={match.matchId}
                      className="w-full shrink-0 snap-start min-w-0"
                    >
                      <MatchLineupCard match={match} photosIndex={photosIndex} />
                    </div>
                  ))}
                </div>
              </div>
            ) : currentBundle && currentBundle.matches.length === 0 ? (
              <div className="border-t border-b border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nessuna formazione disponibile per la giornata selezionata.
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 2: CALENDARIO E RISULTATI (Solo calendario, risultati e marcatori) */}
        {overview && activeTab === 'calendario' && (
          <div role="tabpanel" className="space-y-4">
            {/* Dedicated Matchday Bar for Calendar & Results */}
            <div className="border-t border-b border-slate-200 bg-slate-50/70 py-2.5 px-2 sm:px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => void handleSelectCalendarDay(selectedCalendarDay - 1)}
                  disabled={selectedCalendarDay <= 1 || loadingCalendarDay}
                  aria-label="Giornata precedente"
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex-1 sm:flex-initial min-w-0">
                  <label htmlFor="hub-calendario-giornata-select" className="sr-only">
                    Seleziona giornata calendario Serie A
                  </label>
                  <select
                    id="hub-calendario-giornata-select"
                    value={selectedCalendarDay}
                    onChange={(e) => void handleSelectCalendarDay(Number(e.target.value))}
                    disabled={loadingCalendarDay}
                    className="w-full sm:w-auto min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-display text-sm font-bold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  >
                    {Array.from({ length: overview.numberDays || 38 }, (_, idx) => idx + 1).map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}° Giornata{d === overview.currentDay ? ' (Turno attuale)' : ''}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSelectCalendarDay(selectedCalendarDay + 1)}
                  disabled={
                    selectedCalendarDay >= (overview.numberDays || 38) || loadingCalendarDay
                  }
                  aria-label="Giornata successiva"
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 text-xs">
                <span className="font-mono-tabular font-semibold text-slate-600">
                  {activeCalendarFixtures.filter((m) => m.status === 'FULL').length}/
                  {activeCalendarFixtures.length} concluse
                </span>
                {selectedCalendarDay !== overview.currentDay && (
                  <button
                    type="button"
                    onClick={() => void handleSelectCalendarDay(overview.currentDay)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B1F4D] text-white font-semibold hover:bg-[#153985] transition-colors cursor-pointer"
                  >
                    Turno attuale ({overview.currentDay}°)
                  </button>
                )}
              </div>
            </div>

            {loadingCalendarDay ? (
              <div className="space-y-3">
                <div className="h-24 bg-slate-100 animate-pulse" />
                <div className="h-24 bg-slate-100 animate-pulse" />
                <div className="h-24 bg-slate-100 animate-pulse" />
              </div>
            ) : groupedCalendarDays.length > 0 ? (
              <div className="space-y-4">
                {groupedCalendarDays.map((group) => (
                  <div
                    key={group.dateKey}
                    className="border-t border-b border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="px-2.5 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0B1F4D] flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#0284C7] shrink-0" />
                        <span>{group.heading}</span>
                      </h2>
                      <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                        {group.matches.length}{' '}
                        {group.matches.length === 1 ? 'partita' : 'partite'}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.matches.map((match) => {
                        const isLive = match.status === 'LIVE';
                        const isFull = match.status === 'FULL';
                        const showScore =
                          match.status !== 'PREMATCH' &&
                          match.homeTeam.score !== null &&
                          match.awayTeam.score !== null;
                        const hasGoals =
                          showScore &&
                          (match.homeTeam.goals.length > 0 || match.awayTeam.goals.length > 0);

                        return (
                          <div
                            key={match.matchId}
                            className="px-3.5 sm:px-5 py-3.5 space-y-2.5 hover:bg-slate-50/60 transition-colors"
                          >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                              {/* Time & Status */}
                              <div className="flex items-center justify-between md:justify-start md:w-40 gap-2 text-xs shrink-0">
                                <span className="font-mono-tabular font-bold text-[#0B1F4D]">
                                  {match.timeLabel || '--:--'}
                                </span>
                                <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                                  •
                                </span>
                                <span
                                  className={`font-semibold ${
                                    isLive
                                      ? 'text-rose-700'
                                      : isFull
                                        ? 'text-emerald-700'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  {formatMatchStatusLabel(match.status)}
                                </span>
                              </div>

                              {/* Teams & Scoreboard */}
                              <div className="flex-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4 min-w-0">
                                <div className="flex items-center justify-end gap-2 min-w-0">
                                  <span className="font-display text-sm sm:text-base font-bold text-[#0B1F4D] truncate text-right">
                                    {match.homeTeam.name}
                                  </span>
                                  <TeamCrest
                                    crestUrl={match.homeTeam.crestUrl}
                                    teamName={match.homeTeam.name}
                                    shortName={match.homeTeam.shortName}
                                    size="sm"
                                  />
                                </div>

                                <div className="px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-mono-tabular text-sm sm:text-base font-black text-[#0B1F4D] min-w-[64px] text-center">
                                  {showScore
                                    ? `${match.homeTeam.score} - ${match.awayTeam.score}`
                                    : 'vs'}
                                </div>

                                <div className="flex items-center justify-start gap-2 min-w-0">
                                  <TeamCrest
                                    crestUrl={match.awayTeam.crestUrl}
                                    teamName={match.awayTeam.name}
                                    shortName={match.awayTeam.shortName}
                                    size="sm"
                                  />
                                  <span className="font-display text-sm sm:text-base font-bold text-[#0B1F4D] truncate">
                                    {match.awayTeam.name}
                                  </span>
                                </div>
                              </div>

                              {/* Stadium & City */}
                              <div className="flex items-center justify-start md:justify-end md:w-52 shrink-0 text-[11px] text-slate-500 min-w-0">
                                {match.venue && (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                                    <span className="truncate">
                                      {match.venue}
                                      {match.city ? `, ${match.city}` : ''}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Goalscorers for Played / Live Matches */}
                            {hasGoals && (
                              <div className="md:pl-40 md:pr-52">
                                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2.5 sm:gap-4 pt-2 border-t border-slate-100 text-[11px] sm:text-xs text-slate-600">
                                  <div className="text-right space-y-0.5 min-w-0">
                                    {match.homeTeam.goals.map((g, idx) => (
                                      <p key={`hg-${match.matchId}-${idx}`} className="truncate">
                                        <span className="font-medium text-[#0B1F4D]">
                                          {g.formatName || g.playerName}
                                        </span>
                                        {g.goalType === 'Penalty' && (
                                          <span className="text-slate-500"> (rig.)</span>
                                        )}
                                        {g.goalType === 'Own' && (
                                          <span className="text-rose-600"> (aut.)</span>
                                        )}
                                        {g.minute && (
                                          <span className="font-mono-tabular font-semibold text-slate-500 ml-1">
                                            {g.minute}&apos;
                                          </span>
                                        )}
                                      </p>
                                    ))}
                                  </div>

                                  <div className="min-w-[64px] text-center text-[10px] font-semibold text-slate-400">
                                    Marcatori
                                  </div>

                                  <div className="text-left space-y-0.5 min-w-0">
                                    {match.awayTeam.goals.map((g, idx) => (
                                      <p key={`ag-${match.matchId}-${idx}`} className="truncate">
                                        {g.minute && (
                                          <span className="font-mono-tabular font-semibold text-slate-500 mr-1">
                                            {g.minute}&apos;
                                          </span>
                                        )}
                                        <span className="font-medium text-[#0B1F4D]">
                                          {g.formatName || g.playerName}
                                        </span>
                                        {g.goalType === 'Penalty' && (
                                          <span className="text-slate-500"> (rig.)</span>
                                        )}
                                        {g.goalType === 'Own' && (
                                          <span className="text-rose-600"> (aut.)</span>
                                        )}
                                      </p>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border-t border-b border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nessun incontro disponibile in calendario per la {selectedCalendarDay}° giornata.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: INDISPONIBILI E SITUAZIONE DISCIPLINARE */}
        {overview && activeTab === 'indisponibili' && (
          <div role="tabpanel" className="space-y-4">
            {renderMatchdaySelectorBar()}

            {/* Filters & Category Counts */}
            <div className="border-t border-b border-slate-200 bg-white py-3 px-1 sm:px-2 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-7 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={teamQuery}
                    onChange={(e) => setTeamQuery(e.target.value)}
                    placeholder="Cerca calciatore, squadra o rientro..."
                    className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
                <div className="md:col-span-5">
                  <select
                    value={selectedTeamFilter}
                    onChange={(e) => setSelectedTeamFilter(e.target.value)}
                    aria-label="Filtra per squadra"
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  >
                    <option value="ALL">Tutte le squadre ({disciplineData.grouped.length})</option>
                    {disciplineData.grouped.map((g) => (
                      <option key={g.teamId} value={g.teamId}>
                        {g.teamName} ({g.entries.length})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDisciplineFilter('tutti')}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    disciplineFilter === 'tutti'
                      ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Tutti ({disciplineData.totalCount})
                </button>
                {(Object.keys(DISCIPLINE_META) as DisciplineCategory[]).map((cat) => {
                  const meta = DISCIPLINE_META[cat];
                  const Icon = meta.icon;
                  const count = disciplineData.counts[cat];
                  const isActive = disciplineFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDisciplineFilter(cat)}
                      className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {meta.label} ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {loadingDay ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="h-44 bg-slate-100 animate-pulse" />
                <div className="h-44 bg-slate-100 animate-pulse" />
              </div>
            ) : filteredDisciplineGroups.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDisciplineGroups.map((group) => (
                  <div
                    key={group.teamId}
                    className="border-t border-b border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="px-2.5 sm:px-3 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <TeamCrest
                          crestUrl={group.crestUrl}
                          teamName={group.teamName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B1F4D] truncate">
                            {group.teamName}
                          </h3>
                          <p className="text-[11px] text-slate-500 truncate">
                            {group.opponentName} • {group.matchDateLabel}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-slate-500 shrink-0">
                        {group.entries.length}
                      </span>
                    </div>

                    <ul className="divide-y divide-slate-100">
                      {group.entries.map((entry, idx) => {
                        const meta = DISCIPLINE_META[entry.category];
                        const Icon = meta.icon;
                        const photoUrl = resolvePlayerPhotoUrl(photosIndex, {
                          teamName: group.teamName,
                          playerName: entry.playerName,
                        });
                        return (
                          <li
                            key={`${group.teamId}-${entry.playerName}-${entry.category}-${idx}`}
                            className="px-2.5 sm:px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs sm:text-sm"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <PlayerPortraitThumb
                                photoUrl={photoUrl}
                                playerName={entry.playerName}
                                size="md"
                              />
                              <div className="min-w-0">
                                <p className="font-bold text-[#0B1F4D] truncate">
                                  {entry.playerName}
                                </p>
                                {entry.detail && (
                                  <p className="text-[11px] text-slate-600 truncate">
                                    {entry.detail}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 ${meta.textClass}`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{meta.shortLabel}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ) : currentBundle && currentBundle.publishedLineupsCount > 0 ? (
              <div className="border-t border-b border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nessun calciatore trovato con i filtri selezionati nella {selectedDay}° Giornata.
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 4: CLASSIFICA UFFICIALE SERIE A */}
        {overview && activeTab === 'classifica' && (
          <div role="tabpanel" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0B1F4D]">
                  Classifica Serie A {overview.seasonLabel}
                </h2>
                <p className="text-xs text-slate-500">
                  Aggiornata alla {overview.standings.competitionDay}° Giornata
                  {overview.standings.lastUpdateIso && (
                    <>
                      {' '}
                      •{' '}
                      <span className="font-mono-tabular">
                        {new Intl.DateTimeFormat('it-IT', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Europe/Rome',
                        }).format(new Date(overview.standings.lastUpdateIso))}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start">
                {(
                  [
                    { id: 'general', label: 'Generale' },
                    { id: 'home', label: 'Casa' },
                    { id: 'away', label: 'Trasferta' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStandingsScope(item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      standingsScope === item.id
                        ? 'bg-white text-[#0B1F4D] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1F4D]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-b border-slate-200 bg-white overflow-hidden">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pl-1.5 sm:pl-3 pr-1 w-8 sm:w-11 text-center">#</th>
                    <th className="py-2.5 px-1 sm:px-2.5">Squadra</th>
                    <th className="py-2.5 px-1 sm:px-2 text-center">PG</th>
                    <th className="py-2.5 px-1 sm:px-2 text-center">V</th>
                    <th className="py-2.5 px-1 sm:px-2 text-center">N</th>
                    <th className="py-2.5 px-1 sm:px-2 text-center">P</th>
                    <th className="hidden md:table-cell py-2.5 px-2 text-center">GF</th>
                    <th className="hidden md:table-cell py-2.5 px-2 text-center">GS</th>
                    <th className="py-2.5 px-1 sm:px-2 text-center">DR</th>
                    <th className="py-2.5 pl-1 pr-2 sm:px-3 text-center text-[#0B1F4D]">PT</th>
                    <th className="hidden lg:table-cell py-2.5 px-3 text-right">Forma</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {standingsRows.map((row) => {
                    const qual =
                      standingsScope === 'general' && row.qualification
                        ? QUALIFICATION_META[row.qualification]
                        : null;

                    return (
                      <tr
                        key={`${standingsScope}-${row.teamId}`}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 pl-1.5 sm:pl-3 pr-1 font-mono-tabular font-bold text-slate-600">
                          <div className="inline-flex items-center gap-1">
                            <span
                              aria-hidden="true"
                              className={`w-1 h-4 rounded-full ${qual ? qual.barClass : 'bg-transparent'}`}
                            />
                            <span className="w-5 text-center">{row.position}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-1 sm:px-2.5 min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                            <TeamCrest
                              crestUrl={row.crestUrl}
                              teamName={row.teamName}
                              size="sm"
                            />
                            <span className="font-bold text-[#0B1F4D] truncate">
                              {row.teamName}
                            </span>
                            {row.pointsDeduction !== null && row.pointsDeduction !== 0 && (
                              <span className="font-mono-tabular text-[10px] font-bold text-rose-700 shrink-0">
                                ({row.pointsDeduction})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-1 sm:px-2 text-center font-mono-tabular text-slate-600">
                          {row.played}
                        </td>
                        <td className="py-2.5 px-1 sm:px-2 text-center font-mono-tabular text-slate-700">
                          {row.won}
                        </td>
                        <td className="py-2.5 px-1 sm:px-2 text-center font-mono-tabular text-slate-600">
                          {row.drawn}
                        </td>
                        <td className="py-2.5 px-1 sm:px-2 text-center font-mono-tabular text-slate-600">
                          {row.lost}
                        </td>
                        <td className="hidden md:table-cell py-2.5 px-2 text-center font-mono-tabular text-slate-600">
                          {row.goalsMade}
                        </td>
                        <td className="hidden md:table-cell py-2.5 px-2 text-center font-mono-tabular text-slate-600">
                          {row.goalsConceded}
                        </td>
                        <td className="py-2.5 px-1 sm:px-2 text-center font-mono-tabular text-slate-700">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-2.5 pl-1 pr-2 sm:px-3 text-center font-mono-tabular font-black text-[#0B1F4D]">
                          {row.points}
                        </td>
                        <td className="hidden lg:table-cell py-2.5 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {row.form.slice(-5).map((f, idx) => (
                              <span
                                key={`${row.teamId}-f-${idx}`}
                                title={`${f.homeTeamName} ${f.homeScore}-${f.awayScore} ${f.awayTeamName}`}
                                className={`w-5 h-5 rounded text-[10px] font-mono-tabular font-bold inline-flex items-center justify-center ${
                                  f.result === 'W'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : f.result === 'D'
                                      ? 'bg-slate-200 text-slate-700'
                                      : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {f.result}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {standingsScope === 'general' && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1">
                {(Object.keys(QUALIFICATION_META) as QualificationType[]).map((qKey) => {
                  const q = QUALIFICATION_META[qKey];
                  return (
                    <span key={qKey} className="inline-flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-xs ${q.dotClass}`} aria-hidden="true" />
                      <span>{q.label}</span>
                    </span>
                  );
                })}
                {deductionNotes.map((d) => (
                  <span key={d.teamName} className="text-rose-700 font-medium">
                    * {d.teamName}: {d.deduction} punti di penalizzazione
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: VOTI E FANTAVOTI */}
        {overview && activeTab === 'voti' && (() => {
          const activeVotiRound = votiData?.round ?? selectedVotiDay ?? overview.currentDay;
          const roundChoices =
            votiData && votiData.availableRounds.length > 0
              ? votiData.availableRounds
              : Array.from({ length: overview.numberDays || 38 }, (_, i) => i + 1);
          const votiMatches = votiData?.matches ?? [];
          const normalizedQuery = votiSearchQuery.trim().toLowerCase();

          const filterVotiPlayers = (players: VotiPlayerRow[]) => {
            if (!normalizedQuery) return players;
            return players.filter((p) => p.playerName.toLowerCase().includes(normalizedQuery));
          };

          const filteredVotiMatches = votiMatches.filter((m) => {
            if (selectedVotiMatchId !== 'ALL' && m.matchId !== selectedVotiMatchId) return false;
            if (!normalizedQuery) return true;
            const hay = `${m.homeTeamName} ${m.awayTeamName}`.toLowerCase();
            if (hay.includes(normalizedQuery)) return true;
            return (
              filterVotiPlayers(m.homePlayers).length > 0 ||
              filterVotiPlayers(m.awayPlayers).length > 0
            );
          });

          const renderVotiTeamBlock = (
            teamName: string,
            players: VotiPlayerRow[],
            sideLabel: 'Casa' | 'Trasferta'
          ) => {
            const visiblePlayers = filterVotiPlayers(players);
            if (visiblePlayers.length === 0) return null;
            const crestUrl = teamCrestByNormalizedName.get(teamName.trim().toLowerCase()) || '';
            return (
              <div className="min-w-0">
                <div className="px-2.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <TeamCrest crestUrl={crestUrl} teamName={teamName} size="xs" />
                    <span className="font-display text-xs sm:text-sm font-extrabold text-[#0B1F4D] truncate">
                      {teamName}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                    {sideLabel}
                  </span>
                </div>

                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/60 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2 pl-2.5 pr-1">Calciatore &amp; Bonus/Malus</th>
                      <th className="py-2 px-1 w-14 text-center" title="Voto base della prestazione">
                        Voto
                      </th>
                      <th className="py-2 pl-1 pr-2.5 w-16 text-center text-[#0284C7]" title="Voto comprensivo di bonus e malus">
                        Fantavoto
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {visiblePlayers.map((p, idx) => {
                      const photoUrl = resolvePlayerPhotoUrl(photosIndex, {
                        teamName,
                        playerName: p.playerName,
                      });
                      return (
                        <tr key={`${teamName}-${p.playerName}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="py-2 pl-2.5 pr-1 min-w-0 align-top">
                            <div className="flex items-start gap-2 min-w-0">
                              <PlayerPortraitThumb
                                photoUrl={photoUrl}
                                playerName={p.playerName}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {p.roleCode && (
                                    <span className="font-mono-tabular text-[10px] font-bold text-slate-500 shrink-0">
                                      {p.roleCode}
                                    </span>
                                  )}
                                  <span className="font-bold text-[#0B1F4D] truncate">
                                    {p.playerName}
                                  </span>
                                  {p.subStatus === 'in' && (
                                    <span className="text-[10px] font-semibold text-emerald-700 shrink-0">
                                      Entr.
                                    </span>
                                  )}
                                  {p.subStatus === 'out' && (
                                    <span className="text-[10px] font-semibold text-amber-700 shrink-0">
                                      Usc.
                                    </span>
                                  )}
                                </div>
                                {p.bonusMalus.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {p.bonusMalus.map((bm, bmIdx) => (
                                      <span
                                        key={`${bm.key}-${bmIdx}`}
                                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                          bm.kind === 'bonus'
                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                                        }`}
                                      >
                                        {bm.label}
                                        {bm.count > 1 ? ` ×${bm.count}` : ''}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-1 text-center font-mono-tabular font-bold text-[#0B1F4D] align-middle whitespace-nowrap">
                            {p.voto ?? '—'}
                          </td>
                          <td className="py-2 pl-1 pr-2.5 text-center font-mono-tabular font-black text-[#0284C7] align-middle whitespace-nowrap">
                            {p.fantavoto ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          };

          return (
            <div role="tabpanel" className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0B1F4D]">
                      {votiData?.hasPagelleText
                        ? 'Voti, fantavoti e pagelle Serie A'
                        : 'Voti e fantavoti Serie A'}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {activeVotiRound ? `${activeVotiRound}° Giornata` : 'Turno corrente'}
                      {votiData?.seasonLabel ? ` • Stagione ${votiData.seasonLabel}` : ''}
                      {votiData?.lastUpdateText ? ` • ${votiData.lastUpdateText}` : ''}
                    </p>
                  </div>
                </div>

                {/* Clear Voto vs Fantavoto distinction */}
                <div className="border-t border-b border-slate-200 bg-slate-50/70 py-2 px-2.5 text-[11px] sm:text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-5">
                  <span>
                    <strong className="text-[#0B1F4D]">Voto:</strong> valutazione tecnica della
                    prestazione in campo (<span className="font-mono-tabular">S.V.</span> = senza
                    voto).
                  </span>
                  <span>
                    <strong className="text-[#0284C7]">Fantavoto:</strong> voto comprensivo di
                    bonus e malus (gol, assist, rigori, cartellini).
                  </span>
                </div>
              </div>

              {/* Matchday + Match + Search controls */}
              <div className="border-t border-b border-slate-200 bg-white py-2.5 px-1 sm:px-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <div className="lg:col-span-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void loadVoti(Math.max(1, activeVotiRound - 1), false)}
                    disabled={loadingVoti || activeVotiRound <= 1}
                    aria-label="Giornata voti precedente"
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <select
                    value={activeVotiRound}
                    onChange={(e) => void loadVoti(Number(e.target.value), false)}
                    disabled={loadingVoti}
                    aria-label="Seleziona giornata voti"
                    className="flex-1 min-w-0 min-h-[42px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-display text-sm font-bold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  >
                    {roundChoices.map((d) => (
                      <option key={d} value={d}>
                        {d}° Giornata
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadVoti(Math.min(38, activeVotiRound + 1), false)}
                    disabled={loadingVoti || activeVotiRound >= 38}
                    aria-label="Giornata voti successiva"
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F4D] hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <div className="lg:col-span-4">
                  <select
                    value={selectedVotiMatchId}
                    onChange={(e) => setSelectedVotiMatchId(e.target.value)}
                    aria-label="Filtra per partita voti"
                    className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  >
                    <option value="ALL">Tutte le partite ({votiMatches.length})</option>
                    {votiMatches.map((m) => (
                      <option key={m.matchId} value={m.matchId}>
                        {m.matchTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-5 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={votiSearchQuery}
                    onChange={(e) => setVotiSearchQuery(e.target.value)}
                    placeholder="Cerca calciatore o squadra..."
                    className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              {loadingVoti ? (
                <div className="space-y-3">
                  <div className="h-28 bg-slate-100 animate-pulse" />
                  <div className="h-28 bg-slate-100 animate-pulse" />
                </div>
              ) : votiData && votiMatches.length > 0 && filteredVotiMatches.length > 0 ? (
                <div className="space-y-4">
                  {filteredVotiMatches.map((m) => {
                    const hasVotes =
                      m.status === 'available' &&
                      (m.homePlayers.length > 0 || m.awayPlayers.length > 0);
                    return (
                      <article
                        key={m.matchId}
                        className="border-t border-b border-slate-200 bg-white overflow-hidden"
                      >
                        <div className="px-2.5 sm:px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <h3 className="font-display text-sm sm:text-base font-black text-[#0B1F4D] truncate">
                              {m.homeTeamName}
                              {m.homeScore !== null && m.awayScore !== null
                                ? ` ${m.homeScore} - ${m.awayScore} `
                                : ' - '}
                              {m.awayTeamName}
                            </h3>
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                            <span>{activeVotiRound}° Giornata</span>
                            {m.dateLabel && <span>• {m.dateLabel}</span>}
                            {m.venue && <span className="hidden sm:inline">• {m.venue}</span>}
                          </div>
                        </div>

                        {hasVotes ? (
                          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                            {renderVotiTeamBlock(m.homeTeamName, m.homePlayers, 'Casa')}
                            {renderVotiTeamBlock(m.awayTeamName, m.awayPlayers, 'Trasferta')}
                          </div>
                        ) : (
                          <div className="p-4 text-center text-xs sm:text-sm text-slate-500">
                            Voti e fantavoti non ancora disponibili per questa partita.
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="border-t border-b border-amber-200 bg-amber-50/70 p-4 sm:p-5 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs sm:text-sm text-amber-950">
                    <p className="font-bold">
                      Voti e fantavoti non disponibili per la visualizzazione corrente
                    </p>
                    <p className="text-amber-900/90 leading-relaxed">
                      {votiData?.reasonMessage ||
                        'I voti e fantavoti della giornata non sono al momento leggibili: nessun valore viene simulato o inventato.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB 6: STATISTICHE STAGIONALI 2026/27 */}
        {overview && activeTab === 'statistiche' && (
          <div role="tabpanel" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0B1F4D]">
                  Statistiche stagionali {statsData?.seasonLabel || overview.seasonLabel}
                </h2>
                {statsData && (
                  <p className="text-xs text-slate-500">
                    {statsData.round ? `Aggiornate alla ${statsData.round}° Giornata • ` : ''}
                    {filteredStatsRows.length} di {statsData.totalPlayers} calciatori
                  </p>
                )}
              </div>
            </div>

            {statsError && (
              <div className="border-t border-b border-rose-200 bg-rose-50 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-rose-900">{statsError}</p>
                <button
                  type="button"
                  onClick={() => void loadSeasonStats(true)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 cursor-pointer shrink-0"
                >
                  Riprova
                </button>
              </div>
            )}

            {/* Filters */}
            <div className="border-t border-b border-slate-200 bg-white py-2.5 px-1 sm:px-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="lg:col-span-4 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={statsQuery}
                  onChange={(e) => {
                    setStatsQuery(e.target.value);
                    setStatsVisibleLimit(50);
                  }}
                  placeholder="Cerca calciatore o squadra..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <div className="lg:col-span-3">
                <select
                  value={statsTeamFilter}
                  onChange={(e) => {
                    setStatsTeamFilter(e.target.value);
                    setStatsVisibleLimit(50);
                  }}
                  aria-label="Filtra statistiche per squadra"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                >
                  <option value="ALL">Tutte le squadre ({statsTeamOptions.length})</option>
                  {statsTeamOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <select
                  value={statsRoleFilter}
                  onChange={(e) => {
                    setStatsRoleFilter(e.target.value as 'ALL' | PlayerRoleCode);
                    setStatsVisibleLimit(50);
                  }}
                  aria-label="Filtra statistiche per ruolo"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                >
                  <option value="ALL">Tutti i ruoli</option>
                  <option value="P">Portieri (P)</option>
                  <option value="D">Difensori (D)</option>
                  <option value="C">Centrocampisti (C)</option>
                  <option value="A">Attaccanti (A)</option>
                </select>
              </div>

              <div className="lg:col-span-3">
                <select
                  value={statsSortKey}
                  onChange={(e) => setStatsSortKey(e.target.value as StatsSortKey)}
                  aria-label="Ordina statistiche"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                >
                  <option value="magicPunti">Ordina: Magic Punti</option>
                  <option value="mediaMagicVoto">Ordina: Media Magic Voto</option>
                  <option value="mediaVoto">Ordina: Media Voto</option>
                  <option value="gol">Ordina: Gol</option>
                  <option value="assist">Ordina: Assist</option>
                  <option value="presenze">Ordina: Presenze</option>
                  <option value="ammonizioni">Ordina: Ammonizioni</option>
                  <option value="espulsioni">Ordina: Espulsioni</option>
                </select>
              </div>
            </div>

            {loadingStats && !statsData ? (
              <div className="space-y-2.5">
                <div className="h-14 bg-slate-100 animate-pulse" />
                <div className="h-14 bg-slate-100 animate-pulse" />
                <div className="h-14 bg-slate-100 animate-pulse" />
              </div>
            ) : filteredStatsRows.length > 0 ? (
              <>
                <div className="border-t border-b border-slate-200 bg-white overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pl-2.5 pr-2">Calciatore</th>
                          <th className="py-2.5 px-2">Squadra</th>
                          <th className="py-2.5 px-1.5 text-center" title="Presenze">
                            Pres.
                          </th>
                          <th className="py-2.5 px-1.5 text-center" title="Gol">
                            Gol
                          </th>
                          <th className="py-2.5 px-1.5 text-center" title="Assist">
                            Ass.
                          </th>
                          <th className="py-2.5 px-1.5 text-center" title="Ammonizioni">
                            Amm.
                          </th>
                          <th className="py-2.5 px-1.5 text-center" title="Espulsioni">
                            Esp.
                          </th>
                          <th className="py-2.5 px-2 text-center" title="Media Voto">
                            MV
                          </th>
                          <th className="py-2.5 px-2 text-center" title="Media Magic Voto">
                            MMV
                          </th>
                          <th
                            className="py-2.5 pl-2 pr-2.5 text-center text-[#0B1F4D]"
                            title="Magic Punti"
                          >
                            MP
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                        {filteredStatsRows.slice(0, statsVisibleLimit).map((row) => {
                          const photoUrl = resolvePlayerPhotoUrl(photosIndex, {
                            teamName: row.teamName,
                            playerName: row.cognome,
                            shirtNumber: row.shirtNumber,
                          });
                          const crestUrl =
                            teamCrestByNormalizedName.get(row.teamName.toLowerCase()) || '';

                          return (
                            <tr
                              key={row.playerId}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-2.5 pl-2.5 pr-2 min-w-[180px]">
                                <div className="flex items-center gap-2 min-w-0">
                                  <PlayerPortraitThumb
                                    photoUrl={photoUrl}
                                    playerName={row.fullName}
                                    shirtNumber={row.shirtNumber}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#0B1F4D] truncate">
                                      {row.fullName}
                                    </p>
                                    <p className="text-[11px] text-slate-500 font-semibold">
                                      {row.roleCode} • {row.roleLabel}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <TeamCrest
                                    crestUrl={crestUrl}
                                    teamName={row.teamName}
                                    size="xs"
                                  />
                                  <span className="font-medium text-slate-700">
                                    {row.teamName}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-mono-tabular text-slate-700">
                                {row.presenze}
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-mono-tabular font-bold text-[#0B1F4D]">
                                {row.gol}
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-mono-tabular text-slate-700">
                                {row.assist}
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-mono-tabular text-amber-700">
                                {row.ammonizioni}
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-mono-tabular text-rose-700">
                                {row.espulsioni}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono-tabular text-slate-700">
                                {row.mediaVoto !== null ? row.mediaVoto.toFixed(2) : '—'}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono-tabular font-semibold text-[#0284C7]">
                                {row.mediaMagicVoto !== null
                                  ? row.mediaMagicVoto.toFixed(2)
                                  : '—'}
                              </td>
                              <td className="py-2.5 pl-2 pr-2.5 text-center font-mono-tabular font-black text-[#0B1F4D]">
                                {row.magicPunti !== null ? row.magicPunti : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {filteredStatsRows.length > statsVisibleLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setStatsVisibleLimit((prev) => prev + 50)}
                      className="min-h-[42px] px-5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm font-bold text-[#0B1F4D] hover:bg-slate-100 cursor-pointer"
                    >
                      Mostra altri calciatori (
                      {Math.min(50, filteredStatsRows.length - statsVisibleLimit)} di{' '}
                      {filteredStatsRows.length - statsVisibleLimit} rimanenti)
                    </button>
                  </div>
                )}
              </>
            ) : statsData ? (
              <div className="border-t border-b border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nessun calciatore trovato con i filtri selezionati.
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 7: MARCATORI SERIE A (Full mobile Gol visibility down to 320px without clipping/scroll) */}
        {overview && activeTab === 'marcatori' && (
          <div role="tabpanel" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0B1F4D]">
                  Classifica Marcatori Serie A
                </h2>
                {scorersData && (
                  <p className="text-xs text-slate-500">
                    {scorersData.competitionDay
                      ? `Aggiornata alla ${scorersData.competitionDay}° Giornata • `
                      : ''}
                    {filteredScorersRows.length} marcatori
                  </p>
                )}
              </div>
            </div>

            {scorersError && (
              <div className="border-t border-b border-rose-200 bg-rose-50 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-rose-900">{scorersError}</p>
                <button
                  type="button"
                  onClick={() => void loadScorers(true)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 cursor-pointer shrink-0"
                >
                  Riprova
                </button>
              </div>
            )}

            {/* Filters */}
            <div className="border-t border-b border-slate-200 bg-white py-2.5 px-1 sm:px-2 grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-7 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={scorersQuery}
                  onChange={(e) => setScorersQuery(e.target.value)}
                  placeholder="Cerca marcatore o squadra..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#0B1F4D] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>
              <div className="md:col-span-5">
                <select
                  value={scorersTeamFilter}
                  onChange={(e) => setScorersTeamFilter(e.target.value)}
                  aria-label="Filtra marcatori per squadra"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0B1F4D] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                >
                  <option value="ALL">Tutte le squadre ({scorersTeamOptions.length})</option>
                  {scorersTeamOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingScorers && !scorersData ? (
              <div className="space-y-2.5">
                <div className="h-14 bg-slate-100 animate-pulse" />
                <div className="h-14 bg-slate-100 animate-pulse" />
                <div className="h-14 bg-slate-100 animate-pulse" />
              </div>
            ) : filteredScorersRows.length > 0 ? (
              <div className="border-t border-b border-slate-200 bg-white overflow-hidden">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-1.5 sm:pl-3 pr-1 w-8 sm:w-12 text-center">#</th>
                      <th className="py-2.5 px-1.5 sm:px-3">Calciatore</th>
                      <th className="hidden sm:table-cell py-2.5 px-3 sm:w-44 md:w-56">Squadra</th>
                      <th className="py-2.5 pl-1 pr-2 sm:px-4 w-16 sm:w-28 text-right text-[#0B1F4D]">
                        Gol
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {filteredScorersRows.map((row, idx) => {
                      const photoUrl = resolvePlayerPhotoUrl(photosIndex, {
                        teamName: row.teamName,
                        playerName: row.playerFullName || row.playerName,
                      });

                      return (
                        <tr
                          key={`${row.playerId}-${row.teamId}-${idx}`}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-2.5 pl-1.5 sm:pl-3 pr-1 text-center font-mono-tabular font-bold text-slate-600">
                            {row.position}
                          </td>
                          <td className="py-2.5 px-1.5 sm:px-3 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <PlayerPortraitThumb
                                photoUrl={photoUrl}
                                playerName={row.playerFullName || row.playerName}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="font-bold text-[#0B1F4D] truncate">
                                  {row.playerFullName || row.playerName}
                                </p>
                                {/* Compact team row visible on mobile (<sm) so Gol column is never squeezed */}
                                <div className="flex items-center gap-1.5 mt-0.5 sm:hidden min-w-0">
                                  <TeamCrest
                                    crestUrl={row.crestUrl}
                                    teamName={row.teamName}
                                    size="xs"
                                  />
                                  <span className="text-[11px] font-semibold text-slate-600 truncate">
                                    {row.teamName}
                                  </span>
                                </div>
                                {row.playerRole && (
                                  <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                                    {row.playerRole}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-3 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamCrest
                                crestUrl={row.crestUrl}
                                teamName={row.teamName}
                                size="xs"
                              />
                              <span className="font-semibold text-slate-700 truncate">
                                {row.teamName}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 pl-1 pr-2 sm:px-4 text-right font-mono-tabular whitespace-nowrap">
                            <span className="font-black text-[#0B1F4D] text-sm sm:text-base">
                              {row.goals}
                            </span>
                            {row.penalties > 0 && (
                              <span className="block sm:inline text-[10px] sm:text-[11px] text-slate-500 sm:ml-1">
                                ({row.penalties} rig.)
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : scorersData ? (
              <div className="border-t border-b border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nessun marcatore trovato con i filtri selezionati.
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
