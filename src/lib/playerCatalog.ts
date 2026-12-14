export type PlayerRoleCode = 'P' | 'D' | 'C' | 'A';

export type PhotoStatus = 'valida' | 'recuperata' | 'mancante';

export interface CatalogPlayerRaw {
  id: string;
  nome_ufficiale: string;
  nome_fantacalcio: string | null;
  nome_visualizzato: string;
  ruolo: PlayerRoleCode;
  ruolo_esteso: string;
  numero_maglia: number | null;
  nazionalita: string | null;
  immagine_ufficiale_url: string | null;
  immagine_ufficiale_verificata_url?: string | null;
  immagine_locale: string | null;
  profilo_ufficiale_url: string | null;
  foto_stato: PhotoStatus;
  verifica_nota: string;
  profilo_incoerente?: boolean;
}

export interface CatalogTeamRaw {
  id: string;
  nome: string;
  stemma_url: string;
  stemma_locale: string | null;
  stemma_stato: 'valida' | 'mancante';
  pagina_rosa_ufficiale: string;
  giocatori: CatalogPlayerRaw[];
}

export interface CatalogVerificationSummary {
  squadre_totali: number;
  stemmi_validi: number;
  stemmi_mancanti: number;
  giocatori_totali: number;
  foto_valide_originali: number;
  foto_recuperate: number;
  foto_mancanti: number;
  duplicati_rimossi: number;
}

export interface SerieACatalogDocument {
  stagione: string;
  campionato: string;
  aggiornato_il: string;
  verificato_il: string;
  ottimizzato_il?: string;
  fonte: string;
  nota_abbinamento_nomi?: string;
  riepilogo_verifica: CatalogVerificationSummary;
  squadre: CatalogTeamRaw[];
}

export interface CatalogPlayerEntry extends CatalogPlayerRaw {
  teamId: string;
  teamName: string;
  teamCrestLocal: string | null;
  teamCrestUrl: string;
  resolvedImageUrl: string | null;
}

export interface CatalogAuditOverride {
  immagine_ufficiale_verificata_url?: string | null;
  immagine_locale?: string | null;
  nome_visualizzato?: string;
  foto_stato?: PhotoStatus;
  verifica_nota?: string;
}

export interface LoadedPlayerCatalog {
  raw: SerieACatalogDocument;
  teams: CatalogTeamRaw[];
  players: CatalogPlayerEntry[];
  playersById: Map<string, CatalogPlayerEntry>;
  teamsByNormalizedName: Map<string, CatalogTeamRaw>;
  stats: {
    totalTeams: number;
    crestsValid: number;
    totalPlayers: number;
    validPhotos: number;
    recoveredPhotos: number;
    missingPhotos: number;
    profileWarnings: number;
  };
}

const CATALOG_OVERRIDES_STORAGE_KEY = 'ficup_player_catalog_overrides_v1';

export function resolvePublicAssetUrl(assetPath: string | null | undefined): string | null {
  if (!assetPath) return null;
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://') || assetPath.startsWith('data:')) {
    return assetPath;
  }
  const base = import.meta.env?.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const cleanPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${cleanBase}${cleanPath}`;
}

export function normalizePlayerRole(
  rawRole: string | null | undefined,
  rawExtendedRole?: string | null | undefined
): PlayerRoleCode | null {
  const code = String(rawRole || '').trim().toUpperCase();
  if (code === 'P' || code === 'D' || code === 'C' || code === 'A') {
    return code;
  }
  const ext = String(rawExtendedRole || '').trim().toLowerCase();
  if (/^portier/.test(ext) || /^gk\b/.test(ext)) return 'P';
  if (/^difens/.test(ext) || /^def/.test(ext)) return 'D';
  if (/^centrocamp/.test(ext) || /^mid/.test(ext)) return 'C';
  if (/^attacc/.test(ext) || /^fwd/.test(ext) || /^forw/.test(ext)) return 'A';
  return null;
}

export function normalizeIdentityText(input: string | null | undefined): string {
  return String(input || '')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐðÐ]/g, 'd')
    .replace(/[þÞ]/g, 'th')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function readCatalogOverrides(): Record<string, CatalogAuditOverride> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(CATALOG_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CatalogAuditOverride>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCatalogOverride(playerId: string, override: CatalogAuditOverride): Record<string, CatalogAuditOverride> {
  const current = readCatalogOverrides();
  const next = {
    ...current,
    [playerId]: {
      ...(current[playerId] || {}),
      ...override,
    },
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CATALOG_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage limits
    }
  }
  return next;
}

export function clearCatalogOverrides(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(CATALOG_OVERRIDES_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function buildLoadedCatalog(
  rawDoc: SerieACatalogDocument,
  overrides: Record<string, CatalogAuditOverride> = readCatalogOverrides()
): LoadedPlayerCatalog {
  const seenIds = new Set<string>();
  const players: CatalogPlayerEntry[] = [];
  const playersById = new Map<string, CatalogPlayerEntry>();
  const teamsByNormalizedName = new Map<string, CatalogTeamRaw>();

  let validPhotos = 0;
  let recoveredPhotos = 0;
  let missingPhotos = 0;
  let profileWarnings = 0;
  let crestsValid = 0;

  const teams: CatalogTeamRaw[] = (rawDoc.squadre || []).map((team) => {
    const stemmaLocalResolved = resolvePublicAssetUrl(team.stemma_locale);
    if (team.stemma_stato === 'valida' && stemmaLocalResolved) {
      crestsValid += 1;
    }

    const mappedPlayers: CatalogPlayerRaw[] = [];
    for (const p of team.giocatori || []) {
      if (seenIds.has(p.id)) continue;
      seenIds.add(p.id);

      const ov = overrides[p.id];
      const merged: CatalogPlayerRaw = ov
        ? {
            ...p,
            ...ov,
          }
        : { ...p };

      if (merged.foto_stato === 'recuperata') recoveredPhotos += 1;
      else if (merged.foto_stato === 'valida') validPhotos += 1;
      else missingPhotos += 1;

      if (merged.profilo_incoerente) profileWarnings += 1;

      mappedPlayers.push(merged);

      const resolvedImageUrl =
        merged.foto_stato !== 'mancante'
          ? resolvePublicAssetUrl(merged.immagine_locale) || merged.immagine_ufficiale_verificata_url || merged.immagine_ufficiale_url
          : null;

      const entry: CatalogPlayerEntry = {
        ...merged,
        teamId: team.id,
        teamName: team.nome,
        teamCrestLocal: stemmaLocalResolved,
        teamCrestUrl: team.stemma_url,
        resolvedImageUrl,
      };
      players.push(entry);
      playersById.set(entry.id, entry);
    }

    const updatedTeam: CatalogTeamRaw = {
      ...team,
      giocatori: mappedPlayers,
    };
    const normTeam = normalizeIdentityText(team.nome);
    teamsByNormalizedName.set(normTeam, updatedTeam);
    if (normTeam === 'hellas verona') {
      teamsByNormalizedName.set('verona', updatedTeam);
    }
    return updatedTeam;
  });

  return {
    raw: {
      ...rawDoc,
      squadre: teams,
      riepilogo_verifica: {
        ...rawDoc.riepilogo_verifica,
        squadre_totali: teams.length,
        stemmi_validi: crestsValid,
        stemmi_mancanti: teams.length - crestsValid,
        giocatori_totali: players.length,
        foto_valide_originali: validPhotos,
        foto_recuperate: recoveredPhotos,
        foto_mancanti: missingPhotos,
      },
    },
    teams,
    players,
    playersById,
    teamsByNormalizedName,
    stats: {
      totalTeams: teams.length,
      crestsValid,
      totalPlayers: players.length,
      validPhotos,
      recoveredPhotos,
      missingPhotos,
      profileWarnings,
    },
  };
}

let catalogPromise: Promise<SerieACatalogDocument> | null = null;
let cachedRawCatalog: SerieACatalogDocument | null = null;

export async function loadPlayerCatalog(): Promise<LoadedPlayerCatalog> {
  if (!cachedRawCatalog) {
    if (!catalogPromise) {
      const url = resolvePublicAssetUrl('/data/Serie_A_2026-27_Foto_Ufficiali.json')!;
      catalogPromise = fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(`Impossibile caricare il catalogo calciatori (HTTP ${res.status}).`);
          }
          const json = (await res.json()) as SerieACatalogDocument;
          cachedRawCatalog = json;
          return json;
        })
        .catch((err) => {
          catalogPromise = null;
          throw err;
        });
    }
    await catalogPromise;
  }

  return buildLoadedCatalog(cachedRawCatalog!, readCatalogOverrides());
}

/**
 * Matches a player strictly by full identity or explicit (club + jersey/surname) context.
 * Never guesses ambiguous abbreviated names without club/identity confirmation.
 */
export function matchPlayerInTeamStrict(
  catalog: LoadedPlayerCatalog,
  teamName: string,
  playerName: string,
  jerseyNumber?: number | null
): CatalogPlayerEntry | null {
  const normTeam = normalizeIdentityText(teamName);
  const team = catalog.teamsByNormalizedName.get(normTeam);
  if (!team) return null;

  const normTarget = normalizeIdentityText(playerName);
  if (!normTarget) return null;

  const teamPlayers = team.giocatori
    .map((p) => catalog.playersById.get(p.id))
    .filter((p): p is CatalogPlayerEntry => Boolean(p));

  // 1. Exact full official name, fantacalcio name, or visualizzato name within the known club
  const exactHits = teamPlayers.filter((p) => {
    const candidates = [p.nome_ufficiale, p.nome_fantacalcio, p.nome_visualizzato]
      .map(normalizeIdentityText)
      .filter(Boolean);
    return candidates.includes(normTarget);
  });
  if (exactHits.length === 1) {
    return exactHits[0];
  }

  // 2. Match by jersey number + surname fragment inside that exact club
  if (jerseyNumber != null) {
    const byJersey = teamPlayers.filter((p) => p.numero_maglia === jerseyNumber);
    if (byJersey.length === 1) {
      const p = byJersey[0];
      const fullNorm = normalizeIdentityText(`${p.nome_ufficiale} ${p.nome_fantacalcio || ''}`);
      if (fullNorm.includes(normTarget) || normTarget.split(' ').some((tok) => tok.length >= 3 && fullNorm.includes(tok))) {
        return p;
      }
    }
  }

  // 3. Unique surname match inside that exact club (only if unambiguous inside the squad)
  const targetNoHyphen = normTarget.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const surnameHits = teamPlayers.filter((p) => {
    const offTokens = normalizeIdentityText(p.nome_ufficiale).replace(/-/g, ' ').split(' ').filter(Boolean);
    const fantaNorm = normalizeIdentityText(p.nome_fantacalcio).replace(/-/g, ' ');
    const visNorm = normalizeIdentityText(p.nome_visualizzato).replace(/-/g, ' ');
    const lastToken = offTokens[offTokens.length - 1] || '';
    const lastTwo = offTokens.slice(-2).join(' ');
    return (
      fantaNorm === targetNoHyphen ||
      visNorm === targetNoHyphen ||
      lastToken === targetNoHyphen ||
      lastTwo === targetNoHyphen
    );
  });
  if (surnameHits.length === 1) {
    return surnameHits[0];
  }

  // 4. Unambiguous club-scoped token match (handles compound surnames & omitted middle names, e.g. "Ismaël Koné" -> "Ismaël Kenneth Koné", "Mina" -> "Yerry Fernando Mina Gonzalez", "Thuram" -> "Khephren Thuram-ulien")
  const targetTokens = targetNoHyphen.split(' ').filter((t) => t.length >= 2);
  if (targetTokens.length >= 1) {
    const tokenHits = teamPlayers.filter((p) => {
      const playerTokenPool = new Set(
        [p.nome_ufficiale, p.nome_fantacalcio, p.nome_visualizzato]
          .filter(Boolean)
          .flatMap((name) => normalizeIdentityText(name).replace(/-/g, ' ').split(' '))
          .filter((t) => t.length >= 2)
      );
      return targetTokens.every((tok) => playerTokenPool.has(tok));
    });
    if (tokenHits.length === 1) {
      return tokenHits[0];
    }
  }

  return null;
}

/**
 * Matches players mentioned in an article ONLY when unambiguous:
 * - Either full official name appears in text, OR
 * - An explicit club from the article matches a unique surname/fantacalcio name in that club.
 */
export function matchPlayersForArticleStrict(
  catalog: LoadedPlayerCatalog,
  title: string,
  summary: string,
  detectedClubs: string[]
): CatalogPlayerEntry[] {
  const normText = normalizeIdentityText(`${title} ${summary}`);
  if (!normText) return [];

  const matched = new Map<string, CatalogPlayerEntry>();

  // 1. Check within explicitly detected clubs first (safe club-scoped matching)
  for (const clubName of detectedClubs) {
    const team = catalog.teamsByNormalizedName.get(normalizeIdentityText(clubName));
    if (!team) continue;

    for (const rawP of team.giocatori) {
      const p = catalog.playersById.get(rawP.id);
      if (!p) continue;
      const offNorm = normalizeIdentityText(p.nome_ufficiale);
      const fantaNorm = normalizeIdentityText(p.nome_fantacalcio);
      const offTokens = offNorm.split(' ').filter((w) => w.length >= 3);
      const surname = offTokens[offTokens.length - 1] || '';

      const candidateTerms = [offNorm, fantaNorm, surname].filter((t) => t.length >= 4);
      const hitsInClub = candidateTerms.some((term) => {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(normText);
      });

      if (hitsInClub) {
        // Check if surname is shared within the SAME club (e.g., two brothers or same surname in same team)
        const sameSurnameInClub = team.giocatori.filter((other) => {
          const otherTokens = normalizeIdentityText(other.nome_ufficiale).split(' ');
          return otherTokens[otherTokens.length - 1] === surname;
        });
        if (sameSurnameInClub.length === 1 || normText.includes(offNorm)) {
          matched.set(p.id, p);
        }
      }
    }
  }

  // 2. Also match exact multi-word full official names across catalog
  if (matched.size < 4) {
    for (const p of catalog.players) {
      if (matched.has(p.id)) continue;
      const offNorm = normalizeIdentityText(p.nome_ufficiale);
      if (!offNorm.includes(' ') || offNorm.length < 8) continue;
      if (normText.includes(offNorm)) {
        matched.set(p.id, p);
      }
      if (matched.size >= 6) break;
    }
  }

  return Array.from(matched.values()).slice(0, 6);
}
