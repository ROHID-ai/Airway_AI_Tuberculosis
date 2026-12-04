import { useEffect, useState } from 'react';
import { Building2, MapPin, Phone, ShieldAlert, Siren, Star } from 'lucide-react';
import { recommendHospitals } from '../../services/api';
import type { Hospital, ResultData } from '../../types';
import SectionHeading from '../ui/SectionHeading';

/** Hospitals suggested for the diagnosis and the patient's city. */
export default function HospitalList({ data }: { data: ResultData }) {
  const [hospitals, setHospitals] = useState<Hospital[] | null>(null); // null while loading
  const [alert, setAlert] = useState('');

  useEffect(() => {
    recommendHospitals(data.finalDecision || 'Normal', (data.finalRisk ?? 0) / 100, data.city || 'Chennai')
      .then((response) => {
        setHospitals(response.recommended_hospitals);
        setAlert(response.alert);
      })
      .catch((error) => {
        console.error('Hospital fetch error:', error);
        setHospitals([]);
      });
  }, [data]);

  return (
    <section className="card p-5 sm:p-8">
      <SectionHeading
        icon={<Building2 className="h-6 w-6" />}
        tone="from-sky-400 to-blue-600"
        title="Recommended Hospitals Near You"
        subtitle="Based on your location and AI diagnosis"
      >
        {alert && (
          <p className="pill border-rose-500/35 bg-rose-500/15 py-2 text-rose-700 dark:text-rose-200">
            <Siren className="h-4 w-4" />
            {alert}
          </p>
        )}
      </SectionHeading>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {hospitals === null &&
          [0, 1, 2].map((index) => <div key={index} aria-hidden="true" className="tile h-52 animate-pulse" />)}

        {hospitals?.map((hospital) => (
          <article
            key={`${hospital.name}-${hospital.contact}`}
            className={`tile lift flex flex-col p-5 ${hospital.status ? 'border-accent bg-accent/5' : ''}`}
          >
            {hospital.status && (
              <span className="mb-3 self-start rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white">
                {hospital.status}
              </span>
            )}
            <h4 className="text-base font-bold leading-snug">{hospital.name}</h4>
            <p className="muted mt-1.5 flex items-center gap-1.5 text-sm">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {hospital.area}, {hospital.city}
            </p>
            <div className="my-4 flex flex-wrap gap-2">
              <span className="pill">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {hospital.rating}
              </span>
              <span className={`pill ${hospital.emergency ? 'text-emerald-700 dark:text-emerald-300' : 'muted'}`}>
                {hospital.emergency ? 'Emergency available' : 'No emergency care'}
              </span>
            </div>
            <p className="muted mb-4 text-xs">{hospital.reason}</p>
            <a href={`tel:${hospital.contact}`} className="btn btn-secondary mt-auto w-full">
              <Phone className="h-4 w-4" />
              {hospital.contact}
            </a>
          </article>
        ))}

        {hospitals?.length === 0 && (
          <div className="col-span-full flex flex-col items-center gap-3 py-12 text-center">
            <ShieldAlert className="muted h-10 w-10" />
            <p className="font-semibold">No specialized hospitals found in your city.</p>
            <p className="muted text-sm">Please consult your nearest healthcare professional for immediate evaluation.</p>
          </div>
        )}
      </div>
    </section>
  );
}
