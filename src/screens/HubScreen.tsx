import { useState } from 'react';
import {
  CalendarCheck,
  Check,
  Compass,
  Flame,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import { QuestCard } from '../components/QuestCard';
import { StatRadar } from '../components/StatRadar';
import { AppState, ScreenId } from '../types';
import { CHEAT_STREAK_GOAL, todayKey } from '../utils/quest';
import { todayIso } from '../utils/decay';

interface HubScreenProps {
  state: AppState;
  onNavigate: (screen: ScreenId) => void;
  onCompleteQuest: (id: string) => void;
  onReopenQuest: (id: string) => void;
  onClaimQuestReward: (id: string) => void;
  onToggleSubtask: (questId: string, subtaskId: string) => void;
  onStartFocus: (questId?: string, quickTwoMin?: boolean) => void;
  onMarkSatisfiedDay: () => void;
  onUnmarkSatisfiedDay: () => void;
  onMarkBusyDay: (reason: string) => void;
  onUnmarkBusyDay: () => void;
}

export function HubScreen({
  state,
  onNavigate,
  onCompleteQuest,
  onReopenQuest,
  onClaimQuestReward,
  onToggleSubtask,
  onStartFocus,
  onMarkSatisfiedDay,
  onUnmarkSatisfiedDay,
  onMarkBusyDay,
  onUnmarkBusyDay,
}: HubScreenProps) {
  const [busyFormOpen, setBusyFormOpen] = useState(false);
  const [busyReason, setBusyReason] = useState('');

  const priorityWeight = { high: 0, medium: 1, low: 2 };
  // Finished quests stay here, in place, until their reward is claimed.
  const activeQuests = state.quests.filter((q) => !q.claimed);
  const sortedActive = [...activeQuests].sort(
    (a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]
  );
  const nextQuest = sortedActive.find((q) => q.status !== 'completed');

  // A claimed quest leaves the active set, so it no longer counts in total
  // or in completed tasks.
  const totalTasks = state.quests
    .filter((q) => !q.claimed)
    .reduce((n, q) => n + (q.subtasks.length > 0 ? q.subtasks.length : 1), 0);
  const doneTasks = state.quests
    .filter((q) => !q.claimed)
    .reduce(
      (n, q) =>
        q.subtasks.length > 0
          ? n + q.subtasks.filter((s) => s.completed).length
          : n + (q.status === 'completed' ? 1 : 0),
      0
    );
  const taskPct =
    totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : doneTasks > 0 ? 100 : 0;
  const circleR = 52;
  const circleC = 2 * Math.PI * circleR;

  const satisfiedToday = state.player.lastSatisfiedDate === todayKey();
  const streak = state.player.satisfiedStreak;
  const busyToday = state.busyDays.includes(todayIso());
  const busyReasonToday = state.busyReasons?.[todayIso()] ?? '';
  // Today's slot stays put after the mark; it does not jump to the next day.
  const todaySlot = satisfiedToday
    ? streak === 0
      ? CHEAT_STREAK_GOAL - 1
      : Math.min(CHEAT_STREAK_GOAL - 1, streak - 1)
    : Math.min(streak, CHEAT_STREAK_GOAL - 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Focus, cheat day and task completion on one line */}
      <div className="hub-top-row">
        <div className="card card-violet circuit-bg focus-launch hub-focus-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="pill pill-violet" style={{ alignSelf: 'flex-start' }}>
              <Zap size={11} aria-hidden="true" />
              ONE-TAP ARENA
            </span>
            <h2 style={{ fontSize: '1.18rem' }}>Protect Your Focus. Stack Proof.</h2>
            <p className="muted" style={{ fontSize: '0.8rem' }}>
              Every finished quest and deep-work block fuels your life stats and unlocks Vault
              rewards.
            </p>
          </div>
          <div className="focus-launch-next">
            {nextQuest ? (
              <span className="mono">
                NEXT TARGET · <span style={{ color: 'var(--secondary)' }}>{nextQuest.title}</span>
              </span>
            ) : (
              <span className="mono">NO ACTIVE QUEST · FREE FOCUS IS OPEN</span>
            )}
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => onStartFocus(nextQuest?.id, false)}
          >
            <Timer size={15} aria-hidden="true" />
            START FOCUS SESSION
          </button>
        </div>

        {/* Cheat day tracker (replaces the old smart suggestion) */}
        <section className="card cheat-card" aria-label="Cheat day tracker">
          <div className="cheat-head">
            <span className="pill pill-gold">
              <Flame size={12} aria-hidden="true" />
              CHEAT DAY
            </span>
            <span className="mono cheat-count">
              {state.player.cheatDaysAvailable} ready to rest
            </span>
          </div>

          <p className="cheat-lead">
            Mark every day you are satisfied with your work. A streak of{' '}
            <strong className="mono">{CHEAT_STREAK_GOAL} days</strong> earns one cheat day: a full
            rest day with zero guilt.
          </p>

          <div className="cheat-days" role="list" aria-label="Satisfied day streak">
            {Array.from({ length: CHEAT_STREAK_GOAL }).map((_, i) => {
              const filled = i < streak;
              const isToday = i === todaySlot;
              return (
                <div
                  key={i}
                  role="listitem"
                  className={`cheat-day ${filled ? 'is-filled' : ''} ${isToday ? 'is-today' : ''}`}
                >
                  <span className="mono">{i + 1}</span>
                  <small>{isToday ? 'TODAY' : filled ? 'DONE' : 'LOCKED'}</small>
                </div>
              );
            })}
          </div>

          <div className="cheat-meter">
            <div className="cheat-meter-track">
              <div
                className="cheat-meter-fill"
                style={{ inlineSize: `${Math.round((streak / CHEAT_STREAK_GOAL) * 100)}%` }}
              />
            </div>
            <span className="mono">
              {streak}/{CHEAT_STREAK_GOAL}
            </span>
          </div>

          <div className="cheat-action-slot">
            {busyToday ? (
              <div className="cheat-done">
                <span
                  className="pill pill-gold"
                  title={busyReasonToday ? `Reason: ${busyReasonToday}` : undefined}
                >
                  <CalendarCheck size={12} aria-hidden="true" />
                  TODAY IS A BUSY DAY · VALID, NO XP
                </span>
                <button type="button" className="tile-action" onClick={() => onUnmarkBusyDay()}>
                  Remove busy day
                </button>
              </div>
            ) : satisfiedToday ? (
              <div className="cheat-done">
                <span className="pill pill-gold">
                  <CalendarCheck size={12} aria-hidden="true" />
                  TODAY MARKED SATISFIED
                </span>
                <button type="button" className="tile-action" onClick={() => onUnmarkSatisfiedDay()}>
                  Remove today’s day
                </button>
              </div>
            ) : busyFormOpen ? (
              <form
                className="cheat-busy-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busyReason.trim()) return;
                  onMarkBusyDay(busyReason.trim());
                  setBusyReason('');
                  setBusyFormOpen(false);
                }}
              >
                <input
                  type="text"
                  required
                  placeholder="Why is today busy?"
                  aria-label="Busy day reason"
                  value={busyReason}
                  onChange={(e) => setBusyReason(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setBusyFormOpen(false);
                      setBusyReason('');
                    }
                  }}
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn-claim cheat-busy-tick"
                  aria-label="Mark busy day"
                  title="Mark busy day"
                  disabled={!busyReason.trim()}
                >
                  <Check size={16} aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="cheat-choice-row">
                <button type="button" className="btn-secondary" onClick={() => onMarkSatisfiedDay()}>
                  <Sparkles size={15} aria-hidden="true" />
                  Satisfied with today
                </button>
                <button type="button" className="btn-claim" onClick={() => setBusyFormOpen(true)}>
                  Busy day
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Task completion circle: done tasks over all tasks */}
        <section className="task-circle-card task-card-plain" aria-label="Task completion">
          <div
            className="task-circle"
            role="img"
            aria-label={`${doneTasks} of ${totalTasks} tasks complete, ${taskPct}%`}
          >
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <defs>
                <linearGradient id="task-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style={{ stopColor: 'var(--primary-glow)' }} />
                  <stop offset="100%" style={{ stopColor: 'var(--secondary)' }} />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r={circleR}
                fill="none"
                stroke="var(--border)"
                strokeWidth="10"
              />
              {/* Wide soft glow behind the arc */}
              <circle
                cx="60"
                cy="60"
                r={circleR}
                fill="none"
                stroke="var(--primary-glow)"
                strokeOpacity="0.5"
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={`${(taskPct / 100) * circleC} ${circleC}`}
                transform="rotate(-90 60 60)"
                style={{ filter: 'blur(4px)' }}
              />
              {/* Progress bar */}
              <circle
                cx="60"
                cy="60"
                r={circleR}
                fill="none"
                stroke="url(#task-ring-grad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(taskPct / 100) * circleC} ${circleC}`}
                transform="rotate(-90 60 60)"
                style={{ filter: 'drop-shadow(0 0 6px var(--primary-glow))' }}
              />
              {/* Glow inside the bar */}
              <circle
                cx="60"
                cy="60"
                r={circleR}
                fill="none"
                stroke="var(--secondary)"
                strokeOpacity="0.85"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${(taskPct / 100) * circleC} ${circleC}`}
                transform="rotate(-90 60 60)"
                style={{ filter: 'blur(1px) drop-shadow(0 0 5px var(--secondary))' }}
              />
            </svg>
            <div className="task-circle-center">
              <strong className="mono">
                {doneTasks}/{totalTasks}
              </strong>
              <span className="mono task-circle-pct">{taskPct}%</span>
              <small>TASKS DONE</small>
            </div>
          </div>
        </section>
      </div>

      <div className="grid-2 hub-main-grid">
        <div className="hub-active-col">
          <section className="card" aria-label="Active quests">
            <div className="section-head">
              <h2 className="section-title">
                <Compass size={18} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
                Active Quests ({sortedActive.length})
              </h2>
              <button type="button" className="btn-ghost" onClick={() => onNavigate('quests')}>
                Open quest board
              </button>
            </div>

            <p className="hub-note mono">READ-ONLY FEED · ADD QUESTS IN THE QUEST BOARD</p>

            <div className="quest-scroll-area">
              {sortedActive.map((q) => (
                <QuestCard
                  key={q.id}
                  quest={q}
                  categoryLabel={state.categories[q.category]?.label}
                  categoryColor={state.categories[q.category]?.color}
                  projectTitle={state.projects.find((p) => p.id === q.projectId)?.title}
                  onComplete={onCompleteQuest}
                  onReopen={onReopenQuest}
                  onClaim={onClaimQuestReward}
                  onToggleSubtask={onToggleSubtask}
                  onStartTiny={(id) => onStartFocus(id, true)}
                  compact
                />
              ))}
              {sortedActive.length === 0 && (
                <p className="muted" style={{ paddingBlock: '16px', textAlign: 'center' }}>
                  No active quests. The board is clear — rest, or plan the next strike.
                </p>
              )}
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <section className="card hub-radar-card" aria-label="Life stats radar">
            <div className="section-head">
              <h2 className="section-title">Life Category Radar</h2>
              <button type="button" className="btn-ghost" onClick={() => onNavigate('stats')}>
                Full Stats
              </button>
            </div>
            <StatRadar categories={state.categories} />
          </section>
        </div>
      </div>
    </div>
  );
}

