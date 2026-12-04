import { useState } from 'react';
import { ArrowRight, Check, ClipboardList, Loader2, MapPin, Moon, Scale, HeartPulse, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { SymptomData } from '../../types';
import Segmented from '../ui/Segmented';

interface SymptomFormProps {
  onComplete: (data: SymptomData) => Promise<void>;
}

const CITIES = ['Chennai', 'Coimbatore', 'Madurai', 'Salem', 'Tiruchirappalli', 'Erode', 'Tirunelveli', 'Vellore'];

export default function SymptomForm({ onComplete }: SymptomFormProps) {
  const { t } = useLanguage();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<SymptomData>({
    patientName: '',
    age: '',
    fever: false,
    coughDuration: '',
    weightLoss: false,
    chestPain: false,
    nightSweats: false,
    smokingStatus: '',
    city: '',
  });
  const update = (changes: Partial<SymptomData>) => setFormData((previous) => ({ ...previous, ...changes }));

  const isNameValid = formData.patientName.trim().length >= 3 && /^[A-Za-z\s]+$/.test(formData.patientName);
  const isFormValid = Boolean(isNameValid && formData.age && formData.coughDuration && formData.smokingStatus && formData.city);
  const showNameError = Boolean(formData.patientName) && !isNameValid;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isFormValid || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onComplete({ ...formData, fusionResult: null });
    } finally {
      setIsSubmitting(false);
    }
  };

  const extraSymptoms = [
    { key: 'weightLoss', label: t('weightLoss'), Icon: Scale },
    { key: 'chestPain', label: t('chestPain'), Icon: HeartPulse },
    { key: 'nightSweats', label: t('nightSweats'), Icon: Moon },
  ] as const;

  const required = <span className="text-rose-500">*</span>;

  return (
    <section id="symptom-section" className="animate-rise px-4 pb-14 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <div className="mb-7 flex flex-col items-center text-center">
          <span className="app-icon mb-4 h-16 w-16 rounded-3xl bg-gradient-to-br from-indigo-400 to-indigo-600">
            <ClipboardList className="h-8 w-8" />
          </span>
          <h2 className="headline text-balance text-3xl sm:text-5xl">{t('symptomsTitle')}</h2>
          <p className="muted mt-3 max-w-lg text-balance text-lg">{t('symptomsSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-7 p-5 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="patient-name" className="label">
                <User className="h-4 w-4 text-accent" />
                {t('patientName')} {required}
              </label>
              <input
                id="patient-name"
                type="text"
                required
                value={formData.patientName}
                onChange={(event) => update({ patientName: event.target.value })}
                aria-invalid={showNameError}
                className={`field ${showNameError ? 'field-invalid' : ''}`}
                placeholder={t('patientNamePlaceholder')}
              />
              {showNameError && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">{t('nameValidation')}</p>}
            </div>
            <div>
              <label htmlFor="patient-age" className="label">{t('ageReport')} {required}</label>
              <input
                id="patient-age"
                type="number"
                required
                min="0"
                max="120"
                value={formData.age}
                onChange={(event) => update({ age: event.target.value })}
                className="field"
                placeholder={t('agePlaceholder')}
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Segmented
              legend={t('feverLabel')}
              name="fever"
              required
              value={String(formData.fever)}
              onChange={(value) => update({ fever: value === 'true' })}
              options={[{ value: 'false', label: t('no') }, { value: 'true', label: t('yes') }]}
            />
            <Segmented
              legend={t('coughDuration')}
              name="coughDuration"
              required
              value={formData.coughDuration}
              onChange={(coughDuration) => update({ coughDuration })}
              options={[{ value: '<2 weeks', label: t('lessThan2Weeks') }, { value: '>2 weeks', label: t('moreThan2Weeks') }]}
            />
          </div>

          <Segmented
            legend={t('smokingStatus')}
            name="smokingStatus"
            required
            value={formData.smokingStatus}
            onChange={(smokingStatus) => update({ smokingStatus })}
            options={[
              { value: 'non-smoker', label: t('nonSmoker') },
              { value: 'ex-smoker', label: t('exSmoker') },
              { value: 'current-smoker', label: t('currentSmoker') },
            ]}
          />

          <div>
            <label htmlFor="city" className="label">
              <MapPin className="h-4 w-4 text-accent" />
              {t('yourCity')} {required}
            </label>
            <select id="city" name="city" required value={formData.city} onChange={(event) => update({ city: event.target.value })} className="field cursor-pointer">
              <option value="">{t('selectOption')}</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="label">{t('additionalSymptoms')}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {extraSymptoms.map(({ key, label, Icon }) => {
                const on = formData[key];
                return (
                  <label
                    key={key}
                    className={`tile lift flex cursor-pointer items-center gap-3 p-3.5 focus-within:ring-2 focus-within:ring-accent ${
                      on ? 'border-accent bg-accent/10' : ''
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={(event) => update({ [key]: event.target.checked })} />
                    <Icon className={`h-5 w-5 shrink-0 ${on ? 'text-accent' : 'muted'}`} />
                    <span className="flex-1 text-sm font-semibold leading-snug">{label}</span>
                    <span
                      aria-hidden="true"
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                        on ? 'border-transparent bg-accent text-white' : 'border-neutral-400/50'
                      }`}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3.5} />}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <button type="submit" disabled={!isFormValid || isSubmitting} className="btn btn-primary w-full py-4 text-base">
              {isSubmitting && <Loader2 className="h-5 w-5 animate-spin" />}
              {isSubmitting ? t('analyzingData') : t('generateReport')}
              {!isSubmitting && <ArrowRight className="h-5 w-5" />}
            </button>
            {!isFormValid && formData.patientName && <p className="muted mt-3 text-center text-sm">{t('formIncompleteNote')}</p>}
          </div>
        </form>
      </div>
    </section>
  );
}
