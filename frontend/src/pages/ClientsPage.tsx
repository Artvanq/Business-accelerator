import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Users,
  FileText,
  RefreshCw,
  ExternalLink,
  Trash2,
  Mail,
  Phone,
  Building2,
} from 'lucide-react';
import { api } from '../lib/api';
import { CLIENT_STATUS_LABELS, PROPOSAL_STATUS_LABELS, formatCurrency, formatDate } from '../lib/format';
import { Badge, Button, EmptyState, Field, SlideOver, inputCls, selectCls, textareaCls, type BadgeTone } from '../components/ui';
import { useToast } from '../components/Toast';

const CLIENT_TONE: Record<string, BadgeTone> = {
  lead: 'sky',
  active: 'emerald',
  vip: 'violet',
  paused: 'amber',
  churned: 'rose',
};

const PROPOSAL_TONE: Record<string, BadgeTone> = {
  draft: 'neutral',
  sent: 'sky',
  viewed: 'amber',
  accepted: 'emerald',
  declined: 'rose',
};

export function ClientsPage({
  clients,
  proposals,
  onReload,
  openCreateSignal,
}: {
  clients: any[];
  proposals: any[];
  onReload: () => Promise<void>;
  openCreateSignal: number;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<'clients' | 'proposals'>('clients');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const [clientDrawer, setClientDrawer] = useState(false);
  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [cForm, setCForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    status: 'active',
    notes: '',
  });

  const [propDrawer, setPropDrawer] = useState(false);
  const [pForm, setPForm] = useState({
    title: '',
    client: '',
    currency: 'EUR',
    validUntil: '',
    summary: '',
    itemDesc: 'Основной пакет услуг',
    itemQty: '1',
    itemPrice: '1000',
  });

  useEffect(() => {
    if (openCreateSignal > 0) openNewClient();
  }, [openCreateSignal]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients || [];
    return (clients || []).filter(
      c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.company || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  function openNewClient() {
    setEditingClient(null);
    setCForm({ name: '', company: '', email: '', phone: '', status: 'active', notes: '' });
    setClientDrawer(true);
  }

  function openEditClient(c: any) {
    setEditingClient(c);
    setCForm({
      name: c.name || '',
      company: c.company || '',
      email: c.email || '',
      phone: c.phone || '',
      status: c.status || 'active',
      notes: c.notes || '',
    });
    setClientDrawer(true);
  }

  async function saveClient(e: React.FormEvent) {
    e.preventDefault();
    if (!cForm.name.trim()) return;
    setSaving(true);
    try {
      if (editingClient) {
        await api.put(`/api/clients/${editingClient.id}`, cForm);
        toast('Карточка клиента обновлена');
      } else {
        await api.post('/api/clients', cForm);
        toast('Клиент добавлен');
      }
      setClientDrawer(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteClient(id: string) {
    try {
      await api.del(`/api/clients/${id}`);
      toast('Клиент удалён');
      setClientDrawer(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function syncClients() {
    setSaving(true);
    try {
      await api.post('/api/clients/sync', {});
      toast('Клиенты синхронизированы из CRM и счетов');
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!pForm.title.trim()) return;
    if (!pForm.client.trim()) {
      toast('Укажите клиента для КП', 'error');
      return;
    }
    setSaving(true);
    try {
      const qty = Math.max(1, Number(pForm.itemQty) || 1);
      const price = Math.max(0, Number(pForm.itemPrice) || 0);
      const amount = Math.round(qty * price * 100) / 100;
      const scopeLine = pForm.itemDesc.trim()
        ? `${pForm.itemDesc.trim()} × ${qty} (${price} ${pForm.currency})`
        : '';
      await api.post('/api/proposals', {
        title: pForm.title.trim(),
        client: pForm.client.trim(),
        currency: pForm.currency,
        validUntil: pForm.validUntil || undefined,
        summary: pForm.summary.trim(),
        scope: scopeLine,
        amount,
      });
      toast('Коммерческое предложение создано');
      setPropDrawer(false);
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
            <button
              type="button"
              onClick={() => setTab('clients')}
              className={`px-3 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'clients' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Клиенты ({clients.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('proposals')}
              className={`px-3 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'proposals' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> КП ({proposals.length})
            </button>
          </div>

          {tab === 'clients' && (
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Поиск клиентов, компаний, email…"
                className={`${inputCls} pl-8 h-8`}
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {tab === 'clients' ? (
            <>
              <Button variant="secondary" size="sm" loading={saving} onClick={syncClients}>
                <RefreshCw className="w-3.5 h-3.5" /> Синхр. из CRM
              </Button>
              <Button variant="primary" size="sm" onClick={openNewClient}>
                <Plus className="w-3.5 h-3.5" /> Новый клиент
              </Button>
            </>
          ) : (
            <Button variant="primary" size="sm" onClick={() => setPropDrawer(true)}>
              <Plus className="w-3.5 h-3.5" /> Новое КП
            </Button>
          )}
        </div>
      </div>

      {tab === 'clients' ? (
        filteredClients.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="База клиентов пуста"
            description="Добавьте первого клиента вручную или синхронизируйте их из существующих сделок и счетов."
            action={
              <>
                <Button variant="secondary" size="sm" onClick={syncClients}>
                  <RefreshCw className="w-3.5 h-3.5" /> Синхронизировать
                </Button>
                <Button variant="primary" size="sm" onClick={openNewClient}>
                  <Plus className="w-3.5 h-3.5" /> Добавить клиента
                </Button>
              </>
            }
          />
        ) : (
          <div className="surface-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-xs text-zinc-500">
                    <th className="text-left font-medium px-4 py-3">Клиент / Компания</th>
                    <th className="text-left font-medium px-4 py-3">Статус</th>
                    <th className="text-left font-medium px-4 py-3">Контакты</th>
                    <th className="text-right font-medium px-4 py-3">Сделки</th>
                    <th className="text-right font-medium px-4 py-3">Оплачено</th>
                    <th className="text-right font-medium px-4 py-3">Портал</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                  {filteredClients.map(c => (
                    <tr
                      key={c.id}
                      onClick={() => openEditClient(c)}
                      className="hover:bg-zinc-50 dark:hover:bg-white/[0.025] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{c.name}</div>
                        {c.company && (
                          <div className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3" /> {c.company}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={CLIENT_TONE[c.status] || 'neutral'}>
                          {CLIENT_STATUS_LABELS[c.status] || c.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500 space-y-0.5">
                        {c.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3 h-3" /> {c.email}
                          </div>
                        )}
                        {c.phone && (
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3 h-3" /> {c.phone}
                          </div>
                        )}
                        {!c.email && !c.phone && '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                        {c.deals?.length || 0}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                        {(() => {
                          const ltvMap = c.metrics?.ltvByCurrency;
                          const entries = ltvMap && typeof ltvMap === 'object' ? Object.entries(ltvMap) : [];
                          if (entries.length > 0) {
                            return entries.map(([cur, val]) => formatCurrency(Number(val) || 0, cur)).join(' · ');
                          }
                          return formatCurrency(c.totalPaid || 0, 'EUR');
                        })()}
                      </td>
                      <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                        {c.portalToken ? (
                          <a
                            href={`/portal/${c.portalToken}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-sky-500 hover:underline"
                          >
                            Открыть <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : proposals.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" />}
          title="Коммерческих предложений пока нет"
          description="Создайте красивое онлайн-КП со ссылкой для клиента и отслеживайте статус согласования."
          action={
            <Button variant="primary" size="sm" onClick={() => setPropDrawer(true)}>
              <Plus className="w-3.5 h-3.5" /> Создать КП
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {proposals.map(p => (
            <div key={p.id} className="surface-card rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                    {p.title}
                  </h3>
                  <Badge tone={PROPOSAL_TONE[p.status] || 'neutral'}>
                    {PROPOSAL_STATUS_LABELS[p.status] || p.status}
                  </Badge>
                </div>
                {p.client && <div className="text-xs text-zinc-500 mt-1">Клиент: {p.client}</div>}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-white/[0.05]">
                <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {formatCurrency(p.amount ?? p.total ?? 0, p.currency || 'EUR')}
                </span>
                <div className="flex items-center gap-2 text-xs">
                  {p.validUntil && <span className="text-zinc-500">до {formatDate(p.validUntil)}</span>}
                  {p.token && (
                    <a
                      href={`/proposal/${p.token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-500 hover:underline inline-flex items-center gap-1"
                    >
                      Ссылка <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Client SlideOver */}
      <SlideOver
        open={clientDrawer}
        onClose={() => setClientDrawer(false)}
        title={editingClient ? editingClient.name : 'Новый клиент'}
        subtitle={editingClient ? 'Карточка клиента 360°' : 'Добавление контакта в базу'}
        footer={
          <div className="w-full flex items-center justify-between">
            {editingClient ? (
              <Button variant="danger" size="sm" onClick={() => deleteClient(editingClient.id)}>
                <Trash2 className="w-3.5 h-3.5" /> Удалить
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setClientDrawer(false)}>Отмена</Button>
              <Button variant="primary" loading={saving} onClick={saveClient}>Сохранить</Button>
            </div>
          </div>
        }
      >
        <form onSubmit={saveClient} className="space-y-4">
          <Field label="Имя / Контактное лицо">
            <input required autoFocus value={cForm.name} onChange={e => setCForm({ ...cForm, name: e.target.value })} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Компания">
              <input value={cForm.company} onChange={e => setCForm({ ...cForm, company: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Статус">
              <select value={cForm.status} onChange={e => setCForm({ ...cForm, status: e.target.value })} className={selectCls}>
                {Object.entries(CLIENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email">
              <input type="email" value={cForm.email} onChange={e => setCForm({ ...cForm, email: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Телефон">
              <input value={cForm.phone} onChange={e => setCForm({ ...cForm, phone: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Заметки">
            <textarea rows={4} value={cForm.notes} onChange={e => setCForm({ ...cForm, notes: e.target.value })} className={textareaCls} />
          </Field>
        </form>
      </SlideOver>

      {/* Proposal SlideOver */}
      <SlideOver
        open={propDrawer}
        onClose={() => setPropDrawer(false)}
        title="Новое коммерческое предложение"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPropDrawer(false)}>Отмена</Button>
            <Button variant="primary" loading={saving} onClick={createProposal}>Создать КП</Button>
          </>
        }
      >
        <form onSubmit={createProposal} className="space-y-4">
          <Field label="Заголовок КП">
            <input required value={pForm.title} onChange={e => setPForm({ ...pForm, title: e.target.value })} placeholder="Комплексное обслуживание объекта" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Клиент">
              <input required value={pForm.client} onChange={e => setPForm({ ...pForm, client: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Действительно до">
              <input type="date" value={pForm.validUntil} onChange={e => setPForm({ ...pForm, validUntil: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Основная позиция">
            <input value={pForm.itemDesc} onChange={e => setPForm({ ...pForm, itemDesc: e.target.value })} className={inputCls} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Кол-во">
              <input type="number" value={pForm.itemQty} onChange={e => setPForm({ ...pForm, itemQty: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Цена">
              <input type="number" value={pForm.itemPrice} onChange={e => setPForm({ ...pForm, itemPrice: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Валюта">
              <select value={pForm.currency} onChange={e => setPForm({ ...pForm, currency: e.target.value })} className={selectCls}>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
              </select>
            </Field>
          </div>
          <Field label="Описание / Условия">
            <textarea rows={3} value={pForm.summary} onChange={e => setPForm({ ...pForm, summary: e.target.value })} className={textareaCls} />
          </Field>
        </form>
      </SlideOver>
    </div>
  );
}
