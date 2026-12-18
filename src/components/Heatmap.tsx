import { useEffect, useState } from 'react';
import { HeatDay } from '../types';
import { dateKeyWithOffset, todayIso } from '../utils/decay';

interface HeatmapProps {
  /** Finished days, oldest first. Today is not in it yet. */
  days: HeatDay[];
}

/** Days shown: 24 weeks of 7 days. */
const CELL_COUNT = 168;

type CellState = 'open' | 'active' | 'busy' | 'satisfied' | 'missed' | 'warning';

interface HeatCell {
  date: string;
  state: CellState;
  level: number;
  title: string;
  reason?: string;
  locked: boolean;
}

interface BusyTip {
  x: number;
  y: number;
  date: string;
  reason: string;
}

function buildCells(days: HeatDay[]): HeatCell[] {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const today = todayIso();
  const cells: HeatCell[] = [];

  for (let offset = CELL_COUNT - 1; offset >= 0; offset -= 1) {
    const date = dateKeyWithOffset(offset);
    const day = byDate.get(date);

    if (!day) {
      cells.push({
        date,
        state: 'open',
        level: 0,
        title: date === today ? `${date}: today, still open` : `${date}: not started yet`,
        locked: false,
      });
      continue;
    }

    if (day.mark === 'busy') {
      const reason = day.reason?.trim() || 'No reason given';
      cells.push({
        date,
        state: 'busy',
        level: 0,
        title: `${date}: busy day (valid, no XP) · ${reason}`,
        reason,
        locked: day.locked,
      });
      continue;
    }

    if (day.activity > 0) {
      const shown = day.activity > 4 ? '>4' : `${day.activity}/4`;
      cells.push({
        date,
        state: 'active',
        level: Math.min(4, day.activity),
        title: `${date}: activity ${shown}`,
        locked: day.locked,
      });
      continue;
    }

    cells.push({
      date,
      state: day.mark === 'satisfied' ? 'satisfied' : 'missed',
      level: 0,
      title:
        day.mark === 'satisfied'
          ? `${date}: satisfied, no activity`
          : `${date}: no activity`,
      locked: day.locked,
    });
  }

  // Day 9 and day 10 of a run with no activity show in red.
  let run = 0;
  for (const cell of cells) {
    if (cell.state === 'missed') {
      run += 1;
      if (run === 9 || run === 10) {
        cell.state = 'warning';
        cell.title = `${cell.date}: inactive day ${run}`;
      }
    } else if (cell.state !== 'open') {
      run = 0;
    }
  }

  return cells;
}

export function Heatmap({ days }: HeatmapProps) {
  const [tip, setTip] = useState<BusyTip | null>(null);

  useEffect(() => {
    if (!tip) return;
    const close = () => setTip(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTip(null);
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [tip]);

  const cells = buildCells(days);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="heatmap-grid" role="grid" aria-label="24-week activity heatmap">
        {cells.map((cell) => (
          <div
            key={cell.date}
            className={`heat-cell ${cell.state === 'busy' ? 'is-clickable' : ''}`}
            data-level={cell.state === 'active' ? cell.level : 0}
            data-state={cell.state}
            title={cell.title}
            aria-label={cell.title}
            onClick={
              cell.state === 'busy'
                ? (e) => {
                    e.stopPropagation();
                    const maxLeft = Math.max(8, window.innerWidth - 236);
                    setTip({
                      x: Math.min(e.clientX + 12, maxLeft),
                      y: e.clientY + 12,
                      date: cell.date,
                      reason: cell.reason ?? 'No reason given',
                    });
                  }
                : undefined
            }
          />
        ))}
      </div>

      {tip && (
        <div
          className="heat-tooltip"
          role="tooltip"
          style={{ left: tip.x, top: tip.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <strong className="mono">{tip.date} · BUSY DAY</strong>
          <span>{tip.reason}</span>
        </div>
      )}

      <div className="heatmap-legend muted">
        <span>24 weeks ago · today is {todayIso()} · a day locks 2 days after it ends</span>
        <div className="heatmap-legend-items">
          <span>
            <span className="heat-cell" data-level={3} />
            Active
          </span>
          <span>
            <span className="heat-cell" data-state="busy" data-level={0} />
            Busy day
          </span>
          <span>
            <span className="heat-cell" data-state="warning" data-level={0} />
            Warning (day 9–10)
          </span>
          <span>
            <span className="heat-cell" data-state="missed" data-level={0} />
            No activity
          </span>
        </div>
      </div>
    </div>
  );
}
