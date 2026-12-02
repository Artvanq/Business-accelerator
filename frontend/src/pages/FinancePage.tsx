import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  Plus,
  Printer,
  CheckCircle2,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { api } from '../lib/api';
import { INVOICE_STATUS_LABELS, formatCurrency, formatDate } from '../lib/format';
import { Badge, Button, EmptyState, Field, KpiCard, SlideOver, inputCls, selectCls, type BadgeTone } from '../components/ui';
import { useToast } from '../components/Toast';

const INV_TONE: Record<string, BadgeTone> = {
  draft: 'neutral',
  sent: 'sky',
  paid: 'emerald',
  overdue: 'rose',
  cancelled: 'neutral',
};

export function FinancePage({
  finance,
  currency = 'EUR',
  onReload,
  openCreateSignal,
}: {
  finance: any;
  currency?: string;
  onReload: (days?: number) => Promise<void>;
  openCreateSignal: number;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<'invoices' | 'transactions'>('invoices');
  const [days, setDays] = useState(0);
  const [invOpen, setInvOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [invForm, setInvForm] = useState({
    client: '',
    currency,
    dueDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
    taxRate: '19',
    items: [{ description: 'Услуги по договору', qty: 1, price: 1000 }],
  });

  const [txForm, setTxForm] = useState({
    type: 'income',
    amount: '',
    currency,
    category: 'sales',
    description: '',
    date: new Date().toISOString().slice(0, 10),
  });

  useEffect(() => {
    if (openCreateSignal > 0) setInvOpen(true);
  }, [openCreateSignal]);

  const summary = finance?.summary || {};
  const invoices = finance?.invoices || [];
  const transactions = finance?.transactions || [];

  const monthlyData = useMemo(() => {
    const map = new Map<string, { label: string; income: number; expense: number }>();
    const add = (dt: any, inc: number, exp: number) => {
      if (!dt) return;
      const d = new Date(dt);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(d);
      const cur = map.get(key) || { label, income: 0, expense: 0 };
      cur.income += inc;
      cur.expense += exp;
      map.set(key, cur);
    };
    for (const tx of transactions) {
      if (tx.type === 'income') add(tx.date || tx.createdAt, Number(tx.amount || 0), 0);
      else add(tx.date || tx.createdAt, 0, Number(tx.amount || 0));
    }
    for (const inv of invoices) {
      if (inv.status === 'paid') add(inv.paidAt || inv.issueDate, Number(inv.total || 0), 0);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => v);
  }, [invoices, transactions]);

  const invSubtotal = invForm.items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const invTotal = invSubtotal * (1 + Number(invForm.taxRate || 0) / 100);

  async function createInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!invForm.client.trim()) return;
    setSaving(true);
    try {
      await api.post('/api/finance/invoices', {
        client: invForm.client.trim(),
        currency: invForm.currency,
        dueDate: invForm.dueDate,
        taxRate: Number(invForm.taxRate) || 0,
        status: 'sent',
        items: invForm.items.map(it => ({
          description: it.description.trim() || 'Услуга',
          qty: Number(it.qty) || 1,
          price: Number(it.price) || 0,
        })),
      });
      toast('Счёт выставлен');
      setInvOpen(false);
      await onReload(days);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function markInvoicePaid(inv: any) {
    try {
      await api.put(`/api/finance/invoices/${inv.id}`, { ...inv, status: 'paid' });
      toast(`Счёт ${inv.number} отмечен оплаченным`);
      await onReload(days);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function deleteInvoice(id: string) {
    try {
      await api.del(`/api/finance/invoices/${id}`);
      toast('Счёт удалён');
      await onReload(days);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!txForm.amount) return;
    setSaving(true);
    try {
      await api.post('/api/finance/transactions', {
        type: txForm.type,
        amount: Number(txForm.amount),
        currency: txForm.currency,
        category: txForm.category,
        description: txForm.description.trim(),
        date: txForm.date,
      });
      toast('Операция добавлена');
      setTxOpen(false);
      setTxForm({ ...txForm, amount: '', description: '' });
      await onReload(days);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteTx(id: string) {
    try {
      await api.del(`/api/finance/transactions/${id}`);
      toast('Операция удалена');
      await onReload(days);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Выручка"
          value={formatCurrency(summary.revenue || 0, currency)}
          icon={<TrendingUp className="w-4 h-4" />}
          tone="emerald"
        />
        <KpiCard
          label="Расходы"
          value={formatCurrency(summary.expenses || 0, currency)}
          icon={<TrendingDown className="w-4 h-4" />}
          tone="rose"
        />
        <KpiCard
          label="Чистая прибыль"
          value={formatCurrency(summary.profit || 0, currency)}
          icon={<Wallet className="w-4 h-4" />}
          tone={(summary.profit || 0) >= 0 ? 'emerald' : 'rose'}
        />
        <KpiCard
          label={`Неоплаченные счета (${summary.unpaidCount || 0})`}
          value={formatCurrency(summary.unpaidTotal || 0, currency)}
          icon={<Receipt className="w-4 h-4" />}
          tone="amber"
        />
      </div>

      {/* Chart */}
      {monthlyData.length > 0 && (
        <div className="surface-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Доходы и расходы</h3>
            <span className="text-xs text-zinc-500">Последние 6 месяцев</span>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,113,122,0.14)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: '#141418',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 10,
                    fontSize: 12,
                    color: '#f4f4f5',
                  }}
                  formatter={(v: any, name: any) => [
                    formatCurrency(Number(v), currency),
                    name === 'income' ? 'Доход' : 'Расход',
                  ]}
                />
                <Bar dataKey="income" fill="#10b981" radius={[5, 5, 0, 0]} barSize={22} />
                <Bar dataKey="expense" fill="#f43f5e" radius={[5, 5, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
            <button
              type="button"
              onClick={() => setTab('invoices')}
              className={`px-3 h-7 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'invoices' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
              }`}
            >
              Счета ({invoices.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('transactions')}
              className={`px-3 h-7 rounded-md text-xs font-medium cursor-pointer ${
                tab === 'transactions' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
              }`}
            >
              Журнал операций ({transactions.length})
            </button>
          </div>

          <select
            value={days}
            onChange={e => {
              const d = Number(e.target.value);
              setDays(d);
              void onReload(d);
            }}
            className="h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-700 dark:text-zinc-200"
          >
            <option value={0}>За всё время</option>
            <option value={30}>За 30 дней</option>
            <option value={90}>За 90 дней</option>
            <option value={365}>За 12 месяцев</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setTxOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Операция
          </Button>
          <Button variant="primary" size="sm" onClick={() => setInvOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Новый счёт
          </Button>
        </div>
      </div>

      {/* Tables */}
      {tab === 'invoices' ? (
        invoices.length === 0 ? (
          <EmptyState
            icon={<Receipt className="w-5 h-5" />}
            title="Счетов пока нет"
            description="Выставьте первый счёт клиенту с автоматическим расчётом налога и печатной формой."
            action={
              <Button variant="primary" size="sm" onClick={() => setInvOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Выставить счёт
              </Button>
            }
          />
        ) : (
          <div className="surface-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-xs text-zinc-500">
                    <th className="text-left font-medium px-4 py-3">Номер</th>
                    <th className="text-left font-medium px-4 py-3">Клиент</th>
                    <th className="text-left font-medium px-4 py-3">Статус</th>
                    <th className="text-left font-medium px-4 py-3">Срок оплаты</th>
                    <th className="text-right font-medium px-4 py-3">Сумма</th>
                    <th className="text-right font-medium px-4 py-3">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                  {invoices.map((inv: any) => {
                    const st = inv.effectiveStatus || inv.status;
                    return (
                      <tr key={inv.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {inv.number}
                        </td>
                        <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">{inv.client}</td>
                        <td className="px-4 py-3">
                          <Badge tone={INV_TONE[st] || 'neutral'}>{INVOICE_STATUS_LABELS[st] || st}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-500 tabular-nums">{formatDate(inv.dueDate)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrency(inv.total, inv.currency || currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {inv.status !== 'paid' && (
                              <button
                                type="button"
                                onClick={() => markInvoicePaid(inv)}
                                title="Отметить оплаченным"
                                className="p-1.5 rounded-md text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <a
                              href={`/api/finance/invoices/${inv.id}/print`}
                              target="_blank"
                              rel="noreferrer"
                              title="Печать счёта"
                              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => deleteInvoice(inv.id)}
                              title="Удалить счёт"
                              className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={<Wallet className="w-5 h-5" />}
          title="Операций пока нет"
          description="Записывайте доходы и расходы, чтобы видеть реальный денежный поток и прибыль."
          action={
            <Button variant="primary" size="sm" onClick={() => setTxOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Добавить операцию
            </Button>
          }
        />
      ) : (
        <div className="surface-card rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/[0.05]">
          {transactions.map((tx: any) => {
            const isIncome = tx.type === 'income';
            return (
              <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isIncome ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
                    }`}
                  >
                    {isIncome ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {tx.description || tx.category}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {tx.category} · {formatDate(tx.date || tx.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      isIncome ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {isIncome ? '+' : '−'}
                    {formatCurrency(tx.amount, tx.currency || currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteTx(tx.id)}
                    className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Invoice SlideOver */}
      <SlideOver
        open={invOpen}
        onClose={() => setInvOpen(false)}
        title="Новый счёт"
        footer={
          <>
            <Button variant="ghost" onClick={() => setInvOpen(false)}>Отмена</Button>
            <Button variant="primary" loading={saving} onClick={createInvoice}>Выставить счёт</Button>
          </>
        }
      >
        <form onSubmit={createInvoice} className="space-y-4">
          <Field label="Клиент">
            <input required autoFocus value={invForm.client} onChange={e => setInvForm({ ...invForm, client: e.target.value })} placeholder="Название компании или ФИО" className={inputCls} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Валюта">
              <select value={invForm.currency} onChange={e => setInvForm({ ...invForm, currency: e.target.value })} className={selectCls}>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="UAH">UAH</option>
                <option value="RUB">RUB</option>
              </select>
            </Field>
            <Field label="Налог (%)">
              <input type="number" value={invForm.taxRate} onChange={e => setInvForm({ ...invForm, taxRate: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Оплатить до">
              <input type="date" value={invForm.dueDate} onChange={e => setInvForm({ ...invForm, dueDate: e.target.value })} className={inputCls} />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">Позиции счёта</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setInvForm({
                    ...invForm,
                    items: [...invForm.items, { description: '', qty: 1, price: 0 }],
                  })
                }
              >
                <Plus className="w-3 h-3" /> Позиция
              </Button>
            </div>
            {invForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={item.description}
                  onChange={e => {
                    const next = [...invForm.items];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setInvForm({ ...invForm, items: next });
                  }}
                  placeholder="Описание"
                  className={`${inputCls} col-span-6`}
                />
                <input
                  type="number"
                  value={item.qty}
                  onChange={e => {
                    const next = [...invForm.items];
                    next[idx] = { ...next[idx], qty: Number(e.target.value) };
                    setInvForm({ ...invForm, items: next });
                  }}
                  className={`${inputCls} col-span-2`}
                />
                <input
                  type="number"
                  value={item.price}
                  onChange={e => {
                    const next = [...invForm.items];
                    next[idx] = { ...next[idx], price: Number(e.target.value) };
                    setInvForm({ ...invForm, items: next });
                  }}
                  className={`${inputCls} col-span-3`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setInvForm({ ...invForm, items: invForm.items.filter((_, i) => i !== idx) })
                  }
                  disabled={invForm.items.length === 1}
                  className="col-span-1 text-zinc-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Итого с налогом</span>
            <span className="font-mono text-base font-semibold text-emerald-500 tabular-nums">
              {formatCurrency(invTotal, invForm.currency)}
            </span>
          </div>
        </form>
      </SlideOver>

      {/* New Transaction SlideOver */}
      <SlideOver
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title="Новая операция"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTxOpen(false)}>Отмена</Button>
            <Button variant="primary" loading={saving} onClick={addTransaction}>Добавить</Button>
          </>
        }
      >
        <form onSubmit={addTransaction} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Тип">
              <select value={txForm.type} onChange={e => setTxForm({ ...txForm, type: e.target.value })} className={selectCls}>
                <option value="income">Доход (+)</option>
                <option value="expense">Расход (−)</option>
              </select>
            </Field>
            <Field label="Сумма">
              <input required type="number" value={txForm.amount} onChange={e => setTxForm({ ...txForm, amount: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Категория">
              <input value={txForm.category} onChange={e => setTxForm({ ...txForm, category: e.target.value })} placeholder="sales / ads / office" className={inputCls} />
            </Field>
            <Field label="Дата">
              <input type="date" value={txForm.date} onChange={e => setTxForm({ ...txForm, date: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Описание">
            <input value={txForm.description} onChange={e => setTxForm({ ...txForm, description: e.target.value })} placeholder="Оплата по контракту / реклама Google" className={inputCls} />
          </Field>
        </form>
      </SlideOver>
    </div>
  );
}
