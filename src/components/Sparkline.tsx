interface SparklineProps {
  path: string;
  className?: string;
  label?: string;
}

/** Small neon trend glyph used inside HUD tiles. */
export function Sparkline({ path, className = '', label }: SparklineProps) {
  return (
    <svg
      className={`spark ${className}`}
      viewBox="0 0 64 20"
      preserveAspectRatio="none"
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="63" cy="6" r="2.4" fill="currentColor" />
    </svg>
  );
}
