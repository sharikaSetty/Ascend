import { AppState } from '../types';
import { dateKeyWithOffset, todayIso } from './decay';

/** Days kept in the heat log: 24 weeks of 7 days. */
export const HEAT_DAYS = 168;

/** Activity events on one ISO date. A satisfied or busy mark is not activity. */
function activityOn(state: AppState, date: string): number {
  return state.xpLog.filter(
    (entry) =>
      entry.kind !== 'decay' && entry.kind !== 'checkin' && entry.date.slice(0, 10) === date
  ).length;
}

/**
 * Writes every finished day into the heat log.
 *
 * The activity of a day is the count of its own events. That is the same as
 * comparing the running total at the end of that day with the total at the end
 * of the day before it. A day with no activity keeps the mark it got:
 * satisfied, busy or missed.
 *
 * A day is written once. It stays open for two days after it ends, so the
 * review popup of the next day can still set its mark. After that it locks.
 */
export function settleHeatLog(state: AppState, today = todayIso()): AppState {
  const byDate = new Map((state.heatLog ?? []).map((day) => [day.date, day]));
  const lockBefore = dateKeyWithOffset(2, today);
  const startedDate = state.player.startedDate;

  for (let offset = HEAT_DAYS - 1; offset >= 1; offset -= 1) {
    const date = dateKeyWithOffset(offset, today);
    if (startedDate && date < startedDate) continue;
    const existing = byDate.get(date);
    const explicit = state.dayMarks?.[date];
    // Locked days stay as they are, unless the player marked them in the review.
    if (existing?.locked && !explicit) continue;

    const activity = activityOn(state, date);
    const busy = state.busyDays.includes(date) || explicit === 'busy';
    const satisfied = state.player.lastSatisfiedDate === date || explicit === 'satisfied';
    byDate.set(date, {
      date,
      activity,
      mark: busy ? 'busy' : satisfied ? 'satisfied' : 'missed',
      reason: busy ? state.busyReasons[date] : undefined,
      locked: date <= lockBefore,
    });
  }

  const heatLog = [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-HEAT_DAYS);

  const changed =
    heatLog.length !== (state.heatLog ?? []).length ||
    heatLog.some((day, i) => {
      const old = state.heatLog?.[i];
      return (
        !old ||
        old.date !== day.date ||
        old.activity !== day.activity ||
        old.mark !== day.mark ||
        old.reason !== day.reason ||
        old.locked !== day.locked
      );
    });

  return changed ? { ...state, heatLog } : state;
}
