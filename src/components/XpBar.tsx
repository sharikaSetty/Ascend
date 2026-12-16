import { ReactNode } from 'react';

interface XpBarProps {
  label: ReactNode;
  current: number;
  target: number;
  unit?: string;
  tone?: 'violet' | 'cyan';
  danger?: boolean;
  ariaLabel?: string;
  /** Optional control shown at the top-right corner of the bar. */
  action?: ReactNode;
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

/**
 * One shared XP progress bar. Every bar in the app uses this same layout:
 * top row = label and current / target XP, then the bar, then XP needed and %.
 */
export function XpBar({
  label,
  current,
  target,
  unit = 'XP',
  tone = 'violet',
  danger = false,
  ariaLabel,
  action,
}: XpBarProps) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((current / safeTarget) * 100));
  const remaining = Math.max(0, Number((safeTarget - current).toFixed(1)));

  return (
    <div className={`xp-bar ${danger ? 'is-danger' : ''}`}>
      <div className="xp-bar-head">
        <span className="xp-bar-label">{label}</span>
        <span className="xp-bar-right">
          <span className="xp-bar-values mono">
            {formatNumber(current)} / {formatNumber(target)} {unit}
          </span>
          {action}
        </span>
      </div>
      <div
        className="xp-track"
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={safeTarget}
        aria-label={ariaLabel}
      >
        <div
          className={`xp-fill ${tone === 'cyan' ? 'xp-fill-cyan' : ''}`}
          style={
            danger
              ? {
                  inlineSize: `${pct}%`,
                  background: 'var(--danger)',
                  boxShadow: '0 0 10px var(--danger-shadow)',
                }
              : { inlineSize: `${pct}%` }
          }
        />
      </div>
      <div className="xp-bar-foot mono">
        <span>
          {remaining > 0 ? `${formatNumber(remaining)} ${unit} needed` : 'Target reached'}
        </span>
        <span className="xp-bar-pct">{pct}%</span>
      </div>
    </div>
  );
}
