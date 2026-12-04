import type { ReactNode } from 'react';
import { ArrowRight, Check, ClipboardList, Mic, ScanLine, Stethoscope, Zap } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface HeroProps {
  onGetStarted: () => void;
}

/** The home page: full-width bands, large type, one clear action. */
export default function Hero({ onGetStarted }: HeroProps) {
  const { t } = useLanguage();
  const features = [
    { Icon: Stethoscope, tone: 'from-sky-400 to-blue-600', title: t('featureMultimodalTitle'), text: t('featureMultimodalDesc') },
    { Icon: Zap, tone: 'from-orange-300 to-orange-500', title: t('featureProcessingTitle'), text: t('featureProcessingDesc') },
  ];

  return (
    <>
      <section className="bg-[var(--band)] px-4 pb-16 pt-14 text-center sm:px-6 sm:pb-24 sm:pt-24">
        <div className="mx-auto max-w-4xl animate-rise">
          <p className="eyebrow sm:text-base">{t('tagline')}</p>
          <h2 className="headline mt-3 text-balance break-words text-4xl leading-[1.12] sm:text-6xl lg:text-7xl">
            {t('heroTitle')}
          </h2>
          <p className="muted mx-auto mt-5 max-w-2xl text-balance text-lg leading-relaxed sm:text-2xl">{t('heroSubtitle')}</p>
          <button onClick={onGetStarted} className="btn btn-primary group mt-8 px-8 py-3.5 text-base">
            {t('getStarted')}
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <InputTiles />
      </section>

      <section className="px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-2">
          {features.map(({ Icon, tone, title, text }) => (
            <article key={title} className="card lift p-8 sm:p-10">
              <div className={`app-icon h-14 w-14 rounded-2xl bg-gradient-to-b ${tone}`}>
                <Icon className="h-7 w-7" />
              </div>
              <h3 className="headline mt-6 text-2xl sm:text-3xl">{title}</h3>
              <p className="muted mt-3 text-base leading-relaxed sm:text-lg">{text}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

/** The three things the screening asks for. Drawings are decorative and show no data. */
function InputTiles() {
  const { t } = useLanguage();
  const bars = [30, 55, 42, 90, 62, 100, 48, 76, 36, 64, 84, 40, 58, 28];

  return (
    <ol className="mx-auto mt-14 grid max-w-5xl animate-rise gap-4 text-left [animation-delay:150ms] sm:mt-20 md:grid-cols-3">
      <InputTile icon={<ScanLine className="h-5 w-5" />} tone="from-sky-400 to-blue-600" title={t('navXray')} text={t('uploadXray')}>
        <svg viewBox="0 0 64 48" className="h-20 w-24 text-accent">
          <path d="M32 3v19m0 0c-3 3-5 4-8 5m8-5c3 3 5 4 8 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M25 10c-9 1-19 15-19 28 0 6 4 8 9 6l8-3c3-1 4-3 4-6V14c0-3-1-4-2-4zM39 10c9 1 19 15 19 28 0 6-4 8-9 6l-8-3c-3-1-4-3-4-6V14c0-3 1-4 2-4z" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </InputTile>

      <InputTile icon={<Mic className="h-5 w-5" />} tone="from-green-400 to-green-600" title={t('cough')} text={t('recordCough')}>
        <div className="flex h-16 items-center gap-1.5">
          {bars.map((height, index) => (
            <span key={index} className="w-1.5 animate-equalize rounded-full bg-green-500" style={{ height: `${height}%`, animationDelay: `${index * 90}ms` }} />
          ))}
        </div>
      </InputTile>

      <InputTile icon={<ClipboardList className="h-5 w-5" />} tone="from-indigo-400 to-indigo-600" title={t('navSymptoms')} text={t('symptomsTitle')}>
        <div className="w-36 space-y-3">
          {[100, 70, 85].map((width) => (
            <div key={width} className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-500 text-white">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span className="h-2 rounded-full bg-[var(--fill-strong)]" style={{ width: `${width}%` }} />
            </div>
          ))}
        </div>
      </InputTile>
    </ol>
  );
}

function InputTile({ icon, tone, title, text, children }: { icon: ReactNode; tone: string; title: string; text: string; children: ReactNode }) {
  return (
    <li className="tile lift flex flex-col p-6">
      <div className="flex items-center gap-3">
        <span className={`app-icon h-10 w-10 bg-gradient-to-b ${tone}`}>{icon}</span>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">{title}</p>
          <p className="muted text-xs leading-snug">{text}</p>
        </div>
      </div>
      <div aria-hidden="true" className="mt-5 flex h-28 items-center justify-center rounded-2xl bg-[var(--surface)]">
        {children}
      </div>
    </li>
  );
}
