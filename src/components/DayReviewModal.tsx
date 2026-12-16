import { useEffect, useRef, useState } from 'react';
import { DayReviewAnswer } from '../types';

export interface DayReviewEntry {
  date: string;
  answer: DayReviewAnswer;
  reason?: string;
}

interface DayReviewModalProps {
  /** Past days with no mark, oldest first. */
  dates: string[];
  onSubmit: (entries: DayReviewEntry[]) => void;
}

const OPTIONS: { key: DayReviewAnswer; label: string; hint: string }[] = [
  { key: 'satisfied', label: 'Satisfied', hint: 'Good day · keeps the streak' },
  { key: 'not-satisfied', label: 'Not satisfied', hint: 'Resets the cheat-day streak' },
  { key: 'busy', label: 'Busy day', hint: 'Valid rest day · add a reason' },
];

const MARK_TAG: Record<DayReviewAnswer, string> = {
  satisfied: 'SAT',
  'not-satisfied': 'NOT',
  busy: 'BUSY',
};

interface DraftMark {
  answer: DayReviewAnswer;
  reason?: string;
}

function parseDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return {
    day: d.getDate(),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
    month: d.toLocaleDateString('en-US', { month: 'short' }),
  };
}

/**
 * Review popup for past days with no mark.
 * Marks are kept as drafts locally. Marked blocks stay in place, greyed out,
 * and can be clicked again to edit. Nothing is saved until every day is
 * marked and the player confirms.
 */
export function DayReviewModal({ dates, onSubmit }: DayReviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [choice, setChoice] = useState<DayReviewAnswer | null>(null);
  const [reason, setReason] = useState('');
  const [marks, setMarks] = useState<Record<string, DraftMark>>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dates.length > 0 && !dialog.open) dialog.showModal();
    else if (dates.length === 0 && dialog.open) dialog.close();
  }, [dates]);

  // When the popup has no days left, clear all draft state for the next time.
  useEffect(() => {
    if (dates.length === 0) {
      setMarks({});
      setSelected([]);
      setChoice(null);
      setReason('');
    }
  }, [dates]);

  const markedCount = dates.filter((date) => marks[date]).length;
  const allMarked = dates.length > 0 && markedCount === dates.length;
  const allSelected = dates.length > 0 && selected.length === dates.length;
  const canApply =
    selected.length > 0 &&
    choice !== null &&
    (choice !== 'busy' || reason.trim().length > 0);

  const toggle = (date: string) => {
    if (selected.includes(date)) {
      setSelected(selected.filter((item) => item !== date));
      return;
    }
    const next = [...selected, date];
    setSelected(next);
    // Clicking a marked day lets you edit it: show its current mark.
    const draft = marks[date];
    if (next.length === 1 && draft) {
      setChoice(draft.answer);
      setReason(draft.reason ?? '');
    }
  };

  const toggleAll = () => {
    setSelected(allSelected ? [] : [...dates]);
  };

  const applyMarks = () => {
    if (!canApply || !choice) return;
    setMarks((prev) => {
      const next = { ...prev };
      for (const date of selected) {
        next[date] = {
          answer: choice,
          reason: choice === 'busy' ? reason.trim() : undefined,
        };
      }
      return next;
    });
    setSelected([]);
    setChoice(null);
    setReason('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allMarked) return;
    onSubmit(
      dates.map((date) => ({
        date,
        answer: marks[date].answer,
        reason: marks[date].reason,
      }))
    );
  };

  const isSingle = dates.length === 1;

  return (
    <dialog
      ref={dialogRef}
      className="card card-violet day-review-dialog"
      aria-labelledby="day-review-title"
      onCancel={(e) => e.preventDefault()}
    >
      {dates.length > 0 && (
        <form className="dialog-body" onSubmit={handleSubmit}>
          <div>
            <h2 id="day-review-title" style={{ fontSize: '1.25rem' }}>
              {isSingle ? 'How was yesterday?' : `Mark ${dates.length} unmarked days`}
            </h2>
            <p className="muted" style={{ fontSize: '0.82rem' }}>
              {isSingle
                ? `${dates[0]} has no satisfied or busy mark. Pick one option.`
                : `${dates.length} days have no mark. Select one or more days and apply a status. Click a grey day again to edit it. Confirm to save all days.`}
            </p>
          </div>

          <div className="day-review-days-head">
            <span className="muted" style={{ fontSize: '0.74rem' }}>
              Marked {markedCount}/{dates.length}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={toggleAll}
              style={{ padding: '2px 8px', fontSize: '0.72rem' }}
            >
              {allSelected ? 'Clear all' : 'Select all'}
            </button>
          </div>

          <div className="day-review-days" role="group" aria-label="Unmarked days">
            {dates.map((date) => {
              const info = parseDate(date);
              const isSelected = selected.includes(date);
              const mark = marks[date];
              return (
                <button
                  key={date}
                  type="button"
                  className={`day-review-day ${mark ? 'is-marked' : ''} ${isSelected ? 'is-selected' : ''}`}
                  aria-pressed={isSelected}
                  aria-label={`${date}, ${mark ? `marked ${mark.answer}` : 'not marked'}${isSelected ? ', selected' : ''}`}
                  title={date}
                  onClick={() => toggle(date)}
                >
                  <strong>{info.day}</strong>
                  <small>
                    {info.weekday} · {info.month}
                  </small>
                  {mark && <span className="day-review-mark-tag">{MARK_TAG[mark.answer]}</span>}
                </button>
              );
            })}
          </div>

          <div className="day-review-options" role="radiogroup" aria-label="Day status">
            {OPTIONS.map((option) => {
              const isSelected = choice === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`day-review-option ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setChoice(option.key)}
                >
                  <strong>{option.label}</strong>
                  <small>{option.hint}</small>
                </button>
              );
            })}
          </div>

          {choice === 'busy' && (
            <input
              type="text"
              required
              autoFocus
              placeholder="What kept you busy?"
              aria-label="Busy day reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyMarks();
                }
              }}
            />
          )}

          <div className="day-review-actions">
            {selected.length === 0 && !allMarked && (
              <span className="muted" style={{ fontSize: '0.76rem', marginInlineEnd: 'auto' }}>
                Select at least one day.
              </span>
            )}
            <button type="button" className="btn-secondary" disabled={!canApply} onClick={applyMarks}>
              {selected.length === 0
                ? 'Apply mark'
                : `Apply to ${selected.length} ${selected.length === 1 ? 'day' : 'days'}`}
            </button>
            <button type="submit" className="btn-primary" disabled={!allMarked}>
              Confirm &amp; Submit
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
