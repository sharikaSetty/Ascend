import { FormEvent, useEffect, useRef, useState } from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { CategoryStat } from '../types';
import { CATEGORY_COLORS, monthKey } from '../utils/quest';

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

function randomColor(used: string[]): string {
  const available = CATEGORY_COLORS.filter((c) => !used.includes(c.id));
  const pool = available.length > 0 ? available : CATEGORY_COLORS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

function buildRecommended(): DraftCategory[] {
  const used: string[] = [];
  const seeds = [
    { key: 'fitness', label: 'Fitness', targetXp: '300' },
    { key: 'studies', label: 'Studies', targetXp: '400' },
    { key: 'creativity', label: 'Creativity', targetXp: '300' },
  ];
  return seeds.map((s) => {
    const color = randomColor(used);
    used.push(color);
    return { ...s, color };
  });
}

/** Shown once after sign-up so every user sets their custom life categories and monthly XP targets. */
export function CategorySetupModal({ open, categories, onSave }: CategorySetupModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [drafts, setDrafts] = useState<DraftCategory[]>(buildRecommended);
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
      setDrafts(buildRecommended());
    }
  }, [open]);

  const handleAddCategory = () => {
    const label = newName.trim();
    if (!label) return;
    const baseKey =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'category';
    let key = baseKey;
    let suffix = 2;
    while (drafts.some((d) => d.key === key)) {
      key = `${baseKey}-${suffix}`;
      suffix += 1;
    }
    const color = randomColor(drafts.map((d) => d.color));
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
      style={{ inlineSize: 'min(480px, calc(100vw - 32px))' }}
    >
      <form onSubmit={handleSubmit} className="modal-stack" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="modal-head" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div className="modal-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--primary-glow)', fontSize: '0.8rem', fontWeight: 700 }}>
            <Layers size={16} aria-hidden="true" />
            <span>Welcome Setup</span>
          </div>
          <h2 id="category-setup-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Set Your Life Categories &amp; Targets
          </h2>
          <p className="muted" style={{ fontSize: '0.82rem', margin: 0, lineHeight: 1.45 }}>
            Customize your categories and monthly XP targets. You can always adjust them later in Forge.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxHeight: '240px',
            overflowY: 'auto',
            paddingRight: '2px',
          }}
        >
          {drafts.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) 88px auto',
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
                style={{ minWidth: 0, width: '100%' }}
              />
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
                style={{ minWidth: 0, width: '100%' }}
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => handleRemove(item.key)}
                disabled={drafts.length <= 1}
                aria-label={`Remove ${item.label}`}
                title="Remove category"
                style={{ padding: '7px 9px' }}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 88px auto',
            gap: '8px',
            alignItems: 'center',
            paddingTop: '10px',
            borderTop: '1px solid var(--border)',
          }}
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add custom category..."
            style={{ minWidth: 0, width: '100%' }}
          />
          <input
            type="number"
            min={1}
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            placeholder="XP"
            aria-label="New category XP target"
            style={{ minWidth: 0, width: '100%' }}
          />
          <button type="button" className="btn-secondary" onClick={handleAddCategory}>
            <Plus size={14} aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>

        <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
          <button type="submit" className="btn-primary">
            Save Categories &amp; Continue
          </button>
        </div>
      </form>
    </dialog>
  );
}
