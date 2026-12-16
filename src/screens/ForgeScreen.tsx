import { useEffect, useRef, useState } from 'react';
import { Calendar, Hammer, Plus, Sliders, Trash2 } from 'lucide-react';
import { AppState, CategoryKey, ForgeRule, PlayerProfile } from '../types';
import { forgeTriggerOptions } from '../utils/forge';

/** Free number entry. On blur or Enter, empty, 0 or invalid values become the minimum. */
function TargetInput({
  value,
  onCommit,
  ariaLabel,
  allowDecimal = false,
  min = 1,
}: {
  value: number;
  onCommit: (value: number) => void;
  ariaLabel: string;
  allowDecimal?: boolean;
  min?: number;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number(draft);
    const next =
      draft.trim() === '' || !Number.isFinite(parsed) || parsed <= 0
        ? min
        : allowDecimal
          ? Math.max(min, parsed)
          : Math.max(min, Math.round(parsed));
    onCommit(next);
    setDraft(String(next));
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

/** Pop-up warning before deleting a category. */
function DeleteCategoryDialog({
  target,
  onCancel,
  onConfirm,
}: {
  target: { key: CategoryKey; label: string } | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (target && !dialog.open) dialog.showModal();
    else if (!target && dialog.open) dialog.close();
  }, [target]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onCancel();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onCancel]);

  return (
    <dialog
      ref={dialogRef}
      className="card card-violet confirm-dialog"
      aria-labelledby="delete-category-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      {target && (
        <div className="dialog-body">
          <h2 id="delete-category-title" style={{ fontSize: '1.2rem', color: 'var(--danger)' }}>
            Delete category?
          </h2>
          <p>
            Delete <strong>{target.label}</strong>?
          </p>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            This removes the category, its monthly target, and all quests and projects in it. This
            cannot be undone.
          </p>
          <div className="day-review-actions">
            <button type="button" className="btn-secondary" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="btn-danger" onClick={onConfirm}>
              Delete category
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

interface ForgeScreenProps {
  state: AppState;
  onUpdateForgeRule: (rule: ForgeRule) => void;
  onAddForgeRule: (rule: Omit<ForgeRule, 'id'>) => void;
  onUpdateMonthlyTarget: (monthlyTarget: PlayerProfile['monthlyTarget']) => void;
  onSetCategoryTarget: (key: CategoryKey, targetXp: number) => void;
  onAddCategory: (label: string, targetXp: number) => void;
  onDeleteCategory: (key: CategoryKey) => void;
  /** Scroll to the category targets card when coming from Stats. */
  focusCategoryTargets?: boolean;
}

export function ForgeScreen({
  state,
  onUpdateForgeRule,
  onAddForgeRule,
  onUpdateMonthlyTarget,
  onSetCategoryTarget,
  onAddCategory,
  onDeleteCategory,
  focusCategoryTargets = false,
}: ForgeScreenProps) {
  const targetsRef = useRef<HTMLElement>(null);
  const [newRewardTrigger, setNewRewardTrigger] = useState('');
  const [newReward, setNewReward] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryTarget, setNewCategoryTarget] = useState(300);
  const [pendingDelete, setPendingDelete] = useState<{ key: CategoryKey; label: string } | null>(
    null
  );

  const [monthLabel, setMonthLabel] = useState(state.player.monthlyTarget.label);
  const [monthCurrent, setMonthCurrent] = useState(state.player.monthlyTarget.current);
  const [monthTargetVal, setMonthTargetVal] = useState(state.player.monthlyTarget.target);
  const [monthUnit, setMonthUnit] = useState<PlayerProfile['monthlyTarget']['unit']>(
    state.player.monthlyTarget.unit
  );
  const [monthSaved, setMonthSaved] = useState(false);

  const triggerOptions = forgeTriggerOptions(state.badges);
  const availableTriggers = triggerOptions.filter(
    (option) => !state.forgeRules.some((rule) => rule.triggerId === option.id)
  );
  const selectedNewTrigger =
    availableTriggers.find((option) => option.id === newRewardTrigger)?.id ??
    availableTriggers[0]?.id ??
    '';

  useEffect(() => {
    if (!focusCategoryTargets) return;
    const el = targetsRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = el.querySelector('input');
    window.setTimeout(() => input?.focus(), 250);
  }, [focusCategoryTargets]);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNewTrigger || !newReward.trim()) return;
    onAddForgeRule({
      triggerId: selectedNewTrigger,
      rewardTitle: newReward.trim(),
    });
    setNewRewardTrigger('');
    setNewReward('');
  };

  const handleDeleteCategory = (key: CategoryKey, label: string) => {
    setPendingDelete({ key, label });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Monthly Target Bar Customization (reflected in Player Status Bar) */}
      <section className="card card-violet" aria-label="Monthly target bar configuration">
        <div className="section-head">
          <h3 className="section-title">
            <Calendar size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
            Monthly Target Bar (Player Status)
          </h3>
          <span className="pill pill-violet">Updates top player bar</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateMonthlyTarget({
              label: monthLabel,
              current: monthCurrent,
              target: monthTargetVal,
              unit: monthUnit,
            });
            setMonthSaved(true);
            setTimeout(() => setMonthSaved(false), 1600);
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '2 1 180px' }}>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Bar Label
            </span>
            <input
              type="text"
              value={monthLabel}
              onChange={(e) => setMonthLabel(e.target.value)}
              placeholder="e.g., December Target"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 100px' }}>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Current
            </span>
            <input
              type="number"
              min={0}
              step="any"
              value={monthCurrent}
              onChange={(e) => setMonthCurrent(Number(e.target.value) || 0)}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 100px' }}>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Target
            </span>
            <TargetInput
              ariaLabel="Monthly target value"
              allowDecimal
              value={monthTargetVal}
              onCommit={setMonthTargetVal}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 110px' }}>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Metric Unit
            </span>
            <select
              value={monthUnit}
              onChange={(e) =>
                setMonthUnit(e.target.value as PlayerProfile['monthlyTarget']['unit'])
              }
            >
              <option value="XP">XP</option>
              <option value="quests">quests</option>
              <option value="hours">hours</option>
            </select>
          </label>

          <button type="submit" className="btn-primary">
            {monthSaved ? 'Saved!' : 'Save Monthly Target'}
          </button>
        </form>
      </section>

        {/* Monthly XP target for each category */}
        <section
          ref={targetsRef}
          id="category-targets"
          className={`card ${focusCategoryTargets ? 'category-targets-focus' : ''}`}
          aria-label="Category targets"
        >
          <div className="section-head">
            <h3 className="section-title">
              <Sliders size={18} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              Category Targets
            </h3>
            <span className="pill pill-cyan">Monthly XP target</span>
          </div>

          <div className="category-target-grid">
            {Object.values(state.categories).map((cat) => (
              <div key={cat.key} className="category-target-row">
                <span>{cat.label}</span>
                <TargetInput
                  ariaLabel={`${cat.label} target`}
                  value={cat.monthly.targetXp}
                  onCommit={(v) => onSetCategoryTarget(cat.key, v)}
                />
                <button
                  type="button"
                  className="btn-ghost category-target-delete"
                  aria-label={`Delete category ${cat.label}`}
                  onClick={() => handleDeleteCategory(cat.key, cat.label)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <form
            className="category-add-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCategoryName.trim()) return;
              onAddCategory(newCategoryName.trim(), newCategoryTarget || 300);
              setNewCategoryName('');
              setNewCategoryTarget(300);
            }}
          >
            <input
              type="text"
              placeholder="New category name"
              aria-label="New category name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
            />
            <TargetInput
              ariaLabel="New category monthly XP target"
              value={newCategoryTarget}
              onCommit={setNewCategoryTarget}
            />
            <button type="submit" className="btn-primary">
              <Plus size={16} aria-hidden="true" />
              Add Category
            </button>
          </form>
        </section>

        {/* Reward Forge */}
        <section className="card" aria-label="Reward Forge rules">
          <div className="section-head">
            <div>
              <h2 className="section-title">
                <Hammer size={20} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
                Reward Forge
              </h2>
              <p className="muted" style={{ fontSize: '0.84rem' }}>
                Pick a trigger and set its reward. Badge rewards are edited here only.
              </p>
            </div>
          </div>

          <div className="forge-rules-grid" role="region" aria-label="Trigger to reward rules">
            {state.forgeRules.map((rule) => (
              <div key={rule.id} className="forge-rule-item">
                <select
                  aria-label={`Trigger for rule ${rule.id}`}
                  value={rule.triggerId}
                  onChange={(e) =>
                    onUpdateForgeRule({ ...rule, triggerId: e.target.value })
                  }
                >
                  {triggerOptions.map((option) => (
                    <option
                      key={option.id}
                      value={option.id}
                      disabled={
                        option.id !== rule.triggerId &&
                        state.forgeRules.some((r) => r.triggerId === option.id)
                      }
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label={`Reward for ${triggerOptions.find((o) => o.id === rule.triggerId)?.label ?? rule.triggerId}`}
                  value={rule.rewardTitle}
                  onChange={(e) =>
                    onUpdateForgeRule({ ...rule, rewardTitle: e.target.value })
                  }
                />
              </div>
            ))}
          </div>

          {/* Add reward rule with trigger dropdown */}
          <form
            onSubmit={handleAddRule}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              marginBlockStart: '16px',
              alignItems: 'center',
            }}
          >
            <select
              aria-label="Trigger for new reward"
              value={selectedNewTrigger}
              onChange={(e) => setNewRewardTrigger(e.target.value)}
              disabled={availableTriggers.length === 0}
              style={{ flex: '1 1 160px' }}
            >
              {availableTriggers.length === 0 && <option value="">All triggers have rewards</option>}
              {availableTriggers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Reward (e.g., Boba tea)"
              aria-label="New reward"
              value={newReward}
              onChange={(e) => setNewReward(e.target.value)}
              style={{ flex: '1 1 160px' }}
            />
            <button type="submit" className="btn-primary" disabled={!selectedNewTrigger}>
              <Plus size={16} aria-hidden="true" />
              Add Reward
            </button>
          </form>
        </section>

      <DeleteCategoryDialog
        target={pendingDelete}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          onDeleteCategory(pendingDelete.key);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
