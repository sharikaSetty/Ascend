import { BadgeItem, ForgeRule } from '../types';

export interface ForgeTriggerOption {
  id: string;
  label: string;
}

export const DEFAULT_FORGE_TRIGGERS: ForgeTriggerOption[] = [
  { id: 'quest:S', label: 'Small quest (S)' },
  { id: 'quest:M', label: 'Medium quest (M)' },
  { id: 'quest:E', label: 'Epic quest (E)' },
  { id: 'focus:25', label: 'Focus 25 min' },
  { id: 'focus:50', label: 'Focus 50 min' },
];

/** Every trigger a reward rule can use: quest types, focus types and badges. */
export function forgeTriggerOptions(badges: BadgeItem[]): ForgeTriggerOption[] {
  return [
    ...DEFAULT_FORGE_TRIGGERS,
    ...badges.map((badge) => ({ id: `badge:${badge.id}`, label: `Badge: ${badge.title}` })),
  ];
}

export function forgeTriggerLabel(triggerId: string, badges: BadgeItem[]): string {
  return (
    forgeTriggerOptions(badges).find((option) => option.id === triggerId)?.label ?? triggerId
  );
}

/** Reward text linked to a trigger id, with a fallback when no rule exists. */
export function forgeReward(
  rules: ForgeRule[],
  triggerId: string,
  fallback = 'Short break'
): string {
  const rule = rules.find((r) => r.triggerId === triggerId);
  return rule?.rewardTitle?.trim() ? rule.rewardTitle : fallback;
}
