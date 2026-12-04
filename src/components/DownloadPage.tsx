import { ArrowLeft, Download, ShieldCheck, Smartphone, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { FicupLogo } from './FicupLogo';

export function DownloadPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-[#C69214] selection:text-white">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Torna al Portale FICUP
          </a>
          <div className="inline-flex items-center gap-2">
            <FicupLogo size="sm" className="bg-white p-0.5" />
            <span className="font-display font-bold text-sm tracking-tight text-white">
              FICUP 26/27
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl mx-auto px-4 py-10 sm:py-16 w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-10 shadow-2xl relative overflow-hidden"
        >
          {/* Background decorative glow */}
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-[#C69214]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-3 mb-6">
            <span className="inline-flex items-center gap-1.5 bg-[#C69214]/20 text-[#E5AB1C] border border-[#C69214]/30 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
              <Smartphone className="w-3.5 h-3.5" />
              App Ufficiale Android
            </span>
            <span className="text-xs font-mono text-slate-400">v1.0.0</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight text-white mb-4">
            Scarica l'App FICUP 26/27
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed mb-8">
            Installa l'applicazione ufficiale FICUP direttamente sul tuo dispositivo Android per accedere a tutte le funzioni, l'area staff e le notifiche in tempo reale, senza passare dal Play Store.
          </p>

          {/* CTA Download Button */}
          <div className="mb-10">
            <a
              href="/download/ficup-release.apk"
              download="ficup-release.apk"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 bg-[#C69214] hover:bg-[#b07f10] text-slate-950 font-bold px-8 py-4 rounded-xl shadow-lg shadow-[#C69214]/20 text-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Download className="w-6 h-6" />
              SCARICA FICUP (APK UFFICIALE)
            </a>
            <p className="mt-3 text-xs text-slate-400">
              File: <code className="text-[#E5AB1C] font-mono">ficup-release.apk</code> • Dimensione: ~4.4 MB • SHA256 verificato
            </p>
          </div>

          {/* Verification Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white mb-1">Firmato e Sicuro</h3>
                <p className="text-xs text-slate-400">
                  Certificato ufficiale FICUP con Digital Asset Links attivo e verificato.
                </p>
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white mb-1">Zero Dati Personali</h3>
                <p className="text-xs text-slate-400">
                  Nessuna richiesta di credenziali superflue o tracciamento pubblicitario.
                </p>
              </div>
            </div>
          </div>

          {/* Installation Instructions */}
          <div className="border-t border-slate-800 pt-8">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-slate-800 text-[#C69214] inline-flex items-center justify-center text-sm font-mono">?</span>
              Istruzioni per l'installazione su Android
            </h2>

            <ol className="space-y-3 text-sm text-slate-300 list-decimal list-inside">
              <li className="pl-1">
                Ticca il pulsante <strong className="text-white">SCARICA FICUP</strong> per avviare il download del file APK.
              </li>
              <li className="pl-1">
                Se il browser mostra un avviso di sicurezza sui file sconosciuti, tocca <strong className="text-white">"Scarica comunque"</strong> o <strong className="text-white">"Consenti"</strong>.
              </li>
              <li className="pl-1">
                A download completato, apri il file <code className="text-slate-200 font-mono">ficup-release.apk</code> dalla barra delle notifiche o dalla cartella Download.
              </li>
              <li className="pl-1">
                Se richiesto dal sistema, autorizza l'installazione da questa sorgente nelle <strong className="text-white">Impostazioni</strong> del dispositivo, quindi torna indietro e procedi con l'installazione.
              </li>
            </ol>

            <div className="mt-6 bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3 text-amber-200/90 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <p>
                Nota: L'app si collega direttamente a <strong className="text-white">https://ficup.web.app</strong> offrendo un'esperienza nativa a schermo intero senza barre di navigazione del browser.
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        © 2026/2027 Fanta Italia Cup (FICUP) • Tutti i diritti riservati.
      </footer>
    </div>
  );
}
