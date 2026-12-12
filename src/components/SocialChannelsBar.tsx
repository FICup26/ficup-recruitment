import React from 'react';

export interface FicupSocialChannel {
  id: string;
  name: string;
  subtitle: string;
  href: string;
  ariaLabel: string;
  icon: React.ReactNode;
}

function TikTokSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  );
}

function InstagramSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 5.004 3.657 9.152 8.438 9.88v-6.987h-2.54V12.02h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562v1.896h2.773l-.443 2.89h-2.33v6.987C18.343 21.17 22 17.021 22 12.017 22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function ThreadsSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
      <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.182C9.8 6.265 11.179 5.7 12.66 5.7h.044c3.413.022 5.317 2.094 5.424 5.844.175.084.345.174.51.27 1.38.798 2.341 1.933 2.828 3.314.666 1.89.566 4.65-1.622 6.794-1.855 1.816-4.08 2.607-7.658 2.633zm.365-9.825c-1.08.062-2.664.44-2.578 1.988.057 1.033 1.073 1.636 2.264 1.57 1.464-.079 2.861-.933 3.161-3.309a11.33 11.33 0 0 0-2.847-.249z" />
    </svg>
  );
}

function RedditSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5.8 11.33c.02.14.03.29.03.44 0 2.25-2.62 4.08-5.84 4.08-3.23 0-5.84-1.83-5.84-4.08 0-.15.01-.3.04-.44-.48-.21-.8-.69-.8-1.24 0-.75.61-1.36 1.36-1.36.36 0 .7.14.95.39.96-.67 2.26-1.1 3.71-1.15l.74-3.48c.04-.19.22-.32.41-.28l2.48.53c.19-.36.57-.61 1.01-.61.63 0 1.14.51 1.14 1.14s-.51 1.14-1.14 1.14c-.61 0-1.11-.48-1.14-1.08l-2.14-.46-.64 3.01c1.41.06 2.68.49 3.63 1.14.25-.24.58-.38.94-.38.75 0 1.36.61 1.36 1.36 0 .56-.33 1.04-.81 1.24zM9.8 12.75c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1zm4.4 0c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1zm-4.15 3.16c.66.66 1.89.71 1.95.71s1.29-.05 1.95-.71a.35.35 0 0 0-.49-.5c-.43.43-1.34.47-1.46.47-.12 0-1.03-.04-1.46-.47a.35.35 0 0 0-.49.5z" />
    </svg>
  );
}

export const FICUP_SOCIAL_CHANNELS: readonly FicupSocialChannel[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    subtitle: '@fanta.italia.cup',
    href: 'https://www.tiktok.com/@fanta.italia.cup',
    ariaLabel: 'Seguici su TikTok (@fanta.italia.cup)',
    icon: <TikTokSvg />,
  },
  {
    id: 'instagram',
    name: 'Instagram',
    subtitle: '@ficupfischietto',
    href: 'https://www.instagram.com/ficupfischietto',
    ariaLabel: 'Seguici su Instagram (@ficupfischietto)',
    icon: <InstagramSvg />,
  },
  {
    id: 'facebook',
    name: 'Facebook',
    subtitle: 'Pagina Ufficiale',
    href: 'https://www.facebook.com/61578978517721',
    ariaLabel: 'Visita la pagina Facebook ufficiale FICUP',
    icon: <FacebookSvg />,
  },
  {
    id: 'threads',
    name: 'Threads',
    subtitle: '@ficup_fischietto',
    href: 'https://www.threads.com/@ficup_fischietto',
    ariaLabel: 'Seguici su Threads (@ficup_fischietto)',
    icon: <ThreadsSvg />,
  },
  {
    id: 'reddit-fantacalcio',
    name: 'Reddit Fantacalcio',
    subtitle: 'r/fantacalcio_IT',
    href: 'https://www.reddit.com/r/fantacalcio_IT/',
    ariaLabel: 'Visita la community Reddit r/fantacalcio_IT',
    icon: <RedditSvg />,
  },
  {
    id: 'reddit-calcio',
    name: 'Reddit Calcio',
    subtitle: 'r/Calcio',
    href: 'https://www.reddit.com/r/Calcio/',
    ariaLabel: 'Visita la community Reddit r/Calcio',
    icon: <RedditSvg />,
  },
] as const;

interface SocialChannelsBarProps {
  variant?: 'home' | 'footer';
}

export function SocialChannelsBar({ variant = 'home' }: SocialChannelsBarProps) {
  if (variant === 'footer') {
    return (
      <div className="space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Canali Social Ufficiali
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {FICUP_SOCIAL_CHANNELS.map((ch) => (
            <a
              key={ch.id}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={ch.ariaLabel}
              title={`${ch.name} (${ch.subtitle})`}
              className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-[#0B1F4D] hover:bg-[#0B1F4D] hover:text-white hover:border-[#0B1F4D] hover:-translate-y-0.5 active:scale-95 transition-all inline-flex items-center justify-center shadow-2xs"
            >
              {ch.icon}
            </a>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Canali social ufficiali FICUP"
      className="bg-slate-50/80 border-b border-slate-200 py-8 sm:py-10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C69214]">
            FICUP Community · Canali Ufficiali
          </p>
          <h2 className="font-display text-lg sm:text-xl font-black text-[#0B1F4D]">
            Segui FANTA ITALIA CUP sui canali ufficiali
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2.5">
          {FICUP_SOCIAL_CHANNELS.map((ch) => (
            <a
              key={ch.id}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={ch.ariaLabel}
              className="group min-h-[46px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0B1F4D] hover:bg-[#0B1F4D] text-[#0B1F4D] hover:text-white transition-all inline-flex items-center gap-2.5 shadow-2xs"
            >
              <span className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-white/15 text-[#0B1F4D] group-hover:text-[#FDE68A] inline-flex items-center justify-center shrink-0 transition-colors">
                {ch.icon}
              </span>
              <span className="flex flex-col leading-tight min-w-0">
                <span className="text-xs font-extrabold truncate">{ch.name}</span>
                <span className="text-[10px] font-medium text-slate-500 group-hover:text-slate-200 truncate">
                  {ch.subtitle}
                </span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
