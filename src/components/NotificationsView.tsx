import { Bell, BellOff, CheckCircle2, Moon, Send, Smartphone, Sun, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ALERT_META } from '../data/regions';
import type { AlertLevel, NotificationLogEntry, NotificationSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

type ThemeMode = 'system' | 'light' | 'dark';

interface NotificationsViewProps {
  isSupported: boolean;
  permission: NotificationPermission;
  pushActive?: boolean;
  settings: NotificationSettings;
  log: NotificationLogEntry[];
  activeMunicipalityName?: string;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onRequestPermission: () => Promise<{ ok: boolean; reason?: string; pushOk?: boolean }>;
  onDisable?: () => Promise<void>;
  onUpdateSettings: (patch: Partial<NotificationSettings>) => void;
  onSendTest: () => Promise<boolean>;
  onClearLog: () => void;
}

export function NotificationsView({
  isSupported,
  permission,
  pushActive = false,
  settings,
  log,
  activeMunicipalityName,
  theme,
  onThemeChange,
  onRequestPermission,
  onDisable,
  onUpdateSettings,
  onSendTest,
  onClearLog,
}: NotificationsViewProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const handleToggleEnabled = async () => {
    setFeedback(null);
    if (settings.enabled && permission === 'granted') {
      if (onDisable) await onDisable();
      else onUpdateSettings({ enabled: false });
      setFeedback('Notifiche disattivate.');
      return;
    }
    const res = await onRequestPermission();
    if (res.ok) {
      setFeedback(
        res.pushOk
          ? 'Notifiche push in background attivate: riceverai gli avvisi anche ad app chiusa.'
          : 'Notifiche locali attivate (ad app aperta). Verifica che le notifiche del sistema Android siano consentite.'
      );
    } else if (res.reason) {
      setFeedback(res.reason);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    const delivered = await onSendTest();
    setTesting(false);
    setFeedback(
      delivered
        ? pushActive
          ? 'Notifica push reale inviata dal server al dispositivo.'
          : 'Notifica di test inviata al sistema Android / browser.'
        : 'Avviso registrato nello storico qui sotto. Attiva prima le notifiche del browser per riceverlo come pop-up.'
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Notifiche e impostazioni
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Configura gli avvisi push di allerta meteo per i tuoi comuni salvati.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Permission & controls */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-5 civic-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  {settings.enabled && permission === 'granted' ? (
                    <Bell className="w-5 h-5 text-[#0B4F8C] dark:text-sky-400" />
                  ) : (
                    <BellOff className="w-5 h-5 text-slate-400" />
                  )}
                  <span>Notifiche di allerta meteo</span>
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {!isSupported
                    ? 'Il browser in uso non supporta le notifiche web.'
                    : permission === 'granted' && settings.enabled && pushActive
                    ? 'Push attive anche ad app chiusa: il server controlla i bollettini ogni 15 minuti.'
                    : permission === 'granted' && settings.enabled
                    ? 'Attive ad app aperta: premi «Disattiva» e poi «Attiva notifiche» per abilitare le push in background.'
                    : permission === 'denied'
                    ? 'Bloccate dal browser: sblocca il permesso nelle impostazioni del sito.'
                    : 'Attiva le notifiche per ricevere avvisi immediati anche ad app chiusa.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleEnabled}
                disabled={!isSupported}
                className={`min-h-[44px] px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  settings.enabled && permission === 'granted'
                    ? 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    : 'bg-[#0B4F8C] text-white hover:bg-[#083D6D]'
                }`}
              >
                {settings.enabled && permission === 'granted' ? 'Disattiva' : 'Attiva notifiche'}
              </button>
            </div>

            {feedback && (
              <p className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                {feedback}
              </p>
            )}

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                  Soglia minima di avviso
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['yellow', 'Gialla o superiore'],
                      ['orange', 'Arancione o Rossa'],
                      ['red', 'Solo Rossa'],
                    ] as Array<[AlertLevel, string]>
                  ).map(([lv, label]) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => onUpdateSettings({ minLevel: lv })}
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        settings.minLevel === lv
                          ? `${ALERT_META[lv].surfaceClass} ${ALERT_META[lv].borderClass}`
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Frequenza controllo automatico
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pushActive
                      ? 'Con push attive il server controlla ogni 15 minuti anche ad app chiusa'
                      : 'Mentre l’app è aperta'}
                  </p>
                </div>
                <select
                  value={settings.checkIntervalMinutes}
                  onChange={(e) => onUpdateSettings({ checkIntervalMinutes: Number(e.target.value) })}
                  className="min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <option value={15}>Ogni 15 min</option>
                  <option value={30}>Ogni 30 min</option>
                  <option value={60}>Ogni ora</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Includi avvisi vento, neve e mareggiate
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Dati CAP regionali forniti da MeteoAlarm
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifyMeteoAlarm}
                  onChange={(e) => onUpdateSettings({ notifyMeteoAlarm: e.target.checked })}
                  className="w-5 h-5 accent-[#0B4F8C] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Suono di notifica
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Rispetta la modalità silenziosa del telefono
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                  className="w-5 h-5 accent-[#0B4F8C] cursor-pointer"
                />
              </label>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>Invia notifica di test</span>
              </button>
              {activeMunicipalityName && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Comune attivo: {activeMunicipalityName}
                </span>
              )}
            </div>
          </section>

          {/* Theme & Appearance */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Aspetto dell’app
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  ['system', 'Sistema', Smartphone],
                  ['light', 'Chiaro', Sun],
                  ['dark', 'Scuro', Moon],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onThemeChange(mode)}
                  className={`min-h-[44px] px-3 inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    theme === mode
                      ? 'bg-[#0B4F8C]/10 border-[#0B4F8C] text-[#0B4F8C] dark:bg-sky-400/15 dark:border-sky-400 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Android Install + Notification History */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Installazione su Android
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Italia Meteo Allerta Live è una Progressive Web App: puoi installarla direttamente sul tuo telefono Android dalla schermata di Chrome come un’app vera e propria.
            </p>
            <div className="mt-4">
              <PWAInstallButton />
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Nota: i browser web inviano notifiche locali mentre l’app è aperta o in memoria. Per ricevere avvisi urgenti anche a telefono bloccato e senza connessione browser attiva, verifica sempre anche il canale ufficiale della tua Protezione Civile regionale o IT-Alert.
            </p>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Storico avvisi ({log.length})
              </h2>
              {log.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLog}
                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Svuota</span>
                </button>
              )}
            </div>

            {log.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Nessuna notifica registrata finora.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto pr-1">
                {log.map((entry) => (
                  <div key={entry.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={`text-sm font-semibold ${ALERT_META[entry.level].textClass}`}>
                        {entry.title}
                      </p>
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                        {new Date(entry.createdAt).toLocaleTimeString('it-IT', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {entry.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
