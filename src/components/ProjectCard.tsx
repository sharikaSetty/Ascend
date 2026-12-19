import { CalendarClock, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Project, Quest } from '../types';
import { getCategoryMeta } from '../utils/quest';
import { Sparkline } from './Sparkline';

interface ProjectCardProps {
  project: Project;
  categoryColor?: string;
  quests: Quest[];
  active: boolean;
  onSelect: () => void;
  onAddQuest: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ProjectCard({ project, categoryColor, quests, active, onSelect, onAddQuest, onEdit, onDelete }: ProjectCardProps) {
  const meta = getCategoryMeta(project.category, categoryColor);
  const total = quests.length;
  const done = quests.filter((q) => q.claimed).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <article
      className={`project-card ${active ? 'is-active' : ''}`}
      style={
        {
          '--cat-tint': meta.tint,
          '--cat-deep': meta.deep,
        } as React.CSSProperties
      }
    >
      <div className="project-head">
        <span className="tile-cat">
          <span className="project-mark" aria-hidden="true" />
          {meta.label}
        </span>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            className="tile-icon-btn"
            onClick={onEdit}
            aria-label={`Edit project ${project.title}`}
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            className="tile-icon-btn is-danger"
            onClick={onDelete}
            aria-label={`Delete project ${project.title}`}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <h3 className="project-title">{project.title}</h3>
      <p className="project-desc">{project.description}</p>

      <div className="project-deadline">
        <CalendarClock size={12} aria-hidden="true" />
        Deadline · <span className="mono">{project.deadline}</span>
      </div>

      {project.bigReward && (
        <p className="muted" style={{ fontSize: '0.78rem', marginBlockStart: '6px' }}>
          Big reward:           {project.bigReward.title} (+{project.bigReward.coins} coins)
          {project.completed ? ' · completed · auto-claimed' : ''}
        </p>
      )}

      <div className="tile-spark project-spark">
        <Sparkline path={meta.spark} />
      </div>

      <div className="tile-progress-head">
        <span>
          {done}/{total} quests claimed
        </span>
        <span className="mono">{pct}%</span>
      </div>
      <div className="tile-track">
        <div className="tile-fill" style={{ inlineSize: `${Math.max(2, pct)}%` }} />
      </div>

      <div className="project-actions">
        <button type="button" className="tile-action" onClick={onSelect}>
          <ChevronRight size={13} aria-hidden="true" />
          {active ? 'Showing quests' : 'Show quests'}
        </button>
        <button type="button" className="tile-action" onClick={onAddQuest}>
          <Plus size={13} aria-hidden="true" />
          Quest
        </button>
        {project.completed && (
          <span className="pill pill-gold" style={{ fontSize: '0.66rem' }}>Complete</span>
        )}
      </div>
    </article>
  );
}
