import {
  Brain,
  Check,
  Clock,
  Coins,
  Dumbbell,
  Edit3,
  Undo2,
  Gift,
  Lock,
  MessageSquare,
  Palette,
  Play,
  Trash2,
} from 'lucide-react';
import { Quest } from '../types';
import { canClaimQuest, formatDeadline, getCategoryMeta, questCoins, questProgress, questXp } from '../utils/quest';

interface QuestCardProps {
  quest: Quest;
  categoryLabel?: string;
  categoryColor?: string;
  projectTitle?: string;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onClaim: (id: string) => void;
  onToggleSubtask: (questId: string, subtaskId: string) => void;
  onStartTiny: (questId: string) => void;
  onEdit?: (quest: Quest) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

const CATEGORY_ICON: Record<string, typeof Brain> = {
  cognitive: Brain,
  creativity: Palette,
  communication: MessageSquare,
  fitness: Dumbbell,
  earnings: Coins,
};

const STATUS_LABEL: Record<Quest['status'], string> = {
  pending: 'Queued',
  'in-progress': 'Live',
  completed: 'Finished',
  'up-next': 'Up next',
};

export function QuestCard({
  quest,
  categoryLabel,
  categoryColor,
  projectTitle,
  onComplete,
  onReopen,
  onClaim,
  onToggleSubtask,
  onStartTiny,
  onEdit,
  onDelete,
  compact = false,
}: QuestCardProps) {
  const meta = getCategoryMeta(quest.category, categoryColor);
  const Icon = CATEGORY_ICON[quest.category] ?? Brain;
  const isDone = quest.status === 'completed';
  const claimable = canClaimQuest(quest);
  const claimed = Boolean(quest.claimed) && isDone;
  const pct = questProgress(quest);
  const doneSubs = quest.subtasks.filter((s) => s.completed).length;
  const visibleSubtasks = compact ? quest.subtasks.slice(0, 3) : quest.subtasks;

  return (
    <article
      className={`quest-tile ${isDone ? 'is-done' : ''} ${claimable ? 'is-claimable' : ''}`}
      style={
        {
          '--cat-tint': meta.tint,
          '--cat-deep': meta.deep,
        } as React.CSSProperties
      }
    >
      <span className="tile-grid" aria-hidden="true" />

      <div className="tile-head">
        <span className="tile-cat">
          <Icon size={12} aria-hidden="true" />
          {categoryLabel ?? meta.label}
        </span>
        <span className="tile-code mono">
          {STATUS_LABEL[quest.status]} · {quest.difficulty}
        </span>
      </div>

      <h3 className="tile-title" title={quest.motivation}>
        {quest.title}
      </h3>

      {(projectTitle || quest.deadline) && (
        <div className="tile-subline">
          {projectTitle && <span className="tile-project">▣ {projectTitle}</span>}
          {quest.deadline && (
            <span>
              <Clock size={10} aria-hidden="true" /> {formatDeadline(quest.deadline)}
            </span>
          )}
        </div>
      )}

      <div className="tile-progress-head">
        <span>
          {quest.subtasks.length > 0 ? `${doneSubs}/${quest.subtasks.length} steps` : 'Progress'}
        </span>
        <span className="mono tile-pct">{pct}%</span>
      </div>
      <div
        className="tile-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${quest.title} completion`}
      >
        <div className="tile-fill" style={{ inlineSize: `${Math.max(2, pct)}%` }} />
      </div>

      <div className="tile-meta">
        <span className="tile-chip">
          <Gift size={10} aria-hidden="true" />
          {quest.rewardText || 'Short break'}
        </span>
        <span className="tile-chip mono">+{questXp(quest)} XP</span>
        <span className="tile-chip mono">+{questCoins(quest)} COINS</span>
        <span className="tile-chip">{quest.priority} priority</span>
      </div>

      {visibleSubtasks.length > 0 && (
        <div className="tile-subtasks">
          {visibleSubtasks.map((st) => (
            <div key={st.id} className="tile-subtask">
              <button
                type="button"
                className={`subtask-btn ${st.completed ? 'done' : ''}`}
                onClick={() => onToggleSubtask(quest.id, st.id)}
                aria-label={`Toggle subtask ${st.title}`}
                title="Untick to reopen this quest"
              >
                <Check size={11} aria-hidden="true" />
              </button>
              <span
                style={{
                  textDecoration: st.completed ? 'line-through' : 'none',
                  opacity: st.completed ? 0.6 : 1,
                }}
              >
                {st.title}
              </span>
            </div>
          ))}
          {compact && quest.subtasks.length > visibleSubtasks.length && (
            <span className="tile-more mono">+{quest.subtasks.length - visibleSubtasks.length} more</span>
          )}
        </div>
      )}

      <div className="tile-foot">
        <div className="tile-foot-left">
          {!isDone && quest.subtasks.length === 0 && (
            <button
              type="button"
              className="tile-action"
              onClick={() => onComplete(quest.id)}
              title="Mark this quest finished to unlock the reward"
            >
              <Check size={13} aria-hidden="true" />
              Mark finished
            </button>
          )}

          {!isDone && quest.subtasks.length > 0 && (
            <span className="tile-chip">
              <Check size={11} aria-hidden="true" />
              Finish all steps to claim
            </span>
          )}

          {isDone && (
            <span className="tile-chip tile-chip-done">
              <Check size={11} aria-hidden="true" />
              {claimed ? 'Reward claimed' : 'Quest finished'}
            </span>
          )}

          {isDone && !claimed && (
            <button
              type="button"
              className="tile-action"
              onClick={() => onReopen(quest.id)}
              title="Undo the finish. The claim locks again."
            >
              <Undo2 size={12} aria-hidden="true" />
              Undo finish
            </button>
          )}

          {!isDone && (
            <button
              type="button"
              className="tile-icon-btn"
              onClick={() => onStartTiny(quest.id)}
              aria-label={`Start a 2 minute focus on ${quest.title}`}
              title="Start tiny: 2 min focus"
            >
              <Play size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="tile-foot-right">
          {onEdit && (
            <button
              type="button"
              className="tile-icon-btn"
              onClick={() => onEdit(quest)}
              aria-label={`Edit ${quest.title}`}
            >
              <Edit3 size={13} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="tile-icon-btn is-danger"
              onClick={() => onDelete(quest.id)}
              aria-label={`Delete ${quest.title}`}
            >
              <Trash2 size={13} />
            </button>
          )}

          {claimed ? (
            <span className="tile-chip tile-chip-done">
              <Check size={11} aria-hidden="true" />
              Claimed
            </span>
          ) : (
            <button
              type="button"
              className="btn-claim tile-claim"
              onClick={() => onClaim(quest.id)}
              disabled={!claimable}
              title={
                claimable
                  ? 'Collect XP, coins and the reward'
                  : quest.subtasks.length > 0
                    ? 'Complete every step first'
                    : 'Mark the quest finished first'
              }
            >
              {claimable ? (
                <>
                  <Gift size={13} aria-hidden="true" />
                  Claim Reward
                </>
              ) : (
                <>
                  <Lock size={12} aria-hidden="true" />
                  Claim Reward
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
