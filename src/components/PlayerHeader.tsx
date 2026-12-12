import { AlertTriangle, Coins, Flame, Shield, Target } from 'lucide-react';
import { PlayerProfile } from '../types';

interface PlayerHeaderProps {
  player: PlayerProfile;
  onToggleStreakRisk: () => void;
}

export function PlayerHeader({ player, onToggleStreakRisk }: PlayerHeaderProps) {
  const remainingXp = Math.max(0, player.xpToNext - player.xp);
  const { label, current, target, unit } = player.monthlyTarget;
  const safeTarget = Math.max(1, target);
  const targetPct = Math.min(100, Math.round((current / safeTarget) * 100));
  const remainingTarget = Math.max(0, Number((safeTarget - current).toFixed(1)));
  const decay = player.lastDecay;
  const danger = { color: 'var(--danger)' } as const;

  return (
    <section
      className={`card player-header ${player.streakAtRisk ? 'card-crimson' : 'card-violet'}`}
      aria-label="Player status"
    >
      {/* Left: Identity & Level */}
      <div className="avatar-wrap">
        <div className="avatar-ring" aria-hidden="true">
          <Shield size={20} />
          <span
            className="level-badge"
            style={
              decay
                ? { borderColor: 'var(--danger)', color: 'var(--danger)', boxShadow: '0 0 12px var(--danger-shadow)' }
                : undefined
            }
          >
            Lv {player.level}
          </span>
        </div>
        <div>
          <h1 style={{ fontSize: '1.12rem' }}>{player.rankTitle}</h1>
          <p className="muted" style={{ fontSize: '0.76rem' }}>
            {player.name} · {remainingXp} XP to Lv {player.level + 1}
          </p>
          {decay && (
            <p className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, ...danger }}>
              LEVEL DOWN · −{decay.xpLost} XP · −{decay.coinsLost} COINS
            </p>
          )}
        </div>
      </div>

      {/* Center: Monthly Target Bar (Visual Hierarchy, Alignment, Contrast, White Space, Cyan Progress) */}
      <div className="monthly-target-block">
        <div className="monthly-target-head">
          <span
            className="monthly-target-title"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Target size={14} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
            {label}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <span className="mono" style={{ color: 'var(--text)', fontWeight: 700, fontSize: '0.78rem' }}>
              {current.toLocaleString()} / {target.toLocaleString()} {unit}
            </span>
            <span className="pill pill-cyan mono">{targetPct}%</span>
          </div>
        </div>

        <div style={{ paddingBlock: '3px' }}>
          <div
            className="xp-track"
            role="progressbar"
            aria-valuenow={current}
            aria-valuemin={0}
            aria-valuemax={safeTarget}
            aria-label={`${label} progress`}
          >
            <div className="xp-fill xp-fill-cyan" style={{ inlineSize: `${targetPct}%` }} />
          </div>
        </div>

        <div className="monthly-target-foot muted">
          <span>
            {remainingTarget > 0
              ? `${remainingTarget.toLocaleString()} ${unit} remaining this month`
              : 'Monthly target achieved!'}
          </span>
          <span style={{ fontSize: '0.68rem' }}>Edit in Forge</span>
        </div>
      </div>

      {/* Right: Streak & Coins */}
      <div className="player-stats-pills">
        <button
          type="button"
          className={`stat-pill ${player.streakAtRisk ? 'stat-pill-risk' : 'stat-pill-streak'}`}
          onClick={onToggleStreakRisk}
          title="Toggle streak at-risk preview state"
        >
          {player.streakAtRisk ? (
            <AlertTriangle size={16} aria-hidden="true" />
          ) : (
            <Flame size={16} className="flame-active" aria-hidden="true" />
          )}
          <span className="mono">
            {player.streak}d {player.streakAtRisk ? 'AT RISK' : 'STREAK'}
          </span>
        </button>

        <div
          className="stat-pill stat-pill-coins"
          aria-label={`${player.coins} gold coins`}
          style={decay ? { ...danger, borderColor: 'var(--danger)' } : undefined}
        >
          <Coins size={16} aria-hidden="true" />
          <span className="mono">{player.coins}</span>
          <span className="muted" style={{ fontSize: '0.75rem', ...(decay ? danger : null) }}>
            COINS
          </span>
        </div>
      </div>
    </section>
  );
}
