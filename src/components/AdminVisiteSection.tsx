import {
  AlertCircle,
  Eye,
  Globe,
  Loader2,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  subscribeVisitePortale,
  type VisitaDispositivo,
  type VisitaPortaleRecord,
  type VisitaVista,
} from '../lib/firestore';

function formatVisitDateTime(date: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function vistaLabel(vista: VisitaVista): string {
  switch (vista) {
    case 'home':
      return 'Home / Sito';
    case 'wizard':
      return 'Candidatura';
    case 'waiting-room':
      return 'Area Personale';
    case 'admin':
      return 'Area Staff';
  }
}

function vistaBadgeClass(vista: VisitaVista): string {
  switch (vista) {
    case 'home':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'wizard':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'waiting-room':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'admin':
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

function deviceLabel(d: VisitaDispositivo): string {
  switch (d) {
    case 'ANDROID':
      return 'Android';
    case 'IOS':
      return 'iPhone / iPad';
    case 'DESKTOP':
      return 'Computer';
    case 'ALTRO':
      return 'Altro';
  }
}

export function AdminVisiteSection() {
  const [visits, setVisits] = useState<VisitaPortaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [excludeAdminViews, setExcludeAdminViews] = useState(true);
  const [vistaFilter, setVistaFilter] = useState<'TUTTE' | VisitaVista>('TUTTE');
  const [deviceFilter, setDeviceFilter] = useState<'TUTTI' | VisitaDispositivo>('TUTTI');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeVisitePortale(
      (items) => {
        setVisits(items);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
      400
    );
    return () => unsub();
  }, [reloadNonce]);

  const scopedVisits = useMemo(() => {
    if (!excludeAdminViews) return visits;
    return visits.filter((v) => v.vista !== 'admin');
  }, [visits, excludeAdminViews]);

  const stats = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    const allSessions = new Set<string>();
    const allVisitors = new Set<string>();
    const returningVisitors = new Set<string>();
    const todaySessions = new Set<string>();
    const viewsBySession = new Map<string, Set<VisitaVista>>();
    const deviceBySession = new Map<string, VisitaDispositivo>();
    const origineCounts = new Map<string, number>();

    let todayEvents = 0;
    let pwaEvents = 0;

    for (const v of scopedVisits) {
      const vKey = v.visitorId || v.sessionId;
      if (vKey) {
        allVisitors.add(vKey);
        if (v.isReturning) {
          returningVisitors.add(vKey);
        }
      }
      if (v.sessionId) {
        allSessions.add(v.sessionId);
        const set = viewsBySession.get(v.sessionId) ?? new Set<VisitaVista>();
        set.add(v.vista);
        viewsBySession.set(v.sessionId, set);
        if (!deviceBySession.has(v.sessionId)) {
          deviceBySession.set(v.sessionId, v.dispositivo);
        }
      }
      if (v.createdAt && v.createdAt.getTime() >= todayMs) {
        todayEvents += 1;
        if (v.sessionId) todaySessions.add(v.sessionId);
      }
      if (v.modalitaApp === 'PWA_STANDALONE') {
        pwaEvents += 1;
      }
      if (v.evento === 'PAGE_OPEN') {
        const orig = v.origine || 'diretto';
        origineCounts.set(orig, (origineCounts.get(orig) ?? 0) + 1);
      }
    }

    let onlyHomeSessions = 0;
    let wizardSessions = 0;
    for (const viewSet of viewsBySession.values()) {
      if (viewSet.has('wizard')) {
        wizardSessions += 1;
      } else if (viewSet.has('home') && !viewSet.has('waiting-room')) {
        onlyHomeSessions += 1;
      }
    }

    let androidSessions = 0;
    let iosSessions = 0;
    let desktopSessions = 0;
    for (const d of deviceBySession.values()) {
      if (d === 'ANDROID') androidSessions += 1;
      else if (d === 'IOS') iosSessions += 1;
      else if (d === 'DESKTOP') desktopSessions += 1;
    }

    const topSources = Array.from(origineCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      totalEvents: scopedVisits.length,
      uniqueSessions: allSessions.size,
      uniqueVisitors: allVisitors.size,
      returningVisitors: returningVisitors.size,
      todayEvents,
      todaySessions: todaySessions.size,
      onlyHomeSessions,
      wizardSessions,
      androidSessions,
      iosSessions,
      desktopSessions,
      pwaEvents,
      topSources,
    };
  }, [scopedVisits]);

  const filteredVisits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedVisits.filter((v) => {
      if (vistaFilter !== 'TUTTE' && v.vista !== vistaFilter) return false;
      if (deviceFilter !== 'TUTTI' && v.dispositivo !== deviceFilter) return false;
      if (!q) return true;
      return (
        v.origine.toLowerCase().includes(q) ||
        v.sessionId.toLowerCase().includes(q) ||
        v.visitorId.toLowerCase().includes(q) ||
        vistaLabel(v.vista).toLowerCase().includes(q)
      );
    });
  }, [scopedVisits, vistaFilter, deviceFilter, searchTerm]);

  return (
    <div className="space-y-6">
      {/* Header & Refresh */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-extrabold text-[#0B1F4D] flex items-center gap-2">
            <Eye className="w-5 h-5 text-[#C69214]" />
            <span>Log Visite del Portale (in tempo reale)</span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Registra automaticamente ogni apertura del sito (anche di chi visita solo la Home senza inviare candidature o scaricare l&apos;app), senza raccogliere dati personali o indirizzi IP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={excludeAdminViews}
              onChange={(e) => setExcludeAdminViews(e.target.checked)}
              className="rounded border-slate-300 text-[#0B1F4D] focus:ring-[#0B1F4D]"
            />
            <span>Escludi viste Area Staff</span>
          </label>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Aggiorna</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-2.5 text-xs sm:text-sm text-red-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Impossibile leggere i log visite</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0B1F4D]" />
            <span>Persone / dispositivi unici</span>
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#0B1F4D] font-mono-tabular">
            {stats.uniqueVisitors}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono-tabular">
            {stats.returningVisitors} di ritorno · {stats.uniqueSessions} sessioni
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Visite di oggi</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-700 font-mono-tabular">
            {stats.todaySessions}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 font-mono-tabular">
            {stats.todayEvents} eventi oggi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Solo Home (nessun invio)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700 font-mono-tabular">
            {stats.onlyHomeSessions}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Sessioni ferme alla Home</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-slate-500">Aperta Candidatura</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 font-mono-tabular">
            {stats.wizardSessions}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Sessioni entrate nel modulo</p>
        </div>
      </div>

      {/* Breakdown Dispositivi e Provenienze */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F4D]">
            Dispositivi (per sessione)
          </p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                <span>Android</span>
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#0B1F4D] font-mono-tabular">
                {stats.androidSessions}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-sky-700" />
                <span>iOS</span>
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#0B1F4D] font-mono-tabular">
                {stats.iosSessions}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
                <Monitor className="w-3.5 h-3.5 text-indigo-700" />
                <span>Computer</span>
              </p>
              <p className="mt-1 text-lg font-extrabold text-[#0B1F4D] font-mono-tabular">
                {stats.desktopSessions}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Accessi da App installata (PWA/APK):{' '}
            <strong className="font-mono-tabular text-[#0B1F4D]">{stats.pwaEvents}</strong>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F4D] flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#C69214]" />
            <span>Provenienze principali (aperture sito)</span>
          </p>
          {stats.topSources.length === 0 ? (
            <p className="text-xs text-slate-500">Nessun dato di provenienza registrato.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stats.topSources.map(([source, count]) => (
                <span
                  key={source}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0B1F4D]"
                >
                  <span className="truncate max-w-[180px]">{source}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-[#0B1F4D] text-white font-mono-tabular text-[10px]">
                    {count}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cerca per provenienza o ID sessione..."
            className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1F4D]/20"
          />
        </div>

        <select
          aria-label="Filtra per sezione"
          value={vistaFilter}
          onChange={(e) => setVistaFilter(e.target.value as 'TUTTE' | VisitaVista)}
          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium text-[#0B1F4D]"
        >
          <option value="TUTTE">Tutte le sezioni</option>
          <option value="home">Home / Sito</option>
          <option value="wizard">Candidatura</option>
          <option value="waiting-room">Area Personale</option>
          {!excludeAdminViews && <option value="admin">Area Staff</option>}
        </select>

        <select
          aria-label="Filtra per dispositivo"
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value as 'TUTTI' | VisitaDispositivo)}
          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium text-[#0B1F4D]"
        >
          <option value="TUTTI">Tutti i dispositivi</option>
          <option value="ANDROID">Solo Android</option>
          <option value="IOS">Solo iPhone / iPad</option>
          <option value="DESKTOP">Solo Computer</option>
          <option value="ALTRO">Altro</option>
        </select>
      </div>

      {/* Log List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        {loading && visits.length === 0 ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0B1F4D]" />
            <span>Caricamento log visite...</span>
          </div>
        ) : filteredVisits.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
            Nessuna visita registrata corrispondente ai filtri selezionati.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-bold">Data e Ora</th>
                  <th className="py-3 px-4 font-bold">Sezione</th>
                  <th className="py-3 px-4 font-bold">Tipo</th>
                  <th className="py-3 px-4 font-bold">Dispositivo</th>
                  <th className="py-3 px-4 font-bold">Provenienza</th>
                  <th className="py-3 px-4 font-bold">Visitatore Anonimo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVisits.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {formatVisitDateTime(v.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${vistaBadgeClass(
                          v.vista
                        )}`}
                      >
                        {vistaLabel(v.vista)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs text-slate-600">
                      {v.evento === 'PAGE_OPEN' ? 'Apertura sito' : 'Cambio sezione'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs text-slate-700">
                      <span className="font-semibold">{deviceLabel(v.dispositivo)}</span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-[11px] text-slate-500">
                        {v.modalitaApp === 'PWA_STANDALONE' ? 'App' : 'Browser'} ({v.schermo})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 max-w-[180px] truncate">
                      {v.origine}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            v.isReturning
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {v.isReturning ? 'Di ritorno' : 'Nuovo'}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          {(v.visitorId || v.sessionId).slice(0, 12)}…
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
