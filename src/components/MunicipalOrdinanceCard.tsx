import { AlertTriangle, Building2, ExternalLink, FileText, Shield } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AlertLevel, MunicipalOrdinancesResponse } from '../types';

interface MunicipalOrdinanceCardProps {
  municipalityName: string;
  region: string;
  highestLevel: AlertLevel;
  refreshToken?: string;
}

const SOURCE_LABELS: Record<'home' | 'albo' | 'pc', string> = {
  home: 'Sito comunale',
  albo: 'Albo Pretorio',
  pc: 'Protezione Civile',
};

export function MunicipalOrdinanceCard({
  municipalityName,
  region,
  highestLevel,
  refreshToken,
}: MunicipalOrdinanceCardProps) {
  const hasAlert = highestLevel !== 'green';
  const [data, setData] = useState<MunicipalOrdinancesResponse | null>(null);

  useEffect(() => {
    if (!hasAlert) {
      setData(null);
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      name: municipalityName,
      region,
    });
    if (refreshToken) params.set('ts', refreshToken);

    fetch(`/api/municipalities/ordinances?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as MunicipalOrdinancesResponse;
      })
      .then((json) => {
        setData(json && json.ordinances.length > 0 ? json : null);
      })
      .catch(() => {
        // Silently hide the card if ordinances cannot be retrieved
        setData(null);
      });

    return () => controller.abort();
  }, [hasAlert, municipalityName, region, refreshToken]);

  // Only show the card when there is an official Protezione Civile alert AND real ordinances were found
  if (!hasAlert || !data || data.ordinances.length === 0) {
    return null;
  }

  return (
    <section
      className={`rounded-2xl bg-white dark:bg-[#131B26] border p-5 sm:p-6 civic-card ${
        highestLevel === 'red'
          ? 'border-red-300/90 dark:border-red-900/70'
          : highestLevel === 'orange'
            ? 'border-orange-300/90 dark:border-orange-900/70'
            : 'border-amber-300/90 dark:border-amber-900/70'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle
            className={`w-5 h-5 mt-0.5 shrink-0 ${
              highestLevel === 'red'
                ? 'text-red-600 dark:text-red-400'
                : highestLevel === 'orange'
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-amber-600 dark:text-amber-400'
            }`}
          />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Ordinanze comunali · {data.officialName || `Comune di ${municipalityName}`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Atti e comunicazioni rilevati sul sito istituzionale del Comune.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3.5">
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/45 overflow-hidden">
          {data.ordinances.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-3 flex items-start justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {SOURCE_LABELS[item.source]}
                </p>
              </div>
              <ExternalLink className="w-3.5 h-3.5 mt-1 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
            </a>
          ))}
        </div>

        {(data.alboUrl || data.protezioneCivileUrl || data.websiteUrl) && (
          <div className="flex flex-wrap gap-2">
            {data.alboUrl && (
              <a
                href={data.alboUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0B4F8C] hover:bg-[#083e6e] text-white inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Albo Pretorio</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
              </a>
            )}
            {data.protezioneCivileUrl && (
              <a
                href={data.protezioneCivileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <Shield className="w-3.5 h-3.5 shrink-0 text-[#0B4F8C] dark:text-sky-400" />
                <span>Protezione Civile comunale</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
              </a>
            )}
            {data.websiteUrl && (
              <a
                href={data.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-[#0B4F8C] dark:text-sky-300 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Sito del Comune</span>
                <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
              </a>
            )}
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
          Verifica sempre il testo integrale degli atti e gli ultimi aggiornamenti sull’Albo Pretorio o sul sito istituzionale del Comune.
        </p>
      </div>
    </section>
  );
}
