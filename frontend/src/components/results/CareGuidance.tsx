import { Activity, BedDouble, Droplets, HeartHandshake, HeartPulse, Siren, Wind } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ResultData } from '../../types';
import SectionHeading from '../ui/SectionHeading';
import AssistantBox from './AssistantBox';
import { riskSelector } from './risk';

/** Self-care advice and the assistant on one side, monitoring and warning signs on the other. */
export default function CareGuidance({ data }: { data: ResultData }) {
  const { t } = useLanguage();
  const byRisk = riskSelector(data.riskLevel);

  const tips = [
    { Icon: Droplets, text: t('hydrationTip') },
    { Icon: BedDouble, text: t('restTip') },
    { Icon: Wind, text: t('pollutionTip') },
    { Icon: Activity, text: t('breathingTip') },
  ];
  const lists = [
    { title: t('infectionPreventionTitle'), items: [t('maskTip'), t('handwashTip'), t('sickContactTip')] },
    { title: t('symptomMonitoringTitle'), items: [t('coughTrackTip'), t('tempMonitorTip'), t('chestPainMonitorTip')] },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card flex flex-col p-5 sm:p-8">
        <SectionHeading icon={<HeartHandshake className="h-6 w-6" />} tone="from-sky-400 to-indigo-600" title={t('personalizedCare')} />
        <p className="mt-5 leading-relaxed">{byRisk(t('guidanceLow'), t('guidanceModerate'), t('guidanceHigh'))}</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {tips.map(({ Icon, text }) => (
            <li key={text} className="tile flex items-center gap-3 p-3.5">
              <Icon className="h-5 w-5 shrink-0 text-accent" />
              <span className="text-sm font-medium leading-snug">{text}</span>
            </li>
          ))}
        </ul>
        <AssistantBox data={data} />
      </section>

      <section className="card flex flex-col gap-4 p-5 sm:p-8">
        <SectionHeading icon={<HeartPulse className="h-6 w-6" />} tone="from-green-400 to-green-600" title={t('healthOversight')} subtitle={t('clinicalRecommendations')} />
        {lists.map(({ title, items }) => (
          <div key={title} className="tile p-4 sm:p-5">
            <h4 className="text-sm font-bold">{title}</h4>
            <BulletList items={items} dot="bg-green-500" />
          </div>
        ))}
        <div className="tile border-rose-500/30 bg-rose-500/10 p-4 sm:p-5 dark:bg-rose-400/10">
          <h4 className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-200">
            <Siren className="h-4 w-4" />
            {t('seekHelpTitle')}
          </h4>
          <BulletList items={[t('feverSeekTip'), t('severeCoughSeekTip'), t('breathingSeekTip')]} dot="bg-rose-500" />
        </div>
      </section>
    </div>
  );
}

function BulletList({ items, dot }: { items: string[]; dot: string }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm">
          <span aria-hidden="true" className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          {item}
        </li>
      ))}
    </ul>
  );
}
