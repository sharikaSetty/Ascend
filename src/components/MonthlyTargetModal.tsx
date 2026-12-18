import { useEffect, useRef, useState } from 'react';
import { Calendar, Target } from 'lucide-react';
import { PlayerProfile } from '../types';
import { monthKey, monthName, rollMonthLabel } from '../utils/quest';

interface MonthlyTargetModalProps {
  open: boolean;
  previous: PlayerProfile['monthlyTarget'];
  onSave: (monthlyTarget: PlayerProfile['monthlyTarget']) => void;
  onOpenCategoryTargets: () => void;
}

/** Ask for the monthly target once at the start of each month. It cannot be dismissed. */
export function MonthlyTargetModal({
  open,
  previous,
  onSave,
  onOpenCategoryTargets,
}: MonthlyTargetModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [label, setLabel] = useState(previous.label);
  const [target, setTarget] = useState(String(previous.target));
  const [unit, setUnit] = useState<PlayerProfile['monthlyTarget']['unit']>(previous.unit);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const isNewMonth = previous.monthId !== monthKey();
    setLabel(isNewMonth ? rollMonthLabel(previous.label) : previous.label);
    setTarget(String(previous.target));
    setUnit(previous.unit);
  }, [open, previous.label, previous.monthId, previous.target, previous.unit]);

  const currentMonthName = monthName();
  const monthLabel = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const value = Number(target);
  const valid = Number.isFinite(value) && value > 0;

  const save = (openCategories: boolean) => {
    if (!valid) return;
    const fallbackLabel =
      previous.monthId !== monthKey() ? rollMonthLabel(previous.label) : previous.label;
    onSave({
      ...previous,
      label: label.trim() || fallbackLabel,
      target: Math.max(1, value),
      unit,
      current: 0,
    });
    if (openCategories) onOpenCategoryTargets();
  };

  return (
    <dialog
      ref={dialogRef}
      className="card card-violet monthly-target-dialog"
      aria-labelledby="monthly-target-title"
      onCancel={(e) => e.preventDefault()}
    >
      {open && (
        <form
          className="dialog-body"
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
        >
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span
              style={{
                inlineSize: '40px',
                blockSize: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--secondary-soft)',
                border: '1px solid var(--secondary-border)',
                color: 'var(--secondary)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              <Calendar size={20} />
            </span>
            <div>
              <h2 id="monthly-target-title" style={{ fontSize: '1.2rem' }}>
                New month — set your target
              </h2>
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {monthLabel} has started. Your category XP is reset and each category kept its
                target from last month.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '2 1 160px' }}>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Target name
              </span>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`e.g., ${currentMonthName} Target`}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 100px' }}>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Target
              </span>
              <input
                type="number"
                min={1}
                step="any"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                required
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: '1 1 100px' }}>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Unit
              </span>
              <select
                value={unit}
                onChange={(e) =>
                  setUnit(e.target.value as PlayerProfile['monthlyTarget']['unit'])
                }
              >
                <option value="XP">XP</option>
                <option value="quests">quests</option>
                <option value="hours">hours</option>
              </select>
            </label>
          </div>

          <p className="muted" style={{ fontSize: '0.78rem', margin: 0 }}>
            <Target size={13} style={{ verticalAlign: '-2px', marginInlineEnd: '4px' }} aria-hidden="true" />
            Remember to check your category targets too. You can edit them in Forge.
          </p>

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={!valid}
              onClick={() => save(true)}
            >
              Set target &amp; category targets
            </button>
            <button type="submit" className="btn-primary" disabled={!valid}>
              Save monthly target
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
