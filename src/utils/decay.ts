import { PlayerProfile } from '../types';

/** Inactive days in a row before the first level-down. */
export const FIRST_DOWN_DAYS = 11;
/** Days between later level-downs. */
export const LATER_DOWN_GAP = 5;

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function keyToMs(key: string): number {
  return Date.parse(`${key}T00:00:00Z`);
}

export function dayDiff(fromKey: string, toKey: string): number {
  const diff = keyToMs(toKey) - keyToMs(fromKey);
  return Math.max(0, Math.round(diff / 86_400_000));
}

export function dateKeyWithOffset(offsetDays: number, base = todayIso()): string {
  return new Date(keyToMs(base) - offsetDays * 86_400_000).toISOString().slice(0, 10);
}

export const BUSY_COLOR_LABEL = 'Busy';

export interface DecayState {
  /** Inactive days in a row, today included. */
  inactiveDays: number;
  /** True on inactive day 9 or 10. */
  warning: boolean;
  /** Level-downs the rules demand for this inactive run. */
  owed: number;
  /** Level-downs still to apply now. */
  pending: number;
  /** Inactive days left before the next level-down (0 = now). */
  nextDownIn: number;
}

/** Percent taken by a level-down. First one 25%, every later one 30%. */
export function levelDownPercent(index: number): number {
  return index === 0 ? 25 : 30;
}

/** The later of two ISO dates. */
function laterKey(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  return keyToMs(a) >= keyToMs(b) ? a : b;
}

/**
 * A busy day is a valid day: it starts a new inactive run like an active day.
 * The latest busy date counts even when it was marked after the last activity.
 */
export function decayState(
  player: PlayerProfile,
  today = todayIso(),
  busyDays: string[] = []
): DecayState {
  const lastBusy = busyDays
    .filter((day) => keyToMs(day) <= keyToMs(today))
    .reduce<string | undefined>((latest, day) => laterKey(latest, day), undefined);
  const base = laterKey(player.lastActiveDate, lastBusy) ?? today;
  const inactiveDays = dayDiff(base, today);
  const owed = inactiveDays >= FIRST_DOWN_DAYS
    ? 1 + Math.floor((inactiveDays - FIRST_DOWN_DAYS) / LATER_DOWN_GAP)
    : 0;
  const pending = Math.max(0, owed - (player.levelDowns ?? 0));
  const nextDownIn = owed > 0
    ? Math.max(0, FIRST_DOWN_DAYS + owed * LATER_DOWN_GAP - inactiveDays - 1)
    : Math.max(0, FIRST_DOWN_DAYS - inactiveDays - 1);

  return {
    inactiveDays,
    warning: inactiveDays === 9 || inactiveDays === 10,
    owed,
    pending,
    nextDownIn,
  };
}
