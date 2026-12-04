import { useLanguage } from '../../context/LanguageContext';
import type { ResultData } from '../../types';
import { STATUS_KEYS, detectedPatterns, explainFinding, locationOf, percent } from './findings';
import { formatTb, riskSelector } from './risk';

/** Hidden two-page report that exportReportPdf turns into the PDF. */
export default function PrintableReport({ data }: { data: ResultData }) {
  const { t } = useLanguage();
  const byRisk = riskSelector(data.riskLevel);
  const tbText = (digits = 1) => formatTb(data.tuberculosisProbability, digits);

  return (
    <div id="printable-report" style={{ display: 'none' }}>

      {/* PAGE 1: SUMMARY & RESULTS */}
      <div id="report-page-1" style={{
        width: '850px',
        backgroundColor: '#ffffff',
        color: '#1e293b',
        padding: '50px',
        fontFamily: "'Inter', system-ui, sans-serif"
      }}>
        {/* HEADER SECTION */}
        <div style={{ borderBottom: '4px solid #f1f5f9', paddingBottom: '30px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ fontSize: '36px', fontWeight: '900', color: '#0f172a', margin: '0 0 10px 0', letterSpacing: '-0.03em' }}>{t('reportTitle')}</h1>
            <div style={{ marginTop: '15px' }}>
              <p style={{ fontSize: '16px', fontWeight: '800', color: '#4f46e5', margin: '0' }}>{t('patientNameReport')}: <span style={{ color: '#1e293b' }}>{data.patientName}</span></p>
              <p style={{ fontSize: '14px', fontWeight: '700', color: '#64748b', margin: '5px 0 0 0' }}>{t('ageReport')}: {data.age}</p>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: '12px', fontWeight: '900', color: '#334155', margin: '0' }}>{t('patientUID')}: <span style={{ color: '#6366f1' }}>{data.patientUID}</span></p>
            <p style={{ fontSize: '12px', fontWeight: '900', color: '#334155', margin: '5px 0 0 0' }}>{t('reportDate')}: {new Date().toLocaleString()}</p>
            <div style={{ marginTop: '15px', display: 'inline-block', padding: '6px 12px', backgroundColor: '#f0fdf4', color: '#16a34a', borderRadius: '8px', fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {t('reportModule')}
            </div>
          </div>
        </div>

        {/* RISK SUMMARY HIGHLIGHT */}
        <div style={{
          backgroundColor: byRisk('#f0fdf4', '#fffbeb', '#fef2f2'),
          padding: '40px',
          borderRadius: '35px',
          textAlign: 'center',
          marginBottom: '40px',
          border: '2px solid',
          borderColor: byRisk('#dcfce7', '#fef3c7', '#fee2e2'),
        }}>
          <h2 style={{ fontSize: '32px', fontWeight: '1000', color: byRisk('#166534', '#92400e', '#991b1b'), margin: '0 0 10px 0', textTransform: 'uppercase' }}>
            {byRisk(t('lowRisk'), t('moderateRisk'), t('highRisk'))}
          </h2>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '80px', padding: '20px 0' }}>
            <div>
              <p style={{ fontSize: '12px', color: '#64748b', textTransform: 'uppercase', fontWeight: '900', marginBottom: '8px' }}>{t('riskLevel')}</p>
              <p style={{ fontSize: '42px', fontWeight: '1000', color: '#0f172a', margin: '0' }}>{data.finalRisk?.toFixed(1)}%</p>
            </div>
          </div>
        </div>

        {/* CLINICAL SUMMARY */}
        <div style={{ marginBottom: '40px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '1000', color: '#0f172a', textTransform: 'uppercase', marginBottom: '20px' }}>📋 {t('summaryTitle')}</h3>
          <div style={{ fontSize: '16px', color: '#334155', lineHeight: '1.8', backgroundColor: '#fcfcfc', padding: '30px', borderRadius: '24px', border: '1px solid #f1f5f9' }}>
            {data.clinicalMessage ||
              `${data.finalDecision}. ${data.riskLevel === 'low' ? t('clinicalNoteLow') : t('clinicalNoteHigh')}`}
          </div>
        </div>

        {/* DIAGNOSTIC BREAKDOWN */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '40px' }}>
          <div style={{ padding: '25px', backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '24px' }}>
            <div style={{ fontSize: '11px', fontWeight: '1000', color: '#f43f5e', textTransform: 'uppercase', marginBottom: '15px' }}>{t('imageryFindings')}</div>
            <p style={{ fontSize: '14px', margin: '5px 0', fontWeight: '800' }}>{t('pneumonia')}: {data.pneumoniaProbability?.toFixed(1)}%</p>
            <p style={{ fontSize: '14px', margin: '5px 0', fontWeight: '800' }}>{t('tuberculosis')}: {tbText()}</p>
          </div>
          <div style={{ padding: '25px', backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '24px' }}>
            <div style={{ fontSize: '11px', fontWeight: '1000', color: '#0d9488', textTransform: 'uppercase', marginBottom: '15px' }}>{t('acousticMarkers')}</div>
            <p style={{ fontSize: '14px', margin: '5px 0', fontWeight: '800' }}>{t('cough')}: {data.coughScore?.toFixed(1)}%</p>
          </div>
          <div style={{ padding: '25px', backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '24px' }}>
            <div style={{ fontSize: '11px', fontWeight: '1000', color: '#4f46e5', textTransform: 'uppercase', marginBottom: '15px' }}>{t('clinicalBiomarkers')}</div>
            <p style={{ fontSize: '14px', margin: '5px 0', fontWeight: '800' }}>{t('load')}: {data.symptomScore?.toFixed(1)}%</p>
          </div>
        </div>

        {/* CARE PLAN */}
        <div style={{ marginBottom: '40px', backgroundColor: '#f0fdfa', padding: '30px', borderRadius: '24px', border: '2px solid #ecfdf5' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '1000', color: '#065f46', textTransform: 'uppercase', marginBottom: '15px' }}>💊 {t('carePlanTitle')}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#047857' }}>• {t('hydrationTip')}</p>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#047857' }}>• {t('pollutionTip')}</p>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#047857' }}>• {t('breathingTip')}</p>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#047857' }}>• {t('tempMonitorTip')}</p>
          </div>
        </div>

        {/* FOOTER */}
        <div style={{ borderTop: '2px solid #f1f5f9', paddingTop: '30px', textAlign: 'center' }}>
          <p style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: '800', margin: '0', textTransform: 'uppercase' }}>
            CIVIL HEALTH AI INITIATIVE • PAGE 1 OF 2
          </p>
        </div>
      </div>

      {/* PAGE 2: RADIOLOGICAL & AI ANALYSIS */}
      <div id="report-page-2" style={{
        width: '850px',
        backgroundColor: '#ffffff',
        color: '#1e293b',
        padding: '50px',
        fontFamily: "'Inter', system-ui, sans-serif"
      }}>
        {/* PAGE 2 HEADER */}
        <div style={{ borderBottom: '4px solid #f1f5f9', paddingBottom: '30px', marginBottom: '40px' }}>
          <h1 style={{ fontSize: '32px', fontWeight: '900', color: '#0f172a', margin: '0 0 5px 0' }}>Radiological & AI Analysis Report</h1>
          <p style={{ fontSize: '14px', fontWeight: '700', color: '#6366f1', margin: '0', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Detailed imaging and model interpretation
          </p>
        </div>

        {/* SECTION 1: X-RAY VISUALS */}
        <div style={{ marginBottom: '50px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '1000', color: '#0f172a', textTransform: 'uppercase', marginBottom: '20px' }}>📸 Chest X-Ray Visuals</h3>
          <div style={{ display: 'flex', gap: '30px' }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ backgroundColor: '#0f172a', borderRadius: '24px', overflow: 'hidden', height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '4px solid #f1f5f9' }}>
                <img src={data.originalXrayUrl} style={{ maxWidth: '100%', maxHeight: '100%' }} alt="Original" />
              </div>
              <p style={{ marginTop: '12px', fontSize: '12px', fontWeight: '900', color: '#64748b', textTransform: 'uppercase' }}>Original X-Ray</p>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ backgroundColor: '#0f172a', borderRadius: '24px', overflow: 'hidden', height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '4px solid #f1f5f9' }}>
                <img src={data.heatmapUrl} style={{ maxWidth: '100%', maxHeight: '100%' }} alt="Heatmap" />
              </div>
              <p style={{ marginTop: '12px', fontSize: '12px', fontWeight: '900', color: '#4f46e5', textTransform: 'uppercase' }}>AI Detection Heatmap</p>
            </div>
          </div>
        </div>

        {/* SECTION 2 & 3: FINDINGS & SEVERITY */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '30px', marginBottom: '50px' }}>
          <div style={{ backgroundColor: '#f8fafc', padding: '30px', borderRadius: '24px', border: '1px solid #e2e8f0' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '1000', color: '#0f172a', textTransform: 'uppercase', marginBottom: '20px' }}>Radiological Findings</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
               {data.findings.map((finding) => (
                 <p key={finding.disease} style={{ fontSize: '14px', margin: '0' }}>
                   <span style={{ fontWeight: '900', color: '#64748b' }}>{t(finding.disease)}:</span>{' '}
                   <span style={{ fontWeight: '700' }}>
                     {percent(finding.probability)} · {t(STATUS_KEYS[finding.status])}
                     {finding.attention ? ` · ${locationOf(finding.attention, t)}` : ''}
                   </span>
                 </p>
               ))}
               <p style={{ fontSize: '14px', margin: '0' }}><span style={{ fontWeight: '900', color: '#64748b' }}>{t('pattern')}:</span> <span style={{ fontWeight: '700' }}>{detectedPatterns(data.findings, t).join(' · ')}</span></p>
            </div>
            <p style={{ marginTop: '20px', fontSize: '13px', color: '#475569', lineHeight: '1.6', fontWeight: '600', fontStyle: 'italic' }}>
              {t('explainCaveat')}
            </p>
          </div>

          <div style={{ backgroundColor: '#f8fafc', padding: '30px', borderRadius: '24px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center' }}>
            <h4 style={{ fontSize: '14px', fontWeight: '1000', color: '#0f172a', textTransform: 'uppercase', marginBottom: '25px' }}>Severity Scale</h4>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', position: 'relative', padding: '0 10px' }}>
               <div style={{ fontSize: '10px', fontWeight: '1000', color: byRisk('#10b981', '#cbd5e1', '#cbd5e1') }}>LOW</div>
               <div style={{ fontSize: '10px', fontWeight: '1000', color: byRisk('#cbd5e1', '#f59e0b', '#cbd5e1') }}>MODERATE</div>
               <div style={{ fontSize: '10px', fontWeight: '1000', color: byRisk('#cbd5e1', '#cbd5e1', '#e11d48') }}>HIGH</div>
            </div>
            <div style={{ height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', position: 'relative', marginBottom: '20px' }}>
              <div style={{
                position: 'absolute',
                left: `${data.finalRisk}%`,
                top: '-4px',
                width: '16px',
                height: '16px',
                backgroundColor: byRisk('#10b981', '#f59e0b', '#e11d48'),
                borderRadius: '50%',
                border: '3px solid #ffffff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                transform: 'translateX(-50%)'
              }}></div>
            </div>
            <p style={{ fontSize: '16px', fontWeight: '900', color: '#0f172a', margin: 0 }}>
              Level: <span style={{ color: byRisk('#10b981', '#f59e0b', '#e11d48') }}>
                {byRisk('LOW', 'MODERATE', 'HIGH')}
              </span>
            </p>
          </div>
        </div>

        {/* SECTION 4 & 5: PREDICTIONS & XAI */}
        <div style={{ marginBottom: '50px' }}>
          <h3 style={{ fontSize: '18px', fontWeight: '1000', color: '#0f172a', textTransform: 'uppercase', marginBottom: '20px' }}>🧠 {t('aiClinicalAiTitle') || 'AI Interpretation'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
            <div style={{ backgroundColor: '#ffffff', padding: '25px', borderRadius: '24px', border: '1px solid #f1f5f9' }}>
              <p style={{ fontSize: '13px', color: '#64748b', fontWeight: '900', textTransform: 'uppercase', marginBottom: '15px' }}>Model Predictions</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '14px', fontWeight: '800' }}>{t('pneumonia')}:</span>
                  <span style={{ fontSize: '14px', fontWeight: '1000' }}>{data.pneumoniaProbability?.toFixed(1)}%</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '14px', fontWeight: '800' }}>{t('tuberculosis')}:</span>
                  <span style={{ fontSize: '14px', fontWeight: '1000' }}>{tbText()}</span>
                </div>
              </div>
              <p style={{ marginTop: '20px', fontSize: '12px', fontWeight: '700', color: '#4b5563', lineHeight: '1.5' }}>
                {data.pneumoniaProbability >= 60 ? '• Strong indicators of pneumonia-related infection detected.' : '• No critical pneumonia-like patterns found.'}<br/>
                {data.tuberculosisProbability === null ? '• Tuberculosis was not assessed (no TB model installed).' : data.tuberculosisProbability >= 60 ? '• Signs suggestive of tuberculosis detected.' : data.tuberculosisProbability < 20 ? '• No significant signs of tuberculosis detected.' : '• Follow-up for TB markers recommended.'}
              </p>
            </div>
            <div style={{ backgroundColor: '#ffffff', padding: '25px', borderRadius: '24px', border: '1px solid #f1f5f9' }}>
              <p style={{ fontSize: '13px', color: '#64748b', fontWeight: '900', textTransform: 'uppercase', marginBottom: '15px' }}>{t('localizationExplanation')}</p>
              {data.findings.map((finding) => (
                <p key={finding.disease} style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', fontWeight: '600' }}>
                  {explainFinding(finding, t)}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* TECHNICAL NOTE & FOOTER */}
        <div style={{ marginTop: 'auto' }}>
          <div style={{ padding: '20px', backgroundColor: '#f8fafc', borderRadius: '16px', marginBottom: '30px' }}>
            <p style={{ fontSize: '10px', color: '#94a3b8', lineHeight: '1.5', margin: 0, textAlign: 'center', fontWeight: '600' }}>
              TECHNICAL NOTE: This analysis is generated using deep learning models and is intended for screening purposes only. It should not replace professional medical diagnosis.
            </p>
          </div>
          <div style={{ borderTop: '2px solid #f1f5f9', paddingTop: '30px', textAlign: 'center' }}>
            <p style={{ fontSize: '10px', color: '#cbd5e1', fontWeight: '800', margin: '0', textTransform: 'uppercase' }}>
              CIVIL HEALTH AI INITIATIVE • PAGE 2 OF 2
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
