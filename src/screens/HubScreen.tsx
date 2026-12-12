import { useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Compass,
  Flame,
  Info,
  Sparkles,
  Timer,
  Target,
  Zap,
} from 'lucide-react';
import { ActivityTimeline } from '../components/ActivityTimeline';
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
  onMarkSatisfiedDay: (note: string) => void;
  onUnmarkSatisfiedDay: () => void;
  onMarkBusyDay: () => void;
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
  const [boostNote, setBoostNote] = useState('');

  const priorityWeight = { high: 0, medium: 1, low: 2 };
  // Finished quests stay here, in place, until their reward is claimed.
  const activeQuests = state.quests.filter((q) => !q.claimed);
  const sortedActive = [...activeQuests].sort(
    (a, b) => priorityWeight[a.priority] - priorityWeight[b.priority]
  );
  const nextQuest = sortedActive.find((q) => q.status !== 'completed');

  const goalPct = Math.min(
    100,
    Math.round((state.player.overallGoal.currentXp / state.player.overallGoal.targetXp) * 100)
  );

  const satisfiedToday = state.player.lastSatisfiedDate === todayKey();
  const streak = state.player.satisfiedStreak;
  const busyToday = state.busyDays.includes(todayIso());

  const handleBoost = (e: React.FormEvent) => {
    e.preventDefault();
    onMarkSatisfiedDay(boostNote);
    setBoostNote('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Launch row: focus CTA + cheat day tracker */}
      <div className="grid-2">
        <div className="card card-violet circuit-bg focus-launch">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="pill pill-violet" style={{ alignSelf: 'flex-start' }}>
              <Zap size={11} aria-hidden="true" />
              ONE-TAP ARENA
            </span>
            <h2 style={{ fontSize: '1.28rem' }}>Protect Your Focus. Stack Proof.</h2>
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
              onClick={() => onStartFocus(nextQuest?.id, false)}
            >
              <Timer size={15} aria-hidden="true" />
              START FOCUS SESSION
            </button>
            <button type="button" className="btn-ghost" onClick={() => onNavigate('quests')}>
              Quest board
            </button>
          </div>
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
              const next = i === streak;
              return (
                <div
                  key={i}
                  role="listitem"
                  className={`cheat-day ${filled ? 'is-filled' : ''} ${next ? 'is-next' : ''}`}
                >
                  <span className="mono">{i + 1}</span>
                  <small>{filled ? 'DONE' : next ? 'TODAY' : 'LOCKED'}</small>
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

          {busyToday ? (
            <div className="cheat-done">
              <span className="pill pill-gold">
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
          ) : (
            <form onSubmit={handleBoost} className="cheat-form">
              <div className="cheat-form-row">
                <input
                  type="text"
                  placeholder="One-line win (optional)"
                  aria-label="Reflection note"
                  value={boostNote}
                  onChange={(e) => setBoostNote(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-secondary">
                <Sparkles size={15} aria-hidden="true" />
                Satisfied with today · +15 XP
              </button>
            </form>
          )}

          {!busyToday && (
            <div className="cheat-busy">
              <div className="cheat-busy-head">
                <span className="mono">BUSY DAY</span>
                <span className="muted">valid day · no XP · no level down</span>
              </div>
              <button
                type="button"
                className="btn-claim"
                onClick={onMarkBusyDay}
                disabled={satisfiedToday}
              >
                {satisfiedToday
                  ? 'TODAY IS SATISFIED · BUSY IS BLOCKED'
                  : 'Mark today busy · no XP, day stays valid'}
              </button>
              <p className="cheat-busy-hint mono">
                ONE MARK PER DAY · REMOVE IT ANY TIME BEFORE MIDNIGHT
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Overall goal tracker with an explainer */}
      <section className="card" aria-label="Overall goal tracker">
        <div className="section-head" style={{ marginBlockEnd: '10px' }}>
          <h2 className="section-title">
            <Target size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
            Overall Goal Tracker
          </h2>
          <span className="pill pill-violet mono">
            {state.player.overallGoal.currentMilestones}/{state.player.overallGoal.targetMilestones}{' '}
            Milestones · {goalPct}%
          </span>
        </div>

        <p className="goal-title">{state.player.overallGoal.title}</p>
        <div
          className="xp-track"
          role="progressbar"
          aria-valuenow={state.player.overallGoal.currentXp}
          aria-valuemin={0}
          aria-valuemax={state.player.overallGoal.targetXp}
        >
          <div className="xp-fill xp-fill-cyan" style={{ inlineSize: `${goalPct}%` }} />
        </div>
        <div className="goal-foot mono muted">
          <span>All five life categories added together</span>
          <span>
            {state.player.overallGoal.currentXp.toLocaleString()} / {state.player.overallGoal.targetXp.toLocaleString()} XP
          </span>
        </div>

        <details className="goal-explainer">
          <summary>
            <Info size={13} aria-hidden="true" />
            What is the overall goal tracker?
          </summary>
          <p>
            It is the single long-range goal you are working toward, for example “ship my portfolio”
            or “reach top 1% discipline”. It does not track one quest.
          </p>
          <p>
            <strong>XP bar:</strong> every XP you earn from quests, focus sessions and check-ins adds
            to it. It is the sum of all five life categories, so small tasks in any category move the
            same bar.
          </p>
          <p>
            <strong>Milestones:</strong> the count of big steps that prove progress. Only Epic (E)
            quests add a milestone. Use it as a proof wall, not as a score.
          </p>
          <p>
            <strong>Your job:</strong> keep the bar moving every week. The target XP is the sum of all
            quest reward XP and updates on its own.
          </p>
        </details>
      </section>

      <div className="grid-2">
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
                categoryLabel={state.categories[q.category].label}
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <section className="card" aria-label="Life stats radar">
            <div className="section-head">
              <h2 className="section-title">Life Category Radar</h2>
              <button type="button" className="btn-ghost" onClick={() => onNavigate('stats')}>
                Full Stats
              </button>
            </div>
            <StatRadar categories={state.categories} />
          </section>

          <section className="card" aria-label="Recent activity">
            <div className="section-head">
              <h2 className="section-title">Recent Activity</h2>
              <button type="button" className="btn-ghost" onClick={() => onNavigate('log')}>
                <BookOpen size={15} aria-hidden="true" />
                XP Log
              </button>
            </div>
            <ActivityTimeline activities={state.activities} limit={4} />
          </section>
        </div>
      </div>
    </div>
  );
}

