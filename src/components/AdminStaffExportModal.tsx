import {
  Archive,
  Check,
  Download,
  Image as ImageIcon,
  Loader2,
  Share2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchHubCalendarDay,
  fetchHubMatchdayBundle,
  fetchHubOverview,
  fetchHubSeasonStats,
  type HubOverviewPayload,
} from '../lib/fantacalcioClient';
import {
  buildZipArchive,
  checkNativeMultiFileShareSupport,
  renderCalendarDayPng,
  renderProbabiliMatchPng,
  renderSeasonStatsPngs,
  SHARE_BATCH_SIZE,
  splitImagesIntoShareBatches,
  triggerBlobDownload,
  type GeneratedExportImage,
  type StatsExportScope,
} from '../lib/staffHubExport';
import { loadPlayerPhotosIndex } from '../lib/playerPhotos';

interface AdminStaffExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminStaffExportModal({ isOpen, onClose }: AdminStaffExportModalProps) {
  const [overview, setOverview] = useState<HubOverviewPayload | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState('');

  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [includeProbabili, setIncludeProbabili] = useState(true);
  const [includeCalendario, setIncludeCalendario] = useState(true);
  const [includeStatistiche, setIncludeStatistiche] = useState(true);
  const [statsScope, setStatsScope] = useState<StatsExportScope>('top60');

  const [generating, setGenerating] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [generationNotes, setGenerationNotes] = useState<string[]>([]);
  const [generationError, setGenerationError] = useState('');
  const [images, setImages] = useState<GeneratedExportImage[]>([]);
  const [sharedBatchIndices, setSharedBatchIndices] = useState<number[]>([]);
  const [shareFeedback, setShareFeedback] = useState('');
  const [previewImage, setPreviewImage] = useState<GeneratedExportImage | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    setShareFeedback('');
    setGenerationError('');

    if (!overview) {
      setLoadingOverview(true);
      setOverviewError('');
      fetchHubOverview(false)
        .then((data) => {
          if (cancelled) return;
          setOverview(data);
          setSelectedDays((prev) =>
            prev.length > 0 ? prev : [data.activeProbFormDay || data.currentDay || 1]
          );
        })
        .catch((err) => {
          if (cancelled) return;
          setOverviewError(
            err instanceof Error
              ? err.message
              : 'Impossibile caricare le giornate disponibili dall’Hub.'
          );
        })
        .finally(() => {
          if (!cancelled) setLoadingOverview(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, overview]);

  const totalDays = overview?.numberDays ?? 38;
  const dayNumbers = useMemo(
    () => Array.from({ length: totalDays }, (_, idx) => idx + 1),
    [totalDays]
  );

  const shareSupport = useMemo(() => checkNativeMultiFileShareSupport(images), [images]);
  const shareBatches = useMemo(
    () => splitImagesIntoShareBatches(images, SHARE_BATCH_SIZE),
    [images]
  );

  if (!isOpen) return null;

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSelectActiveOnly = () => {
    const active = overview?.activeProbFormDay || overview?.currentDay || 1;
    setSelectedDays([active]);
  };

  const handleSelectRecentThree = () => {
    const active = overview?.activeProbFormDay || overview?.currentDay || 1;
    const list = [active - 1, active, active + 1].filter((d) => d >= 1 && d <= totalDays);
    setSelectedDays(list.length > 0 ? list : [1]);
  };

  const handleClearDays = () => {
    setSelectedDays([]);
  };

  const handleGeneratePngs = async () => {
    if (!includeProbabili && !includeCalendario && !includeStatistiche) {
      setGenerationError('Seleziona almeno una tipologia di contenuto da esportare.');
      return;
    }
    if ((includeProbabili || includeCalendario) && selectedDays.length === 0) {
      setGenerationError(
        'Seleziona almeno una giornata per esportare probabili formazioni o calendario.'
      );
      return;
    }

    setGenerating(true);
    setGenerationError('');
    setGenerationNotes([]);
    setShareFeedback('');
    setImages([]);
    setSharedBatchIndices([]);

    const outImages: GeneratedExportImage[] = [];
    const notes: string[] = [];

    try {
      const [baseOverview, photosIndex] = await Promise.all([
        overview ?? fetchHubOverview(false),
        loadPlayerPhotosIndex().catch(() => null),
      ]);
      if (!overview) setOverview(baseOverview);
      const seasonLabel = baseOverview.seasonLabel || 'Serie A';
      const sortedDays = [...selectedDays].sort((a, b) => a - b);

      // 1. Probabili formazioni per selected days
      if (includeProbabili) {
        for (const day of sortedDays) {
          setProgressLabel(`Caricamento probabili formazioni • ${day}ª Giornata...`);
          try {
            const bundle = await fetchHubMatchdayBundle(day, {
              activeProbFormDay: baseOverview.activeProbFormDay,
              probFormLastUpdateText: baseOverview.probFormLastUpdateText,
              knownFixtures: baseOverview.calendarMatchdays[day],
            });

            const publishedMatches = bundle.matches.filter((m) => Boolean(m.lineup));
            if (publishedMatches.length === 0) {
              notes.push(
                `${day}ª giornata: nessuna probabile formazione pubblicata al momento.`
              );
            } else {
              for (let idx = 0; idx < publishedMatches.length; idx += 1) {
                const match = publishedMatches[idx];
                setProgressLabel(
                  `Creazione PNG Probabili (${day}ª giornata • ${idx + 1}/${publishedMatches.length})...`
                );
                const matchImgs = await renderProbabiliMatchPng(
                  match,
                  day,
                  seasonLabel,
                  idx,
                  photosIndex
                );
                if (Array.isArray(matchImgs) && matchImgs.length > 0) {
                  outImages.push(...matchImgs);
                }
              }
              if (publishedMatches.length < bundle.totalMatches) {
                notes.push(
                  `${day}ª giornata: esportate ${publishedMatches.length} di ${bundle.totalMatches} partite con formazione pubblicata.`
                );
              }
            }
          } catch {
            notes.push(`${day}ª giornata: probabili formazioni temporaneamente non disponibili.`);
          }
        }
      }

      // 2. Calendario e risultati per selected days
      if (includeCalendario) {
        for (const day of sortedDays) {
          setProgressLabel(`Caricamento calendario e risultati • ${day}ª Giornata...`);
          try {
            const fixtures = await fetchHubCalendarDay(day);
            if (fixtures.length === 0) {
              notes.push(`${day}ª giornata: nessuna partita trovata in calendario.`);
            } else {
              setProgressLabel(`Creazione PNG Calendario (${day}ª giornata)...`);
              const calImg = await renderCalendarDayPng(day, seasonLabel, fixtures);
              if (calImg) outImages.push(calImg);
            }
          } catch {
            notes.push(`${day}ª giornata: calendario non raggiungibile al momento.`);
          }
        }
      }

      // 3. Statistiche stagionali
      if (includeStatistiche) {
        setProgressLabel('Caricamento statistiche stagionali...');
        try {
          const stats = await fetchHubSeasonStats(false);
          setProgressLabel('Creazione PNG Statistiche stagionali...');
          const statsImgs = await renderSeasonStatsPngs(stats, statsScope, photosIndex);
          outImages.push(...statsImgs);
        } catch {
          notes.push('Statistiche stagionali momentaneamente non disponibili.');
        }
      }

      setImages(outImages);
      setGenerationNotes(notes);
      if (outImages.length === 0) {
        setGenerationError(
          'Nessuna immagine PNG generata per i filtri scelti. Verifica le note sopra o seleziona un’altra giornata.'
        );
      }
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Errore imprevisto durante la generazione PNG.'
      );
    } finally {
      setGenerating(false);
      setProgressLabel('');
    }
  };

  const handleShareBatch = async (batchIndex: number) => {
    const batch = shareBatches[batchIndex];
    if (!batch || batch.length === 0) return;
    setShareFeedback('');

    const support = checkNativeMultiFileShareSupport(batch);
    if (!support.canShareFiles) {
      setShareFeedback(
        support.reason ||
          'Condivisione multipla nativa non supportata su questo browser. Usa Scarica ZIP o scarica i singoli PNG.'
      );
      return;
    }

    const startNum = batchIndex * SHARE_BATCH_SIZE + 1;
    const endNum = startNum + batch.length - 1;

    try {
      const files = batch.map(
        (img) => new File([img.blob], img.filename, { type: 'image/png' })
      );
      // Pass strictly { files } without title/text for maximum mobile OS/WhatsApp compatibility
      await navigator.share({ files });
      setSharedBatchIndices((prev) =>
        prev.includes(batchIndex) ? prev : [...prev, batchIndex]
      );
      if (shareBatches.length > 1) {
        setShareFeedback(
          `Blocco ${batchIndex + 1} (${startNum}–${endNum}) condiviso. Tocca il blocco successivo per inviare le altre immagini.`
        );
      } else {
        setShareFeedback('Condivisione completata.');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setShareFeedback('Condivisione annullata dall’utente.');
      } else if (
        shareSupport.isEmbeddedIframe &&
        err instanceof Error &&
        (err.name === 'NotAllowedError' || err.name === 'SecurityError')
      ) {
        setShareFeedback(
          'La finestra di anteprima integrata blocca l’invio diretto di file dal dispositivo: apri FICUP sul browser del telefono oppure usa Scarica ZIP.'
        );
      } else {
        setShareFeedback(
          'Questo browser non consente l’invio multiplo diretto di file PNG. Usa Scarica ZIP oppure i singoli PNG qui sotto.'
        );
      }
    }
  };

  const handleShareAll = async () => {
    if (images.length === 0) return;
    const nextPendingIdx = shareBatches.findIndex((_, idx) => !sharedBatchIndices.includes(idx));
    await handleShareBatch(nextPendingIdx >= 0 ? nextPendingIdx : 0);
  };

  const handleShareSingle = async (img: GeneratedExportImage) => {
    setShareFeedback('');
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setShareFeedback('Condivisione nativa non disponibile: usa il pulsante Scarica PNG.');
      return;
    }
    const file = new File([img.blob], img.filename, { type: 'image/png' });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      setShareFeedback('Condivisione file non supportata da questo browser: usa Scarica PNG.');
      return;
    }
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setShareFeedback(
          shareSupport.isEmbeddedIframe
            ? 'La finestra di anteprima blocca la condivisione nativa: usa Scarica PNG o apri l’app sul telefono.'
            : 'Condivisione file non riuscita: scarica il PNG manualmente.'
        );
      }
    }
  };

  const handleDownloadZip = () => {
    if (images.length === 0) return;
    const zipBlob = buildZipArchive(
      images.map((img) => ({ name: img.filename, data: img.bytes }))
    );
    const daysTag =
      selectedDays.length > 0 ? `g_${selectedDays.join('_')}` : 'statistiche';
    triggerBlobDownload(zipBlob, `ficup_hub_${daysTag}.zip`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-export-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#0B1F4D] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F0D27A]">
              Strumento Staff Verificato
            </p>
            <h2
              id="staff-export-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold truncate"
            >
              Esporta e condividi schede Hub
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra esportazione"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {loadingOverview && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B1F4D]" />
              <span>Caricamento giornate disponibili...</span>
            </div>
          )}

          {overviewError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900">
              {overviewError}
            </div>
          )}

          {/* Step 1: Select Matchdays */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0B1F4D]">
                1. Seleziona una o più giornate ({selectedDays.length} selezionate)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectActiveOnly}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1F4D] cursor-pointer"
                >
                  Solo giornata attiva
                </button>
                <button
                  type="button"
                  onClick={handleSelectRecentThree}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1F4D] cursor-pointer"
                >
                  Turno attivo e adiacenti
                </button>
                <button
                  type="button"
                  onClick={handleClearDays}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Azzera
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-13 gap-1.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 max-h-40 overflow-y-auto">
              {dayNumbers.map((day) => {
                const selected = selectedDays.includes(day);
                const isActiveProb = overview?.activeProbFormDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={selected}
                    className={`min-h-[36px] rounded-lg text-xs font-mono-tabular font-bold flex items-center justify-center gap-0.5 transition-colors cursor-pointer border ${
                      selected
                        ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                        : isActiveProb
                          ? 'bg-sky-50 text-[#0284C7] border-sky-300 hover:bg-sky-100'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{day}ª</span>
                    {selected && <Check className="w-3 h-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {overview && (
              <p className="text-[11px] text-slate-500">
                Giornata attiva prob. formazioni:{' '}
                <strong className="text-[#0B1F4D]">{overview.activeProbFormDay}ª</strong> ·
                Calendario corrente:{' '}
                <strong className="text-[#0B1F4D]">{overview.currentDay}ª</strong>
              </p>
            )}
          </div>

          {/* Step 2: Select Datasets */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#0B1F4D]">
              2. Sezioni da includere nei PNG
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={includeProbabili}
                  onChange={(e) => setIncludeProbabili(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0B1F4D]"
                />
                  <span className="text-xs">
                    <strong className="block text-[#0B1F4D]">Probabili formazioni</strong>
                    <span className="text-slate-500">
                      Card social 9:16 con il campo identico all’Hub, ritratti, panchina e ballottaggi
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={includeCalendario}
                    onChange={(e) => setIncludeCalendario(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#0B1F4D]"
                  />
                  <span className="text-xs">
                    <strong className="block text-[#0B1F4D]">Calendario e risultati</strong>
                    <span className="text-slate-500">
                      Card social 9:16 per giornata con orari, punteggi e marcatori
                    </span>
                  </span>
                </label>

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeStatistiche}
                      onChange={(e) => setIncludeStatistiche(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#0B1F4D]"
                    />
                    <span className="text-xs">
                      <strong className="block text-[#0B1F4D]">Statistiche stagionali</strong>
                      <span className="text-slate-500">
                        Classifica social 9:16 per smartphone con ritratti e rendimento
                      </span>
                    </span>
                  </label>
                  {includeStatistiche && (
                    <select
                      value={statsScope}
                      onChange={(e) => setStatsScope(e.target.value as StatsExportScope)}
                      aria-label="Ambito statistiche stagionali"
                      className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B1F4D]"
                    >
                      <option value="top60">Top 60 per Magic Punti (carosello 6 PNG)</option>
                      <option value="role_P">Solo Portieri (P)</option>
                      <option value="role_D">Solo Difensori (D)</option>
                      <option value="role_C">Solo Centrocampisti (C)</option>
                      <option value="role_A">Solo Attaccanti (A)</option>
                      <option value="all">Tutti i calciatori (completo)</option>
                    </select>
                  )}
              </div>
            </div>
          </div>

          {/* Generate Button */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleGeneratePngs()}
              disabled={generating}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#16347A] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{progressLabel || 'Generazione in corso...'}</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  <span>Genera immagini PNG</span>
                </>
              )}
            </button>

            {images.length > 0 && !generating && (
              <span className="text-xs font-semibold text-emerald-700">
                {images.length} immagini PNG pronte per la condivisione manuale
              </span>
            )}
          </div>

          {generationError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900">
              {generationError}
            </div>
          )}

          {generationNotes.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
              {generationNotes.map((note, idx) => (
                <p key={idx}>• {note}</p>
              ))}
            </div>
          )}

          {/* Step 3: Explicit Share / ZIP / Single PNG Actions */}
          {images.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <h3 className="text-sm font-extrabold text-[#0B1F4D]">
                  3. Condividi o scarica ({images.length} PNG)
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleShareAll()}
                    className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
                      shareSupport.canShareFiles
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    <Share2 className="w-4 h-4" />
                    <span>
                      {shareBatches.length > 1
                        ? `Condividi a blocchi (${SHARE_BATCH_SIZE} alla volta)`
                        : `Condividi immagini (${images.length})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#C69214] hover:bg-[#B07E0E] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                    <span>Scarica ZIP ({images.length} PNG)</span>
                  </button>
                </div>
              </div>

              {shareBatches.length > 1 && shareSupport.canShareFiles && (
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <p className="text-xs font-semibold text-emerald-950">
                    I dispositivi mobili limitano l’invio diretto a {SHARE_BATCH_SIZE} PNG per volta: seleziona un blocco per inviarlo su WhatsApp o TikTok.
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {shareBatches.map((batch, idx) => {
                      const startNum = idx * SHARE_BATCH_SIZE + 1;
                      const endNum = startNum + batch.length - 1;
                      const done = sharedBatchIndices.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleShareBatch(idx)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                            done
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-[#0B1F4D] border-emerald-300 hover:bg-emerald-100'
                          }`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                          <span>
                            Invia {startNum}–{endNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {shareFeedback && (
                <p className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700">
                  {shareFeedback}
                </p>
              )}

              {!shareSupport.canShareFiles && !shareFeedback && shareSupport.reason && (
                <p className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
                  {shareSupport.reason}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="relative group h-60 bg-slate-100 border-b border-slate-200 overflow-hidden cursor-pointer p-1.5 flex items-center justify-center"
                      aria-label={`Ingrandisci anteprima ${img.title}`}
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.title}
                        className="w-full h-full object-contain rounded shadow-xs"
                      />
                      <span className="absolute right-2 bottom-2 w-8 h-8 rounded-lg bg-slate-900/75 text-white flex items-center justify-center opacity-90 group-hover:opacity-100">
                        <ZoomIn className="w-4 h-4" />
                      </span>
                    </button>

                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0B1F4D] truncate">
                          {img.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {img.subtitle} · {img.width}×{img.height}px
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => triggerBlobDownload(img.blob, img.filename)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-[#0B1F4D] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Scarica PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShareSingle(img)}
                          title="Condividi singolo PNG"
                          aria-label={`Condividi ${img.title}`}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-emerald-700 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/85 flex flex-col p-3 sm:p-6"
          onClick={() => setPreviewImage(null)}
        >
          <div className="flex items-center justify-between gap-3 text-white pb-3 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{previewImage.title}</p>
              <p className="text-xs text-slate-300 truncate">{previewImage.filename}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => triggerBlobDownload(previewImage.blob, previewImage.filename)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#C69214] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Scarica PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Chiudi anteprima"
                className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-auto flex items-start justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImage.dataUrl}
              alt={previewImage.title}
              className="max-w-full h-auto rounded-lg shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
