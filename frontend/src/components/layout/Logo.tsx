import { cn } from '../../lib/cn';

/** Billora mark: a folded invoice in denim blue. */
export function Logo({ showText = true, className, textClassName }: { showText?: boolean; className?: string; textClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2f7de0] to-[#0f4f9e] shadow-md shadow-[#1560bd]/30">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" aria-hidden>
          <path d="M6 3h9l3 3v15l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.2V3Z" fill="currentColor" fillOpacity=".95" />
          <path d="M9 9h6M9 12.5h6M9 16h3.5" stroke="#1560bd" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      {showText && <span className={cn('font-display text-lg font-bold tracking-tight', textClassName)}>Billora</span>}
    </span>
  );
}
