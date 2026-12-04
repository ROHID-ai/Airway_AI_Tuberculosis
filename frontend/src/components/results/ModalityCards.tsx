import { ClipboardList, ImageIcon, Mic } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ResultData } from '../../types';

/** One card per input: X-ray, cough and symptoms. */
export default function ModalityCards({ data }: { data: ResultData }) {
  const { t } = useLanguage();
  const imagery = [
    data.pneumoniaProbability >= 60 && t('pneuHighDesc'),
    (data.tuberculosisProbability ?? 0) >= 60 && t('tbHighDesc'),
  ].filter(Boolean).join(' ') || t('imageryLowDesc');

  const cards: {
    title: string; Icon: typeof Mic; tone: string; bar: string;
    scores: [string, number | null][]; note: string; chips?: string[];
  }[] = [
    {
      title: t('imageryFindings'), Icon: ImageIcon, tone: 'from-pink-500 to-rose-500', bar: 'from-pink-500 to-rose-500',
      scores: [[t('pneumonia'), data.pneumoniaProbability], [t('tuberculosis'), data.tuberculosisProbability]],
      note: imagery,
    },
    {
      title: t('acousticMarkers'), Icon: Mic, tone: 'from-green-400 to-green-600', bar: 'from-green-500 to-green-500',
      scores: [[t('abnormality'), data.coughScore]],
      note: data.coughScore > 60 ? t('coughHighDesc') : t('coughLowDesc'),
    },
    {
      title: t('clinicalBiomarkers'), Icon: ClipboardList, tone: 'from-indigo-400 to-indigo-600', bar: 'from-indigo-400 to-indigo-600',
      scores: [[t('load'), data.symptomScore]],
      note: data.symptomScore > 60 ? t('clinicalHighDesc') : t('clinicalLowDesc'),
      chips: data.symptomInputs,
    },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-3">
      {cards.map(({ title, Icon, tone, bar, scores, note, chips }) => (
        <article key={title} className="card lift flex flex-col p-6">
          <div className="flex items-center gap-3">
            <span className={`app-icon bg-gradient-to-br ${tone}`}>
              <Icon className="h-6 w-6" />
            </span>
            <h3 className="text-lg font-bold leading-snug">{title}</h3>
          </div>

          <div className="mt-6 space-y-4">
            {scores.map(([label, value]) => (
              <div key={label}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="muted text-sm font-medium">{label}</span>
                  <span className="text-2xl font-bold tabular-nums">
                    {value === null ? 'N/A' : `${value.toFixed(1)}%`}
                  </span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--fill-strong)]">
                  <div className={`h-full rounded-full bg-gradient-to-r ${bar} transition-[width] duration-1000`} style={{ width: `${value ?? 0}%` }} />
                </div>
              </div>
            ))}
          </div>

          {chips && chips.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <li key={chip} className="pill px-2.5 py-1 font-medium">{chip}</li>
              ))}
            </ul>
          )}

          <p className="muted mt-auto pt-5 text-sm leading-relaxed">{note}</p>
        </article>
      ))}
    </div>
  );
}
