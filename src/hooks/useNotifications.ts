import { useCallback, useEffect, useState } from 'react';
import { ALERT_LEVEL_ORDER, ALERT_META } from '../data/regions';
import type {
  AlertLevel,
  MunicipalityStatusResponse,
  NotificationLogEntry,
  NotificationSettings,
} from '../types';

const SETTINGS_KEY = 'allerta_comune_notif_settings_v1';
const LOG_KEY = 'allerta_comune_notif_log_v1';
const SENT_KEYS_KEY = 'allerta_comune_sent_keys_v1';

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: false,
  minLevel: 'yellow',
  checkIntervalMinutes: 30,
  notifyMeteoAlarm: true,
  soundEnabled: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useNotifications() {
  const isSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    isSupported ? Notification.permission : 'denied'
  );
  const [settings, setSettings] = useState<NotificationSettings>(() =>
    readStorage(SETTINGS_KEY, DEFAULT_SETTINGS)
  );
  const [log, setLog] = useState<NotificationLogEntry[]>(() =>
    readStorage(LOG_KEY, [])
  );

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(0, 40)));
    } catch {
      // Ignore quota errors
    }
  }, [log]);

  const showNativeNotification = useCallback(
    async (title: string, body: string, tag: string) => {
      if (!isSupported || Notification.permission !== 'granted') return false;
      try {
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.getRegistration();
          if (registration && typeof registration.showNotification === 'function') {
            await registration.showNotification(title, {
              body,
              tag,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              lang: 'it',
              silent: !settings.soundEnabled,
            });
            return true;
          }
        }
        new Notification(title, {
          body,
          tag,
          icon: '/pwa-192x192.png',
          silent: !settings.soundEnabled,
        });
        return true;
      } catch {
        return false;
      }
    },
    [isSupported, settings.soundEnabled]
  );

  const requestPermissionAndEnable = useCallback(async (): Promise<{ ok: boolean; reason?: string }> => {
    if (!isSupported) {
      return {
        ok: false,
        reason: 'Questo browser non supporta le notifiche web. Su Android usa Chrome e aggiungi l’app alla schermata Home.',
      };
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        setSettings((prev) => ({ ...prev, enabled: true }));
        return { ok: true };
      }
      if (result === 'denied') {
        setSettings((prev) => ({ ...prev, enabled: false }));
        return {
          ok: false,
          reason: 'Le notifiche risultano bloccate nelle impostazioni del browser. Abilitale dalle impostazioni del sito per ricevere gli avvisi.',
        };
      }
      return { ok: false, reason: 'Autorizzazione non concessa.' };
    } catch {
      return { ok: false, reason: 'Impossibile richiedere il permesso notifiche.' };
    }
  }, [isSupported]);

  const updateSettings = useCallback((patch: Partial<NotificationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const appendLog = useCallback((entry: NotificationLogEntry) => {
    setLog((prev) => [entry, ...prev].slice(0, 40));
  }, []);

  const clearLog = useCallback(() => {
    setLog([]);
    try {
      localStorage.removeItem(SENT_KEYS_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const sendTestNotification = useCallback(
    async (municipalityName?: string) => {
      const target = municipalityName || 'il tuo comune';
      const title = `Italia Meteo Allerta Live · Test notifiche`;
      const body = `Notifiche push attive per ${target}. Riceverai un avviso appena viene emessa un’allerta ${ALERT_META[settings.minLevel].shortLabel.toLowerCase()} o superiore.`;

      const delivered = await showNativeNotification(title, body, `test-${Date.now()}`);
      appendLog({
        id: `test-${Date.now()}`,
        municipalityName: municipalityName || 'Sistema',
        title,
        body,
        level: settings.minLevel,
        day: 'test',
        createdAt: new Date().toISOString(),
        source: delivered ? 'Notifica push inviata' : 'Registro in-app',
      });
      return delivered;
    },
    [appendLog, settings.minLevel, showNativeNotification]
  );

  const evaluateStatusForNotifications = useCallback(
    async (status: MunicipalityStatusResponse) => {
      if (!settings.enabled || permission !== 'granted') return;

      const sentKeys = new Set<string>(readStorage<string[]>(SENT_KEYS_KEY, []));
      let updated = false;

      const checks: Array<{ day: 'oggi' | 'domani'; level: AlertLevel; zone?: string }> = [
        { day: 'oggi', level: status.highestLevelToday, zone: status.dpcToday?.zoneName },
        { day: 'domani', level: status.highestLevelTomorrow, zone: status.dpcTomorrow?.zoneName },
      ];

      for (const item of checks) {
        if (item.level === 'green') continue;
        if (ALERT_LEVEL_ORDER[item.level] < ALERT_LEVEL_ORDER[settings.minLevel]) continue;

        const dedupeKey = `${status.bulletin.timestamp}|${status.municipality.name}|${item.day}|${item.level}`;
        if (sentKeys.has(dedupeKey)) continue;

        const meta = ALERT_META[item.level];
        const title = `${meta.title} (${item.day}) · ${status.municipality.name}`;
        const bodyParts = [meta.criticalityLabel];
        if (item.zone) bodyParts.push(`Zona: ${item.zone}`);
        if (settings.notifyMeteoAlarm && status.meteoAlarmWarnings.length > 0) {
          bodyParts.push(status.meteoAlarmWarnings.map((w) => w.eventIt).slice(0, 2).join(', '));
        }
        const body = bodyParts.join(' · ');

        await showNativeNotification(title, body, dedupeKey);
        appendLog({
          id: `${dedupeKey}-${Date.now()}`,
          municipalityName: status.municipality.name,
          title,
          body,
          level: item.level,
          day: item.day,
          createdAt: new Date().toISOString(),
          source: 'Protezione Civile / MeteoAlarm',
        });

        sentKeys.add(dedupeKey);
        updated = true;
      }

      if (updated) {
        try {
          const compact = Array.from(sentKeys).slice(-120);
          localStorage.setItem(SENT_KEYS_KEY, JSON.stringify(compact));
        } catch {
          // Ignore
        }
      }
    },
    [appendLog, permission, settings, showNativeNotification]
  );

  return {
    isSupported,
    permission,
    settings,
    log,
    requestPermissionAndEnable,
    updateSettings,
    clearLog,
    sendTestNotification,
    evaluateStatusForNotifications,
  };
}
