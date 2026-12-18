import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  Award,
  BarChart3,
  Calendar,
  Pencil,
  PieChart,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Heatmap } from '../components/Heatmap';
import { Sparkline } from '../components/Sparkline';
import { StatRadar } from '../components/StatRadar';
import { XpBar } from '../components/XpBar';
import { AppState } from '../types';
import { todayIso } from '../utils/decay';
import { getCategoryMeta, monthKey } from '../utils/quest';

interface StatsScreenProps {
  state: AppState;
  onEditCategoryTargets: () => void;
}

type StatsTab = 'overview' | 'categories' | 'compare';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const formatMinutes = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`;

const formatPct = (a: number, b: number, unit = '') => {
  if (unit) {
    const diff = a - b;
    return `${diff >= 0 ? '+' : ''}${diff}${unit}`;
  }
  if (b === 0) return '+0%';
  const pct = Math.round(((a - b) / b) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}%`;
};

/** A card with a title row and an optional note on the right. */
function Panel({
  title,
  icon,
  note,
  action,
  className = 'card',
  ariaLabel,
  children,
}: {
  title: string;
  icon?: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className={className} aria-label={ariaLabel ?? title}>
      <div className="section-head">
        <h3 className="section-title">
          {icon}
          {title}
        </h3>
        {action ?? (note ? <span className="muted" style={{ fontSize: '0.78rem' }}>{note}</span> : null)}
      </div>
      {children}
    </section>
  );
}

function MetricTile({
  tone,
  label,
  value,
  delta,
  spark,
  small,
}: {
  tone: 'blue' | 'teal' | 'violet' | 'amber';
  label: string;
  value: ReactNode;
  delta: ReactNode;
  spark?: string;
  small?: boolean;
}) {
  return (
    <div className={`metric-tile metric-${tone}`}>
      <small>{label}</small>
      <span className="metric-value" style={small ? { fontSize: '1rem' } : undefined}>
        {value}
      </span>
      {spark && (
        <div className="metric-spark">
          <Sparkline path={spark} />
        </div>
      )}
      <span className="metric-delta">{delta}</span>
    </div>
  );
}

function RecordTile({ label, value, unit }: { label: string; value: ReactNode; unit: string }) {
  return (
    <div className="record-tile">
      <small>{label}</small>
      <span className="record-value">{value}</span>
      <span className="record-label">{unit}</span>
    </div>
  );
}

const CHART_COLORS = ['var(--primary-glow)', 'var(--secondary)', 'var(--accent)'];

export function StatsScreen({ state, onEditCategoryTargets }: StatsScreenProps) {
  const [tab, setTab] = useState<StatsTab>('overview');
  const [monthAId, setMonthAId] = useState(() => state.months[state.months.length - 1]?.id ?? '');
  const [monthBId, setMonthBId] = useState(() => state.months[state.months.length - 2]?.id ?? '');

  /* ------------------------------ Overview ------------------------------ */

  // Current week (Monday to Sunday) from the XP log.
  const today = todayIso();
  const weekStart = new Date(`${today}T00:00:00Z`);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weekProgress = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const entries = state.xpLog.filter((e) => e.kind !== 'decay' && e.date.slice(0, 10) === key);
    return {
      day: DAY_NAMES[i],
      tasks: entries.filter((e) => e.kind === 'quest').length,
      focusMin: entries.reduce((sum, e) => sum + (e.kind === 'focus' ? e.minutes ?? 0 : 0), 0),
    };
  });
  const totalTasksWeek = weekProgress.reduce((acc, d) => acc + d.tasks, 0);
  const totalFocusMinWeek = weekProgress.reduce((acc, d) => acc + d.focusMin, 0);
  const focusHoursStr = `${Math.floor(totalFocusMinWeek / 60)}h ${totalFocusMinWeek % 60}m`;
  const avgFocusDay = Math.round(totalFocusMinWeek / 7);
  const bestDayIdx = weekProgress.reduce(
    (best, day, idx, all) => (day.focusMin > all[best].focusMin ? idx : best),
    0,
  );
  const bestDayLabel = totalFocusMinWeek > 0 ? (DAY_NAMES[bestDayIdx] ?? '—') : '—';
  const completedCount = state.quests.filter((q) => q.status === 'completed').length;
  const cheatDaysUsed =
    state.player.cheatDaysUsed?.monthId === monthKey() ? state.player.cheatDaysUsed.count : 0;

  // XP and activity per day of the current month, from the XP log.
  const monthPrefix = today.slice(0, 7);
  const daysInMonth = new Date(
    Number(today.slice(0, 4)),
    Number(today.slice(5, 7)),
    0,
  ).getDate();

  const xpByDay = Array.from({ length: daysInMonth }, () => 0);
  for (const entry of state.xpLog) {
    if (entry.kind === 'decay') continue;
    const date = entry.date.slice(0, 10);
    if (!date.startsWith(monthPrefix)) continue;
    const day = Number(date.slice(8, 10)) - 1;
    if (day >= 0 && day < daysInMonth) xpByDay[day] += Math.max(0, entry.xp);
  }

  const monthXpTotal = xpByDay.reduce((a, b) => a + b, 0);

  // XP in the month before this one, for the monthly XP tile comparison.
  const prevMonthDate = new Date(`${monthPrefix}-01T00:00:00Z`);
  prevMonthDate.setUTCMonth(prevMonthDate.getUTCMonth() - 1);
  const prevMonthPrefix = prevMonthDate.toISOString().slice(0, 7);
  const prevMonthXp = state.xpLog.reduce((sum, entry) => {
    if (entry.kind === 'decay') return sum;
    if (!entry.date.slice(0, 7).startsWith(prevMonthPrefix)) return sum;
    return sum + Math.max(0, entry.xp);
  }, 0);
  const monthXpDelta = formatPct(monthXpTotal, prevMonthXp);
  const monthXpDeltaLabel = prevMonthXp > 0 ? `${monthXpDelta} vs last month` : 'no XP last month';

  // Sparkline for the monthly XP tile: cumulative XP day by day this month.
  const monthCumulative = xpByDay.reduce<number[]>((acc, xp) => {
    acc.push((acc[acc.length - 1] ?? 0) + xp);
    return acc;
  }, []);
  const cumulativeMax = Math.max(...monthCumulative, 1);
  const monthXpSpark = monthCumulative
    .map((xp, i) => {
      const x = monthCumulative.length <= 1 ? 63 : (i / (monthCumulative.length - 1)) * 63;
      const y = 18 - (xp / cumulativeMax) * 15;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  // One bar per week of the month: days 1-7, 8-14, and so on.
  const weekXp = Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, week) =>
    xpByDay.slice(week * 7, week * 7 + 7).reduce((a, b) => a + b, 0),
  );
  const maxWeekXp = Math.max(...weekXp, 1);
  const bestWeekIdx = weekXp.length > 0 ? weekXp.indexOf(Math.max(...weekXp)) : -1;

  // XP points received per day, one series per month (up to three months).
  const dataMonthIds = new Set(
    state.xpLog
      .filter((entry) => entry.kind !== 'decay')
      .map((entry) => entry.date.slice(0, 7)),
  );
  const monthIds = [...new Set([...state.months.map((m) => m.id), ...dataMonthIds])].sort();
  const monthList = monthIds.slice(-3).map(
    (id) =>
      state.months.find((m) => m.id === id) ?? {
        id,
        label: new Date(Number(id.slice(0, 4)), Number(id.slice(5, 7)) - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' }),
        questsCompleted: 0,
        focusHours: 0,
        xpEarned: 0,
        activeDays: 0,
        gymSessions: 0,
        longestFocusMin: 0,
        weeklyQuests: [0, 0, 0, 0],
      },
  );
  const monthSeries = monthList.slice(0, 3).map((m) => {
    const len = new Date(Number(m.id.slice(0, 4)), Number(m.id.slice(5, 7)), 0).getDate();
    const arr: number[] = Array.from({ length: len }, () => 0);
    for (const entry of state.xpLog) {
      if (entry.kind === 'decay') continue;
      const date = entry.date.slice(0, 10);
      if (!date.startsWith(m.id)) continue;
      const day = Number(date.slice(8, 10)) - 1;
      if (day >= 0 && day < len) arr[day] += Math.max(0, entry.xp);
    }
    return { m, arr };
  });
  const monthChartMax = Math.max(1, ...monthSeries.flatMap((s) => s.arr));
  const monthChartMaxLen = Math.max(...monthSeries.map((s) => s.arr.length), 1);
  const chartW = 320;
  const chartH = 150;
  const chartPadX = 24;
  const chartPadTop = 14;
  const chartPadBottom = 24;
  const chartPlotW = chartW - chartPadX * 2;
  const chartPlotH = chartH - chartPadTop - chartPadBottom;
  const chartX = (i: number) =>
    monthChartMaxLen <= 1 ? chartPadX : chartPadX + (i / (monthChartMaxLen - 1)) * chartPlotW;
  const chartY = (xp: number) =>
    chartPadTop + chartPlotH - (xp / monthChartMax) * chartPlotH;

  /* ----------------------------- Categories ----------------------------- */

  const categoryList = Object.values(state.categories);
  const bestFocusMonth = Math.max(...state.months.map((m) => m.focusHours), 0);
  const monthCatXp = categoryList.reduce((acc, cat) => acc + cat.monthly.xp, 0);
  const monthCatTarget = categoryList.reduce((acc, cat) => acc + cat.monthly.targetXp, 0);
  const completionOf = (cat: { monthly: { xp: number; targetXp: number } }) =>
    cat.monthly.targetXp > 0 ? cat.monthly.xp / cat.monthly.targetXp : 0;
  // Average completion across all categories (each one capped at 100% for this card).
  const avgCategoryPct =
    categoryList.length > 0
      ? Math.round(
          (categoryList.reduce((acc, cat) => acc + Math.min(1, completionOf(cat)), 0) /
            categoryList.length) *
            100,
        )
      : 0;
  // Strongest category = highest percentage of its own target, not most raw XP.
  const topCategory = categoryList.reduce(
    (best, cat) => (completionOf(cat) > completionOf(best) ? cat : best),
    categoryList[0] ?? { key: '', label: '—', monthly: { monthId: '', xp: 0, targetXp: 0 } },
  );

  // Pie chart: each slice is one category target over the total of all targets.
  const targetTotal = monthCatTarget;
  const pieRadius = 42;
  const pieCircumference = 2 * Math.PI * pieRadius;
  let pieOffset = 0;
  const pieSlices = categoryList.map((cat) => {
    const share = targetTotal > 0 ? cat.monthly.targetXp / targetTotal : 0;
    const midAngle = (pieOffset + share / 2) * Math.PI * 2 - Math.PI / 2;
    // Every percentage sits outside the ring.
    const labelRadius = 66;
    const slice = {
      key: cat.key,
      label: cat.label,
      target: cat.monthly.targetXp,
      share,
      offset: pieOffset,
      // Same colour source as the quest tiles: the colour stored on the category.
      color: getCategoryMeta(cat.key, cat.color).tint,
      labelX: 60 + Math.cos(midAngle) * labelRadius,
      labelY: 60 + Math.sin(midAngle) * labelRadius,
    };
    pieOffset += share;
    return slice;
  });
  const pieGap = 4;

  /* ------------------------------- Compare ------------------------------ */

  const emptyMonth = {
    id: monthKey(),
    label: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    questsCompleted: 0,
    focusHours: 0,
    xpEarned: 0,
    activeDays: 0,
    gymSessions: 0,
    longestFocusMin: 0,
    cheatDaysUsed: 0,
    weeklyQuests: [0, 0, 0, 0] as [number, number, number, number],
  };
  const monthsForCompare = state.months.length > 0 ? state.months : [emptyMonth];
  const monthA = monthsForCompare.find((m) => m.id === monthAId) ?? monthsForCompare[monthsForCompare.length - 1];
  const monthB =
    monthsForCompare.find((m) => m.id === monthBId) ??
    monthsForCompare[Math.max(0, monthsForCompare.length - 2)];
  const bestMonth = [...monthsForCompare].sort((a, b) => b.xpEarned - a.xpEarned)[0];
  const overallDeltaPct =
    monthB.xpEarned > 0
      ? Math.round(((monthA.xpEarned - monthB.xpEarned) / monthB.xpEarned) * 100)
      : 0;
  const maxTrendXp = Math.max(...monthsForCompare.map((m) => m.xpEarned), 100);

  const compareRows = [
    {
      label: 'Quests completed',
      a: monthA.questsCompleted,
      b: monthB.questsCompleted,
      show: (v: number) => String(v),
      change: formatPct(monthA.questsCompleted, monthB.questsCompleted),
    },
    {
      label: 'Focus hours',
      a: monthA.focusHours,
      b: monthB.focusHours,
      show: (v: number) => `${v}h`,
      change: formatPct(monthA.focusHours, monthB.focusHours),
    },
    {
      label: 'XP earned',
      a: monthA.xpEarned,
      b: monthB.xpEarned,
      show: (v: number) => v.toLocaleString(),
      change: formatPct(monthA.xpEarned, monthB.xpEarned),
    },
    {
      label: 'Active days',
      a: monthA.activeDays,
      b: monthB.activeDays,
      show: (v: number) => String(v),
      change: formatPct(monthA.activeDays, monthB.activeDays, ' days'),
    },
    {
      label: 'Cheat days used',
      a: monthA.cheatDaysUsed,
      b: monthB.cheatDaysUsed,
      show: (v: number) => String(v),
      change: formatPct(monthA.cheatDaysUsed, monthB.cheatDaysUsed, ' days'),
    },
    {
      label: 'Fitness (S)',
      a: monthA.gymSessions,
      b: monthB.gymSessions,
      show: (v: number) => String(v),
      change: formatPct(monthA.gymSessions, monthB.gymSessions, ''),
    },
    {
      label: 'Longest focus',
      a: monthA.longestFocusMin,
      b: monthB.longestFocusMin,
      show: (v: number) => `${Math.floor(v / 60)}h ${v % 60}m`,
      change: formatPct(monthA.longestFocusMin, monthB.longestFocusMin, ' min'),
    },
  ];

  const trendPoints = monthsForCompare.map((m, i) => {
    const x = 24 + (i * 272) / Math.max(1, monthsForCompare.length - 1);
    const y = 104 - (m.xpEarned / maxTrendXp) * 80;
    return { x, y, m };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Sub-tabs: Overview / Categories / Monthly Compare */}
      <div className="card" style={{ paddingBlockEnd: 'var(--space-3)' }}>
        <div className="section-head" style={{ marginBlockEnd: '10px' }}>
          <h2 className="section-title">
            <BarChart3 size={20} style={{ color: 'var(--secondary)' }} aria-hidden="true" />
            Stats & Progress
          </h2>
          <span className="pill pill-cyan">Always compare to your past self</span>
        </div>
        <div className="tablist" role="tablist" aria-label="Stats views">
          {(
            [
              ['overview', 'Overview'],
              ['categories', 'Categories'],
              ['compare', 'Monthly Compare'],
            ] as [StatsTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid-4">
            <MetricTile
              tone="blue"
              label="Weekly Tasks"
              value={totalTasksWeek}
              spark="M1 16 L9 9 L15 13 L23 5 L31 11 L39 7 L47 12 L55 4 L63 8"
              delta={`+${completedCount} finished quests`}
            />
            <MetricTile
              tone="teal"
              label="Weekly Focus"
              value={focusHoursStr}
              spark="M1 15 L9 14 L17 8 L25 12 L33 6 L41 10 L49 5 L57 9 L63 6"
              delta={`about ${avgFocusDay}m per day`}
            />
            <MetricTile
              tone="violet"
              label="Cheat Days Used"
              value={cheatDaysUsed}
              spark="M1 17 L8 13 L14 16 L21 7 L28 11 L35 4 L42 12 L49 8 L56 13 L63 5"
              delta="this month"
            />
            <MetricTile
              tone="amber"
              label="Monthly XP"
              value={monthXpTotal.toLocaleString()}
              spark={monthXpSpark}
              delta={monthXpDeltaLabel}
            />
          </div>

          <Panel
            title="Personal Records"
            className="card card-gold"
            icon={<Award size={18} style={{ color: 'var(--accent)' }} aria-hidden="true" />}
            note={<span className="pill pill-gold">Your best so far</span>}
          >
            <div className="grid-4">
              <RecordTile label="Best single day" value={state.records.bestDayQuests} unit="quests" />
              <RecordTile label="Longest streak" value={state.records.longestStreak} unit="days" />
              <RecordTile
                label="Longest deep focus"
                value={`${Math.floor(state.records.longestFocusMin / 60)}h ${state.records.longestFocusMin % 60}m`}
                unit="single session"
              />
              <RecordTile
                label="Highest focus banked in a month"
                value={`${Math.floor(bestFocusMonth)}h`}
                unit="best month"
              />
            </div>
          </Panel>

          {/* Week progress and month progress, side by side */}
          <div className="grid-equal-2">
            <Panel
              title="Weekly Progress"
              icon={<TrendingUp size={17} style={{ color: 'var(--secondary)' }} aria-hidden="true" />}
              note={<span className="pill pill-cyan">Best day: {bestDayLabel}</span>}
            >
              <div className="week-summary">
                <div>
                  <small>Tasks</small>
                  <span className="mono">{totalTasksWeek}</span>
                </div>
                <div>
                  <small>Focus</small>
                  <span className="mono">{focusHoursStr}</span>
                </div>
                <div>
                  <small>Daily avg</small>
                  <span className="mono">{formatMinutes(avgFocusDay)}</span>
                </div>
              </div>

              <div className="week-bars" role="img" aria-label="XP for each week of this month">
                {weekXp.map((xp, idx) => (
                  <div className="week-bar-col" key={`week-${idx}`}>
                    <div className="week-bar-track">
                      <div
                        className={`week-bar ${idx === bestWeekIdx ? 'is-best' : ''}`}
                        style={{ blockSize: `${Math.max(4, Math.round((xp / maxWeekXp) * 100))}%` }}
                        title={`Week ${idx + 1}: ${xp} XP`}
                      >
                        {idx === bestWeekIdx && <span className="week-bar-tip">{xp} XP</span>}
                      </div>
                    </div>
                    <span className="week-bar-label">W{idx + 1}</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel
              title="Monthly Progress"
              icon={<TrendingUp size={17} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />}
              note={<span className="pill pill-violet">{monthXpTotal.toLocaleString()} XP this month</span>}
            >
              <div className="month-line-legend">
                {monthSeries.map(({ m, arr }, i) => (
                  <span key={`legend-${m.id}`} className="month-line-legend-item">
                    <span
                      className="month-line-swatch"
                      style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
                    />
                    <span style={{ color: CHART_COLORS[i % CHART_COLORS.length] }}>{m.label}</span>
                    <span className="mono muted">
                      {arr.reduce((a, b) => a + b, 0).toLocaleString()} XP
                    </span>
                  </span>
                ))}
              </div>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                style={{ inlineSize: '100%', blockSize: 'auto' }}
                role="img"
                aria-label="XP points received each day, one line per month"
              >
                {[0, 0.5, 1].map((f) => {
                  const y = chartY(monthChartMax * f);
                  return (
                    <g key={`ygrid-${f}`}>
                      <line
                        x1={chartPadX}
                        y1={y}
                        x2={chartPadX + chartPlotW}
                        y2={y}
                        stroke="var(--border)"
                        strokeWidth="1"
                      />
                      <text
                        x={chartPadX - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="9"
                        fontFamily="var(--font-mono)"
                      >
                        {Math.round(monthChartMax * f)}
                      </text>
                    </g>
                  );
                })}
                <line
                  x1={chartPadX}
                  y1={chartPadTop + chartPlotH}
                  x2={chartPadX + chartPlotW}
                  y2={chartPadTop + chartPlotH}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                <line
                  x1={chartPadX}
                  y1={chartPadTop}
                  x2={chartPadX}
                  y2={chartPadTop + chartPlotH}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                {[1, Math.ceil(monthChartMaxLen / 2), monthChartMaxLen].map((day) => (
                  <text
                    key={`day-${day}`}
                    x={chartX(day - 1)}
                    y={chartH - 8}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="9"
                    fontFamily="var(--font-mono)"
                  >
                    {day}
                  </text>
                ))}
                {monthSeries.map(({ m, arr }, i) => {
                  const color = CHART_COLORS[i % CHART_COLORS.length];
                  return (
                    <g key={m.id}>
                      <polyline
                        fill="none"
                        stroke={color}
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={arr.map((xp, d) => `${chartX(d).toFixed(1)},${chartY(xp).toFixed(1)}`).join(' ')}
                      />
                      {arr.map((xp, d) =>
                        d % 2 === 0 ? (
                          <circle
                            key={`pt-${m.id}-${d}`}
                            cx={chartX(d)}
                            cy={chartY(xp)}
                            r="2.2"
                            fill={color}
                            stroke="var(--bg)"
                            strokeWidth="1"
                          >
                            <title>{`${m.label} · day ${d + 1}: ${xp} XP`}</title>
                          </circle>
                        ) : null,
                      )}
                    </g>
                  );
                })}
              </svg>
            </Panel>
          </div>

          <Panel
            title="Activity Heatmap"
            icon={<Calendar size={17} style={{ color: 'var(--secondary)' }} aria-hidden="true" />}
            note="One cell per day · 24 weeks"
          >
            <Heatmap days={state.heatLog} />
          </Panel>
        </>
      )}

      {tab === 'categories' && (
        <>
          <div className="grid-4">
            <MetricTile
              tone="blue"
              label="Category XP this month"
              value={monthCatXp.toLocaleString()}
              delta={`of ${monthCatTarget.toLocaleString()} target`}
            />
            <MetricTile
              tone="teal"
              label="Average completion"
              value={`${avgCategoryPct}%`}
              delta={`across ${categoryList.length} categories`}
            />
            <MetricTile
              tone="violet"
              label="Strongest category"
              value={topCategory.label}
              delta={`${Math.round(completionOf(topCategory) * 100)}% of its target`}
              small
            />
            <MetricTile
              tone="amber"
              label="Categories on target"
              value={`${categoryList.filter((cat) => cat.monthly.xp >= cat.monthly.targetXp).length}/${categoryList.length}`}
              delta="this month"
            />
          </div>

          <div className="grid-2 cat-layout">
            <Panel
              title="Category Trackers"
              icon={<Target size={18} style={{ color: 'var(--primary-glow)' }} aria-hidden="true" />}
              action={
                <button type="button" className="btn-ghost" onClick={onEditCategoryTargets}>
                  <Pencil size={14} aria-hidden="true" />
                  Edit targets
                </button>
              }
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {categoryList.map((cat) => (
                  <div key={cat.key} className="category-tracker">
                    <XpBar
                      label={cat.label}
                      current={cat.monthly.xp}
                      target={cat.monthly.targetXp}
                      unit="XP"
                      tone="cyan"
                      ariaLabel={`${cat.label} monthly target`}
                    />
                  </div>
                ))}
              </div>
            </Panel>

            <div className="cat-visual-col">
              <section className="cat-radar-block" aria-label="Connected Category Radar">
                <StatRadar categories={state.categories} compact />
              </section>

              <Panel
                title="Category Target Split"
                className="card cat-visual-panel"
                icon={<PieChart size={18} style={{ color: 'var(--secondary)' }} aria-hidden="true" />}
                note="Share of all category targets"
              >
                <div className="cat-visual-body cat-pie-layout">
                  <svg
                    viewBox="-14 -14 148 148"
                    className="cat-pie-svg"
                    role="img"
                    aria-label="Pie chart of category targets"
                  >
                    {targetTotal > 0 &&
                      pieSlices.map((slice) =>
                        slice.share > 0 ? (
                          <g key={slice.key}>
                            <circle
                              cx="60"
                              cy="60"
                              r={pieRadius}
                              fill="none"
                              stroke={slice.color}
                              strokeOpacity="0.72"
                              strokeWidth="16"
                              strokeDasharray={`${Math.max(0.5, slice.share * pieCircumference - pieGap).toFixed(2)} ${pieCircumference.toFixed(2)}`}
                              strokeDashoffset={`${(-slice.offset * pieCircumference).toFixed(2)}`}
                              transform="rotate(-90 60 60)"
                            >
                              <title>{`${slice.label}: ${slice.target} XP target (${Math.round(slice.share * 100)}%)`}</title>
                            </circle>
                            <text
                              x={slice.labelX}
                              y={slice.labelY}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fill={slice.color}
                              fontSize={7.5}
                              fontWeight="700"
                              fontFamily="var(--font-mono)"
                              style={{ pointerEvents: 'none' }}
                            >
                              {Math.round(slice.share * 100)}%
                            </text>
                          </g>
                        ) : null,
                      )}
                    <text
                      x="60"
                      y="57"
                      textAnchor="middle"
                      fill="var(--text)"
                      fontSize="15"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      {targetTotal.toLocaleString()}
                    </text>
                    <text
                      x="60"
                      y="70"
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="6.5"
                      fontFamily="var(--font-mono)"
                      letterSpacing="0.08em"
                    >
                      TARGET XP
                    </text>
                  </svg>
                  <div className="cat-pie-legend">
                    {pieSlices.map((slice) => (
                      <div key={`pie-${slice.key}`} className="cat-pie-legend-row">
                        <span
                          className="cat-pie-dot"
                          style={{ background: slice.color }}
                        />
                        <span className="cat-pie-label">{slice.label}</span>
                        <span className="mono muted cat-pie-meta">
                          {slice.target.toLocaleString()} XP
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        </>
      )}

      {tab === 'compare' && (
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
                  {monthsForCompare.map((m) => (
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
                  {monthsForCompare.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <button type="button" className="btn-secondary" onClick={() => setMonthBId(bestMonth.id)}>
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

          <section className="card" aria-label="Monthly comparison metrics">
            <div tabIndex={0} role="region" aria-labelledby="compare-table-caption" className="table-wrapper">
              <table
                className="compare-table"
                style={
                  {
                    '--col-2': `"${monthA.label.split(' ')[0]}"`,
                    '--col-3': `"${monthB.label.split(' ')[0]}"`,
                    '--col-4': '"Change"',
                  } as CSSProperties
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
                  {compareRows.map((row) => (
                    <tr key={row.label}>
                      <th>{row.label}</th>
                      <td className="mono">{row.show(row.a)}</td>
                      <td className="mono muted">{row.show(row.b)}</td>
                      <td
                        className="mono"
                        style={{ color: row.a >= row.b ? 'var(--success)' : 'var(--danger)' }}
                      >
                        {row.change}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ fontSize: '0.74rem', marginBlockStart: '8px' }}>
              Fitness sessions are taken from the saved monthly summary for each month. Difficulty level: small (S).
            </p>
          </section>

          <div className="grid-equal-2">
            <Panel
              title="Week by Week (Quests)"
              note={`Cyan = ${monthA.label.split(' ')[0]} · Muted = ${monthB.label.split(' ')[0]}`}
            >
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
            </Panel>

            <Panel
              title="6-Month Trend (XP)"
              note={
                <span className="month-line-legend-item">
                  <span className="month-line-swatch" style={{ background: 'var(--secondary)' }} />
                  <span>Each point = total XP earned in that month</span>
                </span>
              }
            >
              <svg
                viewBox="0 0 320 130"
                style={{ inlineSize: '100%', blockSize: 'auto' }}
                role="img"
                aria-label="6 month XP progression line chart"
              >
                <polyline
                  fill="none"
                  stroke="var(--primary-glow)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={trendPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  style={{ filter: 'drop-shadow(0 0 8px var(--primary-shadow))' }}
                />
                {trendPoints.map((p) => (
                  <g key={p.m.id}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill="var(--secondary)" stroke="var(--bg)" strokeWidth="2">
                      <title>{`${p.m.label}: ${p.m.xpEarned.toLocaleString()} XP`}</title>
                    </circle>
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
              </svg>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
