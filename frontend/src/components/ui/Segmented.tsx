import type { CSSProperties } from 'react';

interface SegmentedProps {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  required?: boolean;
}

/** Radio buttons drawn as one capsule with a sliding thumb.
 *  With more than two options they stack on phones, so long translations stay readable. */
export default function Segmented({ legend, name, value, options, onChange, required }: SegmentedProps) {
  const selected = options.findIndex((option) => option.value === value);
  const stacks = options.length > 2;

  return (
    <fieldset style={{ '--count': options.length, '--index': selected } as CSSProperties}>
      <legend className="label">
        {legend}
        {required && <span className="text-rose-500">*</span>}
      </legend>
      <div
        className={`segmented relative grid p-1 ${
          stacks ? 'auto-rows-fr grid-cols-1 rounded-3xl sm:grid-cols-3 sm:rounded-full' : 'grid-cols-2 rounded-full'
        }`}
      >
        {selected >= 0 && (
          <span
            aria-hidden="true"
            data-testid="thumb"
            className={`segmented-thumb absolute left-1 top-1 rounded-full transition-transform duration-500 ease-[cubic-bezier(.3,1.35,.45,1)] ${
              stacks
                ? 'right-1 h-[calc((100%-0.5rem)/var(--count))] translate-y-[calc(var(--index)*100%)] sm:bottom-1 sm:right-auto sm:h-auto sm:w-[calc((100%-0.5rem)/var(--count))] sm:translate-x-[calc(var(--index)*100%)] sm:translate-y-0'
                : 'bottom-1 w-[calc((100%-0.5rem)/var(--count))] translate-x-[calc(var(--index)*100%)]'
            }`}
          />
        )}
        {options.map((option) => (
          <label key={option.value} className="relative z-10 flex min-w-0 cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              required={required}
              className="peer sr-only"
            />
            <span
              className={`flex min-h-[2.5rem] w-full items-center justify-center rounded-full px-2 text-center text-sm font-medium leading-tight transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
                value === option.value ? '' : 'muted'
              }`}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
