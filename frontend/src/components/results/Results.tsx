import { useState } from 'react';
import { Activity, FileDown, Loader2, RotateCcw, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ResultData } from '../../types';
import CareGuidance from './CareGuidance';
import { exportReportPdf } from './exportPdf';
import HospitalList from './HospitalList';
import ModalityCards from './ModalityCards';
import PrintableReport from './PrintableReport';
import RadialScore from './RadialScore';
import RadiologyEvidence from './RadiologyEvidence';
import { RISK_TONES, riskSelector } from './risk';

interface ResultsProps {
  data: ResultData;
  onReset: () => void;
}

export default function Results({ data, onReset }: ResultsProps) {
  const { t } = useLanguage();
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const byRisk = riskSelector(data.riskLevel);
  const tone = RISK_TONES[data.riskLevel] ?? RISK_TONES.low;

  const generatePDF = async () => {
    setIsPdfGenerating(true);
    try {
      await exportReportPdf(data.patientName);
    } catch (error) {
      console.error('PDF Generation Error:', error);
    } finally {
      setIsPdfGenerating(false);
    }
  };

  const patient = [
    [t('patientName'), data.patientName],
    [t('ageReport'), data.age],
    [t('patientUID'), data.patientUID],
  ];

  return (
    <div id="results-dashboard" className="mx-auto max-w-6xl space-y-6 px-4 pb-12 pt-10 sm:px-6 sm:pt-14">
      <header className="flex animate-rise flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="pill">
            <Activity className="h-3.5 w-3.5 text-accent" />
            {t('brand')} {t('version')}
          </span>
          <h2 className="headline mt-3 text-3xl sm:text-5xl">{t('diagnosticSummary')}</h2>
          <dl className="mt-4 flex flex-wrap gap-2">
            {patient.map(([term, value]) => (
              <div key={term} className="pill">
                <dt className="muted font-medium">{term}:</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={generatePDF} disabled={isPdfGenerating} className="btn btn-primary">
            {isPdfGenerating ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileDown className="h-5 w-5" />}
            {t('exportPdf')}
          </button>
          <button onClick={onReset} className="btn btn-secondary">
            <RotateCcw className="h-5 w-5" />
            {t('startOver')}
          </button>
        </div>
      </header>

      {/* Verdict */}
      <section className="card animate-rise p-6 [animation-delay:80ms] sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-[19rem,1fr]">
          <div className="flex flex-col items-center text-center">
            <RadialScore percentage={data.finalRisk} label={t('riskLevel')} stops={tone.stops} />
            <p className={`mt-4 text-3xl font-bold leading-tight ${tone.text}`}>{data.finalDecision}</p>
            <span className={`pill mt-3 ${tone.pill}`}>{byRisk(t('lowRisk'), t('moderateRisk'), t('highRisk'))}</span>
          </div>

          <div>
            <h3 className="flex items-center gap-2.5 text-lg font-bold">
              <ShieldAlert className="h-5 w-5 text-accent" />
              {t('clinicalSynthesis')}
            </h3>
            <p className="mt-3 text-base leading-relaxed sm:text-lg">
              {/* Dynamic message from the backend, else a localised fallback */}
              {data.clinicalMessage ||
                `${data.finalDecision}. ${data.riskLevel === 'low' ? t('clinicalNoteLow') : t('clinicalNoteHigh')}`}
            </p>
            {data.awareness && data.awareness.length > 0 && (
              <ol className="mt-5 space-y-2.5">
                {data.awareness.map((tip, index) => (
                  <li key={tip} className="tile flex items-center gap-3 p-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="text-sm font-medium">{tip}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      <ModalityCards data={data} />
      <RadiologyEvidence data={data} />
      <CareGuidance data={data} />
      <HospitalList data={data} />
      <PrintableReport data={data} />
    </div>
  );
}
