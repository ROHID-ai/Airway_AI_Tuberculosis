import { useEffect, useState } from 'react';
import Chatbot from './components/chat/Chatbot';
import Hero from './components/home/Hero';
import Footer from './components/layout/Footer';
import Navigation from './components/layout/Navigation';
import Results from './components/results/Results';
import SymptomForm from './components/symptoms/SymptomForm';
import UploadSection from './components/upload/UploadSection';
import { useLanguage } from './context/LanguageContext';
import { getFinalResult, submitSymptoms } from './services/api';
import type { ResultData, Stage, SymptomData, UploadData } from './types';
import { buildFusionRequest, buildResultData } from './utils/buildResultData';

const EMPTY_UPLOAD: UploadData = {
  xrayFile: null,
  audioFile: null,
  pneumonia_level: 0,
  tb_level: 0,
  normal_level: 0,
  cough_level: 0,
};

function App() {
  const { t } = useLanguage();
  const [stage, setStage] = useState<Stage>('landing');
  const [uploadData, setUploadData] = useState<UploadData>(EMPTY_UPLOAD);
  const [resultData, setResultData] = useState<ResultData | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Each screen starts at its top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stage]);

  const handleUploadComplete = (data: UploadData) => {
    setUploadData(data);
    setSubmitError(null);
    setStage('symptoms');
  };

  const handleSymptomComplete = async (data: SymptomData) => {
    setSubmitError(null);
    try {
      const { symptom_score: symptomScore } = await submitSymptoms(data);
      // A failed request throws, so it can never be displayed as a "Normal" result
      const fusion = await getFinalResult(buildFusionRequest(uploadData, symptomScore));
      setResultData(buildResultData(uploadData, data, symptomScore, fusion, t));
      setStage('results');
    } catch (error) {
      console.error('Error in final fusion stage:', error);
      setSubmitError(t('analysisFail'));
    }
  };

  const handleReset = () => {
    setStage('landing');
    setUploadData({ ...EMPTY_UPLOAD });
    setResultData(null);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation currentStage={stage} onReset={handleReset} />

      <main className={`flex-1 pt-16 ${stage === 'landing' ? '' : 'pb-6'}`}>
        {stage === 'landing' && <Hero onGetStarted={() => setStage('upload')} />}

        {stage === 'upload' && <UploadSection onComplete={handleUploadComplete} uploadData={uploadData} />}

        {stage === 'symptoms' && (
          <>
            <SymptomForm onComplete={handleSymptomComplete} />
            {submitError && <p role="alert" className="alert-error mx-auto mb-8 max-w-xl">{submitError}</p>}
          </>
        )}

        {stage === 'results' && resultData && <Results data={resultData} onReset={handleReset} />}
      </main>

      <Footer />
      <Chatbot diagnosticData={resultData || undefined} />
    </div>
  );
}

export default App;
