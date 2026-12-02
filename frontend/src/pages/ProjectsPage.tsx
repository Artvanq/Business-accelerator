import React, { useState } from 'react';
import { FolderKanban, Plus, CheckSquare, Square, Trash2, Calendar, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { PROJECT_STATUS_LABELS, formatCurrency, formatDate } from '../lib/format';
import { Badge, Button, EmptyState, Field, KpiCard, SlideOver, inputCls, selectCls, textareaCls, type BadgeTone } from '../components/ui';
import { useToast } from '../components/Toast';

const STATUS_TONE: Record<string, BadgeTone> = {
  planning: 'sky',
  active: 'emerald',
  on_hold: 'amber',
  completed: 'violet',
  cancelled: 'neutral',
};

export function ProjectsPage({
  projects,
  onReload,
}: {
  projects: any[];
  onReload: () => Promise<void>;
}) {
  const toast = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: '',
    client: '',
    budget: '',
    currency: 'EUR',
    dueDate: '',
    description: '',
  });

  const activeCount = projects.filter(p => p.status === 'active').length;
  const totalBudget = projects.reduce((s, p) => s + Number(p.budget || 0), 0);
  const avgProgress = projects.length
    ? Math.round(
        projects.reduce((s, p) => {
          const total = p.milestones?.length || 0;
          const done = (p.milestones || []).filter((m: any) => m.done).length;
          return s + (total ? (done / total) * 100 : 0);
        }, 0) / projects.length
      )
    : 0;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await api.post('/api/projects', {
        name: form.name.trim(),
        client: form.client.trim(),
        budget: Number(form.budget) || 0,
        currency: form.currency,
        dueDate: form.dueDate || undefined,
        description: form.description.trim(),
      });
      toast('Проект создан');
      setForm({ name: '', client: '', budget: '', currency: 'EUR', dueDate: '', description: '' });
      setCreateOpen(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function addMilestone(projectId: string) {
    const title = (milestoneInputs[projectId] || '').trim();
    if (!title) return;
    try {
      await api.post(`/api/projects/${projectId}/milestones`, { title });
      setMilestoneInputs(prev => ({ ...prev, [projectId]: '' }));
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function toggleMilestone(projectId: string, milestoneId: string) {
    try {
      await api.post(`/api/projects/${projectId}/milestones/${milestoneId}/toggle`, {});
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function changeStatus(projectId: string, status: string) {
    try {
      await api.post(`/api/projects/${projectId}/status`, { status });
      toast('Статус обновлён');
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function removeProject(projectId: string) {
    try {
      await api.del(`/api/projects/${projectId}`);
      toast('Проект удалён');
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Всего проектов" value={projects.length} icon={<FolderKanban className="w-4 h-4" />} />
        <KpiCard label="Активных" value={activeCount} tone="emerald" />
        <KpiCard label="Средний прогресс" value={`${avgProgress}%`} tone="sky" />
        <KpiCard label="Суммарный бюджет" value={formatCurrency(totalBudget, 'EUR')} icon={<Wallet className="w-4 h-4" />} tone="violet" />
      </div>

      <div className="flex items-center justify-between">
        <div className="text-xs text-zinc-500">Отслеживайте этапы и бюджеты по каждому клиентскому или внутреннему проекту</div>
        <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="w-3.5 h-3.5" /> Новый проект
        </Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title="Проектов пока нет"
          description="Создайте проект с этапами, бюджетом и сроком, чтобы видеть реальный прогресс выполнения."
          action={
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Создать проект
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map(project => {
            const milestones = project.milestones || [];
            const doneCount = milestones.filter((m: any) => m.done).length;
            const pct = milestones.length ? Math.round((doneCount / milestones.length) * 100) : 0;

            return (
              <div key={project.id} className="surface-card rounded-xl p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {project.name}
                      </h3>
                      <Badge tone={STATUS_TONE[project.status] || 'neutral'}>
                        {PROJECT_STATUS_LABELS[project.status] || project.status}
                      </Badge>
                    </div>
                    {project.client && (
                      <div className="text-xs text-zinc-500 mt-0.5">Клиент: {project.client}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={project.status}
                      onChange={e => changeStatus(project.id, e.target.value)}
                      className="h-7 rounded-md border border-zinc-200 dark:border-zinc-800 bg-transparent px-2 text-xs text-zinc-600 dark:text-zinc-300"
                    >
                      {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k} className="bg-zinc-900">
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeProject(project.id)}
                      aria-label="Удалить проект"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500">
                      Этапы: <strong className="text-zinc-900 dark:text-zinc-100 tabular-nums">{doneCount}/{milestones.length}</strong>
                    </span>
                    <span className="font-mono text-emerald-500 tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Metadata */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
                  {Number(project.budget) > 0 && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Wallet className="w-3.5 h-3.5 text-zinc-400" />
                      {formatCurrency(project.budget, project.currency || 'EUR')}
                    </span>
                  )}
                  {project.dueDate && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                      Срок: {formatDate(project.dueDate)}
                    </span>
                  )}
                </div>

                {/* Milestones */}
                <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-white/[0.05]">
                  {milestones.map((m: any) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(project.id, m.id)}
                      className="w-full flex items-center gap-2 py-1 text-left text-xs hover:text-emerald-500 transition-colors cursor-pointer"
                    >
                      {m.done ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      )}
                      <span className={m.done ? 'line-through text-zinc-500' : 'text-zinc-800 dark:text-zinc-200'}>
                        {m.title}
                      </span>
                    </button>
                  ))}

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      value={milestoneInputs[project.id] || ''}
                      onChange={e =>
                        setMilestoneInputs(prev => ({ ...prev, [project.id]: e.target.value }))
                      }
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addMilestone(project.id);
                        }
                      }}
                      placeholder="Добавить этап…"
                      className={`${inputCls} h-8 text-xs`}
                    />
                    <Button variant="secondary" size="sm" onClick={() => addMilestone(project.id)}>
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SlideOver
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новый проект"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Отмена</Button>
            <Button variant="primary" loading={saving} onClick={handleCreate}>Создать</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Название проекта">
            <input required autoFocus value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Редизайн сайта и SEO" className={inputCls} />
          </Field>
          <Field label="Клиент">
            <input value={form.client} onChange={e => setForm({ ...form, client: e.target.value })} placeholder="Название компании" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Бюджет">
              <input type="number" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} placeholder="2500" className={inputCls} />
            </Field>
            <Field label="Валюта">
              <select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} className={selectCls}>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="UAH">UAH</option>
                <option value="RUB">RUB</option>
              </select>
            </Field>
          </div>
          <Field label="Срок сдачи">
            <input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Описание">
            <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className={textareaCls} />
          </Field>
        </form>
      </SlideOver>
    </div>
  );
}
