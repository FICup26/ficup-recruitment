export interface RawSquadPlayer {
  nome_ufficiale: string;
  nome_fantacalcio: string | null;
  nome_visualizzato: string;
  ruolo: string;
  ruolo_esteso: string;
  numero_maglia: number | null;
  nazionalita: string;
  immagine_ufficiale_url: string | null;
  profilo_ufficiale_url?: string | null;
}

export interface RawSquadTeam {
  nome: string;
  stemma_url?: string | null;
  giocatori: RawSquadPlayer[];
}

export interface RawPlayerPhotosDataset {
  stagione?: string;
  campionato?: string;
  squadre?: RawSquadTeam[];
}

export interface IndexedSquadPlayer {
  officialName: string;
  normalizedOfficial: string;
  officialTokens: string[];
  fantacalcioName: string | null;
  normalizedFantacalcio: string;
  displayName: string;
  normalizedDisplay: string;
  shirtNumber: number | null;
  role: string;
  imageUrl: string;
}

export interface IndexedSquadTeam {
  teamName: string;
  normalizedName: string;
  players: IndexedSquadPlayer[];
  byShirtNumber: Map<number, IndexedSquadPlayer>;
}

export interface PlayerPhotosIndex {
  season: string;
  teamsByName: Map<string, IndexedSquadTeam>;
}

const ALLOWED_PLAYER_IMAGE_HOST = 'media-sdp.legaseriea.it';

const TEAM_NAME_ALIASES: Record<string, string> = {
  'hellas verona': 'verona',
  'fc internazionale': 'inter',
  'inter milan': 'inter',
  'ac milan': 'milan',
  'ssc napoli': 'napoli',
  'ss lazio': 'lazio',
  'as roma': 'roma',
};

export function normalizePlayerLookupText(input: string): string {
  return String(input || '')
    .replace(/[øØ]/g, 'o')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐ]/g, 'd')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`´]/g, ' ')
    .replace(/[-_/.]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidPlayerImageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && parsed.hostname === ALLOWED_PLAYER_IMAGE_HOST;
  } catch {
    return false;
  }
}

export function buildPlayerPhotosIndex(dataset: RawPlayerPhotosDataset): PlayerPhotosIndex {
  const teamsByName = new Map<string, IndexedSquadTeam>();
  const rawTeams = Array.isArray(dataset?.squadre) ? dataset.squadre : [];

  for (const rawTeam of rawTeams) {
    if (!rawTeam || typeof rawTeam.nome !== 'string') continue;
    const normalizedName = normalizePlayerLookupText(rawTeam.nome);
    if (!normalizedName) continue;

    const players: IndexedSquadPlayer[] = [];
    const byShirtNumber = new Map<number, IndexedSquadPlayer>();

    const rawPlayers = Array.isArray(rawTeam.giocatori) ? rawTeam.giocatori : [];
    for (const rawPlayer of rawPlayers) {
      if (!rawPlayer || !isValidPlayerImageUrl(rawPlayer.immagine_ufficiale_url)) continue;

      const officialName = String(rawPlayer.nome_ufficiale || '').trim();
      const displayName = String(rawPlayer.nome_visualizzato || officialName).trim();
      const fantacalcioName =
        typeof rawPlayer.nome_fantacalcio === 'string' && rawPlayer.nome_fantacalcio.trim()
          ? rawPlayer.nome_fantacalcio.trim()
          : null;

      const normalizedOfficial = normalizePlayerLookupText(officialName);
      if (!normalizedOfficial) continue;

      const shirtNumber =
        typeof rawPlayer.numero_maglia === 'number' && Number.isFinite(rawPlayer.numero_maglia)
          ? Math.round(rawPlayer.numero_maglia)
          : null;

      const indexed: IndexedSquadPlayer = {
        officialName,
        normalizedOfficial,
        officialTokens: normalizedOfficial.split(' ').filter(Boolean),
        fantacalcioName,
        normalizedFantacalcio: fantacalcioName ? normalizePlayerLookupText(fantacalcioName) : '',
        displayName,
        normalizedDisplay: normalizePlayerLookupText(displayName),
        shirtNumber,
        role: String(rawPlayer.ruolo || '').trim(),
        imageUrl: rawPlayer.immagine_ufficiale_url.trim(),
      };

      players.push(indexed);
      if (shirtNumber !== null && !byShirtNumber.has(shirtNumber)) {
        byShirtNumber.set(shirtNumber, indexed);
      }
    }

    const teamEntry: IndexedSquadTeam = {
      teamName: rawTeam.nome.trim(),
      normalizedName,
      players,
      byShirtNumber,
    };
    teamsByName.set(normalizedName, teamEntry);
  }

  return {
    season: typeof dataset?.stagione === 'string' ? dataset.stagione.trim() : '',
    teamsByName,
  };
}

function findTeamInIndex(
  index: PlayerPhotosIndex,
  teamName: string
): IndexedSquadTeam | null {
  const norm = normalizePlayerLookupText(teamName);
  if (!norm) return null;

  const direct = index.teamsByName.get(norm);
  if (direct) return direct;

  const aliased = TEAM_NAME_ALIASES[norm];
  if (aliased) {
    const foundAlias = index.teamsByName.get(aliased);
    if (foundAlias) return foundAlias;
  }

  for (const [key, team] of index.teamsByName.entries()) {
    if (norm.includes(key) || key.includes(norm)) {
      return team;
    }
  }
  return null;
}

function scoreNameMatch(candidate: IndexedSquadPlayer, queryNorm: string): number {
  if (!queryNorm) return 0;

  if (candidate.normalizedFantacalcio && candidate.normalizedFantacalcio === queryNorm) {
    return 100;
  }
  if (candidate.normalizedDisplay && candidate.normalizedDisplay === queryNorm) {
    return 95;
  }
  if (candidate.normalizedOfficial === queryNorm) {
    return 95;
  }

  const queryTokens = queryNorm.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return 0;

  const offTokens = candidate.officialTokens;
  if (offTokens.length === 0) return 0;

  // Case 1: Initial + Surname, e.g. "l pellegrini" or "f p esposito"
  const firstToken = queryTokens[0];
  if (firstToken.length === 1 && queryTokens.length >= 2) {
    const restTokens = queryTokens.slice(1);
    const restPhrase = restTokens.join(' ');
    const offHasFirstInitial = offTokens[0].startsWith(firstToken);
    const offPhrase = candidate.normalizedOfficial;
    if (
      offHasFirstInitial &&
      (offPhrase.endsWith(` ${restPhrase}`) ||
        restTokens.every((rt) => offTokens.includes(rt)))
    ) {
      return 92;
    }
  }

  // Case 2: All query tokens appear inside official tokens in order or as exact surname block
  const allTokensMatch = queryTokens.every((qt) =>
    offTokens.some((ot) => ot === qt)
  );
  if (allTokensMatch) {
    if (candidate.normalizedOfficial.endsWith(` ${queryNorm}`)) {
      return 88;
    }
    return 82;
  }

  // Case 3: Contiguous prefix/fuzzy token match (e.g. "soule" / "koné" / abbreviated compound)
  if (queryTokens.length === 1 && queryTokens[0].length >= 4) {
    const q = queryTokens[0];
    if (offTokens.some((ot) => ot === q)) return 85;
    if (offTokens.some((ot) => ot.startsWith(q) || q.startsWith(ot))) return 65;
  }

  return 0;
}

export function resolvePlayerPhotoUrl(
  index: PlayerPhotosIndex | null,
  params: {
    teamName: string;
    playerName: string;
    shirtNumber?: string | number | null;
  }
): string | null {
  if (!index || !params.teamName || !params.playerName) return null;

  const team = findTeamInIndex(index, params.teamName);
  if (!team || team.players.length === 0) return null;

  const embeddedNumMatch = params.playerName.match(/(?:^|\s)(\d{1,2})(?:\s|$)/);
  const cleanedPlayerName = params.playerName
    .replace(/\b\d{1,3}\s*%/g, ' ')
    .replace(/\b\d{1,3}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const parsedNum =
    typeof params.shirtNumber === 'number'
      ? params.shirtNumber
      : typeof params.shirtNumber === 'string' && /^\d{1,3}$/.test(params.shirtNumber.trim())
        ? Number.parseInt(params.shirtNumber.trim(), 10)
        : embeddedNumMatch
          ? Number.parseInt(embeddedNumMatch[1], 10)
          : null;

  const queryNorm = normalizePlayerLookupText(cleanedPlayerName || params.playerName);

  // 1. Score all players on the team
  let bestScore = 0;
  let bestMatches: IndexedSquadPlayer[] = [];

  for (const p of team.players) {
    let score = scoreNameMatch(p, queryNorm);
    if (parsedNum !== null && p.shirtNumber === parsedNum) {
      score += 40;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatches = [p];
    } else if (score === bestScore && score > 0) {
      bestMatches.push(p);
    }
  }

  // Clear name+team or shirt+name match
  if (bestMatches.length === 1 && bestScore >= 65) {
    return bestMatches[0].imageUrl;
  }

  // Tie-break multiple surname hits using shirt number or exact fantacalcio field
  if (bestMatches.length > 1 && bestScore >= 65) {
    if (parsedNum !== null) {
      const exactNum = bestMatches.find((m) => m.shirtNumber === parsedNum);
      if (exactNum) return exactNum.imageUrl;
    }
    const exactFc = bestMatches.find((m) => m.normalizedFantacalcio === queryNorm);
    if (exactFc) return exactFc.imageUrl;
  }

  // 2. Fallback: exact shirt number within the SAME Serie A club when lineup uses an alias/nickname (e.g. "Ze Pedro" #2)
  if (parsedNum !== null) {
    const byNum = team.byShirtNumber.get(parsedNum);
    if (byNum) {
      return byNum.imageUrl;
    }
  }

  return null;
}

let cachedPhotosPromise: Promise<PlayerPhotosIndex> | null = null;
let resolvedPhotosIndex: PlayerPhotosIndex | null = null;

export function getPlayerPhotosDatasetUrl(): string {
  const base = import.meta.env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/aistudio/DOC-20261211-WA0001._5f26c1de.json`;
}

export async function loadPlayerPhotosIndex(): Promise<PlayerPhotosIndex> {
  if (resolvedPhotosIndex) {
    return resolvedPhotosIndex;
  }
  if (cachedPhotosPromise) {
    return cachedPhotosPromise;
  }

  cachedPhotosPromise = (async () => {
    const res = await fetch(getPlayerPhotosDatasetUrl(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Impossibile caricare le immagini calciatori (HTTP ${res.status}).`);
    }
    const raw = (await res.json()) as RawPlayerPhotosDataset;
    const idx = buildPlayerPhotosIndex(raw);
    resolvedPhotosIndex = idx;
    return idx;
  })().catch((err) => {
    cachedPhotosPromise = null;
    throw err;
  });

  return cachedPhotosPromise;
}
