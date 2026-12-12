import {
  BarChart3,
  BookOpen,
  Coins,
  Compass,
  Flame,
  Hammer,
  ListChecks,
  Shield,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayerProfile, ScreenId } from '../types';

interface NavbarProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  player: PlayerProfile;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

const NAV_ITEMS: { id: ScreenId; label: string; icon: typeof Compass }[] = [
  { id: 'hub', label: 'Hub', icon: Compass },
  { id: 'quests', label: 'Quests', icon: ListChecks },
  { id: 'focus', label: 'Focus', icon: Timer },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'vault', label: 'Vault', icon: Coins },
  { id: 'forge', label: 'Forge', icon: Hammer },
  { id: 'log', label: 'XP Log', icon: BookOpen },
];

export function Navbar({
  activeScreen,
  onNavigate,
  player,
  soundEnabled,
  onToggleSound,
}: NavbarProps) {
  const xpPct = Math.min(100, Math.round((player.xp / player.xpToNext) * 100));

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="site-logo"
            onClick={() => onNavigate('hub')}
            aria-label="Ascend Home Hub"
          >
            <span className="site-logo-mark" aria-hidden="true">
              <Shield size={18} />
            </span>
            <span>ASCEND</span>
          </button>

          <nav className="desktop-nav" aria-label="Primary">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="nav-link"
                aria-current={activeScreen === id ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <div
              className="mini-level-pill"
              title={
                player.lastDecay
                  ? `Level down took ${player.lastDecay.xpLost} XP and ${player.lastDecay.coinsLost} coins`
                  : `Level ${player.level}: ${player.xp} / ${player.xpToNext} XP`
              }
              style={player.lastDecay ? { borderColor: 'var(--danger)' } : undefined}
            >
              <span
                className="mono"
                style={{
                  color: player.lastDecay ? 'var(--danger)' : 'var(--primary-glow)',
                  fontWeight: 700,
                }}
              >
                Lv {player.level}
              </span>
              <div className="mini-level-bar" aria-hidden="true">
                <div className="mini-level-fill" style={{ inlineSize: `${xpPct}%` }} />
              </div>
              <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                {xpPct}%
              </span>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Sound FX: ON' : 'Sound FX: Muted'}
              style={{ padding: '6px 10px' }}
            >
              {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>

            <span
              className="pill"
              style={{
                borderColor: player.streakAtRisk ? 'var(--danger-border)' : 'var(--secondary-border)',
                color: player.streakAtRisk ? 'var(--danger)' : 'var(--secondary)',
              }}
              aria-label={`${player.streak} day streak`}
            >
              <Flame size={13} className={player.streakAtRisk ? '' : 'flame-active'} aria-hidden="true" />
              <span className="mono">{player.streak}d</span>
            </span>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="mobile-nav-btn"
            aria-current={activeScreen === id ? 'page' : undefined}
            onClick={() => onNavigate(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
