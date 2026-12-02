import React, { useMemo } from 'react';
import {
  AreaChart,
  Area,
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
  Wallet,
  Briefcase,
  CheckSquare,
  Calendar,
  ArrowUpRight,
  AlertCircle,
  CheckCircle2,
  Database,
  Plus,
  Sparkles,
  Bot,
  Globe,
  Cpu,
} from 'lucide-react';
import type { RouteId } from '../types';
import { Badge, Button, KpiCard } from '../components/ui';
import { DEAL_STAGE_LABELS, formatCurrency, formatDate, formatNumber, formatRelativeDue } from '../lib/format';

const STAGE_COLORS: Record<string, string> = {
  lead: '#38bdf8',
  qualified: '#818cf8',
  proposal: '#a78bfa',
  negotiation: '#f59e0b',
  won: '#10b981',
  lost: '#f43f5e',
};

export function OverviewPage({
  data,
  currency = 'EUR',
  onNavigate,
  onSeedDemo,
  onQuickCreate,
  seeding,
}: {
  data: {
    tasks: any[];
    deals: any[];
    finance: any;
    bookings: any[];
    projects: any[];
    telemetry: any;
    autonomous: any;
  };
  currency?: string;
  onNavigate: (r: RouteId) => void;
  onSeedDemo: () => void;
  onQuickCreate: (kind: 'new-task' | 'new-deal' | 'new-invoice') => void;
  seeding: boolean;
}) {
  const now = Date.now();

  const openDeals = useMemo(
    () => (data.deals || []).filter(d => !['won', 'lost'].includes(d.stage)),
    [data.deals]
  );
  const pipelineTotal = useMemo(
    () => openDeals.reduce((s, d) => s + Number(d.amount || 0), 0),
    [openDeals]
  );
  const activeTasks = useMemo(
    () => (data.tasks || []).filter(t => !['done', 'cancelled'].includes(t.status)),
    [data.tasks]
  );
  const overdueTasks = useMemo(
    () => activeTasks.filter(t => t.due && t.due < now),
    [activeTasks, now]
  );
  const overdueInvoices = useMemo(
    () => (data.finance?.invoices || []).filter((i: any) => i.effectiveStatus === 'overdue'),
    [data.finance]
  );
  const upcomingMeetings = useMemo(
    () =>
      (data.bookings || [])
        .filter((b: any) => b.status === 'confirmed' && b.startMs >= now)
        .sort((a: any, b: any) => a.startMs - b.startMs),
    [data.bookings, now]
  );

  // The ledger already records income when an invoice is paid.
  const cashflowSeries = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    const push = (dateStr: string | number | undefined, income: number, expense: number) => {
      if (!dateStr) return;
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(d);
      const cur = map.get(key) || { month: label, income: 0, expense: 0 };
      cur.income += income;
      cur.expense += expense;
      map.set(key, cur);
    };
    for (const tx of data.finance?.transactions || []) {
      const amt = Number(tx.amount || 0);
      if (tx.type === 'income') push(tx.date || tx.createdAt, amt, 0);
      else push(tx.date || tx.createdAt, 0, amt);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => v);
  }, [data.finance]);

  const funnelSeries = useMemo(() => {
    const order = ['lead', 'qualified', 'proposal', 'negotiation', 'won'];
    return order.map(stage => {
      const list = (data.deals || []).filter(d => d.stage === stage);
      return {
        stage,
        name: DEAL_STAGE_LABELS[stage],
        count: list.length,
        amount: list.reduce((s, d) => s + Number(d.amount || 0), 0),
      };
    });
  }, [data.deals]);

  const attentionItems = useMemo(() => {
    const out: Array<{ id: string; title: string; detail: string; tone: 'rose' | 'amber'; route: RouteId }> = [];
    for (const inv of overdueInvoices.slice(0, 4)) {
      out.push({
        id: 'inv-' + inv.id,
        title: `Счёт ${inv.number} · ${inv.client}`,
        detail: `Просрочен · ${formatCurrency(inv.total, inv.currency)}`,
        tone: 'rose',
        route: 'finance',
      });
    }
    for (const task of activeTasks.filter(t => t.status === 'review' || (t.due && t.due < now)).slice(0, 5)) {
      const rel = formatRelativeDue(task.due);
      out.push({
        id: 'task-' + task.id,
        title: task.title,
        detail: task.status === 'review' ? 'Ждёт проверки' : rel.text,
        tone: rel.overdue ? 'rose' : 'amber',
        route: 'tasks',
      });
    }
    return out.slice(0, 6);
  }, [overdueInvoices, activeTasks, now]);

  const isCompletelyEmpty =
    (data.tasks?.length || 0) === 0 &&
    (data.deals?.length || 0) === 0 &&
    (data.finance?.invoices?.length || 0) === 0;

  const summary = data.finance?.summary || {};
  const aiProviders = (data.telemetry?.aiProviders || []).filter((p: any) => p.configured);

  return (
    <div className="space-y-6">
      {isCompletelyEmpty && (
        <div className="surface-card rounded-xl p-4 border-emerald-500/25 bg-gradient-to-r from-emerald-500/[0.06] via-transparent to-violet-500/[0.05] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Рабочее пространство готово к работе
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Создайте первую сделку или загрузите демо-данные, чтобы сразу увидеть живые графики и воронки.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => onQuickCreate('new-deal')}>
              <Plus className="w-3.5 h-3.5" />
              Новая сделка
            </Button>
            <Button variant="primary" size="sm" loading={seeding} onClick={onSeedDemo}>
              <Database className="w-3.5 h-3.5" />
              Загрузить демо-данные
            </Button>
          </div>
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Выручка (чистая прибыль)"
          value={formatCurrency(summary.revenue || 0, currency)}
          sub={`Прибыль: ${formatCurrency(summary.profit || 0, currency)} · Неоплачено: ${formatCurrency(summary.unpaidTotal || 0, currency)}`}
          icon={<Wallet className="w-4 h-4" />}
          tone="emerald"
          onClick={() => onNavigate('finance')}
        />
        <KpiCard
          label="Воронка сделок"
          value={formatCurrency(pipelineTotal, currency)}
          sub={`${formatNumber(openDeals.length)} открытых из ${formatNumber(data.deals?.length || 0)} сделок`}
          icon={<Briefcase className="w-4 h-4" />}
          tone="sky"
          onClick={() => onNavigate('crm')}
        />
        <KpiCard
          label="Активные задачи"
          value={formatNumber(activeTasks.length)}
          sub={overdueTasks.length ? `${overdueTasks.length} просрочено` : 'Просроченных нет'}
          icon={<CheckSquare className="w-4 h-4" />}
          tone={overdueTasks.length ? 'rose' : 'amber'}
          onClick={() => onNavigate('tasks')}
        />
        <KpiCard
          label="Проекты и встречи"
          value={formatNumber(data.projects?.length || 0)}
          sub={`Ближайших встреч: ${upcomingMeetings.length}`}
          icon={<Calendar className="w-4 h-4" />}
          tone="violet"
          onClick={() => onNavigate('projects')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Денежный поток</h2>
              <p className="text-xs text-zinc-500">Поступления и расходы по месяцам</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('finance')}>
              Финансы <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="h-[220px] w-full">
            {cashflowSeries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-zinc-500 gap-2 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
                <span>Нет финансовых операций для графика</span>
                <Button variant="secondary" size="sm" onClick={() => onQuickCreate('new-invoice')}>
                  <Plus className="w-3.5 h-3.5" /> Выставить первый счёт
                </Button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashflowSeries} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.14)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#141418',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: '#f4f4f5',
                    }}
                    formatter={(val: any, name: any) => [
                      formatCurrency(Number(val), currency),
                      name === 'income' ? 'Доход' : 'Расход',
                    ]}
                  />
                  <Area type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2} fill="url(#incGrad)" />
                  <Area type="monotone" dataKey="expense" stroke="#f43f5e" strokeWidth={2} fill="url(#expGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 surface-card rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Воронка продаж</h2>
              <p className="text-xs text-zinc-500">Распределение сделок по этапам</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('crm')}>
              CRM <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          <div className="h-[220px] w-full">
            {(data.deals?.length || 0) === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-zinc-500 gap-2 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
                <span>Воронка пока пуста</span>
                <Button variant="secondary" size="sm" onClick={() => onQuickCreate('new-deal')}>
                  <Plus className="w-3.5 h-3.5" /> Добавить сделку
                </Button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelSeries} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.12)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={94} tick={{ fontSize: 11, fill: '#a1a1aa' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{
                      background: '#141418',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: '#f4f4f5',
                    }}
                    formatter={(val: any, _name: any, item: any) => [
                      `${val} шт. (${formatCurrency(item?.payload?.amount || 0, currency)})`,
                      'Сделки',
                    ]}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20}>
                    {funnelSeries.map(entry => (
                      <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] || '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Требует внимания</h2>
            <Badge tone={attentionItems.length ? 'amber' : 'emerald'}>
              {attentionItems.length ? `${attentionItems.length} событий` : 'Всё под контролем'}
            </Badge>
          </div>
          {attentionItems.length === 0 ? (
            <div className="py-8 flex flex-col items-center justify-center text-center gap-1.5 text-xs text-zinc-500">
              <CheckCircle2 className="w-6 h-6 text-emerald-500/70" />
              <span>Просроченных счетов и горящих задач нет</span>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {attentionItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="w-full py-2.5 px-2 -mx-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AlertCircle
                      className={`w-4 h-4 shrink-0 ${item.tone === 'rose' ? 'text-rose-500' : 'text-amber-500'}`}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-zinc-500 truncate">{item.detail}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-emerald-500 transition-colors shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 surface-card rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
              Состояние систем
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('autonomous')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 dark:bg-white/[0.025] border border-zinc-200/70 dark:border-white/[0.05] hover:border-emerald-500/30 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Bot className="w-3.5 h-3.5 text-emerald-500" />
                  Авто-бэклинки 24/7
                </span>
                <Badge tone={data.autonomous?.running ? 'emerald' : 'neutral'}>
                  {data.autonomous?.running ? 'Работает' : 'Остановлен'}
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 dark:bg-white/[0.025] border border-zinc-200/70 dark:border-white/[0.05] hover:border-emerald-500/30 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Cpu className="w-3.5 h-3.5 text-violet-500" />
                  Провайдеры ИИ
                </span>
                <Badge tone={aiProviders.length ? 'emerald' : 'amber'}>
                  {aiProviders.length ? `${aiProviders.length} актив.` : 'Настроить'}
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('promo')}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 dark:bg-white/[0.025] border border-zinc-200/70 dark:border-white/[0.05] hover:border-emerald-500/30 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Globe className="w-3.5 h-3.5 text-sky-500" />
                  Search Console
                </span>
                <Badge tone={data.telemetry?.searchConsoleConfigured ? 'emerald' : 'neutral'}>
                  {data.telemetry?.searchConsoleConfigured ? 'Подключён' : 'Не настроен'}
                </Badge>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Ближайшие встречи
              </span>
              <span className="text-[11px] text-zinc-500 tabular-nums">{upcomingMeetings.length}</span>
            </div>
            {upcomingMeetings.length === 0 ? (
              <p className="text-xs text-zinc-500">Подтверждённых встреч пока нет</p>
            ) : (
              <div className="space-y-1.5">
                {upcomingMeetings.slice(0, 3).map((m: any) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between text-xs py-1 text-zinc-700 dark:text-zinc-300"
                  >
                    <span className="truncate font-medium">{m.eventTitle}</span>
                    <span className="text-zinc-500 shrink-0 ml-2 tabular-nums">
                      {formatDate(m.startMs, true)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
