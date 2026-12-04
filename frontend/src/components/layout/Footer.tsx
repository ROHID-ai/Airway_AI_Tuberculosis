import { ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-[var(--line)] px-4 pb-24 pt-6 sm:px-6 sm:pb-8">
      <div className="muted mx-auto max-w-6xl space-y-1.5 text-xs leading-relaxed">
        <p>
          <ShieldCheck className="mr-1.5 inline-block h-4 w-4 align-text-bottom" />
          {t('dashboardFooter').replace(/^\*\s*/, '')}
        </p>
        <p>{t('brand')} {t('version')}</p>
      </div>
    </footer>
  );
}
