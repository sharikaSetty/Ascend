import { useState } from 'react';
import { BookOpen, Pin, Plus, Stamp } from 'lucide-react';
import { AppState, JournalNote } from '../types';

interface JournalScreenProps {
  state: AppState;
  onAddNote: (note: Omit<JournalNote, 'id' | 'dateLabel' | 'rotationDeg'>) => void;
  onAddPrinciple: (text: string) => void;
}

export function JournalScreen({ state, onAddNote, onAddPrinciple }: JournalScreenProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [stamp, setStamp] = useState<JournalNote['stamp']>('REFLECTION');
  const [newPrinciple, setNewPrinciple] = useState('');

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    onAddNote({
      title: title.trim(),
      body: body.trim(),
      stamp,
      pinned: true,
    });
    setTitle('');
    setBody('');
  };

  const handlePrincipleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrinciple.trim()) return;
    onAddPrinciple(newPrinciple);
    setNewPrinciple('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      {/* Isolated Parchment Glow-Up Journal */}
      <section className="journal-vault" aria-label="Ayanokoji glow-up journal">
        <div className="section-head" style={{ marginBlockEnd: '16px' }}>
          <div>
            <span className="pill pill-crimson">
              <Stamp size={12} aria-hidden="true" />
              OBSERVATION LEDGER
            </span>
            <h2 style={{ fontSize: '1.28rem', marginBlockStart: '6px' }}>
              Glow-Up Journal — Quiet Mind Protocol
            </h2>
            <p className="muted" style={{ fontSize: '0.78rem' }}>
              Minimalist, cold, objective. Record signal only—never excuses.
            </p>
          </div>
          <span className="pill mono">{state.journalNotes.length} notes pinned</span>
        </div>

        {/* Principles + Quick 30-sec Evening Reflection */}
        <div className="grid-equal-2" style={{ marginBlockEnd: '24px' }}>
          {/* Principles Card (Parchment) */}
          <article className="parchment-note" style={{ transform: 'rotate(-0.6deg)' }}>
            <span className="parchment-pin" aria-hidden="true" />
            <span className="journal-stamp">PRINCIPLES</span>
            <h3 className="parchment-title">Operating Doctrine</h3>
            <ol
              style={{
                paddingInlineStart: '20px',
                margin: '0 0 12px 0',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
              className="parchment-body"
            >
              {state.journalPrinciples.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ol>

            <form onSubmit={handlePrincipleSubmit} style={{ display: 'flex', gap: '6px', marginBlockStart: '10px' }}>
              <input
                type="text"
                className="parchment-input"
                placeholder="Add cold principle..."
                aria-label="Add new principle"
                value={newPrinciple}
                onChange={(e) => setNewPrinciple(e.target.value)}
                style={{ flex: 1, fontSize: '0.84rem' }}
              />
              <button
                type="submit"
                style={{
                  background: 'var(--ink)',
                  color: 'var(--parchment)',
                  borderColor: 'var(--ink)',
                  padding: '6px 10px',
                }}
                aria-label="Pin principle"
              >
                <Plus size={15} />
              </button>
            </form>
          </article>

          {/* Evening 30-sec Reflection Composer */}
          <article className="parchment-note" style={{ transform: 'rotate(0.7deg)' }}>
            <span className="parchment-pin" aria-hidden="true" />
            <span className="journal-stamp">30-SEC LOG</span>
            <h3 className="parchment-title">Evening Observation Entry (+10 XP)</h3>
            <form onSubmit={handleSubmitNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  className="parchment-input"
                  placeholder="Entry title (e.g., Friction Audit)"
                  aria-label="Journal entry title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{ flex: 1, fontSize: '0.86rem' }}
                />
                <select
                  className="parchment-input"
                  aria-label="Stamp type"
                  value={stamp}
                  onChange={(e) => setStamp(e.target.value as JournalNote['stamp'])}
                  style={{ fontSize: '0.8rem' }}
                >
                  <option value="REFLECTION">REFLECTION</option>
                  <option value="OBSERVATION">OBSERVATION</option>
                  <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  <option value="PRINCIPLE">PRINCIPLE</option>
                </select>
              </div>
              <textarea
                rows={3}
                className="parchment-input"
                placeholder="What worked objectively today? What single adjustment removes friction tomorrow?"
                aria-label="Journal entry body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                style={{ fontSize: '0.86rem' }}
              />
              <button
                type="submit"
                style={{
                  background: 'var(--danger)',
                  color: 'var(--parchment)',
                  borderColor: 'var(--ink)',
                  alignSelf: 'flex-start',
                }}
              >
                <Pin size={15} aria-hidden="true" />
                Stamp & Pin Note
              </button>
            </form>
          </article>
        </div>

        {/* Pinned Torn Parchment Notes Board */}
        <h3
          style={{
            fontSize: '1rem',
            marginBlockEnd: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <BookOpen size={16} style={{ color: 'var(--danger)' }} aria-hidden="true" />
          Pinned Field Notes
        </h3>
        <div className="journal-grid">
          {state.journalNotes.map((note) => (
            <article
              key={note.id}
              className="parchment-note"
              style={{ transform: `rotate(${note.rotationDeg}deg)` }}
            >
              <span className="parchment-pin" aria-hidden="true" />
              <span className="journal-stamp">{note.stamp}</span>
              <div className="parchment-meta">{note.dateLabel}</div>
              <h4 className="parchment-title">{note.title}</h4>
              <p className="parchment-body">{note.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
