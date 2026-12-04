import { randomInt } from 'node:crypto';
import { applicationDefault, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  FIRESTORE_READ_TIMEOUT_MS,
  OFFICIAL_DATABASE_ID,
  OFFICIAL_PROJECT_ID,
  PORTAL_DATABASE_ID,
  PORTAL_PROJECT_ID,
} from './config';
import {
  assertAllowedOfficialDocPath,
  buildClubMatchKeys,
  normalizeCompactLookupKey,
  normalizeLookupKey,
  resolveCanonicalLockId,
  TeamConflictError,
  type AllowedSerieKey,
  type OfficialClub,
  type ValidatedCandidaturaSubmission,
} from './whitelist';

const PORTAL_APP_NAME = 'portal-candidature';
const OFFICIAL_READONLY_APP_NAME = 'official-ficup-readonly';

export function getPortalApp(): App {
  const existing = getApps().find((app) => app.name === PORTAL_APP_NAME);
  if (existing) {
    return existing;
  }
  return initializeApp(
    {
      credential: applicationDefault(),
      projectId: PORTAL_PROJECT_ID,
    },
    PORTAL_APP_NAME
  );
}

export function getOfficialReadOnlyApp(): App {
  const existing = getApps().find((app) => app.name === OFFICIAL_READONLY_APP_NAME);
  if (existing) {
    return existing;
  }
  return initializeApp(
    {
      credential: applicationDefault(),
      projectId: OFFICIAL_PROJECT_ID,
    },
    OFFICIAL_READONLY_APP_NAME
  );
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Timeout lettura Firestore (${label}) dopo ${timeoutMs}ms.`);
      (err as Error & { statusCode?: number; code?: string }).statusCode = 504;
      (err as Error & { statusCode?: number; code?: string }).code = 'FIRESTORE_TIMEOUT';
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

export interface OfficialDocSnapshotResult {
  path: string;
  exists: boolean;
  data: Record<string, unknown> | null;
}

/**
 * Strictly read-only Firestore reader for ficup-c9186.
 * Enforces the explicit collection/document whitelist BEFORE executing .get().
 * Exposes NO write/update/delete/query methods.
 */
export async function readWhitelistedOfficialDoc(
  docPath: string
): Promise<OfficialDocSnapshotResult> {
  const safePath = assertAllowedOfficialDocPath(docPath);
  const officialDb = getFirestore(getOfficialReadOnlyApp(), OFFICIAL_DATABASE_ID);
  const snap = await withTimeout(
    officialDb.doc(safePath).get(),
    FIRESTORE_READ_TIMEOUT_MS,
    safePath
  );

  if (!snap.exists) {
    return { path: safePath, exists: false, data: null };
  }
  return {
    path: safePath,
    exists: true,
    data: (snap.data() as Record<string, unknown>) ?? null,
  };
}

export interface VerifiedPortalAdmin {
  uid: string;
  email: string;
  ruolo: 'SUPER_ADMIN' | 'STAFF';
  nome: string;
}

export class AuthVerificationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  constructor(message: string, statusCode = 401, code = 'UNAUTHORIZED') {
    super(message);
    this.name = 'AuthVerificationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Verifies an existing Firebase Auth ID Token from candidature-ficup
 * and validates active staff/super-admin status in candidature-ficup/amministratori.
 */
export async function verifyPortalAdminFromHeader(
  authorizationHeader: string | undefined
): Promise<VerifiedPortalAdmin> {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    throw new AuthVerificationError(
      'Token di autenticazione Bearer mancante.',
      401,
      'UNAUTHORIZED'
    );
  }

  const idToken = authorizationHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    throw new AuthVerificationError('Formato token non valido.', 401, 'INVALID_TOKEN');
  }

  const portalApp = getPortalApp();
  let decoded;
  try {
    decoded = await withTimeout(
      getAuth(portalApp).verifyIdToken(idToken),
      FIRESTORE_READ_TIMEOUT_MS,
      'verifyIdToken'
    );
  } catch {
    throw new AuthVerificationError(
      'Token Firebase Authentication non valido o scaduto.',
      401,
      'TOKEN_EXPIRED_OR_INVALID'
    );
  }

  if (!decoded.email_verified || !decoded.email) {
    throw new AuthVerificationError(
      'Indirizzo email amministratore non verificato.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  const portalDb = getFirestore(portalApp, PORTAL_DATABASE_ID);
  const candidates = Array.from(new Set([decoded.uid, decoded.email]));

  for (const candidateId of candidates) {
    const snap = await withTimeout(
      portalDb.doc(`amministratori/${candidateId}`).get(),
      FIRESTORE_READ_TIMEOUT_MS,
      `amministratori/${candidateId}`
    );
    if (!snap.exists) {
      continue;
    }
    const data = snap.data() as Record<string, unknown> | undefined;
    if (
      data &&
      data.attivo === true &&
      (data.ruolo === 'SUPER_ADMIN' || data.ruolo === 'STAFF')
    ) {
      return {
        uid: decoded.uid,
        email: decoded.email,
        ruolo: data.ruolo,
        nome: typeof data.nome === 'string' && data.nome.trim() ? data.nome.trim() : decoded.email,
      };
    }
  }

  throw new AuthVerificationError(
    'Account autenticato ma privo di abilitazione attiva nella raccolta amministratori.',
    403,
    'FORBIDDEN_ADMIN'
  );
}

// =============================================================================
// Portal DB (candidature-ficup) Reservation State & Atomic Transaction Commit
// ZERO writes on ficup-c9186.
// =============================================================================

export interface CommitPortalCandidaturaResult {
  id: string;
  codiceCandidatura: string;
  accettazioneSyncedOnFirestore: boolean;
}

export interface PortalTeamOverrideRecord {
  lockId: string;
  clubId: string;
  normalizedKey: string;
  nomeSquadra: string;
  motivo: string;
  updatedAtMs: number;
}

export interface PortalZonaVarOverrides {
  reservedUpdatedAtByKey: Map<string, number>;
  blockedByKey: Map<string, PortalTeamOverrideRecord>;
  unlockedByKey: Map<string, PortalTeamOverrideRecord>;
}

export interface PortalStateAdapter {
  readPortalReservationKeys: () => Promise<Set<string>>;
  readPortalZonaVarOverrides?: () => Promise<PortalZonaVarOverrides>;
  isPortalRegistrationOpen: () => Promise<boolean>;
  commitCandidaturaWithTeamReservation: (params: {
    submission: ValidatedCandidaturaSubmission;
    verifiedClub: OfficialClub & { serieKey: AllowedSerieKey };
  }) => Promise<CommitPortalCandidaturaResult>;
  commitPortalFreeCandidatura: (params: {
    submission: ValidatedCandidaturaSubmission;
  }) => Promise<CommitPortalCandidaturaResult>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateServerCandidaturaCode(): string {
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return `FICUP26-${suffix}`;
}

function formatServerStructuredNote(
  submission: ValidatedCandidaturaSubmission,
  club?: OfficialClub | null
): string {
  const nowLabel = new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  }).format(new Date());

  const headerLines = [
    `[Cellulare: ${submission.cellulare.trim()}]`,
    `[Regolamento FICUP 26/27: Accettato il ${nowLabel} (v${submission.regolamentoVersione})]`,
    `[Tipo Candidatura: ${submission.tipoCandidatura}]`,
  ];
  if (club && submission.tipoCandidatura !== 'LIBERA') {
    headerLines.push(
      `[Squadra Zona VAR: ${club.nome} | ID: ${club.clubId || club.id} | Serie: ${club.serie || club.serieKey}]`
    );
  }

  const headerBlock = headerLines.join('\n');
  const cleanUserNote = submission.note.trim();
  if (!cleanUserNote) {
    return headerBlock.slice(0, 1000);
  }
  const maxUserChars = Math.max(0, 1000 - headerBlock.length - 1);
  return `${headerBlock}\n${cleanUserNote.slice(0, maxUserChars)}`;
}

function toTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof value === 'object') {
    const ts = value as { toMillis?: () => number; toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.toDate === 'function') return ts.toDate().getTime();
    if (typeof ts._seconds === 'number') return ts._seconds * 1000;
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  return 0;
}

export async function readPortalZonaVarOverridesFromFirestore(): Promise<PortalZonaVarOverrides> {
  const portalDb = getFirestore(getPortalApp(), PORTAL_DATABASE_ID);
  const [locksSnap, waAuthSnap, candSnap, portalBlocksSnap, portalUnlocksSnap] = await withTimeout(
    Promise.all([
      portalDb.collection('squadre_assegnate').get(),
      portalDb.collection('whatsapp_autorizzazioni').get(),
      portalDb.collection('candidature').get(),
      portalDb.collection('squadre_bloccate_portale').get(),
      portalDb.collection('squadre_sbloccate_portale').get(),
    ]),
    FIRESTORE_READ_TIMEOUT_MS,
    'portal_zonavar_overrides'
  );

  const rejectedOrArchivedIds = new Set<string>();
  candSnap.docs.forEach((d) => {
    const data = d.data();
    if (data.stato === 'RESPINTO' || data.archiviata === true) {
      rejectedOrArchivedIds.add(d.id);
    }
  });

  const reservedUpdatedAtByKey = new Map<string, number>();
  const recordReservationKey = (rawVal: unknown, updatedAtMs: number) => {
    if (typeof rawVal !== 'string' || !rawVal.trim()) return;
    const k1 = normalizeLookupKey(rawVal);
    const k2 = normalizeCompactLookupKey(rawVal);
    if (k1) {
      reservedUpdatedAtByKey.set(k1, Math.max(reservedUpdatedAtByKey.get(k1) ?? 0, updatedAtMs));
    }
    if (k2) {
      reservedUpdatedAtByKey.set(k2, Math.max(reservedUpdatedAtByKey.get(k2) ?? 0, updatedAtMs));
    }
  };

  locksSnap.docs.forEach((d) => {
    const data = d.data();
    const statoAssegnazione =
      typeof data.statoAssegnazione === 'string' ? data.statoAssegnazione.toUpperCase() : 'RISERVATA';
    if (statoAssegnazione === 'RILASCIATA') {
      return;
    }
    const candId = typeof data.candidaturaId === 'string' ? data.candidaturaId : '';
    if (candId && rejectedOrArchivedIds.has(candId)) {
      return;
    }
    const lockMs = toTimestampMs(data.updatedAt ?? data.createdAt);
    const fields = [data.lockId, data.clubId, data.id, data.normalizedKey, data.nomeSquadra];
    fields.forEach((val) => recordReservationKey(val, lockMs));
  });

  waAuthSnap.docs.forEach((d) => {
    const data = d.data();
    const candId = typeof data.candidaturaId === 'string' ? data.candidaturaId : d.id;
    if (candId && rejectedOrArchivedIds.has(candId)) {
      return;
    }
    const statoWa =
      typeof data.statoAutorizzazione === 'string' ? data.statoAutorizzazione.toUpperCase() : '';
    if (statoWa === 'REVOCATO') {
      return;
    }
    const waMs = toTimestampMs(data.updatedAt ?? data.createdAt);
    recordReservationKey(data.squadraAssegnataZonaVar, waMs);
  });

  const blockedByKey = new Map<string, PortalTeamOverrideRecord>();
  portalBlocksSnap.docs.forEach((d) => {
    const data = d.data();
    if (data.bloccata === false) return;
    const rec: PortalTeamOverrideRecord = {
      lockId: typeof data.lockId === 'string' && data.lockId.trim() ? data.lockId.trim() : d.id,
      clubId: typeof data.clubId === 'string' ? data.clubId.trim() : '',
      normalizedKey: typeof data.normalizedKey === 'string' ? data.normalizedKey.trim() : '',
      nomeSquadra: typeof data.nomeSquadra === 'string' ? data.nomeSquadra.trim() : '',
      motivo: typeof data.motivo === 'string' ? data.motivo.trim() : '',
      updatedAtMs: toTimestampMs(data.updatedAt ?? data.createdAt),
    };
    [rec.lockId, rec.clubId, rec.normalizedKey, rec.nomeSquadra].forEach((val) => {
      if (!val) return;
      const k1 = normalizeLookupKey(val);
      const k2 = normalizeCompactLookupKey(val);
      if (k1 && !blockedByKey.has(k1)) blockedByKey.set(k1, rec);
      if (k2 && !blockedByKey.has(k2)) blockedByKey.set(k2, rec);
    });
  });

  const unlockedByKey = new Map<string, PortalTeamOverrideRecord>();
  portalUnlocksSnap.docs.forEach((d) => {
    const data = d.data();
    if (data.sbloccata === false) return;
    const rec: PortalTeamOverrideRecord = {
      lockId: typeof data.lockId === 'string' && data.lockId.trim() ? data.lockId.trim() : d.id,
      clubId: typeof data.clubId === 'string' ? data.clubId.trim() : '',
      normalizedKey: typeof data.normalizedKey === 'string' ? data.normalizedKey.trim() : '',
      nomeSquadra: typeof data.nomeSquadra === 'string' ? data.nomeSquadra.trim() : '',
      motivo: typeof data.motivo === 'string' ? data.motivo.trim() : '',
      updatedAtMs: toTimestampMs(data.updatedAt ?? data.createdAt),
    };
    [rec.lockId, rec.clubId, rec.normalizedKey, rec.nomeSquadra].forEach((val) => {
      if (!val) return;
      const k1 = normalizeLookupKey(val);
      const k2 = normalizeCompactLookupKey(val);
      if (k1 && !unlockedByKey.has(k1)) unlockedByKey.set(k1, rec);
      if (k2 && !unlockedByKey.has(k2)) unlockedByKey.set(k2, rec);
    });
  });

  return {
    reservedUpdatedAtByKey,
    blockedByKey,
    unlockedByKey,
  };
}

export async function readPortalReservationKeysFromFirestore(): Promise<Set<string>> {
  const overrides = await readPortalZonaVarOverridesFromFirestore();
  return new Set(overrides.reservedUpdatedAtByKey.keys());
}

export async function isPortalRegistrationOpenInFirestore(): Promise<boolean> {
  const portalDb = getFirestore(getPortalApp(), PORTAL_DATABASE_ID);
  const snap = await withTimeout(
    portalDb.doc('configurazione/public').get(),
    FIRESTORE_READ_TIMEOUT_MS,
    'configurazione/public'
  );
  if (!snap.exists) {
    return true;
  }
  const data = snap.data();
  return data?.iscrizioniAperte !== false;
}

export async function commitPortalCandidaturaTransactionInFirestore(params: {
  submission: ValidatedCandidaturaSubmission;
  verifiedClub: OfficialClub & { serieKey: AllowedSerieKey };
}): Promise<CommitPortalCandidaturaResult> {
  const portalDb = getFirestore(getPortalApp(), PORTAL_DATABASE_ID);
  const lockId = resolveCanonicalLockId(params.verifiedClub);
  const lockRef = portalDb.collection('squadre_assegnate').doc(lockId);
  const portalBlockRef = portalDb.collection('squadre_bloccate_portale').doc(lockId);
  const portalUnlockRef = portalDb.collection('squadre_sbloccate_portale').doc(lockId);
  const candidatureRef = portalDb.collection('candidature').doc();
  const accettazioneRef = portalDb.collection('accettazioni_documenti').doc(candidatureRef.id);
  const codiceCandidatura = generateServerCandidaturaCode();
  const clubMatchKeys = buildClubMatchKeys(params.verifiedClub);

  await withTimeout(
    portalDb.runTransaction(async (tx) => {
      const [lockSnap, blockSnap, unlockSnap] = await Promise.all([
        tx.get(lockRef),
        tx.get(portalBlockRef),
        tx.get(portalUnlockRef),
      ]);

      const unlockData = unlockSnap.exists ? (unlockSnap.data() ?? {}) : null;
      const isUnlockActive = Boolean(unlockData && unlockData.sbloccata !== false);
      const unlockUpdatedAtMs = unlockData
        ? toTimestampMs(unlockData.updatedAt ?? unlockData.createdAt)
        : 0;

      if (blockSnap.exists) {
        const blockData = blockSnap.data() ?? {};
        const blockActive = blockData.bloccata !== false;
        const blockUpdatedAtMs = toTimestampMs(blockData.updatedAt ?? blockData.createdAt);
        if (blockActive && (!isUnlockActive || blockUpdatedAtMs >= unlockUpdatedAtMs)) {
          throw new TeamConflictError(
            typeof blockData.motivo === 'string' && blockData.motivo.trim()
              ? blockData.motivo.trim()
              : 'La squadra selezionata è stata bloccata dallo Staff del portale.',
            'TEAM_NOT_AVAILABLE'
          );
        }
      }

      if (lockSnap.exists) {
        const lockData = lockSnap.data() ?? {};
        const statoAssegnazione =
          typeof lockData.statoAssegnazione === 'string'
            ? lockData.statoAssegnazione.toUpperCase()
            : 'RISERVATA';
        const lockUpdatedAtMs = toTimestampMs(lockData.updatedAt ?? lockData.createdAt);

        if (statoAssegnazione !== 'RILASCIATA') {
          const existingCandId =
            typeof lockData.candidaturaId === 'string' ? lockData.candidaturaId : '';
          let existingLockReleased = false;
          if (existingCandId) {
            const linkedCandSnap = await tx.get(
              portalDb.collection('candidature').doc(existingCandId)
            );
            if (linkedCandSnap.exists) {
              const linkedData = linkedCandSnap.data() ?? {};
              if (linkedData.stato === 'RESPINTO' || linkedData.archiviata === true) {
                existingLockReleased = true;
              }
            }
          }
          const supersededByStaffUnlock = isUnlockActive && unlockUpdatedAtMs >= lockUpdatedAtMs;
          if (!existingLockReleased && !supersededByStaffUnlock) {
            throw new TeamConflictError(
              'Questa squadra è stata appena prenotata da un altro candidato. Seleziona una squadra diversa dalla lista aggiornata.',
              'TEAM_ALREADY_ASSIGNED'
            );
          }
        }
      }

      const now = FieldValue.serverTimestamp();
      const nomeSquadra = params.verifiedClub.nome || params.verifiedClub.nomeClub;
      const encodedNote = formatServerStructuredNote(params.submission, params.verifiedClub);

      // Exact schema matching firestore.rules isValidCandidaturaCreate & isValidCandidaturaUpdate
      tx.set(candidatureRef, {
        codiceCandidatura,
        nome: params.submission.nome,
        cognome: params.submission.cognome,
        emailFantaleghe: params.submission.emailFantaleghe,
        nomeSquadra: nomeSquadra.slice(0, 80),
        note: encodedNote,
        stato: 'NUOVO',
        noteInterne: '',
        consensoPrivacy: true,
        versioneInformativa: params.submission.versioneInformativa,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(accettazioneRef, {
        candidaturaId: candidatureRef.id,
        codiceCandidatura,
        emailFantaleghe: params.submission.emailFantaleghe,
        privacyAccettata: true,
        versionePrivacy: params.submission.versioneInformativa,
        regolamentoAccettato: true,
        versioneRegolamento: params.submission.regolamentoVersione,
        regolamentoDocId: params.submission.regolamentoDocId,
        regoleChatAccettate: true,
        versioneRegoleChat: params.submission.versioneRegoleChat,
        acceptedAt: now,
        createdAt: now,
      });

      tx.set(lockRef, {
        lockId,
        id: params.verifiedClub.id,
        clubId: params.verifiedClub.clubId,
        normalizedKey: clubMatchKeys[0] || normalizeLookupKey(nomeSquadra),
        matchKeys: clubMatchKeys,
        nomeSquadra: nomeSquadra.slice(0, 80),
        serie: params.verifiedClub.serie,
        serieKey: params.verifiedClub.serieKey,
        candidaturaId: candidatureRef.id,
        codiceCandidatura,
        statoAssegnazione: 'RISERVATA',
        createdAt: now,
        updatedAt: now,
      });

      if (unlockSnap.exists) {
        tx.delete(portalUnlockRef);
      }
    }),
    FIRESTORE_READ_TIMEOUT_MS,
    `transaction:${lockId}`
  );

  return {
    id: candidatureRef.id,
    codiceCandidatura,
    accettazioneSyncedOnFirestore: true,
  };
}

export async function commitPortalFreeCandidaturaInFirestore(params: {
  submission: ValidatedCandidaturaSubmission;
}): Promise<CommitPortalCandidaturaResult> {
  const portalDb = getFirestore(getPortalApp(), PORTAL_DATABASE_ID);
  const candidatureRef = portalDb.collection('candidature').doc();
  const accettazioneRef = portalDb.collection('accettazioni_documenti').doc(candidatureRef.id);
  const codiceCandidatura = generateServerCandidaturaCode();
  const batch = portalDb.batch();
  const now = FieldValue.serverTimestamp();
  const encodedNote = formatServerStructuredNote(params.submission, null);

  batch.set(candidatureRef, {
    codiceCandidatura,
    nome: params.submission.nome,
    cognome: params.submission.cognome,
    emailFantaleghe: params.submission.emailFantaleghe,
    nomeSquadra: 'CANDIDATURA LIBERA',
    note: encodedNote,
    stato: 'NUOVO',
    noteInterne: '',
    consensoPrivacy: true,
    versioneInformativa: params.submission.versioneInformativa,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(accettazioneRef, {
    candidaturaId: candidatureRef.id,
    codiceCandidatura,
    emailFantaleghe: params.submission.emailFantaleghe,
    privacyAccettata: true,
    versionePrivacy: params.submission.versioneInformativa,
    regolamentoAccettato: true,
    versioneRegolamento: params.submission.regolamentoVersione,
    regolamentoDocId: params.submission.regolamentoDocId,
    regoleChatAccettate: true,
    versioneRegoleChat: params.submission.versioneRegoleChat,
    acceptedAt: now,
    createdAt: now,
  });

  await withTimeout(batch.commit(), FIRESTORE_READ_TIMEOUT_MS, 'commit_free_candidatura');

  return {
    id: candidatureRef.id,
    codiceCandidatura,
    accettazioneSyncedOnFirestore: true,
  };
}

export const defaultPortalStateAdapter: PortalStateAdapter = {
  readPortalReservationKeys: readPortalReservationKeysFromFirestore,
  readPortalZonaVarOverrides: readPortalZonaVarOverridesFromFirestore,
  isPortalRegistrationOpen: isPortalRegistrationOpenInFirestore,
  commitCandidaturaWithTeamReservation: commitPortalCandidaturaTransactionInFirestore,
  commitPortalFreeCandidatura: commitPortalFreeCandidaturaInFirestore,
};

