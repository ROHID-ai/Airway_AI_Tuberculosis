import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob, fileName: string) => void;
}

const BARS = 32;

export default function AudioRecorder({ onRecordingComplete }: AudioRecorderProps) {
  const { t } = useLanguage();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Release the microphone, timer and analyser
  const release = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    audioContextRef.current?.close().catch(() => undefined);
    audioContextRef.current = null;
  };

  useEffect(() => () => {
    // Leaving the screen mid-recording discards the recording
    if (recorderRef.current) recorderRef.current.onstop = null;
    release();
  }, []);

  const showLevels = (stream: MediaStream) => {
    const AudioContextCtor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    const context = new AudioContextCtor();
    audioContextRef.current = context;
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      analyser.getByteFrequencyData(data);
      setLevels(Array.from(data.slice(0, BARS), (value) => value / 255));
      frameRef.current = requestAnimationFrame(draw);
    };
    draw();
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const options: MediaRecorderOptions = MediaRecorder.isTypeSupported('audio/webm') ? { mimeType: 'audio/webm' } : {};
      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        release();
        onRecordingComplete(new Blob(chunks, { type: 'audio/webm' }), `cough_recording_${Date.now()}.webm`);
      };

      recorder.start();
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((value) => value + 1), 1000);
      showLevels(stream);
    } catch {
      release();
      setError(t('micError'));
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    recorderRef.current?.stop();
  };

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  if (isRecording) {
    return (
      <div className="tile border-rose-500/40 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold text-rose-600 dark:text-rose-300">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
            {t('recordingStatus')}
          </span>
          <span className="font-mono text-lg font-bold tabular-nums">{clock}</span>
        </div>

        <div aria-hidden="true" className="my-6 flex h-16 items-center gap-1">
          {Array.from({ length: BARS }, (_, index) => (
            <span
              key={index}
              className="flex-1 rounded-full bg-rose-500 transition-[height] duration-100"
              style={{ height: `${Math.max((levels[index] ?? 0) * 100, 7)}%` }}
            />
          ))}
        </div>

        <button type="button" onClick={stopRecording} className="btn btn-danger w-full py-4">
          <Square className="h-4 w-4 fill-current" />
          {t('stopRecording')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 py-3">
      <div className="relative">
        <span aria-hidden="true" className="absolute inset-0 animate-ripple rounded-full bg-accent/40" />
        <button type="button" onClick={startRecording} aria-label={t('recordCough')} className="btn btn-primary h-24 w-24 rounded-full p-0">
          <Mic className="h-9 w-9" />
        </button>
      </div>
      <p className="font-semibold">{t('recordCough')}</p>
      {error && <p role="alert" className="alert-error w-full">{error}</p>}
    </div>
  );
}
