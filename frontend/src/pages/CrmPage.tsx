import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Search,
  Plus,
  Kanban,
  BarChart3,
  GripVertical,
  Building2,
  Mail,
  ArrowRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { DEAL_STAGE_LABELS, formatCurrency, formatNumber } from '../lib/format';
import { Badge, Button, Field, KpiCard, SlideOver, inputCls, selectCls, textareaCls } from '../components/ui';
import { useToast } from '../components/Toast';

const STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
const STAGE_DOT: Record<string, string> = {
  lead: 'bg-sky-400',
  qualified: 'bg-indigo-400',
  proposal: 'bg-violet-400',
  negotiation: 'bg-amber-400',
  won: 'bg-emerald-400',
  lost: 'bg-rose-400',
};
const STAGE_HEX: Record<string, string> = {
  lead: '#38bdf8',
  qualified: '#818cf8',
  proposal: '#a78bfa',
  negotiation: '#f59e0b',
  won: '#10b981',
  lost: '#f43f5e',
};

export function CrmPage({
  deals,
  currency = 'EUR',
  onReload,
  openCreateSignal,
}: {
  deals: any[];
  currency?: string;
  onReload: () => Promise<void>;
  openCreateSignal: number;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<'board' | 'analytics'>('board');
  const [search, setSearch] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState<any>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    client: '',
    contact: '',
    stage: 'lead',
    amount: '',
    currency: 'EUR',
    notes: '',
  });

  useEffect(() => {
    if (openCreateSignal > 0) openNew();
  }, [openCreateSignal]);

  useEffect(() => {
    if (tab !== 'analytics') return;
    api
      .post('/api/deals/analytics', { days })
      .then(setAnalytics)
      .catch(() => {});
  }, [tab, days, deals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deals || [];
    return (deals || []).filter(
      d =>
        (d.title || '').toLowerCase().includes(q) ||
        (d.client || '').toLowerCase().includes(q) ||
        (d.contact || '').toLowerCase().includes(q)
    );
  }, [deals, search]);

  function openNew(stage = 'lead') {
    setEditing(null);
    setForm({ title: '', client: '', contact: '', stage, amount: '', currency: 'EUR', notes: '' });
    setDrawerOpen(true);
  }

  function openEdit(deal: any) {
    setEditing(deal);
    setForm({
      title: deal.title || '',
      client: deal.client || '',
      contact: deal.contact || '',
      stage: deal.stage || 'lead',
      amount: deal.amount ? String(deal.amount) : '',
      currency: deal.currency || 'EUR',
      notes: deal.notes || '',
    });
    setDrawerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload: any = {
        title: form.title.trim(),
        client: form.client.trim(),
        contact: form.contact.trim(),
        stage: form.stage,
        amount: form.amount ? Number(form.amount) : 0,
        currency: form.currency,
        notes: form.notes.trim(),
      };
      if (editing) {
        payload.version = editing.version;
        await api.put(`/api/deals/${editing.id}`, payload);
        toast('Сделка обновлена');
      } else {
        await api.post('/api/deals', payload);
        toast('Сделка создана');
      }
      setDrawerOpen(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function moveDealToStage(dealId: string, newStage: string) {
    const deal = deals.find(d => d.id === dealId);
    if (!deal || deal.stage === newStage) return;
    try {
      await api.put(`/api/deals/${deal.id}`, {
        title: deal.title,
        client: deal.client || '',
        contact: deal.contact || '',
        stage: newStage,
        amount: Number(deal.amount || 0),
        currency: deal.currency || 'EUR',
        notes: deal.notes || '',
        version: deal.version,
      });
      toast(`Перемещено в «${DEAL_STAGE_LABELS[newStage]}»`);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  const stageChartData = useMemo(() => {
    return STAGES.map(st => {
      const list = (deals || []).filter(d => d.stage === st);
      return {
        stage: st,
        name: DEAL_STAGE_LABELS[st],
        count: list.length,
        amount: list.reduce((s, d) => s + Number(d.amount || 0), 0),
      };
    });
  }, [deals]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
            <button
              type="button"
              onClick={() => setTab('board')}
              className={`px-3 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'board'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" /> Воронка
            </button>
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className={`px-3 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'analytics'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Аналитика
            </button>
          </div>

          {tab === 'board' ? (
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Поиск по названию, клиенту или контакту…"
                className={`${inputCls} pl-8 h-8`}
              />
            </div>
          ) : (
            <select
              value={days}
              onChange={e => setDays(Number(e.target.value))}
              className="h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-700 dark:text-zinc-200"
            >
              <option value={30}>За 30 дней</option>
              <option value={90}>За 90 дней</option>
              <option value={365}>За год</option>
              <option value={0}>За всё время</option>
            </select>
          )}
        </div>

        <Button variant="primary" size="sm" onClick={() => openNew()}>
          <Plus className="w-3.5 h-3.5" /> Новая сделка
        </Button>
      </div>

      {tab === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {STAGES.map(stage => {
            const colDeals = filtered.filter(d => d.stage === stage);
            const sum = colDeals.reduce((s, d) => s + Number(d.amount || 0), 0);
            const isOver = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={e => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage(s => (s === stage ? null : s))}
                onDrop={e => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData('text/plain') || dragId;
                  if (id) void moveDealToStage(id, stage);
                  setDragId(null);
                }}
                className={`w-[264px] shrink-0 rounded-xl border p-2.5 flex flex-col gap-2 min-h-[460px] transition-colors ${
                  isOver
                    ? 'bg-emerald-500/[0.06] border-emerald-500/45'
                    : 'bg-zinc-100/70 dark:bg-zinc-900/45 border-zinc-200/70 dark:border-white/[0.05]'
                }`}
              >
                <div className="px-1.5 py-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${STAGE_DOT[stage]}`} />
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                      {DEAL_STAGE_LABELS[stage]}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500 tabular-nums">{colDeals.length}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNew(stage)}
                    title="Добавить сделку на этот этап"
                    className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {sum > 0 && (
                  <div className="px-1.5 text-[11px] font-mono text-zinc-500 tabular-nums">
                    {formatCurrency(sum, colDeals[0]?.currency || 'EUR')}
                  </div>
                )}

                <div className="space-y-2 flex-1">
                  {colDeals.length === 0 ? (
                    <div className="h-24 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-[11px] text-zinc-400">
                      Перетащите сделку сюда
                    </div>
                  ) : (
                    colDeals.map(deal => (
                      <div
                        key={deal.id}
                        draggable
                        onDragStart={e => {
                          setDragId(deal.id);
                          e.dataTransfer.setData('text/plain', deal.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setDragOverStage(null);
                        }}
                        onClick={() => openEdit(deal)}
                        className="surface-card rounded-lg p-3 hover:border-emerald-500/40 transition-all cursor-grab active:cursor-grabbing space-y-2 group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
                            {deal.title}
                          </div>
                          <GripVertical className="w-3.5 h-3.5 text-zinc-400 opacity-0 group-hover:opacity-100 shrink-0 mt-0.5 transition-opacity" />
                        </div>
                        {(deal.client || deal.contact) && (
                          <div className="space-y-0.5 text-[11px] text-zinc-500">
                            {deal.client && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Building2 className="w-3 h-3 shrink-0" />
                                <span className="truncate">{deal.client}</span>
                              </div>
                            )}
                            {deal.contact && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Mail className="w-3 h-3 shrink-0" />
                                <span className="truncate">{deal.contact}</span>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-white/[0.05]">
                          <span className="text-xs font-semibold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {Number(deal.amount) > 0
                              ? formatCurrency(deal.amount, deal.currency || 'EUR')
                              : 'Без суммы'}
                          </span>
                          <ArrowRight className="w-3 h-3 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Всего сделок" value={formatNumber(analytics?.total ?? deals.length)} />
            <KpiCard
              label="Открытых в работе"
              value={formatNumber(analytics?.open ?? deals.filter(d => !['won', 'lost'].includes(d.stage)).length)}
              tone="sky"
            />
            <KpiCard
              label="Выиграно"
              value={formatNumber(analytics?.won ?? deals.filter(d => d.stage === 'won').length)}
              sub={analytics?.winRate != null ? `Конверсия: ${Math.round(analytics.winRate * 100)}%` : 'Нет закрытых сделок'}
              tone="emerald"
            />
            <KpiCard
              label="Проиграно"
              value={formatNumber(analytics?.lost ?? deals.filter(d => d.stage === 'lost').length)}
              tone="rose"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 surface-card rounded-xl p-5">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-4">
                Распределение по этапам воронки
              </h3>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.14)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: '#141418',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 10,
                        fontSize: 12,
                        color: '#f4f4f5',
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={32}>
                      {stageChartData.map(entry => (
                        <Cell key={entry.stage} fill={STAGE_HEX[entry.stage]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 surface-card rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-200/70 dark:border-white/[0.06]">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Сводка по этапам</h3>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-zinc-500">
                    <th className="text-left font-medium px-5 py-2.5">Этап</th>
                    <th className="text-right font-medium px-3 py-2.5">Сделок</th>
                    <th className="text-right font-medium px-5 py-2.5">Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                  {stageChartData.map(row => (
                    <tr key={row.stage}>
                      <td className="px-5 py-2.5 font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${STAGE_DOT[row.stage]}`} />
                        {row.name}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                        {row.count}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrency(row.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Deal SlideOver */}
      <SlideOver
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? editing.title : 'Новая сделка'}
        subtitle={editing ? `Этап: ${DEAL_STAGE_LABELS[editing.stage]}` : 'Добавление сделки в воронку продаж'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDrawerOpen(false)}>Отмена</Button>
            <Button variant="primary" loading={saving} onClick={handleSave}>
              {editing ? 'Сохранить' : 'Создать сделку'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Название сделки">
            <input required autoFocus value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Уборка офиса 400 м² (годовой контракт)" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Клиент / Компания">
              <input value={form.client} onChange={e => setForm({ ...form, client: e.target.value })} placeholder="ООО Ромашка" className={inputCls} />
            </Field>
            <Field label="Контакт (email / телефон)">
              <input value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="info@company.de" className={inputCls} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Этап">
              <select value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })} className={selectCls}>
                {STAGES.map(st => (
                  <option key={st} value={st}>{DEAL_STAGE_LABELS[st]}</option>
                ))}
              </select>
            </Field>
            <Field label="Сумма">
              <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="1500" className={inputCls} />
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
          <Field label="Заметки">
            <textarea rows={4} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Условия, детали переговоров, следующий шаг…" className={textareaCls} />
          </Field>
        </form>
      </SlideOver>
    </div>
  );
}
