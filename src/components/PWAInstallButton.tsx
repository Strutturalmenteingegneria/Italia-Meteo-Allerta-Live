import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'min-h-[40px] px-3 text-xs bg-[#0B4F8C]/10 text-[#0B4F8C] hover:bg-[#0B4F8C]/15 dark:bg-sky-400/15 dark:text-sky-300'
            : 'min-h-[44px] px-4 text-sm bg-[#0B4F8C] text-white hover:bg-[#083D6D]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Installa app</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'min-h-[40px] px-3 text-xs border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            : 'min-h-[44px] px-4 text-sm border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Installa su Android</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Come installare Italia Meteo Allerta Live"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'Installa su iPhone o iPad' : 'Installa come app Android'}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Aggiungi Italia Meteo Allerta Live alla schermata Home per aprirla a schermo intero e gestire rapidamente le notifiche.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Chiudi finestra"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">1.</span>
                  <span>
                    Tocca il pulsante <strong className="inline-flex items-center gap-1 font-semibold">Condividi <Share className="w-3.5 h-3.5" /></strong> nella barra di Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">2.</span>
                  <span>Scorri verso il basso e seleziona <strong>Aggiungi alla schermata Home</strong>.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">3.</span>
                  <span>Conferma con <strong>Aggiungi</strong> in alto a destra.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">1.</span>
                  <span>Apri questa pagina in <strong>Google Chrome</strong> sul tuo smartphone Android.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">2.</span>
                  <span>Tocca il menu con i tre puntini (⋮) in alto a destra.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0B4F8C] dark:text-sky-400 mt-0.5">3.</span>
                  <span>Seleziona <strong>Installa app</strong> oppure <strong>Aggiungi a schermata Home</strong>.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg bg-[#0B4F8C] text-white text-sm font-medium hover:bg-[#083D6D] transition-colors cursor-pointer"
            >
              Ho capito
            </button>
          </div>
        </div>
      )}
    </>
  );
}
