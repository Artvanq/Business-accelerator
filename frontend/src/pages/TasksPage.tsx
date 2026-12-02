import React, { useMemo, useState } from 'react';
import {
  Search,
  List,
  Kanban,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Check,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { AREA_LABELS, TASK_STATUS_LABELS, formatRelativeDue } from '../lib/format';
import { Badge, Button, EmptyState, Field, SlideOver, inputCls, selectCls, textareaCls, type BadgeTone } from '../components/ui';
import { useToast } from '../components/Toast';

const STATUS_TONE: Record<string, BadgeTone> = {
  scheduled: 'sky',
  review: 'amber',
  revision: 'rose',
  approved: 'violet',
  done: 'emerald',
  cancelled: 'neutral',
};

const KANBAN_COLS = ['scheduled', 'review', 'revision', 'approved', 'done'] as const;

export function TasksPage({
  tasks,
  onReload,
  openCreateSignal,
}: {
  tasks: any[];
  onReload: () => Promise<void>;
  openCreateSignal: number;
}) {
  const toast = useToast();
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');
  const [area, setArea] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [selected, setSelected] = useState<any | null>(null);
  const [draftEdit, setDraftEdit] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    area: 'ops',
    due: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
    repeat: 0,
    aiEnabled: false,
  });

  React.useEffect(() => {
    if (openCreateSignal > 0) setCreateOpen(true);
  }, [openCreateSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tasks || [])
      .filter(t => {
        if (area && t.area !== area) return false;
        if (statusFilter === 'active' && ['done', 'cancelled'].includes(t.status)) return false;
        if (statusFilter === 'review' && t.status !== 'review') return false;
        if (statusFilter === 'done' && t.status !== 'done') return false;
        if (q && !t.title.toLowerCase().includes(q) && !(t.draft || '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (a.due || 0) - (b.due || 0));
  }, [tasks, area, statusFilter, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await api.post('/api/tasks', {
        title: form.title.trim(),
        area: form.area,
        due: form.due,
        repeat: Number(form.repeat),
        aiEnabled: form.aiEnabled,
      });
      toast('Задача создана');
      setForm({ ...form, title: '' });
      setCreateOpen(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function patchTask(task: any, payload: Record<string, any>, successMsg: string) {
    setSaving(true);
    try {
      const updated = await api.patch(`/api/tasks/${task.id}`, payload);
      toast(successMsg);
      if (selected?.id === task.id) {
        setSelected(updated);
        setDraftEdit(updated.draft || '');
      }
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const openDetail = (task: any) => {
    setSelected(task);
    setDraftEdit(task.draft || '');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Поиск задач и черновиков…"
              className={`${inputCls} pl-8 h-8`}
            />
          </div>

          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
            {[
              ['active', 'Активные'],
              ['review', 'На проверке'],
              ['done', 'Готово'],
              ['all', 'Все'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === val
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            value={area}
            onChange={e => setArea(e.target.value)}
            className="h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-700 dark:text-zinc-200 focus:outline-none"
          >
            <option value="">Все направления</option>
            {Object.entries(AREA_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`px-2.5 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                view === 'list'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Список
            </button>
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`px-2.5 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                view === 'kanban'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" /> Канбан
            </button>
          </div>
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Новая задача
          </Button>
        </div>
      </div>

      {/* Content */}
      {view === 'list' ? (
        filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="Задач по фильтру нет"
            description="Создайте задачу вручную или сбросьте фильтры — все запланированные работы появятся здесь."
            action={
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Создать задачу
              </Button>
            }
          />
        ) : (
          <div className="surface-card rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/[0.05]">
            {filtered.map(task => {
              const due = formatRelativeDue(task.due);
              return (
                <div
                  key={task.id}
                  onClick={() => openDetail(task)}
                  className="px-4 py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.025] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        task.status === 'done'
                          ? 'bg-emerald-500'
                          : task.status === 'review'
                            ? 'bg-amber-500'
                            : task.status === 'revision'
                              ? 'bg-rose-500'
                              : 'bg-sky-500'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {task.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-zinc-500">
                        <span>{AREA_LABELS[task.area] || task.area}</span>
                        {task.aiEnabled && (
                          <span className="inline-flex items-center gap-0.5 text-violet-400">
                            <Sparkles className="w-3 h-3" /> ИИ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs tabular-nums flex items-center gap-1 ${
                        due.overdue && task.status !== 'done'
                          ? 'text-rose-500 font-medium'
                          : 'text-zinc-500'
                      }`}
                    >
                      {due.overdue && task.status !== 'done' ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {due.text}
                    </span>
                    <Badge tone={STATUS_TONE[task.status] || 'neutral'}>
                      {TASK_STATUS_LABELS[task.status] || task.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {KANBAN_COLS.map(col => {
            const colTasks = (tasks || []).filter(t => {
              if (t.status !== col) return false;
              if (area && t.area !== area) return false;
              if (search.trim() && !t.title.toLowerCase().includes(search.trim().toLowerCase())) return false;
              return true;
            });
            return (
              <div
                key={col}
                className="w-[272px] shrink-0 rounded-xl bg-zinc-100/70 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-white/[0.05] p-2.5 flex flex-col gap-2 min-h-[420px]"
              >
                <div className="flex items-center justify-between px-1.5 py-1">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    {TASK_STATUS_LABELS[col]}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500 tabular-nums">{colTasks.length}</span>
                </div>
                <div className="space-y-2 flex-1">
                  {colTasks.length === 0 ? (
                    <div className="h-24 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-[11px] text-zinc-400">
                      Пусто
                    </div>
                  ) : (
                    colTasks.map(task => {
                      const due = formatRelativeDue(task.due);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => openDetail(task)}
                          className="w-full text-left surface-card rounded-lg p-3 hover:border-emerald-500/40 transition-all cursor-pointer space-y-2"
                        >
                          <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2">
                            {task.title}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <Badge tone="neutral">{AREA_LABELS[task.area] || task.area}</Badge>
                            <span className={due.overdue && col !== 'done' ? 'text-rose-500 font-medium' : 'text-zinc-500'}>
                              {due.text}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Task SlideOver */}
      <SlideOver
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новая задача"
        subtitle="Планирование работы с опциональной подготовкой черновика через ИИ"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button variant="primary" loading={saving} onClick={handleCreate}>
              Создать задачу
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Название задачи">
            <input
              required
              autoFocus
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Например: Подготовить коммерческое предложение для клиента"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Направление">
              <select
                value={form.area}
                onChange={e => setForm({ ...form, area: e.target.value })}
                className={selectCls}
              >
                {Object.entries(AREA_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Срок выполнения">
              <input
                type="date"
                value={form.due}
                onChange={e => setForm({ ...form, due: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Повторение">
            <select
              value={form.repeat}
              onChange={e => setForm({ ...form, repeat: Number(e.target.value) })}
              className={selectCls}
            >
              <option value={0}>Однократно</option>
              <option value={1}>Ежедневно</option>
              <option value={7}>Еженедельно</option>
              <option value={30}>Ежемесячно</option>
            </select>
          </Field>
          <label className="flex items-center gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.aiEnabled}
              onChange={e => setForm({ ...form, aiEnabled: e.target.checked })}
              className="rounded accent-emerald-500"
            />
            <div>
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Сгенерировать черновик через ИИ
              </div>
              <div className="text-[11px] text-zinc-500">
                Автоматически подготовит текст по шаблону направления
              </div>
            </div>
          </label>
        </form>
      </SlideOver>

      {/* Task Detail SlideOver */}
      <SlideOver
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={
          selected
            ? `${AREA_LABELS[selected.area] || selected.area} · ${TASK_STATUS_LABELS[selected.status] || selected.status}`
            : ''
        }
        width="max-w-2xl"
        footer={
          selected && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {selected.status === 'scheduled' && (
                  <Button
                    variant="danger"
                    size="sm"
                    loading={saving}
                    onClick={() => patchTask(selected, { cancel: true }, 'Задача отменена')}
                  >
                    <XCircle className="w-3.5 h-3.5" /> Отменить
                  </Button>
                )}
                {selected.status === 'review' && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={saving}
                    onClick={() =>
                      patchTask(
                        selected,
                        { decision: 'approve', draft: draftEdit, baseDraft: selected.draft },
                        'Задача утверждена'
                      )
                    }
                  >
                    <Check className="w-3.5 h-3.5" /> Утвердить
                  </Button>
                )}
                {selected.status === 'revision' && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={saving}
                    onClick={() =>
                      patchTask(
                        selected,
                        { decision: 'resubmit', draft: draftEdit, baseDraft: selected.draft },
                        'Отправлено повторно на проверку'
                      )
                    }
                  >
                    <Check className="w-3.5 h-3.5" /> На проверку
                  </Button>
                )}
                {selected.status === 'review' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={saving}
                    onClick={() =>
                      patchTask(selected, { decision: 'revise', note: 'Отправлено на доработку' }, 'Отправлено на доработку')
                    }
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> На доработку
                  </Button>
                )}
                {(selected.status === 'approved' ||
                  (selected.status === 'review' && !['social', 'deals'].includes(selected.area))) && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={saving}
                    onClick={() => patchTask(selected, { complete: true }, 'Задача выполнена')}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Завершить
                  </Button>
                )}
              </div>
              {!['approved', 'done', 'cancelled'].includes(selected.status) && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={saving}
                  onClick={() =>
                    patchTask(selected, { draft: draftEdit, baseDraft: selected.draft }, 'Черновик сохранён')
                  }
                >
                  Сохранить черновик
                </Button>
              )}
            </div>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS_TONE[selected.status] || 'neutral'}>
                {TASK_STATUS_LABELS[selected.status] || selected.status}
              </Badge>
              <Badge tone="neutral">{AREA_LABELS[selected.area] || selected.area}</Badge>
              <Badge tone="neutral">Срок: {formatRelativeDue(selected.due).text}</Badge>
            </div>
            <Field label="Рабочий черновик">
              <textarea
                rows={14}
                value={draftEdit}
                disabled={['approved', 'done', 'cancelled'].includes(selected.status)}
                onChange={e => setDraftEdit(e.target.value)}
                className={`${textareaCls} font-mono text-xs leading-relaxed`}
              />
            </Field>
          </div>
        )}
      </SlideOver>
    </div>
  );
}
