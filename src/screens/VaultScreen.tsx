import { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Coffee,
  Compass,
  Cookie,
  Film,
  Gamepad2,
  Gift,
  HelpCircle,
  Lock,
  Package,
  Shield,
  Sparkles,
} from 'lucide-react';
import { AppState, RewardItem } from '../types';

interface VaultScreenProps {
  state: AppState;
  onClaimReward: (id: string) => void;
}

const REWARD_ICON: Record<RewardItem['icon'], typeof Coffee> = {
  coffee: Coffee,
  snack: Cookie,
  gamepad: Gamepad2,
  book: BookOpen,
  film: Film,
  chest: Package,
  compass: Compass,
  sparkles: Sparkles,
};

const TIERS = [
  {
    name: 'Initiate Tier',
    range: 'Lv 1 – 6',
    perks: 'Daily quests, Pomodoro Arena & Common drops',
    tierClass: 'card-cyan',
    color: 'var(--secondary)',
    minLv: 1,
  },
  {
    name: 'Vanguard Tier',
    range: 'Lv 7 – 9',
    perks: 'Rare Vault drops, Stat Radar Mastery & 2x Streak Freezes',
    tierClass: 'card-violet',
    color: 'var(--primary-glow)',
    minLv: 7,
  },
  {
    name: 'Sovereign Tier',
    range: 'Lv 10+',
    perks: 'Legendary Mystery Chests, Movie Night & Sovereign Title',
    tierClass: 'card-gold',
    color: 'var(--accent)',
    minLv: 10,
  },
];

export function VaultScreen({ state, onClaimReward }: VaultScreenProps) {
  const [tab, setTab] = useState<'unlocked' | 'locked' | 'claimed'>('unlocked');

  const unlockedCount = state.rewards.filter((r) => r.status !== 'locked').length;
  const visibleRewards = state.rewards.filter((r) => r.status === tab);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Glowing Tier / Rank Cards (Free / Verified / Business style) */}
      <section aria-label="Player rank tiers">
        <div className="section-head">
          <h2 className="section-title">
            <Shield size={20} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
            Ascension Tiers
          </h2>
          <span className="pill pill-violet mono">Current: Lv {state.player.level}</span>
        </div>

        <div className="grid-3">
          {TIERS.map((t) => {
            const isActive =
              t.minLv === 1
                ? state.player.level < 7
                : t.minLv === 7
                  ? state.player.level >= 7 && state.player.level < 10
                  : state.player.level >= 10;
            return (
              <article
                key={t.name}
                className={`card circuit-bg ${t.tierClass}`}
                style={{
                  color: t.color,
                  opacity: state.player.level >= t.minLv ? 1 : 0.72,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Shield size={24} aria-hidden="true" />
                  <span className="pill mono" style={{ color: t.color, borderColor: t.color }}>
                    {isActive ? 'ACTIVE TIER' : t.range}
                  </span>
                </div>
                <h3 style={{ color: 'var(--text)', fontSize: '1.05rem' }}>{t.name}</h3>
                <p className="muted" style={{ fontSize: '0.76rem' }}>
                  {t.perks}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Reward Vault Collection */}
      <section className="card" aria-label="Reward Vault">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Gift size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Reward Vault
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Honest-system action: claim unlocked rewards when you cash them in IRL.
            </p>
          </div>
          <span className="pill mono">
            Collection {unlockedCount} / {state.rewards.length}
          </span>
        </div>

        <div className="tablist" role="tablist" aria-label="Reward Vault tabs" style={{ marginBlockEnd: '16px' }}>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'unlocked'}
            onClick={() => setTab('unlocked')}
          >
            Unlocked ({state.rewards.filter((r) => r.status === 'unlocked').length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'locked'}
            onClick={() => setTab('locked')}
          >
            Locked ({state.rewards.filter((r) => r.status === 'locked').length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'claimed'}
            onClick={() => setTab('claimed')}
          >
            Claimed ({state.rewards.filter((r) => r.status === 'claimed').length})
          </button>
        </div>

        <div className="grid-3">
          {visibleRewards.map((item) => {
            const Icon = REWARD_ICON[item.icon] ?? Gift;
            const tierCard =
              item.tier === 'gold'
                ? 'card-gold'
                : item.tier === 'violet'
                  ? 'card-violet'
                  : 'card-cyan';

            return (
              <article
                key={item.id}
                className={`card ${item.status === 'locked' ? '' : tierCard}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  opacity: item.status === 'locked' ? 0.72 : 1,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div
                      style={{
                        inlineSize: '40px',
                        blockSize: '40px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--surface-raised)',
                        border: '1px solid var(--border)',
                        display: 'grid',
                        placeItems: 'center',
                        color:
                          item.rarity === 'LEGEND'
                            ? 'var(--accent)'
                            : item.rarity === 'EPIC'
                              ? 'var(--primary-glow)'
                              : 'var(--secondary)',
                      }}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </div>
                    <span
                      className={`pill ${
                        item.rarity === 'LEGEND'
                          ? 'pill-gold'
                          : item.rarity === 'EPIC'
                            ? 'pill-violet'
                            : item.rarity === 'RARE'
                              ? 'pill-cyan'
                              : ''
                      }`}
                    >
                      {item.rarity}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '1.15rem' }}>{item.title}</h3>
                  <p className="muted" style={{ fontSize: '0.84rem' }}>
                    {item.description}
                  </p>
                </div>

                {item.status === 'unlocked' && (
                  <button
                    type="button"
                    className="btn-claim"
                    onClick={() => onClaimReward(item.id)}
                  >
                    Claim Reward
                  </button>
                )}

                {item.status === 'locked' && (
                  <div className="pill" style={{ justifyContent: 'center', paddingBlock: '8px' }}>
                    <Lock size={13} aria-hidden="true" />
                    {item.unlockCondition || 'Reach higher level'}
                  </div>
                )}

                {item.status === 'claimed' && (
                  <div className="pill pill-cyan" style={{ justifyContent: 'center', paddingBlock: '8px' }}>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Claimed {item.claimedAt || ''}
                  </div>
                )}
              </article>
            );
          })}
          {visibleRewards.length === 0 && (
            <p className="muted" style={{ gridColumn: '1 / -1', textAlign: 'center', paddingBlock: '20px' }}>
              No rewards in this tab yet. Complete quests or Focus sessions to unlock more!
            </p>
          )}
        </div>
      </section>

      {/* Badges & Titles Showcase */}
      <section className="card" aria-label="Badges and titles">
        <div className="section-head">
          <h2 className="section-title">
            <Award size={19} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
            Badges & Titles
          </h2>
        </div>
        <div className="grid-3">
          {state.badges.map((b) => (
            <div
              key={b.id}
              className="card-raised"
              style={{
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                border: `1px solid ${b.unlocked ? 'var(--secondary-border)' : 'var(--border)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                opacity: b.unlocked ? 1 : 0.6,
              }}
            >
              <div
                style={{
                  inlineSize: '38px',
                  blockSize: '38px',
                  borderRadius: '50%',
                  background: b.unlocked ? 'var(--secondary-soft)' : 'var(--bg)',
                  border: '1px solid var(--border)',
                  display: 'grid',
                  placeItems: 'center',
                  color: b.unlocked ? 'var(--secondary)' : 'var(--text-muted)',
                  flexShrink: 0,
                }}
              >
                {b.unlocked ? <Award size={18} aria-hidden="true" /> : <HelpCircle size={18} aria-hidden="true" />}
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.94rem' }}>{b.unlocked ? b.title : '???'}</p>
                <p className="muted" style={{ fontSize: '0.78rem' }}>
                  {b.subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
