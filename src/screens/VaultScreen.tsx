import { useState } from 'react';
import {
  Award,
  Coins,
  Gift,
  Pencil,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppState, BadgeItem, Project } from '../types';
import { badgeIsClaimed, pendingClaims } from '../utils/claims';

interface VaultScreenProps {
  state: AppState;
  onClaimQuestReward: (id: string) => void;
  onAddMoney: (amount: number) => void;
  onRecordSpend: (entry: { title: string; coins: number }) => void;
  onUpdateProject: (project: Project) => void;
}

const SOURCE_LABEL: Record<'quest' | 'badge', string> = {
  quest: 'Quest',
  badge: 'Badge',
};

function BadgeImage({ badge }: { badge: BadgeItem }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Award className="badge-fallback" aria-hidden="true" />;
  return (
    <img
      src={`/badges/${badge.image}`}
      alt={badge.title}
      className="badge-img"
      onError={() => setFailed(true)}
    />
  );
}

export function VaultScreen({
  state,
  onClaimQuestReward,
  onAddMoney,
  onRecordSpend,
  onUpdateProject,
}: VaultScreenProps) {

  const { vault } = state;
  const balance = state.player.coins;

  const [spendTitle, setSpendTitle] = useState('');
  const [spendCoins, setSpendCoins] = useState(0);

  const [moneyDraft, setMoneyDraft] = useState(0);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editRewardTitle, setEditRewardTitle] = useState('');
  const [editRewardCoins, setEditRewardCoins] = useState(0);

  const openEditProject = (project: Project) => {
    setEditingProjectId(project.id);
    setExpandedProject(project.id);
    setEditTitle(project.title);
    setEditDescription(project.description);
    setEditDeadline(project.deadline);
    setEditCategory(project.category);
    setEditRewardTitle(project.bigReward?.title ?? '');
    setEditRewardCoins(project.bigReward?.coins ?? 0);
  };

  const closeEditProject = () => setEditingProjectId(null);

  const handleSaveProject = (e: React.FormEvent, project: Project) => {
    e.preventDefault();
    e.stopPropagation();
    if (!editTitle.trim()) return;
    onUpdateProject({
      ...project,
      title: editTitle.trim(),
      description: editDescription.trim() || project.description,
      deadline: editDeadline.trim() || project.deadline,
      category: editCategory || project.category,
      bigReward: editRewardTitle.trim()
        ? {
            title: editRewardTitle.trim(),
            coins: Math.max(1, Math.round(editRewardCoins)),
          }
        : project.bigReward,
    });
    setEditingProjectId(null);
  };

  const isProjectCompleted = (project: (typeof state.projects)[number]) => {
    const qs = state.quests.filter((q) => q.projectId === project.id);
    return qs.length > 0 && qs.every((q) => q.claimed);
  };
  const completedProjects = state.projects.filter((project) => {
    const done = project.completed || isProjectCompleted(project);
    return done && !!project.bigReward;
  });
  const bigTotal = completedProjects.reduce(
    (acc, project) => acc + (project.bigReward?.coins ?? 0),
    0
  );

  const overBalance = spendCoins > balance;

  const claims = pendingClaims(state);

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
            <p
              className="mono"
              style={{ fontSize: '1.6rem', fontWeight: 700, color: balance < 0 ? 'var(--danger)' : 'var(--accent)' }}
            >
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

      {/* Reward Vault Collection */}
      <section className="card" aria-label="Reward Vault">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Gift size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
              Reward Vault
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Quests give a reward. Claim it here for free. A reward claimed on the Quest Board
              shows as claimed here too. Use the spend form above to pay coins.
            </p>
          </div>
          <span className="pill mono">To Claim: {claims.length}</span>
        </div>

        <div className="grid-3 vault-claims-grid">
          {claims.map((claim) => (
            <article
              key={claim.key}
              className={`card ${claim.source === 'quest' ? 'card-cyan' : 'card-violet'}`}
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
              Nothing to claim. Complete a quest to earn its reward.
            </p>
          )}
        </div>
      </section>

      {/* Badges */}
      <section className="card" aria-label="Badges">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Award size={19} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              Badges
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              Badges earn automatically. A claimed badge shows in colour with a glow.
            </p>
          </div>
        </div>
        <div className="badge-grid">
          {state.badges.map((badge) => {
            const claimed = badgeIsClaimed(badge, state);
            return (
              <div
                key={badge.id}
                className={`badge-tile ${claimed ? 'is-claimed' : 'is-locked'}`}
                title={badge.title}
              >
                <BadgeImage badge={badge} />
              </div>
            );
          })}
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
              Completed projects and their big rewards. A big reward appears here when its project
              is finished.
            </p>
          </div>
          <span className="pill pill-gold mono">Total: {bigTotal} coins</span>
        </div>

        <div className="card-raised" style={{ padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <p style={{ fontWeight: 700, fontSize: '0.92rem' }}>Completed projects</p>
          </div>
          <div className="big-rewards-list">
            {completedProjects.length === 0 && (
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                No completed projects yet. Finish a project to see its big reward here.
              </p>
            )}
            {completedProjects.map((project) => {
              const expanded = expandedProject === project.id;
              const projectQuests = state.quests.filter((q) => q.projectId === project.id);
              const categoryLabel = state.categories[project.category]?.label ?? project.category;
              return (
                <div
                  key={project.id}
                  className={`big-reward-row ${expanded ? 'is-selected' : ''}`}
                  style={{
                    height: 'auto',
                    minHeight: '52px',
                    flex: '0 0 auto',
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    overflow: 'visible',
                    flexDirection: 'column',
                  }}
                  onClick={() =>
                    editingProjectId === project.id
                      ? undefined
                      : setExpandedProject((prev) => (prev === project.id ? null : project.id))
                  }
                  role="button"
                  tabIndex={0}
                  aria-expanded={expanded}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', width: '100%' }}>
                    <div style={{ minInlineSize: 0, flex: 1 }}>
                      <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>{project.title}</p>
                      <p className="muted" style={{ fontSize: '0.74rem' }}>
                        {categoryLabel} · {projectQuests.length} quest{projectQuests.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        {project.bigReward && (
                          <span className="muted" style={{ fontSize: '0.74rem' }}>
                            {project.bigReward.title}
                          </span>
                        )}
                        <span className="mono" style={{ color: 'var(--accent)', fontSize: '0.82rem' }}>
                          +{project.bigReward?.coins ?? 0} coins
                        </span>
                      </div>
                      <button
                        type="button"
                        className="tile-icon-btn"
                        aria-label={`Edit project ${project.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (editingProjectId === project.id) closeEditProject();
                          else openEditProject(project);
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </div>
                  {expanded && editingProjectId !== project.id && (
                    <p
                      className="muted"
                      style={{ fontSize: '0.78rem', marginBlockStart: '8px', whiteSpace: 'normal' }}
                    >
                      {project.description}
                    </p>
                  )}
                  {expanded && editingProjectId === project.id && (
                    <form
                      className="project-form"
                      style={{ width: '100%', marginBlockStart: '8px', cursor: 'default' }}
                      onClick={(e) => e.stopPropagation()}
                      onSubmit={(e) => handleSaveProject(e, project)}
                    >
                      <label>
                        <span>Project name *</span>
                        <input
                          type="text"
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                      </label>
                      <label>
                        <span>Description</span>
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                        />
                      </label>
                      <div className="project-form-grid">
                        <label>
                          <span>Deadline</span>
                          <input
                            type="text"
                            value={editDeadline}
                            onChange={(e) => setEditDeadline(e.target.value)}
                          />
                        </label>
                        <label>
                          <span>Category</span>
                          <select
                            value={state.categories[editCategory] ? editCategory : project.category}
                            onChange={(e) => setEditCategory(e.target.value)}
                          >
                            {Object.values(state.categories).map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="project-form-grid">
                        <label>
                          <span>Big reward</span>
                          <input
                            type="text"
                            value={editRewardTitle}
                            onChange={(e) => setEditRewardTitle(e.target.value)}
                          />
                        </label>
                        <label>
                          <span>Big reward coins</span>
                          <input
                            type="number"
                            min={1}
                            value={editRewardCoins || ''}
                            onChange={(e) =>
                              setEditRewardCoins(Math.max(0, Number(e.target.value) || 0))
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="submit" className="btn-primary">
                          Save
                        </button>
                        <button type="button" className="btn-ghost" onClick={closeEditProject}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
