import { useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Coffee,
  Compass,
  Cookie,
  Film,
  Gamepad2,
  Gift,
  HelpCircle,
  Lock,
  Package,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppState, RewardItem } from '../types';
import { RANK_TITLES } from '../data/initialState';
import { pendingClaims } from '../utils/claims';

interface VaultScreenProps {
  state: AppState;
  onClaimQuestReward: (id: string) => void;
  onClaimEarnedReward: (key: string) => void;
  onClaimReward: (id: string) => void;
  onAddMoney: (amount: number) => void;
  onRecordSpend: (entry: { title: string; coins: number }) => void;
  onDeleteSpend: (id: string) => void;
  onDeleteBigReward: (id: string) => void;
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

const SOURCE_LABEL: Record<'quest' | 'badge' | 'title', string> = {
  quest: 'Quest',
  badge: 'Badge',
  title: 'Title',
};

export function VaultScreen({
  state,
  onClaimQuestReward,
  onClaimEarnedReward,
  onClaimReward,
  onAddMoney,
  onRecordSpend,
  onDeleteSpend,
  onDeleteBigReward,
}: VaultScreenProps) {
  const [tab, setTab] = useState<'to-claim' | 'unlocked' | 'locked'>('to-claim');

  const { vault } = state;
  const balance = state.player.coins;

  const [spendTitle, setSpendTitle] = useState('');
  const [spendCoins, setSpendCoins] = useState(0);

  const [moneyDraft, setMoneyDraft] = useState(0);

  const spentTotal = vault.spent.reduce((acc, entry) => acc + entry.coins, 0);
  const bigTotal = vault.bigRewards.reduce((acc, entry) => acc + entry.coins, 0);

  const overBalance = spendCoins > balance;

  const claims = pendingClaims(state);

  const unlockedCount = state.rewards.filter((r) => r.status !== 'locked').length;
  const visibleRewards = state.rewards.filter((r) => r.status === tab);

  const handleSpend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spendTitle.trim() || spendCoins <= 0) return;
    onRecordSpend({ title: spendTitle.trim(), coins: spendCoins });
    setSpendTitle('');
    setSpendCoins(0);
  };

  const handleAddMoney = (e: React.FormEvent) => {
    e.preventDefault();
    if (moneyDraft === 0) return;
    onAddMoney(moneyDraft);
    setMoneyDraft(0);
  };

  const claimOne = (claim: (typeof claims)[number]) => {
    if (claim.source === 'quest' && claim.questId) onClaimQuestReward(claim.questId);
    else onClaimEarnedReward(claim.key);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Coins block */}
      <section className="card card-gold" aria-label="Coins earned, not spent">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Coins size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Coins Earned, Not Spent
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Coins you earned and have not spent yet. Spending and level-downs deduct from this.
            </p>
          </div>
          <span className="pill pill-gold mono">
            {vault.spent.length} spent
          </span>
        </div>

        <div className="grid-equal-2" style={{ marginBlockEnd: '16px' }}>
          <div
            className="card-raised"
            style={{
              padding: '14px 16px',
              borderRadius: 'var(--radius-md)',
              border: `2px solid ${balance < 0 ? 'var(--danger)' : 'var(--accent-border)'}`,
              boxShadow: balance < 0 ? '0 0 16px var(--danger-shadow)' : undefined,
            }}
          >
            <small className="muted" style={{ fontSize: '0.72rem', letterSpacing: '0.06em' }}>
              COINS EARNED, NOT SPENT
            </small>
            <p className="mono" style={{ fontSize: '1.6rem', fontWeight: 700, color: balance < 0 ? 'var(--danger)' : 'var(--accent)' }}>
              {balance} <span style={{ fontSize: '0.85rem' }}>coins</span>
            </p>
            {state.player.lastDecay && balance >= 0 && (
              <p style={{ fontSize: '0.74rem', color: 'var(--danger)', fontWeight: 700 }}>
                −{state.player.lastDecay.coinsLost} coins from the level down
              </p>
            )}
            {balance < 0 && (
              <p style={{ fontSize: '0.74rem', color: 'var(--danger)', fontWeight: 600 }}>
                Over the balance. Earn coins before you spend.
              </p>
            )}
            <p className="muted" style={{ fontSize: '0.74rem' }}>
              Spent so far: {spentTotal} coins
            </p>
          </div>


          <div
            className="card-raised seal-cap"
            style={{ padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--secondary-border)' }}
          >
            <small className="muted" style={{ fontSize: '0.72rem', letterSpacing: '0.06em' }}>
              MONEY I HAVE
            </small>
            <p className="mono" style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--secondary)' }}>
              {vault.money.toLocaleString()}
            </p>
            <p className="muted" style={{ fontSize: '0.74rem' }}>
              Money you have on hand.
            </p>
          </div>
        </div>

        <div className="grid-equal-2">
          {/* Record a spend */}
          <form onSubmit={handleSpend} className="card-raised" style={{ padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <p style={{ fontWeight: 700, fontSize: '0.92rem' }}>Deduct what I spent</p>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="What for? (e.g., new shoes)"
                aria-label="What I spent on"
                value={spendTitle}
                onChange={(e) => setSpendTitle(e.target.value)}
                style={{ flex: '1 1 160px' }}
              />
              <input
                type="number"
                min={0}
                placeholder="Coins"
                aria-label="Coins spent"
                value={spendCoins || ''}
                onChange={(e) => setSpendCoins(Math.max(0, Number(e.target.value) || 0))}
                style={{ inlineSize: '96px' }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                alignItems: 'center',
                fontSize: '0.76rem',
              }}
            >
              <span
                className="mono"
                style={{
                  padding: '3px 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${overBalance ? 'var(--danger)' : 'var(--border)'}`,
                  color: overBalance ? 'var(--danger)' : 'var(--text-muted)',
                }}
              >
                Balance: {balance}
              </span>
            </div>


            <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start' }}>
              <TrendingUp size={15} aria-hidden="true" />
              Record spend
            </button>
          </form>

          {/* Add money */}
          <form onSubmit={handleAddMoney} className="card-raised" style={{ padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <p style={{ fontWeight: 700, fontSize: '0.92rem' }}>
              <Wallet size={14} style={{ verticalAlign: 'middle', color: 'var(--secondary)' }} aria-hidden="true" />{' '}
              Add money
            </p>
            <p className="muted" style={{ fontSize: '0.76rem' }}>
              Current money: {vault.money.toLocaleString()}. Every cap that depends on it changes at once.
            </p>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="number"
                aria-label="Money to add"
                placeholder="Amount"
                value={moneyDraft || ''}
                onChange={(e) => setMoneyDraft(Number(e.target.value) || 0)}
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn-secondary">
                <Plus size={15} aria-hidden="true" />
                Add
              </button>
            </div>
          </form>
        </div>

      </section>

      {/* Big rewards — earned after a finished project */}
      <section className="card" aria-label="Big rewards">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Gift size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Big Rewards
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              A big reward is earned after you finish a project. Add it here with its coin value.
            </p>
          </div>
          <span className="pill pill-gold mono">Total: {bigTotal} coins</span>
        </div>

        <div className="card-raised" style={{ padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <p style={{ fontWeight: 700, fontSize: '0.92rem' }}>Big rewards list</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBlockStart: '8px' }}>
              {vault.bigRewards.length === 0 && (
                <p className="muted" style={{ fontSize: '0.8rem' }}>
                  No big rewards yet. Finish a project and list it here.
                </p>
              )}
              {vault.bigRewards.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ minInlineSize: 0 }}>
                    <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>{b.title}</p>
                    {b.note && (
                      <p className="muted" style={{ fontSize: '0.74rem' }}>
                        {b.note}
                      </p>
                    )}
                  </div>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <span className="mono" style={{ color: 'var(--accent)', fontSize: '0.82rem' }}>
                      +{b.coins}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      aria-label={`Remove big reward ${b.title}`}
                      onClick={() => onDeleteBigReward(b.id)}
                      style={{ padding: '3px' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </div>

      </section>

      {/* Spent list */}
      <section className="card" aria-label="Spent list">
        <div>
          <p style={{ fontWeight: 700, fontSize: '0.92rem', marginBlockEnd: '8px' }}>Spent list</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {vault.spent.length === 0 && (
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                Nothing spent yet. Your coins are safe.
              </p>
            )}
            {vault.spent.map((entry) => {
              return (
                <div
                  key={entry.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ minInlineSize: 0 }}>
                    <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>{entry.title}</p>
                    <p className="muted" style={{ fontSize: '0.74rem' }}>
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <span className="mono" style={{ color: 'var(--danger)', fontSize: '0.82rem' }}>
                      -{entry.coins}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      aria-label={`Remove spend ${entry.title}`}
                      onClick={() => onDeleteSpend(entry.id)}
                      style={{ padding: '3px' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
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
              Quests, badges and titles all give a reward. Claim it here for free. A reward claimed
              on the Quest Board shows as claimed here too. Use the spend form above to pay coins.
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
            aria-selected={tab === 'to-claim'}
            onClick={() => setTab('to-claim')}
          >
            To Claim ({claims.length})
          </button>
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
        </div>

        {tab === 'to-claim' && (
          <div className="grid-3">
            {claims.map((claim) => (
              <article
                key={claim.key}
                className={`card ${
                  claim.source === 'quest'
                    ? 'card-cyan'
                    : claim.source === 'badge'
                      ? 'card-violet'
                      : 'card-gold'
                }`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="pill mono" style={{ alignSelf: 'flex-start' }}>
                    {SOURCE_LABEL[claim.source].toUpperCase()} REWARD
                  </span>
                  <h3 style={{ fontSize: '1.1rem' }}>{claim.rewardText}</h3>
                  <p className="muted" style={{ fontSize: '0.82rem' }}>
                    Earned from {SOURCE_LABEL[claim.source].toLowerCase()}: {claim.sourceTitle}
                  </p>
                </div>
                <button type="button" className="btn-claim" onClick={() => claimOne(claim)}>
                  Claim Reward
                </button>
              </article>
            ))}
            {claims.length === 0 && (
              <p className="muted" style={{ gridColumn: '1 / -1', textAlign: 'center', paddingBlock: '20px' }}>
                Nothing to claim. Complete a quest, unlock a badge or reach a new title.
              </p>
            )}
          </div>
        )}

        {(tab === 'unlocked' || tab === 'locked') && (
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
                            item.tier === 'gold'
                              ? 'var(--accent)'
                              : item.tier === 'violet'
                                ? 'var(--primary-glow)'
                                : 'var(--secondary)',
                        }}
                      >
                        <Icon size={20} aria-hidden="true" />
                      </div>
                    </div>

                    <h3 style={{ fontSize: '1.15rem' }}>{item.title}</h3>
                    <p className="muted" style={{ fontSize: '0.84rem' }}>
                      {item.description}
                    </p>
                  </div>

                  {item.status === 'unlocked' && (
                    <button type="button" className="btn-claim" onClick={() => onClaimReward(item.id)}>
                      Claim Reward
                    </button>
                  )}

                  {item.status === 'locked' && (
                    <div className="pill" style={{ justifyContent: 'center', paddingBlock: '8px' }}>
                      <Lock size={13} aria-hidden="true" />
                      {item.unlockCondition || 'Reach higher level'}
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
        )}
      </section>

      {/* Badges & Titles Showcase */}
      <section className="card" aria-label="Badges and titles">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Award size={19} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              Badges & Titles
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Each badge and title allots a reward. Both restart after a level down.
            </p>
          </div>
          <span className="pill pill-violet mono">Title: {state.player.rankTitle}</span>
        </div>
        <div className="grid-3">
          {state.badges.map((b) => {
            const claimed = vault.claimedKeys.includes(`badge:${b.id}`);
            return (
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
                  <p style={{ fontSize: '0.78rem', color: 'var(--accent)' }}>
                    Reward: {b.rewardText}
                    {claimed ? ' · claimed' : b.unlocked ? ' · to claim' : ''}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ marginBlockStart: '16px' }}>
          <p style={{ fontWeight: 700, fontSize: '0.92rem', marginBlockEnd: '8px' }}>Titles</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {RANK_TITLES.map((t) => {
              const earned = state.player.level >= t.minLevel;
              const claimed = vault.claimedKeys.includes(`title:${t.title}`);
              return (
                <div
                  key={t.title}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border)',
                    opacity: earned ? 1 : 0.6,
                  }}
                >
                  <div style={{ minInlineSize: 0 }}>
                    <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      {earned ? t.title : '???'}
                    </p>
                    <p className="muted" style={{ fontSize: '0.74rem' }}>
                      Lv {t.minLevel}+ · Reward: {t.reward}
                    </p>
                  </div>
                  <span className={`pill mono ${earned ? 'pill-cyan' : ''}`} style={{ flexShrink: 0 }}>
                    {!earned
                      ? `Lv ${t.minLevel}`
                      : claimed
                        ? 'Claimed'
                        : state.player.rankTitle === t.title
                          ? 'Current'
                          : 'To claim'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
