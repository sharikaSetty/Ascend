import { useState } from 'react';
import { Calendar, Hammer, Plus, RotateCcw, Sliders, Target } from 'lucide-react';
import { AppState, ForgeRule, PlayerProfile, Rarity } from '../types';

interface ForgeScreenProps {
  state: AppState;
  onUpdateForgeRule: (rule: ForgeRule) => void;
  onAddForgeRule: (rule: Omit<ForgeRule, 'id'>) => void;
  onUpdateRules: (partial: Partial<AppState['rules']>) => void;
  onUpdateOverallGoal: (title: string, targetXp: number) => void;
  onUpdateMonthlyTarget: (monthlyTarget: PlayerProfile['monthlyTarget']) => void;
  onResetDemo: () => void;
}

export function ForgeScreen({
  state,
  onUpdateForgeRule,
  onAddForgeRule,
  onUpdateRules,
  onUpdateOverallGoal,
  onUpdateMonthlyTarget,
  onResetDemo,
}: ForgeScreenProps) {
  const [newTrigger, setNewTrigger] = useState('');
  const [newReward, setNewReward] = useState('');
  const [newRarity, setNewRarity] = useState<Rarity>('RARE');
  const [newChance, setNewChance] = useState(50);

  const [goalTitle, setGoalTitle] = useState(state.player.overallGoal.title);
  const [goalTargetXp, setGoalTargetXp] = useState(state.player.overallGoal.targetXp);
  const [goalSaved, setGoalSaved] = useState(false);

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
      rarity: newRarity,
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
                <th>Rarity</th>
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
                    <select
                      aria-label={`Rarity for ${rule.triggerLabel}`}
                      value={rule.rarity}
                      onChange={(e) =>
                        onUpdateForgeRule({ ...rule, rarity: e.target.value as Rarity })
                      }
                    >
                      <option value="COMMON">COMMON</option>
                      <option value="RARE">RARE</option>
                      <option value="EPIC">EPIC</option>
                      <option value="LEGEND">LEGEND</option>
                    </select>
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
          <select
            aria-label="New reward rarity"
            value={newRarity}
            onChange={(e) => setNewRarity(e.target.value as Rarity)}
          >
            <option value="COMMON">COMMON</option>
            <option value="RARE">RARE</option>
            <option value="EPIC">EPIC</option>
            <option value="LEGEND">LEGEND</option>
          </select>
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
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <span>Daily XP cap on small tasks</span>
              <input
                type="number"
                min={15}
                max={300}
                value={state.rules.dailySmallXpCap}
                onChange={(e) => onUpdateRules({ dailySmallXpCap: Number(e.target.value) || 50 })}
                style={{ inlineSize: '90px' }}
              />
            </label>

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <span>Streak freezes per month</span>
              <input
                type="number"
                min={0}
                max={10}
                value={state.rules.streakFreezesPerMonth}
                onChange={(e) =>
                  onUpdateRules({ streakFreezesPerMonth: Number(e.target.value) || 0 })
                }
                style={{ inlineSize: '90px' }}
              />
            </label>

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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Gentle comeback mode</span>
              <button
                type="button"
                className={state.rules.gentleComebackMode ? 'btn-secondary' : ''}
                onClick={() =>
                  onUpdateRules({ gentleComebackMode: !state.rules.gentleComebackMode })
                }
                aria-pressed={state.rules.gentleComebackMode}
              >
                {state.rules.gentleComebackMode ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>
        </section>

        <section className="card" aria-label="Overall goal configuration">
          <div className="section-head">
            <h3 className="section-title">
              <Target size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
              Overall Goal & Data
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateOverallGoal(goalTitle, goalTargetXp);
              setGoalSaved(true);
              setTimeout(() => setGoalSaved(false), 1600);
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                Final Overall Goal Title
              </span>
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                Target Cumulative XP
              </span>
              <input
                type="number"
                min={500}
                step={250}
                value={goalTargetXp}
                onChange={(e) => setGoalTargetXp(Number(e.target.value) || 5000)}
              />
            </label>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <button type="submit" className="btn-primary">
                {goalSaved ? 'Saved!' : 'Update Overall Goal'}
              </button>
              <button type="button" className="btn-danger" onClick={onResetDemo}>
                <RotateCcw size={15} aria-hidden="true" />
                Reset Demo Data
              </button>
            </div>
          </form>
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
      </section>
    </div>
  );
}
