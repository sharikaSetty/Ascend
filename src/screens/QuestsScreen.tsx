import { useState } from 'react';
import {
  ArrowUpDown,
  FolderPlus,
  ListChecks,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ProjectCard } from '../components/ProjectCard';
import { QuestCard } from '../components/QuestCard';
import { QuestFormDialog } from '../components/QuestFormDialog';
import { AppState, CategoryKey, Difficulty, Priority, Project, Quest, QuestType } from '../types';

interface QuestsScreenProps {
  state: AppState;
  onAddQuest: (q: Omit<Quest, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateQuest: (q: Quest) => void;
  onDeleteQuest: (id: string) => void;
  onCompleteQuest: (id: string) => void;
  onReopenQuest: (id: string) => void;
  onClaimQuestReward: (id: string) => void;
  onToggleSubtask: (questId: string, subtaskId: string) => void;
  onStartTiny: (questId: string) => void;
  onAddProject: (p: Omit<Project, 'id' | 'createdAt'>) => void;
  onUpdateProject: (p: Project) => void;
  onDeleteProject: (id: string) => void;
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function QuestsScreen({
  state,
  onAddQuest,
  onUpdateQuest,
  onDeleteQuest,
  onCompleteQuest,
  onReopenQuest,
  onClaimQuestReward,
  onToggleSubtask,
  onStartTiny,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
}: QuestsScreenProps) {
  const [view, setView] = useState<'quests' | 'projects'>('quests');

  const [activeType, setActiveType] = useState<'all' | QuestType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryKey>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'recent'>('priority');
  const [showCompleted, setShowCompleted] = useState(true);
  const [projectFilter, setProjectFilter] = useState<'all' | string>('all');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState<Quest | null>(null);
  const [presetProjectId, setPresetProjectId] = useState<string | undefined>(undefined);

  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectDeadline, setProjectDeadline] = useState('Dec 31, 2026');
  const [projectCategory, setProjectCategory] = useState<CategoryKey>('creativity');
  const [projectRewardTitle, setProjectRewardTitle] = useState('');
  const [projectRewardCoins, setProjectRewardCoins] = useState(100);
  const [projectCatFilter, setProjectCatFilter] = useState<'all' | CategoryKey>('all');

  const categoryKeys = Object.keys(state.categories);
  const activeCategoryFilter =
    categoryFilter === 'all' || state.categories[categoryFilter] ? categoryFilter : 'all';
  const activeProjectCatFilter =
    projectCatFilter === 'all' || state.categories[projectCatFilter] ? projectCatFilter : 'all';
  const activeProjectCategory = state.categories[projectCategory]
    ? projectCategory
    : categoryKeys[0] ?? '';

  const projectIsCompleted = (p: (typeof state.projects)[number]) => {
    const qs = state.quests.filter((q) => q.projectId === p.id);
    return !!p.completed || (qs.length > 0 && qs.every((q) => q.claimed));
  };
  const visibleProjects = state.projects
    .filter((p) => !projectIsCompleted(p))
    .filter((p) =>
      activeProjectCatFilter === 'all' ? true : p.category === activeProjectCatFilter
    );

  const filtered = state.quests
    .filter((q) => !q.claimed)
    .filter((q) => (activeType === 'all' ? true : q.type === activeType))
    .filter((q) => (activeCategoryFilter === 'all' ? true : q.category === activeCategoryFilter))
    .filter((q) => (difficultyFilter === 'all' ? true : q.difficulty === difficultyFilter))
    .filter((q) =>
      projectFilter === 'all'
        ? true
        : projectFilter === 'none'
          ? !q.projectId
          : q.projectId === projectFilter
    )
    .filter((q) => (showCompleted ? true : q.status !== 'completed'))
    .sort((a, b) => {
      // Finished quests keep their slot so nothing jumps when the claim unlocks.
      if (sortBy === 'priority') {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

  const openCount = state.quests.filter((q) => !q.claimed && q.status !== 'completed').length;

  const openDetailedAdd = (projectId?: string) => {
    setEditingQuest(null);
    setPresetProjectId(projectId);
    setDialogOpen(true);
  };

  const handleSaveDialog = (
    data: Omit<Quest, 'id' | 'createdAt' | 'status'>,
    existingId?: string
  ) => {
    if (existingId && editingQuest) {
      onUpdateQuest({ ...editingQuest, ...data });
    } else {
      onAddQuest(data);
    }
    setEditingQuest(null);
  };

  const openCreateProject = () => {
    setEditingProjectId(null);
    setProjectTitle('');
    setProjectDesc('');
    setProjectDeadline('Dec 31, 2026');
    setProjectCategory(categoryKeys[0] ?? 'creativity');
    setProjectRewardTitle('');
    setProjectRewardCoins(100);
    setProjectFormOpen(true);
  };

  const openEditProject = (project: Project) => {
    setEditingProjectId(project.id);
    setProjectTitle(project.title);
    setProjectDesc(project.description);
    setProjectDeadline(project.deadline);
    setProjectCategory(project.category);
    setProjectRewardTitle(project.bigReward?.title ?? '');
    setProjectRewardCoins(project.bigReward?.coins ?? 100);
    setProjectFormOpen(true);
  };

  const closeProjectForm = () => {
    setProjectFormOpen(false);
    setEditingProjectId(null);
  };

  const bigRewardInput = projectRewardTitle.trim()
    ? {
        title: projectRewardTitle.trim(),
        coins: Math.max(1, Math.round(projectRewardCoins)),
      }
    : undefined;

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectTitle.trim()) return;
    const fields = {
      title: projectTitle.trim(),
      description:
        projectDesc.trim() || 'No description yet. Add the proof this project must produce.',
      deadline: projectDeadline.trim() || 'No deadline',
      category: activeProjectCategory,
      bigReward: bigRewardInput,
    };
    const existing = editingProjectId
      ? state.projects.find((p) => p.id === editingProjectId)
      : undefined;
    if (existing) {
      onUpdateProject({ ...existing, ...fields });
    } else {
      onAddProject(fields);
    }
    closeProjectForm();
  };

  const activeProject = state.projects.find((p) => p.id === projectFilter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <section className="card" aria-label="Quest board header">
        <div className="quests-head">
          <div className="view-tabs" role="tablist" aria-label="Quest board views">
            <button
              type="button"
              role="tab"
              className="view-tab"
              aria-selected={view === 'quests'}
              onClick={() => setView('quests')}
            >
              <ListChecks size={16} aria-hidden="true" />
              Quests
              <span className="tab-count">{openCount}</span>
            </button>
            <button
              type="button"
              role="tab"
              className="view-tab"
              aria-selected={view === 'projects'}
              onClick={() => setView('projects')}
            >
              <FolderPlus size={16} aria-hidden="true" />
              Projects
              <span className="tab-count">
                {state.projects.filter((p) => {
                  const qs = state.quests.filter((q) => q.projectId === p.id);
                  return !(p.completed || (qs.length > 0 && qs.every((q) => q.claimed)));
                }).length}
              </span>
            </button>
          </div>

          {view === 'quests' ? (
            <button type="button" className="btn-primary" onClick={() => openDetailedAdd()}>
              <Plus size={16} aria-hidden="true" />
              Detailed Quest
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => (projectFormOpen ? closeProjectForm() : openCreateProject())}
              aria-expanded={projectFormOpen}
            >
              {projectFormOpen ? <X size={16} aria-hidden="true" /> : <FolderPlus size={16} aria-hidden="true" />}
              {projectFormOpen ? 'Close form' : 'New Project'}
            </button>
          )}
        </div>

        {view === 'quests' ? (
          <>
            <div className="tablist" role="tablist" aria-label="Quest types" style={{ marginBlockEnd: '14px' }}>
              {(
                [
                  { id: 'all', label: 'All Quests' },
                  { id: 'daily', label: 'Daily' },
                  { id: 'one-off', label: 'One-off' },
                  { id: 'long-term', label: 'Long-term' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={activeType === tab.id}
                  onClick={() => setActiveType(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="filter-row">
              <span className="muted filter-label">
                <SlidersHorizontal size={15} aria-hidden="true" />
                Filters
              </span>
              <select
                aria-label="Filter by project"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
              >
                <option value="all">All Projects</option>
                <option value="none">No Project</option>
                {state.projects
                  .filter((p) => {
                    const qs = state.quests.filter((q) => q.projectId === p.id);
                    return !(p.completed || (qs.length > 0 && qs.every((q) => q.claimed)));
                  })
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>

              <select
                aria-label="Filter by category"
                value={activeCategoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategoryKey)}
              >
                <option value="all">All Categories</option>
                {Object.values(state.categories).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by difficulty"
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as 'all' | Difficulty)}
              >
                <option value="all">All Difficulties</option>
                <option value="S">S — Small (15 XP)</option>
                <option value="M">M — Medium (30 XP)</option>
                <option value="E">E — Epic (60 XP)</option>
              </select>

              <button
                type="button"
                onClick={() => setSortBy((s) => (s === 'priority' ? 'recent' : 'priority'))}
              >
                <ArrowUpDown size={14} aria-hidden="true" />
                Sort: {sortBy === 'priority' ? 'Priority' : 'Newest'}
              </button>

              <button type="button" onClick={() => setShowCompleted((v) => !v)}>
                {showCompleted ? 'Hide finished' : 'Show finished'}
              </button>
            </div>
          </>
        ) : (
          <div className="filter-row">
            <span className="muted filter-label">
              <SlidersHorizontal size={15} aria-hidden="true" />
              Filter
            </span>
            <select
              aria-label="Filter projects by category"
              value={activeProjectCatFilter}
              onChange={(e) => setProjectCatFilter(e.target.value as 'all' | CategoryKey)}
            >
              <option value="all">All Categories</option>
              {Object.values(state.categories).map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <span className="muted" style={{ fontSize: '0.82rem' }}>
              {visibleProjects.length} project{visibleProjects.length === 1 ? '' : 's'}
            </span>
          </div>
        )}
      </section>

      {view === 'quests' ? (
        <section className="card" aria-label="Quest list">
          <div className="section-head">
            <h2 className="section-title">
              {activeProject ? activeProject.title : 'Quests'} ({filtered.length})
            </h2>
            {activeProject && (
              <button type="button" className="btn-ghost" onClick={() => setProjectFilter('all')}>
                Clear project filter
              </button>
            )}
          </div>
          <div className="quest-scroll-area">
            {filtered.map((q) => (
              <QuestCard
                key={q.id}
                quest={q}
                categoryLabel={state.categories[q.category]?.label}
                categoryColor={state.categories[q.category]?.color}
                projectTitle={state.projects.find((p) => p.id === q.projectId)?.title}
                onComplete={onCompleteQuest}
                onReopen={onReopenQuest}
                onClaim={onClaimQuestReward}
                onToggleSubtask={onToggleSubtask}
                onStartTiny={onStartTiny}
                onEdit={(quest) => {
                  setEditingQuest(quest);
                  setPresetProjectId(undefined);
                  setDialogOpen(true);
                }}
                onDelete={onDeleteQuest}
              />
            ))}
            {filtered.length === 0 && (
              <p className="muted" style={{ textAlign: 'center', paddingBlock: '24px' }}>
                No quests here. Change a filter, or add a detailed quest.
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="card" aria-label="Projects">
          <div className="section-head">
            <div>
              <h2 className="section-title">Projects</h2>
              <p className="muted" style={{ fontSize: '0.86rem' }}>
                A project groups quests under one description and one deadline.
              </p>
            </div>
          </div>

          {projectFormOpen && (
            <form className="project-form" onSubmit={handleSaveProject}>
              <label>
                <span>Project name *</span>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g., Portfolio Relaunch"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                />
              </label>
              <label>
                <span>Description</span>
                <textarea
                  rows={2}
                  placeholder="What proof must this project produce?"
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                />
              </label>
              <div className="project-form-grid">
                <label>
                  <span>Deadline</span>
                  <input
                    type="text"
                    placeholder="e.g., Dec 31, 2026"
                    value={projectDeadline}
                    onChange={(e) => setProjectDeadline(e.target.value)}
                  />
                </label>
                <label>
                  <span>Category</span>
                  <select
                    value={activeProjectCategory}
                    onChange={(e) => setProjectCategory(e.target.value as CategoryKey)}
                  >
                    {Object.values(state.categories).map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="project-form-grid">
                <label>
                  <span>Big reward (earned when finished)</span>
                  <input
                    type="text"
                    placeholder="e.g., Portfolio launch dinner"
                    value={projectRewardTitle}
                    onChange={(e) => setProjectRewardTitle(e.target.value)}
                  />
                </label>
                <label>
                  <span>Big reward coins</span>
                  <input
                    type="number"
                    min={1}
                    value={projectRewardCoins || ''}
                    onChange={(e) => setProjectRewardCoins(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" className="btn-primary">
                  <FolderPlus size={15} aria-hidden="true" />
                  {editingProjectId ? 'Save Project' : 'Create Project'}
                </button>
                {editingProjectId && (
                  <button type="button" className="btn-ghost" onClick={closeProjectForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="project-grid">
            {visibleProjects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                categoryColor={state.categories[p.category]?.color}
                quests={state.quests.filter((q) => q.projectId === p.id)}
                active={projectFilter === p.id}
                onSelect={() => {
                  setProjectFilter((cur) => (cur === p.id ? 'all' : p.id));
                  setView('quests');
                }}
                onAddQuest={() => openDetailedAdd(p.id)}
                onEdit={() => openEditProject(p)}
                onDelete={() => {
                  if (projectFilter === p.id) setProjectFilter('all');
                  onDeleteProject(p.id);
                }}
              />
            ))}
            {visibleProjects.length === 0 && (
              <p className="muted" style={{ gridColumn: '1 / -1', paddingBlock: '8px' }}>
                No projects yet. Create one to hold quests that share a deadline.
              </p>
            )}
          </div>
        </section>
      )}

      <QuestFormDialog
        open={dialogOpen}
        editingQuest={editingQuest}
        projects={state.projects}
        forgeRules={state.forgeRules}
        categories={state.categories}
        presetProjectId={presetProjectId}
        onClose={() => {
          setDialogOpen(false);
          setEditingQuest(null);
          setPresetProjectId(undefined);
        }}
        onSave={handleSaveDialog}
      />
    </div>
  );
}
