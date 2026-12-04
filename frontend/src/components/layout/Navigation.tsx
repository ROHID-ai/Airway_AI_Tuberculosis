import { useEffect, useState } from 'react';
import { Activity, Check, Moon, RotateCcw, Sun } from 'lucide-react';
import { useDarkMode } from '../../context/DarkModeContext';
import { useLanguage } from '../../context/LanguageContext';
import type { Stage } from '../../types';
import LanguageMenu from './LanguageMenu';

interface NavigationProps {
  currentStage: Stage;
  onReset: () => void;
}

/** True once the page has moved away from the top. */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return scrolled;
}

/** Google-style top app bar: product name, screening steps, language and theme. */
export default function Navigation({ currentStage, onReset }: NavigationProps) {
  const { t } = useLanguage();
  const { isDark, toggleDark } = useDarkMode();
  const scrolled = useScrolled();

  const steps = [
    { key: 'upload', label: t('navXray') },
    { key: 'symptoms', label: t('navSymptoms') },
    { key: 'results', label: t('navResults') },
  ];
  const active = steps.findIndex((step) => step.key === currentStage); // -1 on the home page
  const themeLabel = isDark ? t('switchToLight') : t('switchToDark');

  return (
    <header data-scrolled={scrolled || undefined} className="appbar fixed inset-x-0 top-0 z-40">
      <nav className="grid h-16 grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:px-5 lg:grid-cols-[1fr_auto_1fr] lg:gap-4">
        {/* Product */}
        <div className="flex items-center gap-2.5 pl-1">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[0.65rem] bg-accent text-white">
            <Activity className="h-5 w-5" />
          </span>
          <h1 className="hidden whitespace-nowrap text-[22px] font-normal leading-7 text-[var(--appbar-muted)] min-[360px]:block">
            {t('brand')}
          </h1>
        </div>

        {/* Steps, from tablet width up */}
        <div className="min-w-0 justify-self-center">
          {active >= 0 && (
            <ol className="hidden items-center text-sm font-medium md:flex">
              {steps.map(({ key, label }, index) => {
                const done = index < active;
                const current = index === active;
                return (
                  <li key={key} aria-current={current ? 'step' : undefined} className="flex items-center">
                    {index > 0 && (
                      <span aria-hidden="true" className={`mx-1 h-0.5 w-3 rounded-full lg:mx-2 lg:w-10 ${index <= active ? 'bg-accent' : 'bg-[var(--appbar-line)]'}`} />
                    )}
                    <span
                      className={`flex h-10 items-center gap-2 whitespace-nowrap rounded-full pl-2 pr-2 lg:pr-4 ${
                        current ? 'bar-active pr-3' : done ? '' : 'text-[var(--appbar-muted)]'
                      }`}
                    >
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${current || done ? 'bg-accent text-white' : 'border border-current'}`}>
                        {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
                      </span>
                      {/* tablets name only the current step, so long translations fit */}
                      <span className={current ? '' : 'sr-only lg:not-sr-only'}>{label}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 justify-self-end">
          <LanguageMenu />

          <button type="button" onClick={toggleDark} className="bar-btn tip w-10" data-tip={themeLabel} aria-label={themeLabel}>
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          {currentStage !== 'landing' && (
            <button type="button" onClick={onReset} className="bar-btn bar-tonal tip tip-compact w-10 gap-2 text-sm font-medium lg:w-auto lg:pl-4 lg:pr-5" data-tip={t('startOver')} aria-label={t('startOver')}>
              <RotateCcw className="h-[18px] w-[18px]" />
              <span className="hidden whitespace-nowrap lg:inline">{t('startOver')}</span>
            </button>
          )}
        </div>
      </nav>

      {/* Phones show progress as a bar along the bottom edge */}
      {active >= 0 && (
        <div
          role="progressbar"
          aria-label={steps[active].label}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={active + 1}
          className="absolute inset-x-0 -bottom-px h-[3px] bg-[var(--tonal)] md:hidden"
        >
          <span className="block h-full rounded-r-full bg-accent transition-[width] duration-500" style={{ width: `${((active + 1) / steps.length) * 100}%` }} />
        </div>
      )}
    </header>
  );
}
