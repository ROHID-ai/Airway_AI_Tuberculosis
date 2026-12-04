import { useState } from 'react';
import { Info, Loader2, ScanLine, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ResultData, XrayFinding } from '../../types';
import SectionHeading from '../ui/SectionHeading';
import { ZONES, STATUS_KEYS, certaintyOf, detectedPatterns, explainFinding, locationOf, percent, zoneName } from './findings';
import { riskSelector } from './risk';

type ViewId = 'original' | XrayFinding['disease'] | 'both' | 'heatmap';

interface View {
  id: ViewId;
  label: string;
  url: string;      // heatmap drawn over the original; empty for the original alone
  dots: string[];   // colours that appear in this view
}

const DOTS = { pneumonia: 'bg-red-500', tuberculosis: 'bg-green-500' } as const;

const STATUS_TONES = {
  detected: 'bg-red-500/10 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  borderline: 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  not_detected: 'bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-300',
  not_assessed: 'bg-[var(--fill-strong)]',
} as const;

const STATUS_BARS = {
  detected: 'bg-red-500',
  borderline: 'bg-amber-500',
  not_detected: 'bg-green-500',
  not_assessed: 'bg-transparent',
} as const;

/** The uploaded X-ray with each model's heatmap, and findings measured from that image. */
export default function RadiologyEvidence({ data }: { data: ResultData }) {
  const { t } = useLanguage();

  const views: View[] = [{ id: 'original', label: t('viewOriginal'), url: '', dots: [] }];
  data.findings.forEach((finding) => {
    if (finding.heatmap_url) {
      views.push({ id: finding.disease, label: t(finding.disease), url: finding.heatmap_url, dots: [DOTS[finding.disease]] });
    }
  });
  if (data.combinedHeatmapUrl) {
    views.push({ id: 'both', label: t('viewBoth'), url: data.combinedHeatmapUrl, dots: Object.values(DOTS) });
  }
  if (views.length === 1 && data.heatmapUrl) {
    views.push({ id: 'heatmap', label: t('aiHeatmap'), url: data.heatmapUrl, dots: [] });
  }

  // Open on the heatmap of the leading finding
  const [viewId, setViewId] = useState<ViewId>(() => (views.find((v) => v.url && v.url === data.heatmapUrl) ?? views[0]).id);
  const [strength, setStrength] = useState(100);
  const [loads, setLoads] = useState<Record<string, 'done' | 'failed'>>({});
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const load = view.url ? loads[view.url] : undefined;
  const settle = (url: string, state: 'done' | 'failed') => setLoads((previous) => ({ ...previous, [url]: state }));

  const levels = [
    { key: 'low', label: t('lowSuffix'), tone: 'bg-green-500' },
    { key: 'moderate', label: t('moderateSuffix'), tone: 'bg-amber-500' },
    { key: 'high', label: t('highSuffix'), tone: 'bg-red-500' },
  ];
  const activeLevel = riskSelector(data.riskLevel)(0, 1, 2);

  return (
    <section data-testid="findings" className="card p-5 sm:p-8 lg:p-10">
      <SectionHeading
        icon={<ScanLine className="h-6 w-6" />}
        tone="from-indigo-400 to-indigo-600"
        title={t('radiologicalFindings')}
        subtitle={t('detailedImaging')}
      />

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
        {/* Viewer */}
        <div className="lg:sticky lg:top-20">
          <div className="segmented grid grid-cols-2 gap-0.5 rounded-2xl p-1 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none sm:rounded-full">
            {views.map((item) => (
              <button
                key={item.id}
                type="button"
                data-view={item.id}
                aria-pressed={item.id === view.id}
                onClick={() => setViewId(item.id)}
                className={`flex min-h-[2.25rem] items-center justify-center gap-1.5 odd:last:col-span-2 sm:odd:last:col-span-1 rounded-xl px-2 text-[13px] font-medium leading-tight outline-none transition focus-visible:ring-2 focus-visible:ring-accent sm:rounded-full ${
                  item.id === view.id ? 'segmented-thumb font-semibold' : 'muted'
                }`}
              >
                {item.dots.map((dot) => <span key={dot} aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />)}
                {item.label}
              </button>
            ))}
          </div>

          <figure className="relative mt-3 aspect-square overflow-hidden rounded-3xl bg-black">
            {data.originalXrayUrl && (
              <img src={data.originalXrayUrl} alt={t('originalXray')} className="absolute inset-0 h-full w-full object-contain" />
            )}
            {view.url && load !== 'failed' && (
              <img
                key={view.url}
                src={view.url}
                alt="AI Heatmap"
                style={{ opacity: strength / 100 }}
                className="absolute inset-0 h-full w-full object-contain"
                onLoad={() => settle(view.url, 'done')}
                onError={() => settle(view.url, 'failed')}
              />
            )}
            {view.url && !load && <Loader2 className="absolute inset-0 m-auto h-9 w-9 animate-spin text-white" />}
            {(load === 'failed' || views.length === 1) && (
              <figcaption className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-2 rounded-2xl bg-black/75 p-3 text-center text-xs font-medium text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {t('heatmapUnavailable')}
              </figcaption>
            )}
          </figure>

          <label className={`mt-4 flex items-center gap-3 text-sm ${view.url ? '' : 'invisible'}`}>
            <span className="muted">{t('heatmapStrength')}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={strength}
              onChange={(event) => setStrength(Number(event.target.value))}
              className="min-w-0 flex-1 cursor-pointer accent-accent"
            />
            <span className="w-11 text-right font-medium tabular-nums">{strength}%</span>
          </label>
        </div>

        {/* One card per model */}
        <div className="space-y-4">
          {data.findings.map((finding) => (
            <FindingCard key={finding.disease} finding={finding} highlighted={view.id === finding.disease || view.id === 'both'} />
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="tile p-5">
          <h4 className="muted text-xs font-semibold">{t('pattern')}</h4>
          <ul data-testid="patterns" className="mt-2 space-y-1 font-semibold leading-snug">
            {detectedPatterns(data.findings, t).map((pattern) => <li key={pattern}>{pattern}</li>)}
          </ul>
        </div>

        <div className="tile p-5">
          <h4 className="muted text-xs font-semibold">{t('severityScale')}</h4>
          <ol className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
            {levels.map((level, index) => (
              <li key={level.key} aria-current={index === activeLevel || undefined} className={index === activeLevel ? '' : 'muted'}>
                <span className={`mb-1.5 block h-2 rounded-full ${index === activeLevel ? level.tone : 'bg-[var(--fill-strong)]'}`} />
                {level.label}
              </li>
            ))}
          </ol>
          <p className="muted mt-3 text-xs">{t('overallRiskNote')}: {data.finalRisk.toFixed(1)}%</p>
        </div>
      </div>

      <div className="tile mt-4 flex gap-3 p-5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        <div className="space-y-2">
          <h4 className="font-semibold">{t('xaiExplanationTitle')}</h4>
          <ul data-testid="explanation" className="space-y-1.5 text-sm leading-relaxed">
            {data.findings.map((finding) => <li key={finding.disease}>{explainFinding(finding, t)}</li>)}
          </ul>
          <p className="muted text-xs leading-relaxed">{t('explainCaveat')}</p>
        </div>
      </div>
    </section>
  );
}

function FindingCard({ finding, highlighted }: { finding: XrayFinding; highlighted: boolean }) {
  const { t } = useLanguage();
  const { disease, status, probability, attention } = finding;

  return (
    <article data-testid={`finding-${disease}`} className={`tile p-5 transition-shadow ${highlighted ? 'ring-2 ring-accent/50' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${DOTS[disease]}`} />
          {t(disease)}
        </h4>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_TONES[status]}`}>{t(STATUS_KEYS[status])}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="headline text-4xl tabular-nums">{percent(probability)}</span>
        <span className="muted text-xs">{t('modelCertainty')}: {certaintyOf(finding.certainty, t)}</span>
      </div>

      {/* Score bar with the borderline (30%) and detection (60%) levels marked */}
      <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-[var(--fill-strong)]">
        <span className={`block h-full rounded-full transition-[width] duration-1000 ${STATUS_BARS[status]}`} style={{ width: `${(probability ?? 0) * 100}%` }} />
        {[30, 60].map((mark) => <span key={mark} className="absolute -top-1 h-4 w-px bg-[var(--muted)] opacity-50" style={{ left: `${mark}%` }} />)}
      </div>
      <div aria-hidden="true" className="muted relative mt-1.5 h-3.5 text-[10px]">
        {[30, 60].map((mark) => <span key={mark} className="absolute -translate-x-1/2" style={{ left: `${mark}%` }}>{mark}%</span>)}
      </div>

      {attention && probability !== null && (
        <div className="mt-3 space-y-3 border-t border-[var(--line)] pt-4">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="muted text-xs">{t('primaryFocus')}</dt>
              <dd className="mt-0.5 text-sm font-semibold leading-snug first-letter:uppercase">{locationOf(attention, t)}</dd>
            </div>
            <div>
              <dt className="muted text-xs">{t('focusArea')}</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums">{percent(attention.coverage)}</dd>
            </div>
          </dl>
          <div>
            <p className="muted mb-1.5 text-xs">{t('attentionByZone')}</p>
            <ul className="space-y-1.5">
              {ZONES.map((zone) => (
                <li key={zone} className="grid grid-cols-[minmax(0,7.5rem),1fr,2.75rem] items-center gap-2 text-xs">
                  <span className="leading-tight first-letter:uppercase">{zoneName(zone, t)}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-[var(--fill-strong)]">
                    <span className={`block h-full rounded-full ${DOTS[disease]}`} style={{ width: `${attention.zones[zone] * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{percent(attention.zones[zone], 0)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </article>
  );
}
