import { useState } from 'react';
import { Award, BarChart3, Calendar, Flame, Target, TrendingUp } from 'lucide-react';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { Heatmap } from '../components/Heatmap';
import { Sparkline } from '../components/Sparkline';
import { StatRadar } from '../components/StatRadar';
import { AppState } from '../types';
import { decayState, todayIso } from '../utils/decay';

interface StatsScreenProps {
  state: AppState;
  onUpdateNextMonthGoal: (goal: string) => void;
}

export function StatsScreen({ state, onUpdateNextMonthGoal }: StatsScreenProps) {
  const [tab, setTab] = useState<'overview' | 'compare'>('overview');
  const [monthAId, setMonthAId] = useState('2026-11');
  const [monthBId, setMonthBId] = useState('2026-10');
  const [goalDraft, setGoalDraft] = useState(state.player.nextMonthGoal);
  const [goalSaved, setGoalSaved] = useState(false);

  const totalTasksWeek = state.weeklyProgress.reduce((acc, d) => acc + d.tasks, 0);
  const totalFocusMinWeek = state.weeklyProgress.reduce((acc, d) => acc + d.focusMin, 0);
  const focusHoursStr = `${Math.floor(totalFocusMinWeek / 60)}h ${totalFocusMinWeek % 60}m`;
  const completedCount = state.quests.filter((q) => q.status === 'completed').length;

  const monthA = state.months.find((m) => m.id === monthAId) ?? state.months[state.months.length - 1];
  const monthB = state.months.find((m) => m.id === monthBId) ?? state.months[state.months.length - 2];

  const bestMonth = [...state.months].sort((a, b) => b.xpEarned - a.xpEarned)[0];
  const overallDeltaPct =
    monthB.xpEarned > 0
      ? Math.round(((monthA.xpEarned - monthB.xpEarned) / monthB.xpEarned) * 100)
      : 0;

  const formatPct = (a: number, b: number, unit = '') => {
    if (unit) {
      const diff = a - b;
      return `${diff >= 0 ? '+' : ''}${diff}${unit}`;
    }
    if (b === 0) return '+0%';
    const pct = Math.round(((a - b) / b) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  };

  const maxBarFocus = Math.max(...state.weeklyProgress.map((w) => w.focusMin), 60);
  const maxTrendXp = Math.max(...state.months.map((m) => m.xpEarned), 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Sub-tabs: Overview / Monthly Compare */}
      <div className="card" style={{ paddingBlockEnd: 'var(--space-3)' }}>
        <div className="section-head" style={{ marginBlockEnd: '10px' }}>
          <h2 className="section-title">
            <BarChart3 size={20} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
            Stats & Progress
          </h2>
          <span className="pill pill-cyan">Always compare to your past self</span>
        </div>
        <div className="tablist" role="tablist" aria-label="Stats views">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'overview'}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'compare'}
            onClick={() => setTab('compare')}
          >
            Monthly Compare
          </button>
        </div>
      </div>

      {tab === 'overview' ? (
        <>
          {/* HUD metric tiles (gradient cards from the reference sheet) */}
          <div className="grid-4">
            <div className="metric-tile metric-blue">
              <small>Weekly Tasks</small>
              <span className="metric-value">{totalTasksWeek + completedCount}</span>
              <div className="metric-spark">
                <Sparkline path="M1 16 L9 9 L15 13 L23 5 L31 11 L39 7 L47 12 L55 4 L63 8" />
              </div>
              <span className="metric-delta">+12% vs. last week</span>
            </div>
            <div className="metric-tile metric-teal">
              <small>Weekly Focus</small>
              <span className="metric-value">{focusHoursStr}</span>
              <div className="metric-spark">
                <Sparkline path="M1 15 L9 14 L17 8 L25 12 L33 6 L41 10 L49 5 L57 9 L63 6" />
              </div>
              <span className="metric-delta">+3% vs. last week</span>
            </div>
            <div className="metric-tile metric-violet">
              <small>Streak</small>
              <span className="metric-value">{state.player.streak}d</span>
              <div className="metric-spark">
                <Sparkline path="M1 17 L8 13 L14 16 L21 7 L28 11 L35 4 L42 12 L49 8 L56 13 L63 5" />
              </div>
              <span className="metric-delta">+1% vs. last week</span>
            </div>
            <div className="metric-tile metric-amber">
              <small>Overall XP</small>
              <span className="metric-value">{state.player.overallGoal.currentXp.toLocaleString()}</span>
              <div className="metric-spark">
                <Sparkline path="M1 18 L9 15 L16 9 L24 13 L31 6 L39 10 L46 5 L54 11 L63 7" />
              </div>
              <span className="metric-delta">+20% vs. last week</span>
            </div>
          </div>

          {/* Individual Category Trackers + Connected Radar */}
          <div className="grid-2">
            <section className="card" aria-label="Individual category trackers">
              <div className="section-head">
                <h3 className="section-title">
                  <Target size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />
                  Category Trackers
                </h3>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  5 connected domains
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {Object.values(state.categories).map((cat) => {
                  const pct = Math.min(100, Math.round((cat.xp / cat.nextXp) * 100));
                  return (
                    <div
                      key={cat.key}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--surface-raised)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700 }}>{cat.label}</span>
                        <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--secondary)' }}>
                          Lv {cat.level} · {cat.xp}/{cat.nextXp} XP · Month {cat.monthly.xp}/
                          {cat.monthly.targetXp} XP
                        </span>
                      </div>
                      <div className="xp-track">
                        <div
                          className="xp-fill xp-fill-cyan"
                          style={{ inlineSize: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card" aria-label="Connected category graph">
              <div className="section-head">
                <h3 className="section-title">Connected Category Radar</h3>
              </div>
              <StatRadar categories={state.categories} />
            </section>
          </div>

          {/* Heatmap + Weekly Chart */}
          <div className="grid-equal-2">
            <section className="card" aria-label="Activity heatmap">
              <div className="section-head">
                <h3 className="section-title">
                  <Calendar size={17} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
                  Activity Heatmap
                </h3>
              </div>
              <Heatmap
                days={state.heatmapDays}
                inactiveDays={decayState(state.player, todayIso(), state.busyDays).inactiveDays}
                busyDays={state.busyDays}
              />
            </section>

            <section className="card" aria-label="Weekly progress chart">
              <div className="section-head">
                <h3 className="section-title">Weekly: Tasks & Focus</h3>
                <span className="pill pill-cyan">+18% vs last week</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: '10px',
                  alignItems: 'end',
                  blockSize: '132px',
                  paddingBlockStart: '10px',
                }}
              >
                {state.weeklyProgress.map((item, idx) => {
                  const hPct = Math.max(14, Math.round((item.focusMin / maxBarFocus) * 100));
                  return (
                    <div
                      key={`${item.day}-${idx}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '5px',
                        blockSize: '100%',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <span className="mono muted" style={{ fontSize: '0.68rem' }}>
                        {item.tasks}q
                      </span>
                      <div className="hud-vbar-wrap" title={`${item.tasks} tasks, ${item.focusMin}m focus`}>
                        <div className="hud-vbar-fill" style={{ blockSize: `${hPct}%` }} />
                      </div>
                      <span className="mono muted" style={{ fontSize: '0.7rem' }}>
                        {item.day}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Personal Records + Proof Wall */}
          <div className="grid-equal-2">
            <section className="card" aria-label="Personal records">
              <div className="section-head">
                <h3 className="section-title">
                  <Award size={18} style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  Personal Records
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="stat-pill" style={{ justifyContent: 'space-between' }}>
                  <span>Best single day</span>
                  <span className="mono" style={{ color: 'var(--secondary)', fontWeight: 700 }}>
                    {state.records.bestDayQuests} quests
                  </span>
                </div>
                <div className="stat-pill" style={{ justifyContent: 'space-between' }}>
                  <span>Longest streak</span>
                  <span className="mono" style={{ color: 'var(--primary-glow)', fontWeight: 700 }}>
                    {state.records.longestStreak} days
                  </span>
                </div>
                <div className="stat-pill" style={{ justifyContent: 'space-between' }}>
                  <span>Longest deep focus</span>
                  <span className="mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                    {Math.floor(state.records.longestFocusMin / 60)}h {state.records.longestFocusMin % 60}m
                  </span>
                </div>
              </div>
            </section>

            <section className="card" aria-label="Proof wall">
              <div className="section-head">
                <h3 className="section-title">Proof Wall (Timeline)</h3>
              </div>
              <ActivityTimeline activities={state.activities} limit={5} />
            </section>
          </div>
        </>
      ) : (
        /* 4b. MONTHLY COMPARISON */
        <>
          <section className="card card-cyan" aria-label="Monthly comparison selector">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '10px',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <select
                  aria-label="Primary month"
                  value={monthA.id}
                  onChange={(e) => setMonthAId(e.target.value)}
                >
                  {state.months.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <span className="mono muted">VS</span>
                <select
                  aria-label="Comparison month"
                  value={monthB.id}
                  onChange={(e) => setMonthBId(e.target.value)}
                >
                  {state.months.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => setMonthBId(bestMonth.id)}
              >
                Quick: vs Best Month ({bestMonth.label.split(' ')[0]})
              </button>
            </div>

            <div
              className="card-raised"
              style={{
                marginBlockStart: '14px',
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--secondary-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <TrendingUp size={20} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
                <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', letterSpacing: '0.04em' }}>
                  {monthA.label.toUpperCase()} vs {monthB.label.toUpperCase()}:{' '}
                  <span style={{ color: overallDeltaPct >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                    {overallDeltaPct >= 0 ? '+' : ''}
                    {overallDeltaPct}% overall productivity
                  </span>
                </strong>
              </div>
            </div>
          </section>

          {/* Responsive Comparison Table */}
          <section className="card" aria-label="Monthly comparison metrics">
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="compare-table-caption"
              className="table-wrapper"
            >
              <table
                className="compare-table"
                style={
                  {
                    '--col-2': `"${monthA.label.split(' ')[0]}"`,
                    '--col-3': `"${monthB.label.split(' ')[0]}"`,
                    '--col-4': '"Change"',
                  } as React.CSSProperties
                }
              >
                <caption
                  id="compare-table-caption"
                  style={{
                    textAlign: 'start',
                    padding: '12px 16px',
                    fontFamily: 'var(--font-display)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                  }}
                >
                  Side-by-Side Metric Breakdown
                </caption>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>{monthA.label.split(' ')[0]}</th>
                    <th>{monthB.label.split(' ')[0]}</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Quests completed</th>
                    <td className="mono">{monthA.questsCompleted}</td>
                    <td className="mono muted">{monthB.questsCompleted}</td>
                    <td className="mono" style={{ color: monthA.questsCompleted >= monthB.questsCompleted ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.questsCompleted, monthB.questsCompleted)}
                    </td>
                  </tr>
                  <tr>
                    <th>Focus hours</th>
                    <td className="mono">{monthA.focusHours}h</td>
                    <td className="mono muted">{monthB.focusHours}h</td>
                    <td className="mono" style={{ color: monthA.focusHours >= monthB.focusHours ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.focusHours, monthB.focusHours)}
                    </td>
                  </tr>
                  <tr>
                    <th>XP earned</th>
                    <td className="mono">{monthA.xpEarned.toLocaleString()}</td>
                    <td className="mono muted">{monthB.xpEarned.toLocaleString()}</td>
                    <td className="mono" style={{ color: monthA.xpEarned >= monthB.xpEarned ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.xpEarned, monthB.xpEarned)}
                    </td>
                  </tr>
                  <tr>
                    <th>Active days</th>
                    <td className="mono">{monthA.activeDays}</td>
                    <td className="mono muted">{monthB.activeDays}</td>
                    <td className="mono" style={{ color: monthA.activeDays >= monthB.activeDays ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.activeDays, monthB.activeDays, ' days')}
                    </td>
                  </tr>
                  <tr>
                    <th>Gym sessions</th>
                    <td className="mono">{monthA.gymSessions}</td>
                    <td className="mono muted">{monthB.gymSessions}</td>
                    <td className="mono" style={{ color: monthA.gymSessions >= monthB.gymSessions ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.gymSessions, monthB.gymSessions, '')}
                    </td>
                  </tr>
                  <tr>
                    <th>Longest focus</th>
                    <td className="mono">
                      {Math.floor(monthA.longestFocusMin / 60)}h {monthA.longestFocusMin % 60}m
                    </td>
                    <td className="mono muted">
                      {Math.floor(monthB.longestFocusMin / 60)}h {monthB.longestFocusMin % 60}m
                    </td>
                    <td className="mono" style={{ color: monthA.longestFocusMin >= monthB.longestFocusMin ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPct(monthA.longestFocusMin, monthB.longestFocusMin, ' min')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Week by week + 6-month trend */}
          <div className="grid-equal-2">
            <section className="card" aria-label="Week by week quests">
              <div className="section-head">
                <h3 className="section-title">Week by Week (Quests)</h3>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  Cyan = {monthA.label.split(' ')[0]} · Muted = {monthB.label.split(' ')[0]}
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '14px',
                  alignItems: 'end',
                  blockSize: '160px',
                }}
              >
                {['W1', 'W2', 'W3', 'W4'].map((wLabel, idx) => {
                  const valA = monthA.weeklyQuests[idx];
                  const valB = monthB.weeklyQuests[idx];
                  const maxW = Math.max(...monthA.weeklyQuests, ...monthB.weeklyQuests, 10);
                  return (
                    <div
                      key={wLabel}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        blockSize: '100%',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '5px', alignItems: 'flex-end', blockSize: '104px' }}>
                        <div
                          className="hud-vbar-pair hud-vbar-pair-primary"
                          style={{ blockSize: `${Math.round((valA / maxW) * 100)}%` }}
                          title={`${monthA.label}: ${valA} quests`}
                        />
                        <div
                          className="hud-vbar-pair hud-vbar-pair-muted"
                          style={{ blockSize: `${Math.round((valB / maxW) * 100)}%` }}
                          title={`${monthB.label}: ${valB} quests`}
                        />
                      </div>
                      <span className="mono muted" style={{ fontSize: '0.78rem' }}>
                        {wLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card" aria-label="6-month XP trend">
              <div className="section-head">
                <h3 className="section-title">6-Month Trend (XP)</h3>
              </div>
              <svg viewBox="0 0 320 130" style={{ inlineSize: '100%', blockSize: 'auto' }} role="img" aria-label="6 month XP progression line chart">
                {(() => {
                  const pts = state.months.map((m, i) => {
                    const x = 24 + (i * 272) / Math.max(1, state.months.length - 1);
                    const y = 104 - (m.xpEarned / maxTrendXp) * 80;
                    return { x, y, m };
                  });
                  const line = pts.map((p) => `${p.x},${p.y}`).join(' ');
                  return (
                    <>
                      <polyline
                        fill="none"
                        stroke="var(--primary-glow)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={line}
                        style={{ filter: 'drop-shadow(0 0 8px var(--primary-shadow))' }}
                      />
                      {pts.map((p) => (
                        <g key={p.m.id}>
                          <circle cx={p.x} cy={p.y} r="4.5" fill="var(--secondary)" stroke="var(--bg)" strokeWidth="2" />
                          <text
                            x={p.x}
                            y="122"
                            textAnchor="middle"
                            fill="var(--text-muted)"
                            fontSize="9"
                            fontFamily="var(--font-mono)"
                          >
                            {p.m.label.slice(0, 3)}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </section>
          </div>

          {/* Insight & Next Month Goal */}
          <section className="card card-violet" aria-label="Monthly insight and goal">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span className="pill pill-violet" style={{ alignSelf: 'flex-start' }}>
                <Flame size={12} aria-hidden="true" />
                INSIGHT
              </span>
              <p style={{ fontWeight: 600 }}>
                Focus {formatPct(monthA.focusHours, monthB.focusHours)}, gym{' '}
                {formatPct(monthA.gymSessions, monthB.gymSessions, '')} sessions. Best week in{' '}
                {monthA.label.split(' ')[0]}: W
                {monthA.weeklyQuests.indexOf(Math.max(...monthA.weeklyQuests)) + 1}.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateNextMonthGoal(goalDraft);
                  setGoalSaved(true);
                  setTimeout(() => setGoalSaved(false), 1800);
                }}
                style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
              >
                <input
                  type="text"
                  aria-label="Next month goal"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  style={{ flex: '1 1 240px' }}
                />
                <button type="submit" className="btn-primary">
                  {goalSaved ? 'Goal Saved!' : 'Set Dec Goal'}
                </button>
              </form>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
