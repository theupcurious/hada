import { cn } from "@/lib/utils";

const DROP_SMALL = "M14 2 C21 9 24 15 23 19 C22 24 18 26 14 26 C9 26 5 23 5 19 C5 14 9 9 14 2 Z";
const DROP_LARGE = "M85 20 C120 60 138 95 132 128 C126 160 100 172 82 170 C56 168 36 150 38 122 C40 92 62 62 85 20 Z";

interface HadaMarkProps {
  /** Rendered size in px (square for the avatar, the figure's width otherwise). */
  size?: number;
  /** "avatar": the drop with a face, for replies and cards. "figure": with blush and the pen, for empty states and greetings. */
  variant?: "avatar" | "figure";
  /** Accessible name; leave out where a visible "Hada" label sits next to it. */
  label?: string;
  className?: string;
}

/**
 * Hada's character: a paper-coloured ink drop drawn with a vermilion line.
 * Rough placeholder art until an illustrator draws the final one; colours
 * follow the theme (paper and vermilion in light mode, dark paper and a
 * lighter orange in dark mode).
 */
export function HadaMark({ size = 32, variant = "avatar", label, className }: HadaMarkProps) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };

  if (variant === "figure") {
    return (
      <svg width={size} height={(size * 190) / 170} viewBox="0 0 170 190" className={cn("shrink-0", className)} {...a11y}>
        <path d={DROP_LARGE} strokeWidth={5} strokeLinejoin="round" className="fill-[#fffaf5] stroke-brand-500 dark:fill-[#2a221d] dark:stroke-[#f0915f]" />
        <ellipse cx="60" cy="136" rx="8" ry="5" className="fill-[#f8c7ae] dark:fill-[#6b3a24]" />
        <ellipse cx="112" cy="134" rx="8" ry="5" className="fill-[#f8c7ae] dark:fill-[#6b3a24]" />
        <circle cx="72" cy="122" r="6" className="fill-brand-500 dark:fill-[#f0915f]" />
        <circle cx="100" cy="120" r="6" className="fill-brand-500 dark:fill-[#f0915f]" />
        <path d="M76 142 q10 7 20 0" fill="none" strokeWidth={4} strokeLinecap="round" className="stroke-brand-500 dark:stroke-[#f0915f]" />
        <path d="M130 130 l22 -8" strokeWidth={5} strokeLinecap="round" className="stroke-brand-500 dark:stroke-[#f0915f]" />
        <path d="M148 98 l10 30" strokeWidth={6} strokeLinecap="round" className="stroke-brand-500 dark:stroke-[#f0915f]" />
        <path d="M156 126 l3 9" strokeWidth={3} strokeLinecap="round" className="stroke-brand-800 dark:stroke-[#fdba8c]" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 28 28" className={cn("shrink-0", className)} {...a11y}>
      <path d={DROP_SMALL} strokeWidth={1.8} strokeLinejoin="round" className="fill-[#fffaf5] stroke-brand-500 dark:fill-[#2a221d] dark:stroke-[#f0915f]" />
      <circle cx="11" cy="18" r="1.7" className="fill-brand-500 dark:fill-[#f0915f]" />
      <circle cx="17" cy="18" r="1.7" className="fill-brand-500 dark:fill-[#f0915f]" />
    </svg>
  );
}
