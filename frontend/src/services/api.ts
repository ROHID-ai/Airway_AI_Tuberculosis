/** Every call to the backend goes through this module. */
import { apiUrl } from '../config';
import type {
  CoughAnalysisResult, DiagnosticData, FusionRequest, FusionResponse, HospitalResponse,
  ResultData, SymptomData, SymptomScoreResponse, XrayAnalysisResult,
} from '../types';

/** The server answered, but with an error. Network failures stay ordinary errors. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new ApiError(response.status, body?.details || body?.error || '');
  }
  return body as T;
}

const postJson = <T>(path: string, data: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

const postFile = <T>(path: string, field: string, file: File) => {
  const form = new FormData();
  form.append(field, file);
  return request<T>(path, { method: 'POST', body: form });
};

export const predictXray = (file: File) =>
  postFile<XrayAnalysisResult>('/predict-xray', 'xray', file);

export const predictCough = (file: File) =>
  postFile<CoughAnalysisResult>('/predict-cough', 'audio', file);

export const submitSymptoms = (symptoms: SymptomData) =>
  postJson<SymptomScoreResponse>('/submit-symptoms', symptoms);

export const getFinalResult = (scores: FusionRequest) =>
  postJson<FusionResponse>('/final-result', scores);

export const recommendHospitals = (diagnosis: string, confidence: number, city: string) =>
  postJson<HospitalResponse>('/hospital-recommendation', { diagnosis, confidence, city });

/** Name, age and file links stay in the browser. */
const toDiagnosticData = (result: ResultData): DiagnosticData => ({
  finalDecision: result.finalDecision,
  riskLevel: result.riskLevel,
  finalRisk: result.finalRisk,
  pneumoniaProbability: result.pneumoniaProbability,
  tuberculosisProbability: result.tuberculosisProbability,
  coughScore: result.coughScore,
  symptomScore: result.symptomScore,
});

export async function askAssistant(
  message: string,
  language: string,
  result?: ResultData,
): Promise<string> {
  const { reply } = await postJson<{ reply?: string }>('/chat', {
    message,
    language,
    diagnostic_data: result ? toDiagnosticData(result) : null,
  });
  if (!reply) throw new ApiError(200, 'The assistant sent an empty reply');
  return reply;
}
