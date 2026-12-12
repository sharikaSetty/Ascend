import { AppState, BadgeItem, RewardClaim } from '../types';
import { RANK_TITLES } from '../data/initialState';

/**
 * Current value of every badge requirement, read from the live state.
 * After a level down only the progress gained since then counts, so a badge
 * has to be earned again.
 */
export function badgeMetrics(state: AppState) {
  const since = state.player.lastDecay?.at;
  return {
    quests: state.quests.filter(
      (q) =>
        q.status === 'completed' &&
        q.completedAt !== undefined &&
        (!since || q.completedAt > since)
    ).length,
    streak: state.player.streak,
    focusHours: (state.records.totalFocusMinutes ?? 0) / 60,
    level: state.player.level,
  };
}

export function badgeIsMet(badge: BadgeItem, state: AppState): boolean {
  const metrics = badgeMetrics(state);
  return metrics[badge.requirement.kind] >= badge.requirement.value;
}

/**
 * Unlocks every locked badge whose criteria now hold.
 * A level down locks all badges, so the next activity earns them back.
 */
export function evaluateBadges(state: AppState): BadgeItem[] {
  return state.badges.map((badge) =>
    badge.unlocked || !badgeIsMet(badge, state) ? badge : { ...badge, unlocked: true }
  );
}

/** Titles the player has reached at the current level. */
export function earnedTitles(level: number) {
  return RANK_TITLES.filter((title) => level >= title.minLevel);
}

/** Keys of every badge and title reward already claimed. */
export function claimedRewardKeys(state: AppState): Set<string> {
  return new Set(state.vault.claimedKeys ?? []);
}

/**
 * Rewards earned but not claimed yet, from quests, badges and titles.
 * A quest claimed on the Quest Board no longer shows here.
 */
export function pendingClaims(state: AppState): RewardClaim[] {
  const claimed = claimedRewardKeys(state);

  const quests: RewardClaim[] = state.quests
    .filter((q) => q.status === 'completed' && !q.claimed)
    .map((q) => ({
      key: `quest:${q.id}`,
      source: 'quest' as const,
      sourceTitle: q.title,
      rewardText: q.rewardText || 'Quest reward',
      questId: q.id,
    }));

  const badges: RewardClaim[] = state.badges
    .filter((b) => b.unlocked && !claimed.has(`badge:${b.id}`))
    .map((b) => ({
      key: `badge:${b.id}`,
      source: 'badge' as const,
      sourceTitle: b.title,
      rewardText: b.rewardText,
    }));

  const titles: RewardClaim[] = earnedTitles(state.player.level)
    .filter((t) => !claimed.has(`title:${t.title}`))
    .map((t) => ({
      key: `title:${t.title}`,
      source: 'title' as const,
      sourceTitle: t.title,
      rewardText: t.reward,
    }));

  return [...quests, ...badges, ...titles];
}
