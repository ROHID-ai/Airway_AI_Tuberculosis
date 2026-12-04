/** Types shared between the components and the backend API. */

export type Stage = 'landing' | 'upload' | 'symptoms' | 'results';

export interface UploadData {
  xrayFile: File | null;
  audioFile: File | null;
  pneumonia_level?: number;
  tb_level?: number | null;   // null = TB not assessed
  normal_level?: number;
  cough_level?: number;
  result?: XrayAnalysisResult | null;
}

export interface SymptomData {
  patientName: string;
  age: string;
  fever: boolean;
  coughDuration: string;
  weightLoss: boolean;
  chestPain: boolean;
  nightSweats: boolean;
  smokingStatus: string;
  city: string;
  fusionResult?: unknown;
}

/** Where a model looked, measured on its attention map. Fractions are 0 to 1. */
export interface Attention {
  zone: 'upper' | 'middle' | 'lower';
  side: 'left' | 'right' | 'both';   // of the image
  coverage: number;
  zones: Record<'upper' | 'middle' | 'lower', number>;
}

/** What one X-ray model reported for the uploaded image. */
export interface XrayFinding {
  disease: 'pneumonia' | 'tuberculosis';
  probability: number | null;        // 0 to 1, null = not assessed
  status: 'detected' | 'borderline' | 'not_detected' | 'not_assessed';
  certainty: string;
  heatmap_url: string;
  attention?: Attention | null;
}

export interface XrayAnalysisResult {
  findings?: XrayFinding[];
  combined_heatmap_url?: string;
  heatmap_url?: string;
  pneu_heatmap_url?: string;
  tb_heatmap_url?: string;
  heatmap_region?: string;
  heatmap_disease?: string;
  heatmap_type?: string;
  heatmapType?: string;
  pneumonia_probability?: number;
  tuberculosis_probability?: number | null;
  normal_probability?: number;
  pneumonia_confidence?: string;
  tb_confidence?: string;
  confidence?: string;        // cough model certainty label
}

export interface CoughAnalysisResult {
  cough_probability?: number;
  confidence?: string;
}

export interface SymptomScoreResponse {
  symptom_score: number;
}

export interface FusionRequest {
  pneumonia_prob?: number;
  tb_prob?: number | null;
  cough_prob?: number;
  symptom_score: number;
  tb_confidence: string;
  pneumonia_confidence: string;
  heatmap_url: string;
}

export interface FusionResponse {
  diagnosis?: string;
  risk_level?: string;
  final_risk?: number;
  fusion_score?: number;
  recommendation?: string;
  primary_suspicion?: string;
  clinical_message?: string;
  awareness?: string[];
  xai_heatmap_url?: string;
  Pneumonia?: { risk?: string };
  TB?: { risk?: string };
}

export interface ResultData {
  patientUID: string;
  patientName: string;
  age: string;
  smokingStatus: string;
  coughDuration: string;
  pneumoniaProbability: number;
  tuberculosisProbability: number | null;
  normalProbability: number;
  findings: XrayFinding[];           // heatmap URLs already absolute
  heatmapUrl?: string;               // heatmap of the leading finding
  combinedHeatmapUrl?: string;
  originalXrayUrl?: string;
  audioFile?: File | null;

  coughScore: number;
  coughConfidence: string;
  coughDecision: string;

  symptomScore: number;
  symptomRiskLevel: string;
  symptomInputs: string[];

  finalRisk: number;
  finalDecision: string;

  recommendations: string[];
  riskLevel: 'low' | 'moderate' | 'high';
  primarySuspicion?: string;
  pneumoniaRiskLabel?: string;
  tbRiskLabel?: string;
  clinicalMessage?: string;
  awareness?: string[];
  city?: string;
}

/** The only result fields sent to the health assistant. */
export type DiagnosticData = Pick<
  ResultData,
  | 'finalDecision' | 'riskLevel' | 'finalRisk' | 'pneumoniaProbability'
  | 'tuberculosisProbability' | 'coughScore' | 'symptomScore'
>;

export interface Hospital {
  name: string;
  city: string;
  area: string;
  rating: number;
  emergency: boolean;
  contact: string;
  reason: string;
  status?: string;
}

export interface HospitalResponse {
  recommended_hospitals: Hospital[];
  alert: string;
  status: string;
}
