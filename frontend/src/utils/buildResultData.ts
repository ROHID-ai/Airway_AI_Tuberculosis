/** Turns the backend responses into the data the results page shows. */
import { apiUrl } from '../config';
import type { FusionRequest, FusionResponse, ResultData, SymptomData, UploadData } from '../types';

const bestHeatmap = (upload: UploadData) =>
  upload.result?.heatmap_url || upload.result?.pneu_heatmap_url || upload.result?.tb_heatmap_url || '';

export const buildFusionRequest = (upload: UploadData, symptomScore: number): FusionRequest => ({
  pneumonia_prob: upload.pneumonia_level,
  tb_prob: upload.tb_level,
  cough_prob: upload.cough_level,
  symptom_score: symptomScore,
  tb_confidence: upload.result?.tb_confidence || 'Unknown',
  pneumonia_confidence: upload.result?.pneumonia_confidence || 'Unknown',
  heatmap_url: bestHeatmap(upload),
});

export function buildResultData(
  upload: UploadData,
  symptoms: SymptomData,
  symptomScore: number,
  fusion: FusionResponse,
  t: (key: string) => string,
): ResultData {
  const xrayRes = upload.result;
  const heatmapPath = fusion.xai_heatmap_url || bestHeatmap(upload);
  const resolvedHeatmapUrl = heatmapPath ? apiUrl(heatmapPath) : undefined;

  const pneuLevel  = (upload.pneumonia_level ?? 0) * 100;
  const tbLevel    = upload.tb_level != null ? upload.tb_level * 100 : null;
  const normalLevel = (upload.normal_level ?? 0) * 100;
  const coughProb  = (upload.cough_level ?? 0) * 100;

  const inputsConsidered: string[] = [];
  if (symptoms.fever) inputsConsidered.push(t('fever'));
  if (symptoms.weightLoss) inputsConsidered.push(t('weightLossLabel'));
  if (symptoms.chestPain) inputsConsidered.push(t('chestPainLabel'));
  if (symptoms.nightSweats) inputsConsidered.push(t('nightSweatsLabel'));
  if (symptoms.coughDuration) {
    const durationLabel = symptoms.coughDuration === '<2 weeks' ? t('lessThan2Weeks') : t('moreThan2Weeks');
    inputsConsidered.push(`${t('coughDuration')}: ${durationLabel}`);
  }
  if (symptoms.smokingStatus) {
    const statusLabel = symptoms.smokingStatus === 'non-smoker' ? t('nonSmoker') :
      symptoms.smokingStatus === 'ex-smoker' ? t('exSmoker') : t('currentSmoker');
    inputsConsidered.push(`${t('smokingStatus')}: ${statusLabel}`);
  }

  // Diagnosis label from fusion
  const fusionDiagnosis: string = fusion.diagnosis || 'Normal';
  const fusionRisk = fusion.risk_level || 'Low';
  const fusionScore = fusion.final_risk ?? fusion.fusion_score ?? 0;

  return {
    patientUID:    Math.random().toString(36).substring(2, 9).toUpperCase(),
    patientName:   symptoms.patientName,
    age:           symptoms.age,
    smokingStatus: symptoms.smokingStatus,
    coughDuration: symptoms.coughDuration,

    pneumoniaProbability:    pneuLevel,
    tuberculosisProbability: tbLevel,
    normalProbability:       normalLevel,
    findings: (xrayRes?.findings ?? []).map((finding) => ({
      ...finding,
      heatmap_url: finding.heatmap_url ? apiUrl(finding.heatmap_url) : '',
    })),
    heatmapUrl:         resolvedHeatmapUrl,
    combinedHeatmapUrl: xrayRes?.combined_heatmap_url ? apiUrl(xrayRes.combined_heatmap_url) : undefined,
    originalXrayUrl: upload.xrayFile ? URL.createObjectURL(upload.xrayFile) : undefined,
    audioFile:       upload.audioFile,

    coughScore:      coughProb,
    coughConfidence: xrayRes?.confidence || "Unknown",
    coughDecision:   coughProb >= 70 ? t('acousticAbnormalitiesHigh') :
      coughProb >= 40 ? t('acousticAbnormalitiesModerate') :
      t('acousticNormal'),

    symptomScore:     symptomScore * 100,
    symptomRiskLevel: symptomScore >= 0.7 ? t('highClinicalSuspicion') :
      symptomScore >= 0.4 ? t('moderateClinicalSuspicion') : t('lowClinicalSuspicion'),
    symptomInputs:    inputsConsidered,

    finalRisk:      fusionScore * 100,
    finalDecision:  fusionDiagnosis,

    recommendations:   [fusion.recommendation || ''],
    riskLevel:         (fusionRisk.toLowerCase() === 'medium' ? 'moderate' : fusionRisk.toLowerCase()) as 'low' | 'moderate' | 'high',
    primarySuspicion:  fusion.primary_suspicion,
    pneumoniaRiskLabel: fusion.Pneumonia?.risk,
    tbRiskLabel:        fusion.TB?.risk,

    // New structured fields from fusion
    clinicalMessage: fusion.clinical_message || '',
    awareness:       fusion.awareness || [],
    city:            symptoms.city
  };
}
