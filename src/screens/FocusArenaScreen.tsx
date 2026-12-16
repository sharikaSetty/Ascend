import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Flag,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trees,
} from 'lucide-react';
import { AppState, FocusBank, FocusScene, ProductivityLevel } from '../types';
import { forgeReward } from '../utils/forge';

interface FocusArenaScreenProps {
  state: AppState;
  initialQuestId?: string;
  initialQuickTwoMin?: boolean;
  onBankSession: (opts: FocusBank) => void;
}

const SCENE_META: Record<
  FocusScene,
  {
    label: string;
    icon: typeof Shield;
    start: string;
    end: string;
    tagline: string;
    tip: string;
  }
> = {
  dungeon: {
    label: 'Dungeon Descent',
    icon: Shield,
    start: 'Gate',
    end: 'Boss Chamber',
    tagline: 'For hard work you avoid.',
    tip: 'Use it when the task feels heavy or boring. The bar shows how close you are to the boss.',
  },
  garden: {
    label: 'Zen Garden',
    icon: Trees,
    start: 'Seed',
    end: 'Full Bloom',
    tagline: 'For slow, calm work.',
    tip: 'Use it for reading, writing or study that needs a calm head. The bar grows like a plant.',
  },
  summit: {
    label: 'Summit Path',
    icon: Mountain,
    start: 'Basecamp',
    end: 'Peak',
    tagline: 'For long sessions.',
    tip: 'Use it for 50 minute blocks and tired afternoons. The bar shows your climb to the peak.',
  },
};

const PARTIAL_QUOTES = [
  '“A partial block is still proof. The next one starts from here, not from zero.”',
  '“Ten honest minutes beat an hour you never started.”',
  '“You showed up. That is the skill. The length comes later.”',
  '“Stop counting the time you lost. Count the task you moved.”',
  '“Momentum does not care about perfect sessions. It cares that you return.”',
  '“Small output today keeps the machine warm for tomorrow.”',
];

const PRODUCTIVITY: Record<ProductivityLevel, { label: string; mult: number; note: string }> = {
  high: { label: 'High — locked in', mult: 1, note: 'Full credit for every completed minute.' },
  medium: { label: 'Medium — some drift', mult: 0.7, note: '70% credit. Normal for a busy day.' },
  low: { label: 'Low — mostly distracted', mult: 0.45, note: '45% credit. Honest answers keep the system fair.' },
};

interface Settlement {
  isFull: boolean;
  completedMin: number;
  productivity: ProductivityLevel;
  subtaskIds: string[];
  quote: string;
}

function calcCredits(opts: {
  planned: number;
  completed: number;
  isFull: boolean;
  linked: boolean;
  productivity: ProductivityLevel;
}) {
  if (opts.isFull) {
    // A full session that finishes a quest pays no extra prize: only the quest reward.
    if (opts.linked) return { xp: 0, coins: 0 };
    return {
      xp: Math.max(5, Math.round(opts.planned * 1.2)),
      coins: Math.max(3, Math.round(opts.planned * 0.8)),
    };
  }
  if (opts.linked) return { xp: 0, coins: 0 };
  const ratio = Math.min(1, opts.completed / Math.max(1, opts.planned));
  const mult = PRODUCTIVITY[opts.productivity].mult;
  return {
    xp: Math.max(3, Math.round(opts.planned * 1.2 * ratio * mult)),
    coins: Math.max(1, Math.round(opts.planned * 0.8 * ratio * mult)),
  };
}

function getPushQuote(pct: number): string {
  if (pct < 20) return '“Start before the mind negotiates. The first 5 minutes break inertia.”';
  if (pct < 50) return '“Momentum is building. Guard your attention from every cheap ping.”';
  if (pct < 80) return '“Past the halfway mark — quitting now forfeits the full-session reward.”';
  if (pct < 100) return '“Final stretch. Quiet mind, finish clean.”';
  return '“Session complete. Proof recorded.”';
}

export function FocusArenaScreen({
  state,
  initialQuestId,
  initialQuickTwoMin,
  onBankSession,
}: FocusArenaScreenProps) {
  const activeQuests = state.quests.filter((q) => q.status !== 'completed');

  const [preset, setPreset] = useState<'25' | '50' | '2' | 'custom'>(
    initialQuickTwoMin ? '2' : '25'
  );
  const [customMin, setCustomMin] = useState(35);
  const [selectedQuestId, setSelectedQuestId] = useState<string>(initialQuestId ?? '');
  const [categoryKey, setCategoryKey] = useState<string>('');
  const [scene, setScene] = useState<FocusScene>('dungeon');
  const [aim, setAim] = useState('');
  const [rewardText, setRewardText] = useState('');
  const [customXp, setCustomXp] = useState('');
  const [customCoins, setCustomCoins] = useState('');
  const [useReward, setUseReward] = useState(true);

  const plannedMinutes =
    preset === '25' ? 25 : preset === '50' ? 50 : preset === '2' ? 2 : Math.max(1, customMin);

  const [phase, setPhase] = useState<'setup' | 'running'>(initialQuickTwoMin ? 'running' : 'setup');
  const [isPaused, setIsPaused] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(plannedMinutes * 60);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [hoveredScene, setHoveredScene] = useState<FocusScene | null>(null);
  const hoverTimer = useRef<number | null>(null);

  const clearHoverTimer = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };

  // A tooltip only appears after a short hover, so it never flashes on the way past.
  const showSceneTipLater = (key: FocusScene) => {
    clearHoverTimer();
    hoverTimer.current = window.setTimeout(() => setHoveredScene(key), 1200);
  };

  const hideSceneTip = () => {
    clearHoverTimer();
    setHoveredScene(null);
  };

  useEffect(() => () => clearHoverTimer(), []);

  useEffect(() => {
    if (phase === 'setup') setSecondsLeft(plannedMinutes * 60);
  }, [plannedMinutes, phase]);

  // Default reward text from the Forge's focus rules when nothing is typed.
  useEffect(() => {
    if (phase !== 'setup') return;
    if (rewardText.trim() !== '') return;
    const triggerId = plannedMinutes >= 50 ? 'focus:50' : 'focus:25';
    setRewardText(forgeReward(state.forgeRules, triggerId, 'Coffee break'));
  }, [preset, plannedMinutes, phase, state.forgeRules]);

  const totalSec = plannedMinutes * 60;
  const elapsedSec = Math.max(0, totalSec - secondsLeft);
  const pct = totalSec > 0 ? Math.min(100, Math.round((elapsedSec / totalSec) * 100)) : 0;

  const linkedQuest = state.quests.find((q) => q.id === selectedQuestId);
  const isFreeFocus = !selectedQuestId;
  const needsAim = isFreeFocus && aim.trim().length === 0;

  const fullCredits = calcCredits({
    planned: plannedMinutes,
    completed: plannedMinutes,
    isFull: true,
    linked: !isFreeFocus,
    productivity: 'high',
  });

  const settlementCredits = settlement
    ? calcCredits({
        planned: plannedMinutes,
        completed: settlement.completedMin,
        isFull: settlement.isFull,
        linked: !isFreeFocus,
        productivity: settlement.productivity,
      })
    : null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);
  const SceneIcon = SCENE_META[scene].icon;

  useEffect(() => {
    if (phase !== 'running' || isPaused || settlement) return;
    if (secondsLeft <= 0) {
      openSettlement(true);
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, isPaused, settlement, secondsLeft]);

  function openSettlement(requestFull: boolean) {
    const completedMin = Math.max(1, Math.floor(elapsedSec / 60));
    const isFull = requestFull || completedMin >= plannedMinutes;
    const picked = linkedQuest?.subtasks.filter((s) => s.completed).map((s) => s.id) ?? [];
    setSettlement({
      isFull,
      completedMin: isFull ? plannedMinutes : completedMin,
      productivity: 'medium',
      subtaskIds: picked,
      quote: PARTIAL_QUOTES[Math.floor(Math.random() * PARTIAL_QUOTES.length)],
    });
    setIsPaused(false);
  }

  const handleStart = () => {
    setSecondsLeft(plannedMinutes * 60);
    setIsPaused(false);
    setPhase('running');
  };

  const handleAcceptSettlement = () => {
    if (!settlement || !settlementCredits) return;
    const finalXp = useReward
      ? customXp.trim() !== ''
        ? Math.max(0, Number(customXp) || 0)
        : settlementCredits.xp
      : 0;
    const finalCoins = useReward
      ? customCoins.trim() !== ''
        ? Math.max(0, Number(customCoins) || 0)
        : settlementCredits.coins
      : 0;
    onBankSession({
      minutesCompleted: settlement.completedMin,
      plannedMinutes,
      isFull: settlement.isFull,
      xp: finalXp,
      coins: finalCoins,
      questId: selectedQuestId || undefined,
      category: isFreeFocus && categoryKey ? categoryKey : undefined,
      focusName: isFreeFocus ? aim.trim() : undefined,
      rewardAllocated: useReward ? rewardText.trim() || undefined : undefined,
      productivity: settlement.productivity,
      subtaskIds: settlement.isFull ? undefined : settlement.subtaskIds,
    });
    setSettlement(null);
    setPhase('setup');
    setIsPaused(false);
  };

  const handleBackToFocus = () => {
    setSettlement(null);
    // A finished timer has no time left, so give one grace minute to close cleanly.
    if (secondsLeft <= 0) setSecondsLeft(60);
    setIsPaused(false);
  };

  const toggleSubtaskInSettlement = (id: string) => {
    setSettlement((prev) =>
      prev
        ? {
            ...prev,
            subtaskIds: prev.subtaskIds.includes(id)
              ? prev.subtaskIds.filter((x) => x !== id)
              : [...prev.subtaskIds, id],
          }
        : prev
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {phase === 'setup' ? (
        <>
          <section
            className={`card card-cyan focus-stage scene-${scene}`}
            aria-label="Focus session setup"
          >
            <div className="section-head">
              <div>
                <span className="pill pill-cyan">STATE A // SETUP</span>
                <h2 style={{ fontSize: '1.28rem', marginBlockStart: '6px' }}>Focus Arena</h2>
              </div>
              <div className="focus-quickstart">
                <span className="pill mono">{state.player.focusMinutesToday}m today</span>
                <button
                  type="button"
                  className="btn-primary focus-start"
                  onClick={handleStart}
                  disabled={needsAim}
                  title={needsAim ? 'Add the aim of this free focus first' : 'Start this session now'}
                >
                  <Play size={22} aria-hidden="true" />
                  START ({plannedMinutes}m)
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <p className="muted focus-label">1 · Select protocol</p>
                <div className="focus-presets">
                  <button
                    type="button"
                    className={preset === '25' ? 'btn-secondary' : ''}
                    onClick={() => setPreset('25')}
                  >
                    Pomodoro 25
                  </button>
                  <button
                    type="button"
                    className={preset === '50' ? 'btn-secondary' : ''}
                    onClick={() => setPreset('50')}
                  >
                    Deep Work 50
                  </button>
                  <button
                    type="button"
                    className={preset === '2' ? 'btn-secondary' : ''}
                    onClick={() => setPreset('2')}
                  >
                    Start Tiny 2
                  </button>
                  <button
                    type="button"
                    className={preset === 'custom' ? 'btn-secondary' : ''}
                    onClick={() => setPreset('custom')}
                  >
                    Custom
                  </button>
                </div>

                {preset === 'custom' && (
                  <div className="focus-custom">
                    <label>
                      <span>Session length (minutes)</span>
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={customMin}
                        onChange={(e) => setCustomMin(Number(e.target.value) || 1)}
                      />
                    </label>
                    <label>
                      <span>Reward you will unlock</span>
                      <input
                        type="text"
                        placeholder="e.g., New album + tea"
                        value={rewardText}
                        onChange={(e) => setRewardText(e.target.value)}
                      />
                    </label>
                  </div>
                )}
              </div>

              <div>
                <p className="muted focus-label">2 · What is the target?</p>
                <div className="grid-equal-2">
                  <label className="focus-field">
                    <span>Linked quest</span>
                    <select
                      value={selectedQuestId}
                      onChange={(e) => setSelectedQuestId(e.target.value)}
                    >
                      <option value="">No quest · free deep work</option>
                      {activeQuests.map((q) => (
                        <option key={q.id} value={q.id}>
                          [{q.difficulty}] {q.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  {isFreeFocus ? (
                    <label className="focus-field">
                      <span>Aim of this focus (goes to history)</span>
                      <input
                        type="text"
                        placeholder="e.g., Outline the essay argument"
                        value={aim}
                        onChange={(e) => setAim(e.target.value)}
                      />
                    </label>
                  ) : (
                    <div className="focus-field">
                      <span>Quest progress</span>
                      <div className="focus-quest-chip">
                        <span className="mono">
                          {linkedQuest
                            ? `${linkedQuest.subtasks.filter((s) => s.completed).length}/${linkedQuest.subtasks.length} steps`
                            : 'No quest'}
                        </span>
                        <small>
                          {linkedQuest
                            ? 'A full session finishes this quest. A partial session gives no rewards.'
                            : ''}
                        </small>
                      </div>
                    </div>
                  )}
                </div>

                {isFreeFocus && (
                  <>
                    <label className="focus-field" style={{ marginBlockStart: '10px' }}>
                      <span>Category (optional)</span>
                      <select
                        value={categoryKey}
                        onChange={(e) => setCategoryKey(e.target.value)}
                      >
                        <option value="">No category</option>
                        {Object.values(state.categories).map((cat) => (
                          <option key={cat.key} value={cat.key}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="focus-field" style={{ marginBlockStart: '10px' }}>
                      <span>Reward allocated to this block</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="text"
                          placeholder="e.g., 20 min gaming after this"
                          value={rewardText}
                          disabled={!useReward}
                          onChange={(e) => setRewardText(e.target.value)}
                          style={{ flex: '1 1 auto', minInlineSize: 0 }}
                        />
                        <input
                          type="checkbox"
                          aria-label="Include this reward"
                          title="Include this reward (uncheck for no reward)"
                          checked={useReward}
                          onChange={(e) => setUseReward(e.target.checked)}
                          style={{
                            inlineSize: '18px',
                            blockSize: '18px',
                            flex: '0 0 auto',
                            accentColor: 'var(--accent)',
                          }}
                        />
                      </div>
                    </div>

                    <div className="grid-equal-2" style={{ gap: '10px', marginBlockStart: '10px' }}>
                      <label className="focus-field">
                        <span>Custom XP (optional)</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="auto"
                          value={customXp}
                          disabled={!useReward}
                          onChange={(e) => setCustomXp(e.target.value)}
                        />
                      </label>
                      <label className="focus-field">
                        <span>Custom coins (optional)</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="auto"
                          value={customCoins}
                          disabled={!useReward}
                          onChange={(e) => setCustomCoins(e.target.value)}
                        />
                      </label>
                    </div>

                  </>
                )}
              </div>

              <div>
                <p className="muted focus-label">3 · Choose a progress scene</p>
                <div className="scene-grid">
                  {(Object.keys(SCENE_META) as FocusScene[]).map((key) => {
                    const meta = SCENE_META[key];
                    const ItemIcon = meta.icon;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`scene-btn ${scene === key ? 'is-active' : ''}`}
                        aria-pressed={scene === key}
                        aria-describedby={hoveredScene === key ? `scene-tip-${key}` : undefined}
                        onClick={() => setScene(key)}
                        onMouseEnter={() => showSceneTipLater(key)}
                        onMouseLeave={hideSceneTip}
                        onFocus={() => showSceneTipLater(key)}
                        onBlur={hideSceneTip}
                      >
                        <ItemIcon size={16} aria-hidden="true" />
                        <span>{meta.label}</span>
                        <small>{meta.tagline}</small>
                        {hoveredScene === key && (
                          <span className="scene-tip" id={`scene-tip-${key}`} role="tooltip">
                            {meta.tip}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="scene-caution">
                  The scene only changes the background and the labels. XP and coins stay the same
                  in all three.
                </p>
              </div>

              <div className="focus-launch-bar">
                <div>
                  <p style={{ fontWeight: 600 }}>
                    {isFreeFocus ? (
                      <>
                        Full session:{' '}
                        <span style={{ color: 'var(--accent)' }}>
                          {(useReward ? rewardText.trim() : '') || (useReward ? (plannedMinutes >= 50 ? '30 min break' : 'Coffee break') : 'No reward')} +{' '}
                          {(useReward ? (customXp.trim() !== '' ? Number(customXp) || 0 : fullCredits.xp) : 0)} XP · {(useReward ? (customCoins.trim() !== '' ? Number(customCoins) || 0 : fullCredits.coins) : 0)} coins
                        </span>
                      </>
                    ) : (
                      <>
                        Full session:{' '}
                        <span style={{ color: 'var(--accent)' }}>
                          no extra prize — the quest's own XP and coins are the reward
                        </span>
                      </>
                    )}
                  </p>
                  <p className="muted" style={{ fontSize: '0.82rem' }}>
                    Quit early: free focus gives partial credit. A linked quest gives none.
                  </p>
                </div>
                {needsAim && (
                  <p className="muted" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    Add the aim of this free focus to start.
                  </p>
                )}
              </div>
            </div>
          </section>

        </>
      ) : (
        <section
          className={`card card-cyan focus-running focus-stage scene-${scene}`}
          aria-label="Running focus timer"
        >
          <div className="focus-running-head">
            <span className="pill pill-cyan">STATE B // RUNNING</span>
            <span className="pill">
              <SceneIcon size={13} aria-hidden="true" />
              {SCENE_META[scene].label}
            </span>
            <span className="pill mono">
              {isFreeFocus ? aim.trim() || 'Free deep work' : linkedQuest?.title}
            </span>
          </div>

          <div className="timer-ring-wrap">
            <svg className="timer-ring-svg" viewBox="0 0 196 196" aria-hidden="true">
              <circle cx="98" cy="98" r={radius} fill="none" stroke="var(--surface-raised)" strokeWidth="10" />
              <circle
                cx="98"
                cy="98"
                r={radius}
                fill="none"
                stroke="var(--secondary)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 400ms linear' }}
              />
            </svg>
            <div className="timer-readout">
              <span className="timer-digits">
                {mins}:{secs}
              </span>
              <span className="mono muted" style={{ fontSize: '0.82rem' }}>
                {pct}% COMPLETE
              </span>
            </div>
          </div>

          <div className="focus-scene-track">
            <div className="tile-progress-head">
              <span>{SCENE_META[scene].start}</span>
              <span className="mono" style={{ color: 'var(--secondary)' }}>
                {pct}% traversed
              </span>
              <span>{SCENE_META[scene].end}</span>
            </div>
            <div className="xp-track">
              <div className="xp-fill xp-fill-cyan" style={{ inlineSize: `${Math.max(4, pct)}%` }} />
            </div>
            <p className="focus-quote">{getPushQuote(pct)}</p>
          </div>

          <div className="focus-actions">
            <button type="button" onClick={() => setIsPaused((p) => !p)}>
              {isPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => openSettlement(elapsedSec >= totalSec - 1)}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              Finish & Claim
            </button>
            <button type="button" className="btn-danger" onClick={() => openSettlement(false)}>
              <Flag size={16} aria-hidden="true" />
              Give up
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setPhase('setup');
                setIsPaused(false);
              }}
              aria-label="Leave this session without credit"
            >
              <RotateCcw size={16} />
            </button>
          </div>

          <p className="muted" style={{ fontSize: '0.78rem' }}>
            <Sparkles size={13} style={{ verticalAlign: 'middle', color: 'var(--accent)' }} aria-hidden="true" />{' '}
            Full reward: {fullCredits.xp} XP · {fullCredits.coins} coins
            {rewardText.trim() ? ` · ${rewardText.trim()}` : ''}
          </p>
        </section>
      )}

      {settlement && settlementCredits && (
        <div className="settle-overlay" role="dialog" aria-modal="true" aria-labelledby="settle-title">
          <div className={`settle-card card ${settlement.isFull ? 'card-gold' : 'card-violet'}`}>
            <div className="settle-head">
              <span className={`pill ${settlement.isFull ? 'pill-gold' : 'pill-violet'}`}>
                {settlement.isFull ? 'FULL SESSION' : 'PARTIAL SESSION'}
              </span>
              <span className="mono settle-target">
                {isFreeFocus ? aim.trim() || 'Free deep work' : linkedQuest?.title}
              </span>
            </div>

            <h2 id="settle-title" style={{ fontSize: '1.4rem' }}>
              {settlement.isFull ? 'Session Complete' : 'Partial Credit'}
            </h2>

            <div className="settle-grid">
              <div>
                <small>PLANNED</small>
                <span className="mono">{plannedMinutes}m</span>
              </div>
              <div>
                <small>COMPLETED</small>
                <span className="mono">{settlement.completedMin}m</span>
              </div>
              <div>
                <small>TIME RATIO</small>
                <span className="mono">
                  {Math.round(
                    Math.min(1, settlement.completedMin / Math.max(1, plannedMinutes)) * 100
                  )}
                  %
                </span>
              </div>
              <div>
                <small>REWARD</small>
                <span>{rewardText.trim() || (settlement.isFull ? 'Unlocked' : 'Not paid')}</span>
              </div>
            </div>

            {!settlement.isFull && !isFreeFocus && linkedQuest && (
              <div className="settle-subtasks">
                <p className="settle-label">Which steps did you finish?</p>
                <p className="muted" style={{ fontSize: '0.78rem' }}>
                  A partial quest-linked focus pays no XP and no coins. Only the steps you tick are
                  saved.
                </p>
                {linkedQuest.subtasks.length === 0 && (
                  <p className="muted" style={{ fontSize: '0.8rem' }}>
                    This quest has no subtasks. Nothing to record.
                  </p>
                )}
                {linkedQuest.subtasks.map((st) => (
                  <label key={st.id} className={`settle-subtask ${settlement.subtaskIds.includes(st.id) ? 'is-on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={settlement.subtaskIds.includes(st.id)}
                      onChange={() => toggleSubtaskInSettlement(st.id)}
                    />
                    <span>{st.title}</span>
                  </label>
                ))}
              </div>
            )}

            {!settlement.isFull && isFreeFocus && (
              <div className="settle-productivity">
                <p className="settle-label">How productive was it, honestly?</p>
                <select
                  aria-label="Productivity level"
                  value={settlement.productivity}
                  onChange={(e) =>
                    setSettlement((prev) =>
                      prev ? { ...prev, productivity: e.target.value as ProductivityLevel } : prev
                    )
                  }
                >
                  {(Object.keys(PRODUCTIVITY) as ProductivityLevel[]).map((key) => (
                    <option key={key} value={key}>
                      {PRODUCTIVITY[key].label}
                    </option>
                  ))}
                </select>
                <p className="muted" style={{ fontSize: '0.78rem' }}>
                  {PRODUCTIVITY[settlement.productivity].note}
                </p>
                <p className="settle-formula mono">
                  {plannedMinutes}m × 1.2 × {Math.round(Math.min(1, settlement.completedMin / Math.max(1, plannedMinutes)) * 100)}% ×{' '}
                  {PRODUCTIVITY[settlement.productivity].mult} = {settlementCredits.xp} XP ·{' '}
                  {settlementCredits.coins} coins
                </p>
              </div>
            )}

            <div className="settle-credits">
              <span className="pill pill-gold mono">
                <Sparkles size={14} aria-hidden="true" />+{settlementCredits.xp} XP
              </span>
              <span className="pill pill-cyan mono">
                <Coins size={14} aria-hidden="true" />+{settlementCredits.coins} COINS
              </span>
                              {settlement.isFull && linkedQuest && (
                <span className="pill pill-violet">
                  Quest marked finished · no extra prize · claim its reward in Quests
                </span>
              )}
            </div>

            {!settlement.isFull && <p className="settle-quote">{settlement.quote}</p>}

            <div className="settle-actions">
              <button type="button" className="btn-claim" onClick={handleAcceptSettlement} autoFocus>
                Accept Reward
              </button>
              <button type="button" className="btn-secondary" onClick={handleBackToFocus}>
                Back to focus
              </button>
            </div>
            <p className="muted" style={{ fontSize: '0.74rem', textAlign: 'center' }}>
              The session ends only after you accept. Back to focus keeps the timer running.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
