import { CategoryKey, Quest } from '../types';

export const CHEAT_STREAK_GOAL = 5;

interface CategoryMeta {
  label: string;
  /** Bright end of the tile gradient. */
  tint: string;
  /** Deep end of the tile gradient. */
  deep: string;
  /** Sparkline shape for the tile, drawn in a 64x20 viewBox. */
  spark: string;
}

/**
 * One neon tint per life category. The tones follow the HUD reference:
 * azure blue, teal, violet, amber and two close support hues (crimson, cyan).
 */
export const CATEGORY_META: Record<CategoryKey, CategoryMeta> = {
  cognitive: {
    label: 'Cognitive',
    tint: 'var(--hud-blue)',
    deep: 'var(--hud-blue-deep)',
    spark: 'M1 16 L9 9 L15 13 L23 5 L31 11 L39 7 L47 12 L55 4 L63 8',
  },
  creativity: {
    label: 'Creativity',
    tint: 'var(--hud-violet)',
    deep: 'var(--hud-violet-deep)',
    spark: 'M1 17 L8 13 L14 16 L21 7 L28 11 L35 4 L42 12 L49 8 L56 13 L63 5',
  },
  earnings: {
    label: 'Earnings',
    tint: 'var(--hud-amber)',
    deep: 'var(--hud-amber-deep)',
    spark: 'M1 18 L9 15 L16 9 L24 13 L31 6 L39 10 L46 5 L54 11 L63 7',
  },
  fitness: {
    label: 'Fitness',
    tint: 'var(--hud-rose)',
    deep: 'var(--hud-rose-deep)',
    spark: 'M1 14 L8 15 L15 7 L22 12 L29 4 L36 10 L43 6 L50 12 L57 5 L63 9',
  },
  communication: {
    label: 'Communication',
    tint: 'var(--hud-ice)',
    deep: 'var(--hud-ice-deep)',
    spark: 'M1 16 L9 10 L17 14 L25 8 L33 13 L41 6 L49 11 L57 7 L63 4',
  },
};

/** Completion of a quest: 100 when finished, else the ratio of done subtasks. */
export function questProgress(quest: Quest): number {
  if (quest.status === 'completed') return 100;
  if (quest.subtasks.length === 0) return quest.status === 'in-progress' ? 50 : 0;
  const done = quest.subtasks.filter((s) => s.completed).length;
  return Math.round((done / quest.subtasks.length) * 100);
}

export function questXp(quest: Quest): number {
  return quest.difficulty === 'E' ? 60 : quest.difficulty === 'M' ? 30 : 15;
}

export function questCoins(quest: Quest): number {
  const base = quest.difficulty === 'E' ? 55 : quest.difficulty === 'M' ? 25 : 12;
  return base + (quest.coinsReward ?? 0);
}

/** Formats a deadline value. ISO dates (YYYY-MM-DD) become a readable date. */
export function formatDeadline(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(value + 'T00:00:00');
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }
  return value;
}

export function canClaimQuest(quest: Quest): boolean {
  return quest.status === 'completed' && !quest.claimed;
}

export function todayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** The current month, as YYYY-MM. Used by the monthly category targets. */
export function monthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}
