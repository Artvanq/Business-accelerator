import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  KeyRound,
  FileEdit,
  Link2,
  Megaphone,
  Plus,
  RefreshCw,
  ArrowUpRight,
  Bot,
} from 'lucide-react';
import type { RouteId } from '../types';
import { api } from '../lib/api';
import { formatDate, formatNumber } from '../lib/format';
import { Badge, Button, EmptyState, Field, KpiCard, SlideOver, inputCls, selectCls } from '../components/ui';
import { useToast } from '../components/Toast';

export function PromoPage({ onNavigate }: { onNavigate: (r: RouteId) => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<'keywords' | 'content' | 'outreach' | 'campaigns'>('keywords');
  const [keywords, setKeywords] = useState<any[]>([]);
  const [content, setContent] = useState<any[]>([]);
  const [outreach, setOutreach] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [kwOpen, setKwOpen] = useState(false);
  const [kwForm, setKwForm] = useState({ phrase: '', url: '', engine: 'google' });

  const [cpOpen, setCpOpen] = useState(false);
  const [cpForm, setCpForm] = useState({ title: '', channel: 'blog', type: 'article', status: 'idea', keyword: '' });

  async function loadAll() {
    setLoading(true);
    const [kw, cp, out, cmp] = await Promise.all([
      api.get('/api/keywords').catch(() => ({ keywords: [] })),
      api.get('/api/content-plan').catch(() => ({ items: [] })),
      api.get('/api/outreach').catch(() => ({ items: [] })),
      api.get('/api/campaigns').catch(() => ({ campaigns: [] })),
    ]);
    setKeywords(kw.keywords || (Array.isArray(kw) ? kw : []));
    setContent(cp.items || (Array.isArray(cp) ? cp : []));
    setOutreach(out.items || out.prospects || (Array.isArray(out) ? out : []));
    setCampaigns(cmp.campaigns || (Array.isArray(cmp) ? cmp : []));
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function addKeyword(e: React.FormEvent) {
    e.preventDefault();
    if (!kwForm.phrase.trim()) return;
    try {
      await api.post('/api/keywords', {
        phrase: kwForm.phrase.trim(),
        url: kwForm.url.trim(),
        engine: kwForm.engine,
      });
      toast('Ключевое слово добавлено');
      setKwForm({ phrase: '', url: '', engine: 'google' });
      setKwOpen(false);
      await loadAll();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  async function syncGsc() {
    setSyncing(true);
    try {
      await api.post('/api/keywords/sync-gsc', { days: 28 });
      toast('Позиции синхронизированы с Search Console');
      await loadAll();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function addContent(e: React.FormEvent) {
    e.preventDefault();
    if (!cpForm.title.trim()) return;
    try {
      await api.post('/api/content-plan', {
        title: cpForm.title.trim(),
        channel: cpForm.channel,
        type: cpForm.type,
        status: cpForm.status,
        keyword: cpForm.keyword.trim(),
      });
      toast('Материал добавлен в контент-план');
      setCpForm({ title: '', channel: 'blog', type: 'article', status: 'idea', keyword: '' });
      setCpOpen(false);
      await loadAll();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  }

  const top10 = keywords.filter(k => k.position && k.position <= 10).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Ключевых слов" value={formatNumber(keywords.length)} icon={<KeyRound className="w-4 h-4" />} tone="sky" />
        <KpiCard label="В Топ-10 выдачи" value={formatNumber(top10)} icon={<TrendingUp className="w-4 h-4" />} tone="emerald" />
        <KpiCard label="Контент-план" value={formatNumber(content.length)} icon={<FileEdit className="w-4 h-4" />} tone="violet" />
        <KpiCard
          label="Аутрич и ссылки"
          value={formatNumber(outreach.length)}
          sub="Открыть Авто-бэклинки 24/7 →"
          icon={<Bot className="w-4 h-4" />}
          tone="amber"
          onClick={() => onNavigate('autonomous')}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
          {[
            ['keywords', `Ключи (${keywords.length})`, KeyRound],
            ['content', `Контент (${content.length})`, FileEdit],
            ['outreach', `Аутрич (${outreach.length})`, Link2],
            ['campaigns', `Кампании (${campaigns.length})`, Megaphone],
          ].map(([id, label, Icon]: any) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                tab === id ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {tab === 'keywords' && (
            <>
              <Button variant="secondary" size="sm" loading={syncing} onClick={syncGsc}>
                <RefreshCw className="w-3.5 h-3.5" /> Синхр. GSC
              </Button>
              <Button variant="primary" size="sm" onClick={() => setKwOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Добавить ключ
              </Button>
            </>
          )}
          {tab === 'content' && (
            <Button variant="primary" size="sm" onClick={() => setCpOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Новый материал
            </Button>
          )}
          {tab === 'outreach' && (
            <Button variant="primary" size="sm" onClick={() => onNavigate('autonomous')}>
              <Bot className="w-3.5 h-3.5" /> Авто-бэклинки <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="surface-card rounded-xl py-16 text-center text-xs text-zinc-500">Загрузка данных…</div>
      ) : tab === 'keywords' ? (
        keywords.length === 0 ? (
          <EmptyState
            icon={<KeyRound className="w-5 h-5" />}
            title="Ключевые слова ещё не добавлены"
            description="Добавьте целевые SEO-запросы для отслеживания позиций в Google и синхронизации с Search Console."
            action={
              <Button variant="primary" size="sm" onClick={() => setKwOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Добавить ключ
              </Button>
            }
          />
        ) : (
          <div className="surface-card rounded-xl overflow-hidden">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] text-xs text-zinc-500">
                  <th className="text-left font-medium px-4 py-3">Запрос</th>
                  <th className="text-left font-medium px-4 py-3">Целевая страница</th>
                  <th className="text-right font-medium px-4 py-3">Позиция</th>
                  <th className="text-right font-medium px-4 py-3">Динамика</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                {keywords.map((k: any) => {
                  const delta = k.change ?? k.delta ?? null;
                  return (
                    <tr key={k.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">{k.phrase || k.keyword}</td>
                      <td className="px-4 py-3 text-xs text-zinc-500 truncate max-w-xs">{k.url || k.targetUrl || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {k.position ? `#${k.position}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {delta ? (
                          <Badge tone={delta > 0 ? 'emerald' : 'rose'}>
                            {delta > 0 ? `+${delta}` : delta}
                          </Badge>
                        ) : (
                          <span className="text-xs text-zinc-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : tab === 'content' ? (
        content.length === 0 ? (
          <EmptyState
            icon={<FileEdit className="w-5 h-5" />}
            title="Контент-план пуст"
            description="Планируйте статьи, посты и лендинги с привязкой к целевым ключам."
            action={
              <Button variant="primary" size="sm" onClick={() => setCpOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Добавить материал
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {content.map((c: any) => (
              <div key={c.id} className="surface-card rounded-xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">{c.title}</h3>
                  <Badge tone={c.status === 'published' ? 'emerald' : 'sky'}>{c.status}</Badge>
                </div>
                <div className="text-xs text-zinc-500 flex flex-wrap gap-2">
                  <span>{c.channel}</span>
                  {(c.keyword || c.targetKeyword) && <span>· {c.keyword || c.targetKeyword}</span>}
                  {c.publishDate && <span>· {formatDate(c.publishDate)}</span>}
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'outreach' ? (
        outreach.length === 0 ? (
          <EmptyState
            icon={<Link2 className="w-5 h-5" />}
            title="Аутрич-площадок пока нет"
            description="Используйте автономный центр бэклинков 24/7 для автоматического поиска и размещения ссылок."
            action={
              <Button variant="primary" size="sm" onClick={() => onNavigate('autonomous')}>
                <Bot className="w-3.5 h-3.5" /> Открыть Авто-бэклинки
              </Button>
            }
          />
        ) : (
          <div className="surface-card rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/[0.05]">
            {outreach.map((item: any) => (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {item.domain || item.site || item.url}
                  </div>
                  <div className="text-xs text-zinc-500 truncate">{item.contactEmail || item.notes || '—'}</div>
                </div>
                <Badge tone={item.stage === 'published' ? 'emerald' : 'neutral'}>{item.stage || 'new'}</Badge>
              </div>
            ))}
          </div>
        )
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-5 h-5" />}
          title="Рекламных кампаний пока нет"
          description="Здесь отображаются ваши UTM-кампании, расходы на трафик и окупаемость."
        />
      ) : (
        <div className="surface-card rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/[0.05]">
          {campaigns.map((c: any) => (
            <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{c.name}</div>
                <div className="text-xs text-zinc-500">{c.source} / {c.medium}</div>
              </div>
              <Badge tone="emerald">Выручка: {c.revenue || 0}</Badge>
            </div>
          ))}
        </div>
      )}

      <SlideOver
        open={kwOpen}
        onClose={() => setKwOpen(false)}
        title="Добавить ключевое слово"
        footer={
          <>
            <Button variant="ghost" onClick={() => setKwOpen(false)}>Отмена</Button>
            <Button variant="primary" onClick={addKeyword}>Добавить</Button>
          </>
        }
      >
        <form onSubmit={addKeyword} className="space-y-4">
          <Field label="Ключевой запрос">
            <input required autoFocus value={kwForm.phrase} onChange={e => setKwForm({ ...kwForm, phrase: e.target.value })} placeholder="gebäudereinigung berlin" className={inputCls} />
          </Field>
          <Field label="Целевой URL">
            <input value={kwForm.url} onChange={e => setKwForm({ ...kwForm, url: e.target.value })} placeholder="https://..." className={inputCls} />
          </Field>
          <Field label="Поисковая система">
            <select value={kwForm.engine} onChange={e => setKwForm({ ...kwForm, engine: e.target.value })} className={selectCls}>
              <option value="google">Google</option>
              <option value="bing">Bing</option>
            </select>
          </Field>
        </form>
      </SlideOver>

      <SlideOver
        open={cpOpen}
        onClose={() => setCpOpen(false)}
        title="Новый материал в контент-план"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCpOpen(false)}>Отмена</Button>
            <Button variant="primary" onClick={addContent}>Сохранить</Button>
          </>
        }
      >
        <form onSubmit={addContent} className="space-y-4">
          <Field label="Заголовок">
            <input required autoFocus value={cpForm.title} onChange={e => setCpForm({ ...cpForm, title: e.target.value })} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Канал">
              <select value={cpForm.channel} onChange={e => setCpForm({ ...cpForm, channel: e.target.value })} className={selectCls}>
                <option value="blog">Блог / Сайт</option>
                <option value="telegram">Telegram</option>
                <option value="instagram">Instagram</option>
                <option value="linkedin">LinkedIn</option>
              </select>
            </Field>
            <Field label="Статус">
              <select value={cpForm.status} onChange={e => setCpForm({ ...cpForm, status: e.target.value })} className={selectCls}>
                <option value="idea">Идея</option>
                <option value="writing">В работе</option>
                <option value="review">На проверке</option>
                <option value="scheduled">Запланировано</option>
                <option value="published">Опубликовано</option>
              </select>
            </Field>
          </div>
          <Field label="Целевой ключ">
            <input value={cpForm.keyword} onChange={e => setCpForm({ ...cpForm, keyword: e.target.value })} className={inputCls} />
          </Field>
        </form>
      </SlideOver>
    </div>
  );
}
