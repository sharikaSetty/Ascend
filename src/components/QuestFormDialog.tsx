import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { CategoryKey, Difficulty, ForgeRule, Priority, Project, Quest, QuestType, Subtask } from '../types';

interface QuestFormDialogProps {
  open: boolean;
  editingQuest: Quest | null;
  projects: Project[];
  forgeRules?: ForgeRule[];
  presetProjectId?: string;
  onClose: () => void;
  onSave: (data: Omit<Quest, 'id' | 'createdAt' | 'status'>, existingId?: string) => void;
}

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'creativity', label: 'Creativity' },
  { key: 'fitness', label: 'Fitness' },
  { key: 'cognitive', label: 'Cognitive' },
  { key: 'communication', label: 'Communication' },
  { key: 'earnings', label: 'Earnings' },
];

function forgeDefaultReward(difficulty: Difficulty, forgeRules?: ForgeRule[]): string {
  const word = difficulty === 'S' ? 'small' : difficulty === 'M' ? 'medium' : 'epic';
  const rule = (forgeRules ?? []).find((r) => r.triggerLabel.toLowerCase().includes(word));
  return rule?.rewardTitle ?? (forgeRules && forgeRules.length ? forgeRules[0].rewardTitle : 'Short break');
}

export function QuestFormDialog({
  open,
  editingQuest,
  projects,
  forgeRules,
  presetProjectId,
  onClose,
  onSave,
}: QuestFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<QuestType>('daily');
  const [difficulty, setDifficulty] = useState<Difficulty>('M');
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState<CategoryKey>('cognitive');
  const [motivation, setMotivation] = useState('');
  const [rewardText, setRewardText] = useState('');
  const [coinsReward, setCoinsReward] = useState('');
  const [deadline, setDeadline] = useState(() => new Date().toISOString().slice(0, 10));
  const [projectId, setProjectId] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');

  useEffect(() => {
    if (editingQuest) {
      setTitle(editingQuest.title);
      setType(editingQuest.type);
      setDifficulty(editingQuest.difficulty);
      setPriority(editingQuest.priority);
      setCategory(editingQuest.category);
      setMotivation(editingQuest.motivation);
      setRewardText(editingQuest.rewardText);
      setCoinsReward(editingQuest.coinsReward ? String(editingQuest.coinsReward) : '');
      setDeadline(
        /^\d{4}-\d{2}-\d{2}$/.test(editingQuest.deadline)
          ? editingQuest.deadline
          : new Date().toISOString().slice(0, 10)
      );
      setProjectId(editingQuest.projectId ?? '');
      setSubtasks(editingQuest.subtasks);
    } else {
      setTitle('');
      setType('daily');
      setDifficulty('M');
      setPriority('medium');
      setCategory('cognitive');
      setMotivation('');
      setRewardText('');
      setCoinsReward('');
      setDeadline(new Date().toISOString().slice(0, 10));
      setProjectId(presetProjectId ?? '');
      setSubtasks([]);
    }
    setNewSubtask('');
  }, [editingQuest, open, presetProjectId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onDialogClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', onDialogClose);
    return () => dialog.removeEventListener('close', onDialogClose);
  }, [onClose]);

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `st-${Date.now()}-${prev.length}`, title: newSubtask.trim(), completed: false },
    ]);
    setNewSubtask('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const finalReward = rewardText.trim() || forgeDefaultReward(difficulty, forgeRules);
    onSave(
      {
        title: title.trim(),
        type,
        difficulty,
        priority,
        category,
        motivation: motivation.trim() || 'Compounds daily discipline and momentum.',
        rewardText: finalReward,
        coinsReward: coinsReward.trim() ? Math.max(0, Math.round(Number(coinsReward))) : undefined,
        deadline: deadline || new Date().toISOString().slice(0, 10),
        projectId: projectId || undefined,
        claimed: editingQuest?.claimed ?? false,
        subtasks,
      },
      editingQuest?.id
    );
    dialogRef.current?.close();
  };

  return (
    <dialog ref={dialogRef} aria-labelledby="quest-form-title" closedby="any">
      <div className="dialog-body">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 id="quest-form-title" style={{ fontSize: '1.3rem' }}>
            {editingQuest ? 'Edit Quest' : 'Forge New Quest'}
          </h1>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close quest form"
            style={{ padding: '6px' }}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Quest Title *</span>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g., Ship neural net validation run"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <div className="grid-equal-2" style={{ gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Type</span>
              <select value={type} onChange={(e) => setType(e.target.value as QuestType)}>
                <option value="daily">Daily</option>
                <option value="one-off">One-off</option>
                <option value="long-term">Long-term</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as CategoryKey)}>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Project (optional)</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Standalone quest — no project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} · due {p.deadline}
                </option>
              ))}
            </select>
          </label>

          <div className="grid-equal-2" style={{ gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Difficulty</span>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
                <option value="S">Small (S) · +15 XP</option>
                <option value="M">Medium (M) · +30 XP</option>
                <option value="E">Epic (E) · +60 XP</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Priority</span>
              <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Why It Matters (Motivation Caption)
            </span>
            <textarea
              rows={2}
              placeholder="Remind yourself why completing this unlocks the next level..."
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
            />
          </label>

          <div className="grid-equal-2" style={{ gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Custom Reward</span>
              <input
                type="text"
                placeholder={`e.g., ${forgeDefaultReward(difficulty, forgeRules)}`}
                value={rewardText}
                onChange={(e) => setRewardText(e.target.value)}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Deadline</span>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '220px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Coins reward (optional)</span>
            <input
              type="number"
              min={0}
              placeholder="e.g., 10"
              value={coinsReward}
              onChange={(e) => setCoinsReward(e.target.value)}
            />
          </label>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Subtasks (shown alongside main quest)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Add a concrete step..."
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                style={{ flex: 1 }}
              />
              <button type="button" className="btn-secondary" onClick={handleAddSubtask}>
                <Plus size={16} aria-hidden="true" />
                Add
              </button>
            </div>
            {subtasks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-raised)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <span style={{ fontSize: '0.85rem' }}>{st.title}</span>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                      aria-label={`Remove subtask ${st.title}`}
                      style={{ padding: '4px' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginBlockStart: '6px' }}>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingQuest ? 'Save Changes' : 'Create Quest'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
