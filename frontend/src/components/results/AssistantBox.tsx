import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { askAssistant } from '../../services/api';
import type { ResultData } from '../../types';

/** A quick question about this result, answered by the health assistant. */
export default function AssistantBox({ data }: { data: ResultData }) {
  const { t, language } = useLanguage();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const ask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!question.trim() || isAsking) return;
    setIsAsking(true);
    setAnswer(null);

    try {
      setAnswer(await askAssistant(question, language, data));
    } catch (error) {
      console.error('Chat request failed:', error);
      setAnswer(t('serverError'));
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="mt-auto pt-6">
      <p className="label">
        <Sparkles className="h-4 w-4 text-accent" />
        {t('askAssistantLabel')}
      </p>
      <form onSubmit={ask} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={t('askPlaceholderResult')}
          aria-label={t('askAssistantLabel')}
          className="field min-w-0 flex-1 rounded-full px-5"
        />
        <button type="submit" disabled={isAsking || !question.trim()} className="btn btn-primary shrink-0">
          {isAsking ? <Loader2 className="h-4 w-4 animate-spin" /> : t('askButton')}
        </button>
      </form>

      <div aria-live="polite">
        {isAsking && <p className="muted mt-3 animate-pulse text-sm">{t('analyzingEvidence')}</p>}
        {answer && (
          <p data-testid="assistant-answer" className="tile mt-3 max-h-72 overflow-y-auto whitespace-pre-line p-4 text-sm leading-relaxed">
            {answer}
          </p>
        )}
      </div>
    </div>
  );
}
