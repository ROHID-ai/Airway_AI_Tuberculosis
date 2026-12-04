import type { ResultData } from '../../types';

/** Every severity label follows the backend's risk level, so screen and PDF always agree. */
export const riskSelector = (level: ResultData['riskLevel']) =>
  <V>(low: V, moderate: V, high: V): V =>
    level === 'high' ? high : level === 'moderate' ? moderate : low;

/** TB is null when the server has no TB model: show that, never a 0% score. */
export const formatTb = (probability: number | null, digits = 1) =>
  probability === null ? 'N/A' : `${probability.toFixed(digits)}%`;

/** Colours that go with each risk level. */
export const RISK_TONES = {
  high: {
    text: 'text-rose-600 dark:text-rose-300',
    pill: 'border-rose-500/35 bg-rose-500/15 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200',
    stops: ['#fb7185', '#e11d48'],
  },
  moderate: {
    text: 'text-amber-600 dark:text-amber-300',
    pill: 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200',
    stops: ['#fcd34d', '#f97316'],
  },
  low: {
    text: 'text-emerald-600 dark:text-emerald-300',
    pill: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-200',
    stops: ['#5eead4', '#059669'],
  },
} as const;
