import {
  AlertTriangle,
  Clock,
  Newspaper,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import editorialStadiumImg from '../assets/images/ficup_editorial_stadium_1794899930151.jpg';
import {
  loadClubLogoIndex,
  matchClubLogoFromIndex,
  type ClubLogoIndex,
  type ClubLogoMatch,
} from '../lib/clubLogos';
import {
  fetchOfficialFootballNews,
  NEWS_AUTO_REFRESH_INTERVAL_MS,
  readStaleNewsCache,
  type OfficialNewsArticle,
  type OfficialNewsFeedPayload,
} from '../lib/newsFeedClient';

const INITIAL_VISIBLE_ARTICLES = 7; // 1 Lead Story + 6 grid cards

function formatArticleDateTime(iso: string | null, fallbackRaw: string): string {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('it-IT', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    }
  }
  return fallbackRaw || 'Data non disponibile';
}

function formatUpdateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

function formatCategoryLabel(categories: string[]): string {
  if (!Array.isArray(categories) || categories.length === 0) {
    return 'Calcio';
  }
  const first = categories[0];
  const segments = first
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length >= 2 && segments[0].toLowerCase() === 'calcio') {
    return segments.slice(1).join(' · ');
  }
  return segments.join(' · ') || 'Calcio';
}

function buildImageCandidates(imageUrl: string | null): string[] {
  if (!imageUrl) {
    return [editorialStadiumImg];
  }
  const candidates = new Set<string>([imageUrl]);
  const cropMatch = imageUrl.match(
    /^(https:\/\/dimages2\.gazzettaobjects\.it\/files\/)image_\d+_\d+\/(.+)$/i
  );
  if (cropMatch) {
    const [, prefix, suffix] = cropMatch;
    candidates.add(`${prefix}image_640_384/${suffix}`);
    candidates.add(`${prefix}image_618_349/${suffix}`);
  }
  candidates.add(editorialStadiumImg);
  return Array.from(candidates);
}

interface ArticleMediaProps {
  imageUrl: string | null;
  title: string;
  aspectClass: string;
  priority?: boolean;
}

function NewsArticleMedia({
  imageUrl,
  title,
  aspectClass,
  priority = false,
}: ArticleMediaProps) {
  const candidates = useMemo(() => buildImageCandidates(imageUrl), [imageUrl]);
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [imageUrl]);

  const activeSrc = candidates[Math.min(candidateIdx, candidates.length - 1)] || editorialStadiumImg;
  const isFallbackCover = activeSrc === editorialStadiumImg;

  const handleAdvanceCandidate = useCallback(() => {
    setCandidateIdx((prev) => (prev < candidates.length - 1 ? prev + 1 : prev));
  }, [candidates.length]);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-slate-100 border-b border-slate-200/80 lg:border-b-0`}
    >
      <img
        key={activeSrc}
        src={activeSrc}
        alt={title}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth === 0) {
            handleAdvanceCandidate();
          }
        }}
        onError={handleAdvanceCandidate}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
      />
      {isFallbackCover && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F4D]/45 via-transparent to-transparent"
        />
      )}
    </div>
  );
}

interface ClubCrestBadgeProps {
  match: ClubLogoMatch;
}

function ClubCrestBadge({ match }: ClubCrestBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [match.pngUrl]);

  if (imgFailed) {
    return null;
  }

  return (
    <div
      title={`Stemma ${match.cleanName}`}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-2 py-1 min-w-0 max-w-full"
    >
      <span className="w-6 h-6 rounded-md bg-white border border-slate-200/90 p-0.5 flex items-center justify-center shrink-0">
        <img
          src={match.pngUrl}
          alt={`Stemma ${match.cleanName}`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </span>
      <span className="text-[11px] font-bold text-[#0B1F4D] truncate">
        {match.cleanName}
      </span>
    </div>
  );
}

export function NewsFeedSection() {
  const initialStale = useMemo(() => readStaleNewsCache(), []);
  const [feed, setFeed] = useState<OfficialNewsFeedPayload | null>(initialStale);
  const [logoIndex, setLogoIndex] = useState<ClubLogoIndex | null>(null);
  const [loading, setLoading] = useState(!initialStale);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showAllArticles, setShowAllArticles] = useState(false);

  const lastSuccessfulFetchMsRef = useRef<number>(
    initialStale?.fetchedAtIso ? Date.parse(initialStale.fetchedAtIso) || 0 : 0
  );
  const hasFeedRef = useRef<boolean>(Boolean(initialStale));
  const isFetchingRef = useRef(false);

  const loadFeed = useCallback(async (bypassCache = false, silentBackground = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (!silentBackground) {
      setRefreshing(true);
    }
    if (!hasFeedRef.current && !silentBackground) {
      setLoading(true);
    }

    try {
      const nextFeed = await fetchOfficialFootballNews(bypassCache);
      setFeed(nextFeed);
      hasFeedRef.current = true;
      setErrorMessage(null);
      lastSuccessfulFetchMsRef.current = Date.now();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Notizie calcio momentaneamente non raggiungibili.';
      setErrorMessage(msg);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void loadClubLogoIndex()
      .then((idx) => {
        if (!cancelled) {
          setLogoIndex(idx);
        }
      })
      .catch(() => {
        // Keep news feed working cleanly even if club crest dataset is unavailable
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void loadFeed(false, Boolean(initialStale));

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void loadFeed(true, true);
    }, NEWS_AUTO_REFRESH_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastSuccessfulFetchMsRef.current;
        if (elapsed >= NEWS_AUTO_REFRESH_INTERVAL_MS) {
          void loadFeed(true, true);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [initialStale, loadFeed]);

  const articles = feed?.articles ?? [];

  const matchedLogosByArticleId = useMemo(() => {
    const map = new Map<string, ClubLogoMatch>();
    if (!logoIndex) return map;
    for (const article of articles) {
      const match = matchClubLogoFromIndex(logoIndex, {
        title: article.title,
        description: article.description,
        categories: article.categories,
      });
      if (match) {
        map.set(article.id, match);
      }
    }
    return map;
  }, [articles, logoIndex]);

  const visibleArticles = showAllArticles
    ? articles
    : articles.slice(0, INITIAL_VISIBLE_ARTICLES);
  const leadArticle: OfficialNewsArticle | null = visibleArticles[0] ?? null;
  const secondaryArticles = visibleArticles.slice(1);

  return (
    <section
      id="notizie-calcio"
      className="scroll-mt-20 bg-white border-b border-slate-200 py-16 sm:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10">
        {/* Section Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-slate-200 pb-6">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C69214]">
              Rassegna Calcistica · FICUP
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.5rem] font-black tracking-tight text-[#0B1F4D] leading-[1.12]">
              Ultime notizie dal mondo del calcio
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Tutte le principali notizie, risultati e aggiornamenti sul calcio italiano ed europeo in tempo reale.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 flex items-center gap-2 min-h-[44px]">
              <Clock className="w-4 h-4 text-[#0284C7] shrink-0" />
              <div className="leading-tight">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  Ultimo aggiornamento
                </p>
                <p className="font-mono-tabular font-bold text-[#0B1F4D]">
                  {formatUpdateTime(feed?.fetchedAtIso ?? null)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadFeed(true, false)}
              disabled={refreshing}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 hover:border-[#0B1F4D]/30 disabled:opacity-60 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 text-[#0284C7] ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? 'Aggiornamento…' : 'Aggiorna'}</span>
            </button>
          </div>
        </div>

        {/* Unreachable Feed Banner (keeps loaded articles visible when cached) */}
        {errorMessage && (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p className="font-bold text-[#0B1F4D]">
                  {articles.length > 0
                    ? 'Aggiornamento momentaneamente non riuscito: visualizzi le ultime notizie caricate.'
                    : 'Notizie momentaneamente non raggiungibili.'}
                </p>
                <p className="text-slate-600">
                  {errorMessage} Riprova tra qualche istante.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadFeed(true, false)}
              disabled={refreshing}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#153985] transition-colors shrink-0 cursor-pointer"
            >
              Riprova ora
            </button>
          </div>
        )}

        {/* Initial Loading Skeleton */}
        {loading && articles.length === 0 && (
          <div className="space-y-6" aria-label="Caricamento notizie calcio">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 h-72 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 h-80 animate-pulse"
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty Fallback When Zero Articles Available */}
        {!loading && articles.length === 0 && !errorMessage && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3">
            <Newspaper className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-display text-lg font-bold text-[#0B1F4D]">
              Nessuna notizia disponibile al momento
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Nessun articolo recente disponibile in questo momento. Riprova tra qualche istante.
            </p>
          </div>
        )}

        {/* Lead Story */}
        {leadArticle && (
          <article className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300 grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 overflow-hidden">
              <NewsArticleMedia
                imageUrl={leadArticle.imageUrl}
                title={leadArticle.title}
                aspectClass="aspect-[16/10] lg:h-full lg:aspect-auto lg:min-h-[320px]"
                priority
              />
            </div>

            <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                    {formatCategoryLabel(leadArticle.categories)}
                  </span>
                  <time
                    dateTime={leadArticle.publishedAtIso ?? undefined}
                    className="font-mono-tabular text-[11px] font-semibold text-slate-500"
                  >
                    {formatArticleDateTime(leadArticle.publishedAtIso, leadArticle.pubDateRaw)}
                  </time>
                </div>

                {matchedLogosByArticleId.get(leadArticle.id) && (
                  <div className="pt-0.5">
                    <ClubCrestBadge match={matchedLogosByArticleId.get(leadArticle.id)!} />
                  </div>
                )}

                <h3 className="font-display text-xl sm:text-2xl lg:text-[1.65rem] font-extrabold text-[#0B1F4D] leading-snug">
                  {leadArticle.title}
                </h3>

                {leadArticle.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {leadArticle.description}
                  </p>
                )}
              </div>
            </div>
          </article>
        )}

        {/* Secondary Responsive News Grid */}
        {secondaryArticles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {secondaryArticles.map((article) => {
              const matchedCrest = matchedLogosByArticleId.get(article.id);
              return (
                <article
                  key={article.id}
                  className="group rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
                >
                  <div>
                    <NewsArticleMedia
                      imageUrl={article.imageUrl}
                      title={article.title}
                      aspectClass="aspect-[16/10]"
                    />

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-[#0284C7] truncate">
                          {formatCategoryLabel(article.categories)}
                        </span>
                        <time
                          dateTime={article.publishedAtIso ?? undefined}
                          className="font-mono-tabular font-semibold text-slate-500 shrink-0"
                        >
                          {formatArticleDateTime(article.publishedAtIso, article.pubDateRaw)}
                        </time>
                      </div>

                      {matchedCrest && (
                        <div>
                          <ClubCrestBadge match={matchedCrest} />
                        </div>
                      )}

                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0B1F4D] leading-snug">
                        {article.title}
                      </h3>

                      {article.description && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {article.description}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Show More / Less Toggle */}
        {articles.length > INITIAL_VISIBLE_ARTICLES && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setShowAllArticles((prev) => !prev)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-[#0B1F4D] hover:bg-slate-50 hover:border-[#0B1F4D]/40 transition-colors cursor-pointer"
            >
              {showAllArticles
                ? 'Mostra meno notizie'
                : `Mostra tutte le notizie (${articles.length})`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
