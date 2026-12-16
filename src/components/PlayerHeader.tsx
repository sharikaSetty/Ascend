import { AlertTriangle, Camera, Coins, Flame, Shield, Target } from 'lucide-react';
import { PlayerProfile } from '../types';
import { monthKey } from '../utils/quest';
import { XpBar } from './XpBar';

interface PlayerHeaderProps {
  player: PlayerProfile;
  onToggleStreakRisk: () => void;
  onAvatarChange: (dataUrl: string | undefined) => void;
}

/** Crops and shrinks the chosen photo so the save stays small. */
function readAvatarFile(file: File, done: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const side = Math.min(img.width, img.height);
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size
      );
      done(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}

export function PlayerHeader({ player, onToggleStreakRisk, onAvatarChange }: PlayerHeaderProps) {
  const { label, current, target, unit } = player.monthlyTarget;
  const decay = player.lastDecay;
  const danger = { color: 'var(--danger)' } as const;
  const earnedThisMonth =
    player.coinsThisMonth?.monthId === monthKey() ? player.coinsThisMonth.earned : 0;

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    readAvatarFile(file, (dataUrl) => onAvatarChange(dataUrl));
  };

  return (
    <section
      className={`card player-header ${player.streakAtRisk ? 'card-crimson' : 'card-violet'}`}
      aria-label="Player status"
    >
      {/* Left: Avatar upload, name and level, then streak and coins on one line */}
      <div className="player-left">
        <div className="avatar-wrap">
          <label className="avatar-ring avatar-upload" title="Upload profile photo">
            {player.avatarUrl ? (
              <img src={player.avatarUrl} alt="" className="avatar-img" />
            ) : (
              <Shield size={20} aria-hidden="true" />
            )}
            <input
              type="file"
              accept="image/*"
              className="avatar-file-input"
              onChange={handleAvatarFile}
              aria-label="Upload profile photo"
            />
            <span className="avatar-cam" aria-hidden="true">
              <Camera size={10} />
            </span>
            <span
              className="level-badge"
              style={
                decay
                  ? {
                      borderColor: 'var(--danger)',
                      color: 'var(--danger)',
                      boxShadow: '0 0 12px var(--danger-shadow)',
                    }
                  : undefined
              }
            >
              Lv {player.level}
            </span>
          </label>
          <div>
            <h1 style={{ fontSize: '1.05rem' }}>{player.name}</h1>
            <p className="muted" style={{ fontSize: '0.78rem' }}>
              Level {player.level}
            </p>
            {decay && (
              <p className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, ...danger }}>
                LEVEL DOWN · −{decay.xpLost} XP · −{decay.coinsLost} COINS
              </p>
            )}
          </div>
        </div>

        <div className="player-stats-pills">
          <button
            type="button"
            className={`stat-pill ${player.streakAtRisk ? 'stat-pill-risk' : 'stat-pill-streak'}`}
            onClick={onToggleStreakRisk}
            title="Toggle streak at-risk preview state"
          >
            {player.streakAtRisk ? (
              <AlertTriangle size={12} aria-hidden="true" />
            ) : (
              <Flame size={12} className="flame-active" aria-hidden="true" />
            )}
            <span className="mono">
              {player.streak}d{player.streakAtRisk ? ' AT RISK' : ''}
            </span>
          </button>

          <div
            className="stat-pill stat-pill-coins"
            aria-label={`${earnedThisMonth} coins earned this month`}
            title="Coins earned this month. Spending does not reduce it. It resets next month."
            style={decay ? { ...danger, borderColor: 'var(--danger)' } : undefined}
          >
            <Coins size={12} aria-hidden="true" />
            <span className="mono">{earnedThisMonth}</span>
          </div>
        </div>
      </div>

      {/* Center: Monthly Target Bar */}
      <div className="monthly-target-block">
        <XpBar
          label={
            <>
              <Target size={14} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              {label}
            </>
          }
          current={current}
          target={target}
          unit={unit}
          tone="cyan"
          ariaLabel={`${label} progress`}
        />
      </div>

      {/* Right: Level progress bar */}
      <div className="player-right">
        <div
          className="level-progress"
          title={
            decay
              ? `Level down took ${decay.xpLost} XP and ${decay.coinsLost} coins`
              : `Level ${player.level}: ${player.xp} / ${player.xpToNext} XP`
          }
        >
          <XpBar
            label={`LV ${player.level}`}
            current={player.xp}
            target={player.xpToNext}
            unit="XP"
            danger={Boolean(decay)}
            ariaLabel={`Level ${player.level} progress`}
          />
        </div>
      </div>
    </section>
  );
}
