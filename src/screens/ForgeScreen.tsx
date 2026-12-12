import { useState } from 'react';
import { Calendar, Hammer, Plus, RotateCcw, Sliders } from 'lucide-react';
import { AppState, CategoryKey, ForgeRule, PlayerProfile } from '../types';

interface ForgeScreenProps {
  state: AppState;
  onUpdateForgeRule: (rule: ForgeRule) => void;
  onAddForgeRule: (rule: Omit<ForgeRule, 'id'>) => void;
  onUpdateRules: (partial: Partial<AppState['rules']>) => void;
  onUpdateMonthlyTarget: (monthlyTarget: PlayerProfile['monthlyTarget']) => void;
  onSetCategoryTarget: (key: CategoryKey, targetXp: number) => void;
  onResetDemo: () => void;
}

const CATEGORY_ORDER: CategoryKey[] = [
  'creativity',
  'fitness',
  'cognitive',
  'communication',
  'earnings',
];

export function ForgeScreen({
  state,
  onUpdateForgeRule,
  onAddForgeRule,
  onUpdateRules,
  onUpdateMonthlyTarget,
  onSetCategoryTarget,
  onResetDemo,
}: ForgeScreenProps) {
  const [newTrigger, setNewTrigger] = useState('');
  const [newReward, setNewReward] = useState('');
  const [newChance, setNewChance] = useState(50);

  const [monthLabel, setMonthLabel] = useState(state.player.monthlyTarget.label);
  const [monthCurrent, setMonthCurrent] = useState(state.player.monthlyTarget.current);
  const [monthTargetVal, setMonthTargetVal] = useState(state.player.monthlyTarget.target);
  const [monthUnit, setMonthUnit] = useState<PlayerProfile['monthlyTarget']['unit']>(
    state.player.monthlyTarget.unit
  );
  const [monthSaved, setMonthSaved] = useState(false);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrigger.trim() || !newReward.trim()) return;
    onAddForgeRule({
      triggerLabel: newTrigger.trim(),
      rewardTitle: newReward.trim(),
      dropChance: newChance,
    });
    setNewTrigger('');
    setNewReward('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Editable Trigger -> Reward Table */}
      <section className="card" aria-label="Reward Forge rules">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              <Hammer size={20} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
              Reward Forge (Settings)
            </h2>
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              YOU decide what each task type and focus block earns.
            </p>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-label="Trigger to reward rules table" className="table-wrapper">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Trigger</th>
                <th>Reward (editable)</th>
                <th>Drop Chance</th>
              </tr>
            </thead>
            <tbody>
              {state.forgeRules.map((rule) => (
                <tr key={rule.id}>
                  <th>{rule.triggerLabel}</th>
                  <td>
                    <input
                      type="text"
                      aria-label={`Reward for ${rule.triggerLabel}`}
                      value={rule.rewardTitle}
                      onChange={(e) => onUpdateForgeRule({ ...rule, rewardTitle: e.target.value })}
                      style={{ inlineSize: '100%', minInlineSize: '150px' }}
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        aria-label={`Drop chance for ${rule.triggerLabel}`}
                        value={rule.dropChance}
                        onChange={(e) =>
                          onUpdateForgeRule({
                            ...rule,
                            dropChance: Math.min(100, Math.max(5, Number(e.target.value) || 5)),
                          })
                        }
                        style={{ inlineSize: '72px' }}
                      />
                      <span className="mono muted">%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* + Add custom reward */}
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
          <input
            type="text"
            placeholder="Trigger (e.g., 3-day streak)"
            aria-label="New trigger label"
            value={newTrigger}
            onChange={(e) => setNewTrigger(e.target.value)}
            style={{ flex: '1 1 160px' }}
          />
          <input
            type="text"
            placeholder="Reward (e.g., Boba tea)"
            aria-label="New custom reward"
            value={newReward}
            onChange={(e) => setNewReward(e.target.value)}
            style={{ flex: '1 1 160px' }}
          />
          <input
            type="number"
            min={5}
            max={100}
            aria-label="New reward drop chance percentage"
            value={newChance}
            onChange={(e) => setNewChance(Number(e.target.value) || 50)}
            style={{ inlineSize: '76px' }}
          />
          <button type="submit" className="btn-primary">
            <Plus size={16} aria-hidden="true" />
            Add Custom Reward
          </button>
        </form>
      </section>

      {/* Game Rules + Overall Goal Editor */}
      <div className="grid-equal-2">
        <section className="card" aria-label="Game balance rules">
          <div className="section-head">
            <h3 className="section-title">
              <Sliders size={18} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
              Game Rules
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Variable bonus drop chance</span>
                <span className="mono" style={{ color: 'var(--accent)' }}>
                  {state.rules.bonusDropChance}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={state.rules.bonusDropChance}
                onChange={(e) => onUpdateRules({ bonusDropChance: Number(e.target.value) })}
              />
            </label>

          </div>
        </section>

        <section className="card" aria-label="Demo data">
          <div className="section-head">
            <h3 className="section-title">
              <RotateCcw size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
              Demo Data
            </h3>
          </div>
          <p className="muted" style={{ fontSize: '0.82rem' }}>
            Reset the app to the seeded demo state.
          </p>
          <button type="button" className="btn-danger" onClick={onResetDemo} style={{ marginBlockStart: '10px' }}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset Demo Data
          </button>
        </section>
      </div>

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
            <input
              type="number"
              min={1}
              step="any"
              value={monthTargetVal}
              onChange={(e) => setMonthTargetVal(Number(e.target.value) || 1)}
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

        {/* One monthly XP target for each life category. Shown in Hub and Stats. */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBlockStart: '14px' }}>
          {CATEGORY_ORDER.map((key) => {
            const cat = state.categories[key];
            if (!cat) return null;
            return (
              <label
                key={key}
                style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 120px' }}
              >
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {cat.label} XP target
                </span>
                <input
                  type="number"
                  min={1}
                  step={10}
                  aria-label={`${cat.label} monthly XP target`}
                  value={cat.monthly.targetXp}
                  onChange={(e) => onSetCategoryTarget(key, Number(e.target.value) || 1)}
                />
                <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                  {cat.monthly.xp} XP this month
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}
