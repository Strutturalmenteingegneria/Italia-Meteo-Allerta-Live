import { useCallback, useEffect, useRef, useState } from 'react';
import { ALERT_LEVEL_ORDER, ALERT_META } from '../data/regions';
import type {
  AlertLevel,
  MunicipalityStatusResponse,
  NotificationLogEntry,
  NotificationSettings,
  SavedMunicipality,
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

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function canUsePush(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    // Avoid hanging indefinitely if SW isn't registered in dev/restricted contexts
    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    return ready;
  } catch {
    return null;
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
  const [pushActive, setPushActive] = useState(false);
  const pushEndpointRef = useRef<string | null>(null);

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

  // Detect existing Web Push subscription on startup
  useEffect(() => {
    if (!canUsePush() || Notification.permission !== 'granted') return;
    let cancelled = false;
    (async () => {
      try {
        const reg = await getReadyRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!cancelled && sub) {
          pushEndpointRef.current = sub.endpoint;
          setPushActive(true);
        }
      } catch {
        // Ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showNativeNotification = useCallback(
    async (title: string, body: string, tag: string) => {
      if (!isSupported || Notification.permission !== 'granted') return false;
      try {
        if ('serviceWorker' in navigator) {
          const registration = await getReadyRegistration();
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

  const registerPushWithServer = useCallback(
    async (
      municipalities: SavedMunicipality[],
      overrideSettings?: NotificationSettings
    ): Promise<boolean> => {
      if (!canUsePush() || Notification.permission !== 'granted') return false;
      const effectiveSettings = overrideSettings ?? settings;
      try {
        const keyRes = await fetch('/api/push/public-key');
        if (!keyRes.ok) return false;
        const keyJson = (await keyRes.json()) as { publicKey?: string };
        if (!keyJson.publicKey) return false;

        const reg = await getReadyRegistration();
        if (!reg) return false;

        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
          });
        }

        const subRes = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscription: sub.toJSON(),
            municipalities: municipalities.map((m) => ({
              name: m.name,
              region: m.region,
              lat: m.lat,
              lon: m.lon,
            })),
            minLevel: effectiveSettings.minLevel,
            notifyMeteoAlarm: effectiveSettings.notifyMeteoAlarm,
            soundEnabled: effectiveSettings.soundEnabled,
          }),
        });

        if (subRes.ok) {
          pushEndpointRef.current = sub.endpoint;
          setPushActive(true);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [settings]
  );

  const unregisterPushFromServer = useCallback(async () => {
    try {
      let endpoint = pushEndpointRef.current;
      if (canUsePush()) {
        const reg = await getReadyRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          endpoint = endpoint || sub.endpoint;
          await sub.unsubscribe().catch(() => {});
        }
      }
      if (endpoint) {
        await fetch('/api/push/unsubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        }).catch(() => {});
      }
    } catch {
      // Ignore
    } finally {
      pushEndpointRef.current = null;
      setPushActive(false);
    }
  }, []);

  const syncPushSubscription = useCallback(
    async (municipalities: SavedMunicipality[]) => {
      if (!settings.enabled || permission !== 'granted' || !canUsePush()) return;
      await registerPushWithServer(municipalities);
    },
    [permission, registerPushWithServer, settings.enabled]
  );

  const requestPermissionAndEnable = useCallback(
    async (municipalities: SavedMunicipality[] = []): Promise<{ ok: boolean; reason?: string; pushOk?: boolean }> => {
      if (!isSupported) {
        return {
          ok: false,
          reason:
            'Questo browser non supporta le notifiche web. Su Android usa Chrome e aggiungi l’app alla schermata Home.',
        };
      }
      try {
        const result = await Notification.requestPermission();
        setPermission(result);
        if (result === 'granted') {
          const nextSettings = { ...settings, enabled: true };
          setSettings(nextSettings);
          const pushOk = await registerPushWithServer(municipalities, nextSettings);
          return { ok: true, pushOk };
        }
        if (result === 'denied') {
          setSettings((prev) => ({ ...prev, enabled: false }));
          return {
            ok: false,
            reason:
              'Le notifiche risultano bloccate nelle impostazioni del browser. Abilitale dalle impostazioni del sito per ricevere gli avvisi.',
          };
        }
        return { ok: false, reason: 'Autorizzazione non concessa.' };
      } catch {
        return { ok: false, reason: 'Impossibile richiedere il permesso notifiche.' };
      }
    },
    [isSupported, registerPushWithServer, settings]
  );

  const disableNotifications = useCallback(async () => {
    setSettings((prev) => ({ ...prev, enabled: false }));
    await unregisterPushFromServer();
  }, [unregisterPushFromServer]);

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
      const title = 'Italia Meteo Allerta Live · Test notifiche';
      const body = `Notifiche push attive per ${target}. Riceverai un avviso appena viene emessa un’allerta ${ALERT_META[settings.minLevel].shortLabel.toLowerCase()} o superiore.`;

      let delivered = false;
      let source = 'Registro in-app';

      // Prefer real Web Push end-to-end when subscribed
      if (pushActive && pushEndpointRef.current) {
        try {
          const res = await fetch('/api/push/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              endpoint: pushEndpointRef.current,
              municipalityName: target,
            }),
          });
          if (res.ok) {
            delivered = true;
            source = 'Notifica push in background inviata';
          }
        } catch {
          // Fall back to local notification
        }
      }

      if (!delivered) {
        delivered = await showNativeNotification(title, body, `test-${Date.now()}`);
        source = delivered ? 'Notifica locale inviata' : 'Registro in-app';
      }

      appendLog({
        id: `test-${Date.now()}`,
        municipalityName: municipalityName || 'Sistema',
        title,
        body,
        level: settings.minLevel,
        day: 'test',
        createdAt: new Date().toISOString(),
        source,
      });
      return delivered;
    },
    [appendLog, pushActive, settings.minLevel, showNativeNotification]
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

        const dedupeKey = `${status.bulletin.timestamp}|${status.bulletin.effectiveDate || ''}|${status.municipality.name}|${item.day}|${item.level}`;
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
    pushActive,
    settings,
    log,
    requestPermissionAndEnable,
    disableNotifications,
    syncPushSubscription,
    updateSettings,
    clearLog,
    sendTestNotification,
    evaluateStatusForNotifications,
  };
}
