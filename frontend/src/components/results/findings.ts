/** Wording for the X-ray findings, built from the values measured for this image. */
import type { Attention, XrayFinding } from '../../types';

type Translate = (key: string) => string;

export const ZONES = ['upper', 'middle', 'lower'] as const;

const ZONE_KEYS = { upper: 'zoneUpper', middle: 'zoneMiddle', lower: 'zoneLower' } as const;
const SIDE_KEYS = { left: 'sideLeft', right: 'sideRight', both: 'sideBoth' } as const;
const CERTAINTY_KEYS: Record<string, string> = { High: 'certaintyHigh', Medium: 'certaintyMedium', Low: 'certaintyLow' };

export const STATUS_KEYS = {
  detected: 'statusDetected',
  borderline: 'statusBorderline',
  not_detected: 'statusNotDetected',
  not_assessed: 'statusNotAssessed',
} as const;

export const percent = (fraction: number | null, digits = 1) =>
  fraction === null ? 'N/A' : `${(fraction * 100).toFixed(digits)}%`;

export const zoneName = (zone: Attention['zone'], t: Translate) => t(ZONE_KEYS[zone]);

export const locationOf = (attention: Attention, t: Translate) =>
  `${zoneName(attention.zone, t)}, ${t(SIDE_KEYS[attention.side])}`;

export const certaintyOf = (certainty: string, t: Translate) =>
  CERTAINTY_KEYS[certainty] ? t(CERTAINTY_KEYS[certainty]) : '—';

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

/** One sentence about one model's result. */
export function explainFinding(finding: XrayFinding, t: Translate): string {
  const values: Record<string, string> = { disease: t(finding.disease), score: percent(finding.probability) };
  if (finding.probability === null) return fill(t('explainNotAssessed'), values);
  if (finding.status === 'not_detected') return fill(t('explainNotDetected'), values);
  if (!finding.attention) return fill(t('explainNoFocus'), values);
  values.zone = zoneName(finding.attention.zone, t);
  values.side = t(SIDE_KEYS[finding.attention.side]);
  return fill(t(finding.status === 'detected' ? 'explainDetected' : 'explainBorderline'), values);
}

/** The patterns that reached the detection threshold, or a note that none did. */
export function detectedPatterns(findings: XrayFinding[], t: Translate): string[] {
  const found = findings
    .filter((finding) => finding.status === 'detected')
    .map((finding) => t(finding.disease === 'tuberculosis' ? 'tbLikePattern' : 'pneuLikePattern'));
  return found.length ? found : [t('imageryLowDesc')];
}
