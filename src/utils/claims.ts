import { AppState, BadgeItem, RewardClaim } from '../types';
import { monthKey } from './quest';

/**
 * Current value of every badge requirement, read from the live state.
 * Monthly badges count only the current calendar month.
 */
export function badgeMetrics(state: AppState) {
  const thisMonth = monthKey();
  const monthlyQuests = state.quests.filter(
    (q) =>
      q.status === 'completed' &&
      q.completedAt !== undefined &&
      q.completedAt.slice(0, 7) === thisMonth
  ).length;
  const monthlyFocusMinutes =
    state.records.monthlyFocus?.monthId === thisMonth
      ? state.records.monthlyFocus.minutes
      : 0;

  return {
    streak: state.player.streak,
    level: state.player.level,
    monthlyQuests,
    monthlyFocusHours: monthlyFocusMinutes / 60,
  };
}

export function badgeIsMet(badge: BadgeItem, state: AppState): boolean {
  const metrics = badgeMetrics(state);
  return metrics[badge.requirement.kind] >= badge.requirement.value;
}

/** Marks every badge unlocked only while its criteria hold. */
export function evaluateBadges(state: AppState): BadgeItem[] {
  return state.badges.map((badge) => ({
    ...badge,
    unlocked: badgeIsMet(badge, state),
  }));
}

/** Claim key for a badge in its current period. Monthly badges use the month. */
export function badgeClaimKey(badge: BadgeItem): string {
  return badge.renewal === 'monthly'
    ? `badge:${badge.id}:${monthKey()}`
    : `badge:${badge.id}`;
}

export function badgeIsClaimed(badge: BadgeItem, state: AppState): boolean {
  return (state.vault.claimedKeys ?? []).includes(badgeClaimKey(badge));
}

/**
 * Rewards earned but not claimed yet from quests.
 * Badges auto-claim, so they do not appear in this list.
 */
export function pendingClaims(state: AppState): RewardClaim[] {
  return state.quests
    .filter((q) => q.status === 'completed' && !q.claimed)
    .map((q) => ({
      key: `quest:${q.id}`,
      source: 'quest' as const,
      sourceTitle: q.title,
      rewardText: q.rewardText || 'Quest reward',
      questId: q.id,
    }));
}
