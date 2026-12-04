import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { Language, useLanguage } from '../../context/LanguageContext';

const LANGUAGES: [Language, string][] = [
  ['en', 'English'],
  ['hi', 'हिन्दी'],
  ['ta', 'தமிழ்'],
  ['te', 'తెలుగు'],
  ['kn', 'ಕನ್ನಡ'],
  ['ml', 'മലയാളം'],
];

/** Language picker: a button that opens a menu, usable with mouse, touch and keyboard. */
export default function LanguageMenu() {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = Math.max(0, LANGUAGES.findIndex(([code]) => code === language));
  const name = LANGUAGES[selected][1];

  // Opening moves focus to the current language
  useEffect(() => {
    if (open) items.current[selected]?.focus();
    // only when the menu opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // A press anywhere else closes the menu
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.stopPropagation(); // so the same key press does not also close the chat window
      close();
      return;
    }
    if (event.key === 'Tab') {
      close(); // focus goes back to the button first, then Tab moves on from there
      return;
    }
    const current = items.current.indexOf(document.activeElement as HTMLButtonElement);
    const last = LANGUAGES.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: current >= last ? 0 : current + 1,
      ArrowUp: current <= 0 ? last : current - 1,
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      items.current[moves[event.key]]?.focus();
    }
  };

  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Language: ${name}`}
        onClick={() => setOpen((value) => !value)}
        className="bar-btn gap-1.5 pl-2.5 pr-2 text-sm font-medium"
      >
        <Globe className="h-5 w-5 shrink-0" />
        {/* phones show the short code, wider screens the name */}
        <span className="sm:hidden">{language.toUpperCase()}</span>
        <span className="hidden whitespace-nowrap sm:inline">{name}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="menu" aria-label="Language" className="menu absolute right-0 top-full mt-2 w-52 origin-top-right animate-menu">
          {LANGUAGES.map(([code, label], index) => (
            <button
              key={code}
              ref={(node) => { items.current[index] = node; }}
              type="button"
              role="menuitemradio"
              aria-checked={code === language}
              tabIndex={-1}
              onClick={() => { setLanguage(code); close(); }}
              className="menu-item"
            >
              <Check className={`h-[18px] w-[18px] shrink-0 text-accent ${code === language ? '' : 'invisible'}`} />
              <span lang={code} className="flex-1">{label}</span>
              <span aria-hidden="true" className="text-xs text-[var(--appbar-muted)]">{code.toUpperCase()}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
