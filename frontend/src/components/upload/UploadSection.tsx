import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, AudioLines, CheckCircle2, ImagePlus, Loader2, Upload } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ApiError, predictCough, predictXray } from '../../services/api';
import type { UploadData, XrayAnalysisResult } from '../../types';
import AudioRecorder from './AudioRecorder';

interface UploadSectionProps {
  onComplete: (data: UploadData) => void;
  uploadData: UploadData;
}

const MB = 1024 * 1024;
const fileSize = (file: File) =>
  file.size >= MB ? `${(file.size / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`;

export default function UploadSection({ onComplete, uploadData }: UploadSectionProps) {
  const { t } = useLanguage();
  const [step, setStep] = useState<'xray' | 'audio'>('xray');
  const [xrayFile, setXrayFile] = useState<File | null>(uploadData.xrayFile);
  const [audioFile, setAudioFile] = useState<File | null>(uploadData.audioFile);
  const [xrayPreview, setXrayPreview] = useState<string | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [xrayResult, setXrayResult] = useState<XrayAnalysisResult | null>(null);
  const [errors, setErrors] = useState<{ xray?: string; audio?: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync state with props to ensure proper reset when App state changes
  useEffect(() => {
    if (uploadData.xrayFile === null) {
      setXrayFile(null);
      setXrayPreview(null);
    }
    if (uploadData.audioFile === null) {
      setAudioFile(null);
    }
  }, [uploadData]);

  // Lets the user listen to the recording or file before sending it
  useEffect(() => {
    if (!audioFile) {
      setAudioPreview(null);
      return;
    }
    const url = URL.createObjectURL(audioFile);
    setAudioPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  const validateFile = (file: File, type: 'xray' | 'audio'): string | null => {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (type === 'xray') {
      const validImageTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/dicom'];
      if (!validImageTypes.includes(file.type) && !['jpg', 'jpeg', 'png', 'dcm', 'dicom'].includes(extension)) {
        return t('validImageError');
      }
      if (file.size > 10 * MB) return t('xraySizeError');
    } else {
      // Browsers label .webm files "video/webm" and .m4a "audio/x-m4a"
      if (!file.type.startsWith('audio/') && !['wav', 'mp3', 'webm', 'm4a', 'ogg'].includes(extension)) {
        return t('validAudioError');
      }
      if (file.size > 20 * MB) return t('audioSizeError');
    }
    return null;
  };

  const chooseXray = (file: File) => {
    const error = validateFile(file, 'xray');
    setErrors((previous) => ({ ...previous, xray: error ?? undefined }));
    if (error) return;
    setGeneralError(null);
    setXrayFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setXrayPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const chooseAudio = (file: File) => {
    const error = validateFile(file, 'audio');
    setErrors((previous) => ({ ...previous, audio: error ?? undefined }));
    if (error) return;
    setGeneralError(null);
    setAudioFile(file);
  };

  const handleRecordingComplete = (blob: Blob, fileName: string) => {
    setErrors((previous) => ({ ...previous, audio: undefined }));
    setGeneralError(null);
    setAudioFile(new File([blob], fileName, { type: blob.type || 'audio/webm' }));
  };

  const dropHandlers = (choose: (file: File) => void) => ({
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) choose(file);
    },
  });

  const handleSubmitXray = async () => {
    if (!xrayFile) return;
    setLoading(true);
    setGeneralError(null);

    try {
      setXrayResult(await predictXray(xrayFile));
      setStep('audio');
    } catch (error) {
      // ApiError: the server gave a reason. Anything else: it could not be reached.
      setGeneralError(error instanceof ApiError ? error.message || t('xrayFail') : t('backendError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAudio = async () => {
    if (!audioFile || !xrayFile) return;
    setLoading(true);
    setGeneralError(null);

    try {
      const audioResult = await predictCough(audioFile);

      onComplete({
        xrayFile,
        audioFile,
        pneumonia_level: xrayResult?.pneumonia_probability ?? 0,
        tb_level:        xrayResult?.tuberculosis_probability ?? null,
        normal_level:    xrayResult?.normal_probability ?? 0,
        cough_level:     audioResult?.cough_probability ?? 0,
        result: {
          // Spread full xray result so App.tsx can access all heatmap URLs and confidence fields
          ...xrayResult,
          // Overwrite with explicit keys for clarity
          heatmap_url:          xrayResult?.heatmap_url     ?? "",
          pneu_heatmap_url:     xrayResult?.pneu_heatmap_url ?? "",
          tb_heatmap_url:       xrayResult?.tb_heatmap_url   ?? "",
          heatmap_region:       xrayResult?.heatmap_region   ?? "",
          heatmap_disease:      xrayResult?.heatmap_disease  ?? "",
          pneumonia_confidence: xrayResult?.pneumonia_confidence ?? "Unknown",
          tb_confidence:        xrayResult?.tb_confidence        ?? "Unknown",
          // Audio result
          ...audioResult
        }
      });
    } catch (error) {
      setGeneralError(error instanceof ApiError ? error.message || t('coughFail') : t('analysisFail'));
    } finally {
      setLoading(false);
    }
  };

  const dropzone = `group flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed text-center transition focus-within:ring-2 focus-within:ring-accent ${
    dragging ? 'border-accent bg-accent/10' : 'border-[var(--field-line)] hover:border-accent hover:bg-accent/5'
  }`;

  const continueButton = (label: string, ready: boolean, onClick: () => void) => (
    <button type="button" data-testid="continue" onClick={onClick} disabled={!ready || loading} className="btn btn-primary mt-6 w-full py-4 text-base">
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
      {loading ? t('analyzing') : label}
      {!loading && <ArrowRight className="h-5 w-5" />}
    </button>
  );

  const fieldError = step === 'xray' ? errors.xray : errors.audio;

  return (
    <section id="upload-section" className="animate-rise px-4 pb-14 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 text-center">
          <div aria-hidden="true" className="mb-4 flex justify-center gap-2">
            <span className="h-1.5 w-10 rounded-full bg-accent" />
            <span className={`h-1.5 w-10 rounded-full ${step === 'audio' ? 'bg-accent' : 'bg-neutral-400/30'}`} />
          </div>
          <h2 className="headline text-balance text-3xl sm:text-5xl">
            {step === 'xray' ? t('step1') : t('step2')}
          </h2>
        </div>

        {step === 'xray' ? (
          <div key="xray" className="card animate-rise p-5 sm:p-8" {...dropHandlers(chooseXray)}>
            {xrayPreview ? (
              <>
                <div className="relative overflow-hidden rounded-3xl bg-black">
                  <img src={xrayPreview} alt={t('xrayAlt')} className="h-80 w-full object-contain" />
                  {loading && (
                    <span aria-hidden="true" className="absolute inset-x-0 h-0.5 animate-scan bg-cyan-300 shadow-[0_0_24px_6px_rgba(103,232,249,.65)]" />
                  )}
                </div>
                <div className="tile mt-4 flex items-center gap-3 p-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{xrayFile?.name}</p>
                    {xrayFile && <p className="muted text-xs">{fileSize(xrayFile)}</p>}
                  </div>
                  <label className="btn btn-secondary cursor-pointer px-4 py-2 text-xs focus-within:ring-2 focus-within:ring-accent">
                    {t('change')}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={loading}
                      accept=".jpg,.jpeg,.png,.dcm,.dicom,image/jpeg,image/png,image/jpg"
                      onChange={(event) => event.target.files?.[0] && chooseXray(event.target.files[0])}
                    />
                  </label>
                </div>
              </>
            ) : (
              <label className={`${dropzone} px-6 py-14`}>
                <span className="app-icon h-16 w-16 rounded-3xl bg-gradient-to-br from-sky-400 to-blue-600 transition-transform group-hover:-translate-y-1">
                  <ImagePlus className="h-8 w-8" />
                </span>
                <span className="text-lg font-semibold">{t('uploadXray')}</span>
                <span className="muted text-xs">JPG · PNG · ≤ 10 MB</span>
                <input
                  type="file"
                  className="sr-only"
                  accept=".jpg,.jpeg,.png,.dcm,.dicom,image/jpeg,image/png,image/jpg"
                  onChange={(event) => event.target.files?.[0] && chooseXray(event.target.files[0])}
                />
              </label>
            )}

            {fieldError && <p role="alert" className="alert-error mt-4">{fieldError}</p>}
            {continueButton(t('analyzeContinue'), Boolean(xrayFile), handleSubmitXray)}
          </div>
        ) : (
          <div key="audio" className="card animate-rise p-5 sm:p-8" {...dropHandlers(chooseAudio)}>
            {audioFile ? (
              <div className="tile p-4">
                <div className="flex items-center gap-4">
                  <span className="app-icon bg-gradient-to-br from-green-400 to-green-600">
                    <AudioLines className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{t('recordingCaptured')}</p>
                    <p className="muted truncate text-xs">{audioFile.name} · {fileSize(audioFile)}</p>
                  </div>
                  <button type="button" onClick={() => setAudioFile(null)} disabled={loading} className="btn btn-secondary px-4 py-2 text-xs">
                    {t('change')}
                  </button>
                </div>
                {audioPreview && <audio controls src={audioPreview} className="mt-4 h-10 w-full" />}
              </div>
            ) : (
              <div className="space-y-5">
                <AudioRecorder onRecordingComplete={handleRecordingComplete} />
                <div className="muted flex items-center gap-3 text-xs font-semibold">
                  <span className="h-px flex-1 bg-neutral-400/30" />
                  {t('orLabel').replace(/-/g, '').trim()}
                  <span className="h-px flex-1 bg-neutral-400/30" />
                </div>
                <label className={`${dropzone} px-4 py-6`}>
                  <Upload className="h-6 w-6 text-accent" />
                  <span className="text-sm font-semibold">{t('uploadAudioFile')}</span>
                  <span className="muted text-xs">WAV · MP3 · WEBM · M4A · OGG · ≤ 20 MB</span>
                  <input
                    type="file"
                    className="sr-only"
                    accept="audio/*"
                    onChange={(event) => event.target.files?.[0] && chooseAudio(event.target.files[0])}
                  />
                </label>
              </div>
            )}

            {fieldError && <p role="alert" className="alert-error mt-4">{fieldError}</p>}
            {continueButton(t('analyzeFinalize'), Boolean(audioFile), handleSubmitAudio)}
          </div>
        )}

        {generalError && (
          <p role="alert" className="alert-error mt-5">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {generalError}
          </p>
        )}
      </div>
    </section>
  );
}
