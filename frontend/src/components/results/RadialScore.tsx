import { useEffect, useId, useState } from 'react';

/** Counts from 0 to target over `duration` milliseconds. */
function useCountUp(target: number, duration = 1300) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let frame = 0;
    let start: number | null = null;
    const step = (timestamp: number) => {
      start ??= timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      setValue((1 - Math.pow(1 - progress, 3)) * target); // ease-out
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

interface RadialScoreProps {
  percentage: number;
  label: string;
  stops: readonly [string, string];
}

const RADIUS = 84;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function RadialScore({ percentage, label, stops }: RadialScoreProps) {
  const gradientId = useId();
  const value = useCountUp(percentage);

  return (
    <div className="relative h-56 w-56">
      <svg viewBox="0 0 200 200" className="relative h-full w-full -rotate-90" role="img" aria-label={`${label}: ${percentage.toFixed(1)}%`}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={stops[0]} />
            <stop offset="100%" stopColor={stops[1]} />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="15" className="text-neutral-400/20" />
        <circle
          cx="100" cy="100" r={RADIUS} fill="none"
          stroke={`url(#${gradientId})`} strokeWidth="15" strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - value / 100)}
        />
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tabular-nums">
          {value.toFixed(1)}<span className="text-xl">%</span>
        </span>
        <span className="muted mt-1 text-xs font-semibold">{label}</span>
      </div>
    </div>
  );
}
