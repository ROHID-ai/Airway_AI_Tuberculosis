import type { ReactNode } from 'react';

interface SectionHeadingProps {
  icon: ReactNode;
  tone: string;          // gradient classes for the icon
  title: string;
  subtitle?: string;
  children?: ReactNode;  // shown on the right
}

export default function SectionHeading({ icon, tone, title, subtitle, children }: SectionHeadingProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className={`app-icon bg-gradient-to-br ${tone}`}>{icon}</div>
        <div>
          <h3 className="text-xl font-bold">{title}</h3>
          {subtitle && <p className="muted text-sm">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}
