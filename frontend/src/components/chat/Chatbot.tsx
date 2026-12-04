import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { askAssistant } from '../../services/api';
import type { ResultData } from '../../types';

interface ChatbotProps {
  diagnosticData?: ResultData;
}

type Message = { from: 'user' | 'bot'; text: string };

export default function Chatbot({ diagnosticData }: ChatbotProps) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{ from: 'bot', text: t('assistantGreeting') }]);
  const listRef = useRef<HTMLDivElement>(null);

  // Start a fresh conversation when the language or the result changes
  useEffect(() => {
    const greeting: Message = { from: 'bot', text: t('assistantGreeting') };
    setMessages(diagnosticData ? [greeting, { from: 'bot', text: t('resultsReadyGreeting') }] : [greeting]);
    // t changes identity on every render; language covers it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, diagnosticData]);

  // Scroll the message list only, never the page behind it
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading, open]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const send = async (textOverride?: string) => {
    const text = textOverride || input.trim();
    if (!text || isLoading) return;

    setMessages((previous) => [...previous, { from: 'user', text }]);
    if (!textOverride) setInput('');
    setIsLoading(true);

    try {
      const reply = await askAssistant(text, language, diagnosticData);
      setMessages((previous) => [...previous, { from: 'bot', text: reply }]);
    } catch (error) {
      console.error('Chat request failed:', error);
      setMessages((previous) => [...previous, { from: 'bot', text: `⚠️ ${t('serverError')}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  const avatar = (
    <span className="app-icon mr-2 mt-0.5 h-8 w-8 rounded-full bg-accent">
      <Bot className="h-4 w-4" />
    </span>
  );

  return (
    <div data-testid="chat" className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {!open && (
        <button onClick={() => setOpen(true)} aria-label={t('healthAi')} className="btn btn-primary px-4 py-3.5 shadow-lg sm:px-5">
          <Bot className="h-5 w-5" />
          <span className="hidden sm:inline">{t('healthAi')}</span>
          <span aria-hidden="true" className="relative flex h-2 w-2">
            <span className="absolute inset-0 animate-ripple rounded-full bg-emerald-300" />
            <span className="relative h-2 w-2 rounded-full bg-emerald-300" />
          </span>
        </button>
      )}

      {open && (
        <div role="dialog" aria-label={t('chatbotTitle')} className="glass rounded-[1.75rem] border border-[var(--line)] shadow-2xl flex h-[34rem] max-h-[75vh] w-[calc(100vw-2rem)] animate-rise flex-col overflow-hidden sm:w-96">
          <div className="flex items-center justify-between border-b border-neutral-400/20 px-4 py-3">
            <div className="flex items-center">
              {avatar}
              <div className="ml-1">
                <h4 className="text-sm font-bold">{t('chatbotTitle')}</h4>
                <p className="muted text-[11px]">Powered by Groq AI</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="btn btn-secondary h-9 w-9 p-0">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.from === 'bot' && avatar}
                <div
                  className={`max-w-[80%] whitespace-pre-wrap px-4 py-2.5 text-sm leading-relaxed ${
                    message.from === 'user'
                      ? 'rounded-3xl rounded-br-md bg-accent text-white'
                      : 'tile rounded-tl-md'
                  }`}
                >
                  {message.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center">
                {avatar}
                <div className="tile flex items-center gap-2 px-4 py-3">
                  {[0, 150, 300].map((delay) => (
                    <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-accent" style={{ animationDelay: `${delay}ms` }} />
                  ))}
                  <span className="muted ml-1 text-xs">{t('aiThinking')}</span>
                </div>
              </div>
            )}
          </div>

          {diagnosticData && messages.length < 5 && (
            <div className="px-4 pb-2">
              <button onClick={() => send(t('explainDetailRequest'))} disabled={isLoading} className="btn btn-secondary px-4 py-2 text-xs">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                {t('explainResults')}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 border-t border-neutral-400/20 p-3">
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && send()}
              placeholder={t('askPlaceholder')}
              aria-label={t('askPlaceholder')}
              disabled={isLoading}
              className="field min-w-0 flex-1 rounded-full py-2.5 text-sm disabled:opacity-50"
            />
            <button onClick={() => send()} disabled={isLoading || !input.trim()} aria-label={t('askButton')} className="btn btn-primary h-11 w-11 shrink-0 p-0">
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
