import { FormEvent, useEffect, useRef, useState } from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { CategoryStat } from '../types';
import { CATEGORY_COLORS, monthKey, pickCategoryColorId } from '../utils/quest';

interface CategorySetupModalProps {
  open: boolean;
  categories: Record<string, CategoryStat>;
  onSave: (nextCategories: Record<string, CategoryStat>) => void;
}

interface DraftCategory {
  key: string;
  label: string;
  color: string;
  targetXp: string;
}

const RECOMMENDED_CATEGORIES: DraftCategory[] = [
  { key: 'fitness', label: 'Fitness', color: 'rose', targetXp: '300' },
  { key: 'studies', label: 'Studies', color: 'blue', targetXp: '400' },
  { key: 'creativity', label: 'Creativity', color: 'violet', targetXp: '300' },
];

/** Shown once after sign-up so every user sets their custom life categories and monthly XP targets. */
export function CategorySetupModal({ open, categories, onSave }: CategorySetupModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [drafts, setDrafts] = useState<DraftCategory[]>(() => RECOMMENDED_CATEGORIES);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('300');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open) {
      setDrafts(RECOMMENDED_CATEGORIES);
    }
  }, [open]);

  const handleAddCategory = () => {
    const label = newName.trim();
    if (!label) return;
    const baseKey = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'category';
    let key = baseKey;
    let suffix = 2;
    while (drafts.some((d) => d.key === key)) {
      key = `${baseKey}-${suffix}`;
      suffix += 1;
    }
    const color = pickCategoryColorId(drafts.map((d) => d.color));
    const parsedTarget = Math.max(1, Math.round(Number(newTarget) || 300));
    setDrafts((prev) => [...prev, { key, label, color, targetXp: String(parsedTarget) }]);
    setNewName('');
    setNewTarget('300');
  };

  const handleRemove = (key: string) => {
    if (drafts.length <= 1) return;
    setDrafts((prev) => prev.filter((d) => d.key !== key));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (drafts.length === 0) return;
    const thisMonth = monthKey();
    const next: Record<string, CategoryStat> = {};
    for (const d of drafts) {
      const label = d.label.trim();
      if (!label) continue;
      const targetXp = Math.max(1, Math.round(Number(d.targetXp) || 300));
      const existing = categories[d.key];
      next[d.key] = {
        key: d.key,
        label,
        color: d.color,
        monthly: {
          monthId: thisMonth,
          xp: existing?.monthly.monthId === thisMonth ? existing.monthly.xp : 0,
          targetXp,
        },
      };
    }
    if (Object.keys(next).length === 0) return;
    onSave(next);
  };

  return (
    <dialog
      ref={dialogRef}
      className="card card-violet monthly-target-dialog"
      aria-labelledby="category-setup-title"
      onCancel={(e) => e.preventDefault()}
    >
      <form onSubmit={handleSubmit} className="modal-stack">
        <div className="modal-head">
          <div className="modal-badge">
            <Layers size={18} aria-hidden="true" />
            <span>Welcome Setup</span>
          </div>
          <h2 id="category-setup-title">Set Your Life Categories &amp; Targets</h2>
          <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
            Customize your life categories and monthly XP targets before starting. You can adjust them anytime in Forge.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
          {drafts.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 90px 100px auto',
                gap: '8px',
                alignItems: 'center',
              }}
            >
              <input
                type="text"
                required
                value={item.label}
                onChange={(e) =>
                  setDrafts((prev) =>
                    prev.map((d) => (d.key === item.key ? { ...d, label: e.target.value } : d))
                  )
                }
                aria-label="Category name"
              />
              <select
                value={item.color}
                onChange={(e) =>
                  setDrafts((prev) =>
                    prev.map((d) => (d.key === item.key ? { ...d, color: e.target.value } : d))
                  )
                }
                aria-label="Category color"
              >
                {CATEGORY_COLORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                required
                value={item.targetXp}
                onChange={(e) =>
                  setDrafts((prev) =>
                    prev.map((d) => (d.key === item.key ? { ...d, targetXp: e.target.value } : d))
                  )
                }
                aria-label="Monthly XP target"
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => handleRemove(item.key)}
                disabled={drafts.length <= 1}
                aria-label={`Remove ${item.label}`}
                title="Remove category"
                style={{ padding: '6px 8px' }}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 100px auto',
            gap: '8px',
            alignItems: 'center',
            paddingTop: '6px',
            borderTop: '1px solid var(--border)',
          }}
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add custom category..."
          />
          <input
            type="number"
            min={1}
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            placeholder="XP"
            aria-label="New category XP target"
          />
          <button type="button" className="btn-secondary" onClick={handleAddCategory}>
            <Plus size={14} aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn-primary">
            Save Categories &amp; Continue
          </button>
        </div>
      </form>
    </dialog>
  );
}
