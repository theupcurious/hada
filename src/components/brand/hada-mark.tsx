import { cn } from "@/lib/utils";

interface HadaMarkProps {
  /** Rendered size in px. */
  size?: number;
  /** "avatar": the seal with a face, for replies and cards. "figure": bigger, tilted, with an inner border and rosy cheeks, for empty states and greetings. */
  variant?: "avatar" | "figure";
  /** Accessible name; leave out where a visible "Hada" label sits next to it. */
  label?: string;
  className?: string;
}

/**
 * Hada's character: a vermilion name seal (도장) with a friendly face, the
 * mark you put on finished work. Rough placeholder art until an illustrator
 * draws the final one; a little brighter in dark mode so it holds its colour.
 */
export function HadaMark({ size = 32, variant = "avatar", label, className }: HadaMarkProps) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };

  if (variant === "figure") {
    return (
      <svg width={size} height={size} viewBox="0 0 170 170" className={cn("shrink-0", className)} {...a11y}>
        <g transform="rotate(-4 85 85)">
          <rect x="25" y="25" width="120" height="120" rx="18" className="fill-brand-500 dark:fill-[#dc5a24]" />
          <rect x="37" y="37" width="96" height="96" rx="11" fill="none" strokeWidth={3} className="stroke-[#fff7f0] opacity-70" />
        </g>
        <ellipse cx="58" cy="98" rx="8" ry="5" className="fill-[#f59e6b] dark:fill-[#f0915f]" />
        <ellipse cx="112" cy="95" rx="8" ry="5" className="fill-[#f59e6b] dark:fill-[#f0915f]" />
        <circle cx="68" cy="80" r="6" className="fill-[#fff7f0]" />
        <circle cx="102" cy="78" r="6" className="fill-[#fff7f0]" />
        <path d="M70 100 q15 12 30 -1" fill="none" strokeWidth={5} strokeLinecap="round" className="stroke-[#fff7f0]" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 28 28" className={cn("shrink-0", className)} {...a11y}>
      <rect x="2.5" y="2.5" width="23" height="23" rx="6" className="fill-brand-500 dark:fill-[#dc5a24]" />
      <circle cx="10" cy="12.5" r="1.8" className="fill-[#fff7f0]" />
      <circle cx="18" cy="12.5" r="1.8" className="fill-[#fff7f0]" />
      <path d="M10 17 q4 3.4 8 0" fill="none" strokeWidth={1.8} strokeLinecap="round" className="stroke-[#fff7f0]" />
    </svg>
  );
}
