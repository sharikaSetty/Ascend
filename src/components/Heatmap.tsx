import { dateKeyWithOffset, todayIso } from '../utils/decay';

interface HeatmapProps {
  days: number[];
  /** Inactive days in a row. Day 9 and day 10 of a run show in red. */
  inactiveDays?: number;
  /** ISO dates marked busy (valid days with no XP). */
  busyDays?: string[];
}

export function Heatmap({ days, inactiveDays = 0, busyDays = [] }: HeatmapProps) {
  const cells = days.map((level, idx) => {
    // Cells run oldest to newest; the last cell is today.
    const offset = days.length - 1 - idx;
    if (offset > 0 && offset <= inactiveDays) {
      const inactiveNumber = offset;
      return {
        level: 0,
        state: inactiveNumber === 9 || inactiveNumber === 10 ? 'warning' : 'missed',
        title: `Inactive day ${inactiveNumber}`,
      };
    }
    const dateKey = dateKeyWithOffset(offset);
    if (busyDays.includes(dateKey)) {
      return { level: 2, state: 'busy', title: `${dateKey}: busy day (valid, no XP)` };
    }
    return {
      level,
      state: 'normal',
      title: `Day ${idx + 1}: activity ${level}/4`,
    };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="heatmap-grid" role="grid" aria-label="12-week activity heatmap">
        {cells.map((cell, idx) => (
          <div
            key={idx}
            className="heat-cell"
            data-level={cell.state === 'normal' ? Math.max(0, Math.min(4, cell.level)) : 0}
            data-state={cell.state}
            title={cell.title}
          />
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          fontSize: '0.74rem',
        }}
        className="muted"
      >
        <span>12 weeks ago · today is {todayIso()}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span className="heat-cell" data-level={3} style={{ inlineSize: '11px', blockSize: '11px' }} />
            Active
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span className="heat-cell" data-state="busy" data-level={0} style={{ inlineSize: '11px', blockSize: '11px' }} />
            Busy day
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span className="heat-cell" data-state="warning" data-level={0} style={{ inlineSize: '11px', blockSize: '11px' }} />
            Warning (day 9–10)
          </span>
        </div>
      </div>
    </div>
  );
}
