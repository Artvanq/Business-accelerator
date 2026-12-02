import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Square,
  MailCheck,
  ShieldAlert,
  Copy,
  RefreshCw,
  Download,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  Terminal,
  Globe,
  CheckCircle2,
  Send,
  XCircle,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Field, KpiCard, inputCls, selectCls, textareaCls } from '../components/ui';
import { useToast } from '../components/Toast';

export function AutonomousPage({
  business,
  onGlobalStatus,
}: {
  business: any;
  onGlobalStatus: (running: boolean) => void;
}) {
  const toast = useToast();
  const [state, setState] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'live' | 'submitted' | 'captcha' | 'failed'>('all');
  const [search, setSearch] = useState('');
  const [enqueueText, setEnqueueText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const [cfg, setCfg] = useState({
    provider: 'agy-cli',
    model: '',
    maxCycles: 0,
    goal: '',
    rotateStrategies: false,
    autoResume: true,
    registrationEmail: '',
    registrationPassword: '',
  });
  const [cfgLoaded, setCfgLoaded] = useState(false);

  async function refresh() {
    try {
      const s = await api.get('/api/autonomous');
      setState(s);
      onGlobalStatus(Boolean(s?.running));
      if (!cfgLoaded && s) {
        setCfg({
          provider: s.provider || s.config?.provider || 'agy-cli',
          model: s.model || s.config?.model || '',
          maxCycles: Number(s.maxCycles ?? s.config?.maxCycles ?? 0),
          goal: s.goal || s.config?.goal || '',
          rotateStrategies: Boolean(s.rotateStrategies ?? s.config?.rotateStrategies),
          autoResume: s.autoResume !== false,
          registrationEmail: s.registrationEmail || '',
          registrationPassword: s.registrationPassword || '',
        });
        setCfgLoaded(true);
      }
    } catch {
      // ignore transient poll errors
    }
  }

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 2500);
    return () => clearInterval(timer);
  }, []);

  async function runAction(key: string, fn: () => Promise<any>, okMsg: string) {
    setBusy(key);
    try {
      await fn();
      toast(okMsg);
      await refresh();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(null);
    }
  }

  const allDomains: any[] = useMemo(() => {
    const raw = state?.processedDomains ?? state?.domains ?? [];
    return Array.isArray(raw)
      ? raw
      : Object.entries(raw).map(([domain, info]: any) => ({ domain, ...(info || {}) }));
  }, [state]);

  const domains: any[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDomains
      .filter(item => {
        const st = (item.status || '').toLowerCase();
        if (filter !== 'all' && st !== filter) return false;
        if (q && !(item.domain || '').toLowerCase().includes(q) && !(item.url || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (b.updatedAt || b.at || 0) - (a.updatedAt || a.at || 0));
  }, [allDomains, filter, search]);

  const counts = useMemo(() => {
    if (state?.stats) {
      return {
        live: Number(state.stats.live || 0),
        submitted: Number(state.stats.submitted || 0),
        captcha: Number(state.stats.captcha || 0),
        failed: Number(state.stats.failed || 0),
      };
    }
    const c = { live: 0, submitted: 0, captcha: 0, failed: 0 };
    for (const d of allDomains) {
      const st = (d?.status || '').toLowerCase();
      if (st in c) (c as any)[st]++;
    }
    return c;
  }, [state, allDomains]);

  function copyNap() {
    const lines = [
      business?.company || 'TF Clean',
      business?.website || '',
      business?.email || '',
      business?.phone || '',
      business?.address || '',
    ].filter(Boolean);
    navigator.clipboard?.writeText(lines.join('\n'));
    toast('NAP-данные скопированы в буфер обмена');
  }

  const running = Boolean(state?.running);
  const chromeInfo = state?.chromeTabs || state?.chrome || null;
  const chromePages = chromeInfo?.pages || [];
  const queueList: string[] = Array.isArray(state?.priorityQueue)
    ? state.priorityQueue
    : Array.isArray(state?.queue)
      ? state.queue
      : [];
  const currentCycle = state?.currentCycle || null;
  const liveTail = currentCycle?.liveTail || state?.liveTail || '';
  const historyList: any[] = Array.isArray(state?.history) ? state.history : [];

  return (
    <div className="space-y-5">
      {/* Top Status & Primary Controls */}
      <div className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              running ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-zinc-500'
            }`}
          />
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {running
                ? `Агент работает в автономном режиме${currentCycle?.number ? ` · Цикл #${currentCycle.number}` : ''}`
                : 'Автономный раннер остановлен'}
            </div>
            <div className="text-xs text-zinc-500">
              Chrome 9229: {chromeInfo?.connected ? `${chromePages.length} открытых вкладок` : 'не подключён'} · Очередь: {queueList.length} · Циклов: {state?.cyclesDone || 0}
              {!running && state?.stopReason ? ` · ${state.stopReason}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <Button
              variant="danger"
              size="sm"
              loading={busy === 'stop'}
              onClick={() => runAction('stop', () => api.post('/api/autonomous/stop', {}), 'Раннер остановлен')}
            >
              <Square className="w-3.5 h-3.5" /> Остановить
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              loading={busy === 'start'}
              onClick={() =>
                runAction(
                  'start',
                  () => api.post('/api/autonomous/start', cfg),
                  'Автономный пайплайн запущен'
                )
              }
            >
              <Play className="w-3.5 h-3.5" /> Запустить на всю ночь
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={busy === 'mail'}
            onClick={() =>
              runAction('mail', () => api.post('/api/autonomous/mail/approve', {}), 'Почта проверена')
            }
          >
            <MailCheck className="w-3.5 h-3.5" /> Подтвердить почту
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busy === 'chrome-open'}
            onClick={() =>
              runAction('chrome-open', () => api.post('/api/autonomous/chrome/open', {}), 'Chrome агента (9229) запущен')
            }
          >
            <Globe className="w-3.5 h-3.5" /> Chrome агента
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busy === 'triage'}
            onClick={() =>
              runAction('triage', () => api.post('/api/autonomous/triage-captcha', {}), 'Разбор CAPTCHA выполнен')
            }
          >
            <Sparkles className="w-3.5 h-3.5" /> Разобрать CAPTCHA
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busy === 'captcha'}
            onClick={() =>
              runAction(
                'captcha',
                () => api.post('/api/autonomous/captcha-batch', { limit: 10 }),
                '10 CAPTCHA-сайтов отправлены в очередь'
              )
            }
          >
            <ShieldAlert className="w-3.5 h-3.5" /> 10 из CAPTCHA
          </Button>
          <Button variant="secondary" size="sm" onClick={copyNap}>
            <Copy className="w-3.5 h-3.5" /> NAP
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={busy === 'tabs'}
            onClick={() =>
              runAction('tabs', () => api.post('/api/autonomous/chrome/close-all', {}), 'Вкладки Chrome закрыты')
            }
          >
            <Trash2 className="w-3.5 h-3.5" /> Закрыть вкладки
          </Button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard label="LIVE ссылки" value={counts.live} icon={<CheckCircle2 className="w-4 h-4" />} tone="emerald" />
        <KpiCard label="Отправлено" value={counts.submitted} icon={<Send className="w-4 h-4" />} tone="sky" />
        <KpiCard label="CAPTCHA" value={counts.captcha} icon={<ShieldAlert className="w-4 h-4" />} tone="amber" />
        <KpiCard label="Пропуск" value={counts.failed} icon={<XCircle className="w-4 h-4" />} tone="rose" />
        <KpiCard label="В очереди" value={queueList.length} icon={<Globe className="w-4 h-4" />} tone="violet" />
      </div>

      {/* Live Output */}
      {(running || liveTail) && (
        <div className="surface-card rounded-xl p-4 space-y-2 border-emerald-500/25">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-500">
              <Terminal className="w-3.5 h-3.5" />
              <span>
                Живой ход работы агента
                {currentCycle?.number ? ` (цикл #${currentCycle.number})` : ''}
              </span>
            </div>
            {currentCycle?.startedAt && (
              <span className="text-[11px] font-mono text-zinc-500">
                старт: {new Date(currentCycle.startedAt).toLocaleTimeString('ru-RU')}
              </span>
            )}
          </div>
          <pre className="text-[11px] font-mono text-zinc-300 bg-zinc-950 rounded-lg p-3 max-h-56 overflow-auto whitespace-pre-wrap leading-relaxed">
            {liveTail || 'Инициализация цикла и подключение к CLI-агенту…'}
          </pre>
        </div>
      )}

      {/* Open Chrome 9222 Tabs */}
      {chromePages.length > 0 && (
        <div className="surface-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <span className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-emerald-500" />
              Открытые вкладки Chrome агента ({chromePages.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
            {chromePages.map((tab: any) => (
              <div
                key={tab.id || tab.url}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-white/[0.05] text-xs"
              >
                <a
                  href={tab.url}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-zinc-700 dark:text-zinc-300 hover:text-emerald-500"
                  title={tab.url}
                >
                  {tab.title || tab.url}
                </a>
                {tab.id && (
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(
                        'close-tab-' + tab.id,
                        () => api.post('/api/autonomous/chrome/close', { id: tab.id }),
                        'Вкладка закрыта'
                      )
                    }
                    className="text-zinc-400 hover:text-rose-500 shrink-0 cursor-pointer"
                    title="Закрыть вкладку"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Domain Registry + Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div className="surface-card rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Реестр бэклинков ({domains.length})
              </h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busy === 'verify'}
                  onClick={() =>
                    runAction('verify', () => api.post('/api/autonomous/verify-live', {}), 'Проверка LIVE завершена')
                  }
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Проверить LIVE
                </Button>
                <a
                  href="/api/autonomous/export.csv"
                  className="h-7 px-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 p-0.5">
                {[
                  ['all', 'Все'],
                  ['live', 'LIVE'],
                  ['submitted', 'Отправлено'],
                  ['captcha', 'CAPTCHA'],
                  ['failed', 'Пропуск'],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k as any)}
                    className={`px-2.5 h-6 rounded text-[11px] font-medium cursor-pointer ${
                      filter === k ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Фильтр по домену…"
                  className={`${inputCls} pl-8 h-7 text-xs`}
                />
              </div>
            </div>

            <div className="max-h-[360px] overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] -mx-4 px-4">
              {domains.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">Площадок по фильтру нет</div>
              ) : (
                domains.slice(0, 120).map(d => (
                  <div key={d.domain} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {d.domain}
                        </span>
                        {(d.url || d.liveUrl) && (
                          <a
                            href={d.url || d.liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-500 hover:underline inline-flex items-center"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {typeof d.dofollow === 'boolean' && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                              d.dofollow
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-zinc-500/15 text-zinc-400'
                            }`}
                          >
                            {d.dofollow ? 'dofollow' : 'nofollow'}
                          </span>
                        )}
                      </div>
                      {d.note && <div className="text-[11px] text-zinc-500 truncate">{d.note}</div>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        tone={
                          d.status === 'live'
                            ? 'emerald'
                            : d.status === 'submitted'
                              ? 'sky'
                              : d.status === 'captcha'
                                ? 'amber'
                                : 'rose'
                        }
                      >
                        {d.status || 'unknown'}
                      </Badge>
                      {d.status !== 'live' && (
                        <button
                          type="button"
                          title="Отметить как LIVE"
                          onClick={() =>
                            void runAction(
                              'dom-live-' + d.domain,
                              () => api.post('/api/autonomous/domain', { domain: d.domain, action: 'live' }),
                              `${d.domain} отмечен LIVE`
                            )
                          }
                          className="px-1.5 h-6 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          LIVE
                        </button>
                      )}
                      <button
                        type="button"
                        title="Повторить (вернуть в очередь)"
                        onClick={() =>
                          void runAction(
                            'dom-retry-' + d.domain,
                            () => api.post('/api/autonomous/domain', { domain: d.domain, action: 'retry' }),
                            `${d.domain} возвращён в очередь`
                          )
                        }
                        className="px-1.5 h-6 rounded text-[10px] font-medium bg-zinc-500/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-500/20 cursor-pointer"
                      >
                        Повторить
                      </button>
                      <button
                        type="button"
                        title="В чёрный список"
                        onClick={() =>
                          void runAction(
                            'dom-bl-' + d.domain,
                            () => api.post('/api/autonomous/domain', { domain: d.domain, action: 'blacklist' }),
                            `${d.domain} добавлен в чёрный список`
                          )
                        }
                        className="px-1.5 h-6 rounded text-[10px] font-medium bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                      >
                        ЧС
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Приоритетная очередь ({queueList.length})
              </h3>
            </div>
            <textarea
              rows={3}
              value={enqueueText}
              onChange={e => setEnqueueText(e.target.value)}
              placeholder="Вставьте URL площадок (по одному в строке)…"
              className={`${textareaCls} font-mono text-xs`}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                loading={busy === 'enqueue'}
                onClick={() => {
                  if (!enqueueText.trim()) return;
                  void runAction(
                    'enqueue',
                    async () => {
                      await api.post('/api/autonomous/enqueue', { urls: enqueueText });
                      setEnqueueText('');
                    },
                    'URL добавлены в очередь'
                  );
                }}
              >
                <Plus className="w-3.5 h-3.5" /> В очередь
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={busy === 'seed'}
                onClick={() =>
                  runAction('seed', () => api.post('/api/autonomous/seed', {}), 'База DE (36 каталогов) добавлена')
                }
              >
                <Sparkles className="w-3.5 h-3.5" /> + База DE (36)
              </Button>
            </div>
            {queueList.length > 0 && (
              <div className="max-h-36 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] pt-1">
                {queueList.slice(0, 30).map(url => (
                  <div key={url} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-mono text-zinc-600 dark:text-zinc-300">{url}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          'q-rm-' + url,
                          () => api.post('/api/autonomous/queue/remove', { url }),
                          'Удалено из очереди'
                        )
                      }
                      className="text-zinc-400 hover:text-rose-500 shrink-0 cursor-pointer"
                      title="Удалить из очереди"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cycle History Log */}
          <div className="surface-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Журнал циклов ({historyList.length})
              </h3>
              {historyList.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busy === 'clear'}
                  onClick={() => runAction('clear', () => api.post('/api/autonomous/clear', {}), 'История очищена')}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Очистить
                </Button>
              )}
            </div>
            {historyList.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                Завершённых циклов пока нет — ход текущего цикла отображается в терминале выше.
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] -mx-4 px-4">
                {historyList.slice(0, 30).map((h: any, idx: number) => (
                  <div key={`${h.number}-${h.finishedAt || idx}`} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        <span>Цикл #{h.number}</span>
                        <Badge
                          tone={
                            h.status === 'ok'
                              ? 'emerald'
                              : h.status === 'stopped'
                                ? 'neutral'
                                : 'rose'
                          }
                        >
                          {h.status || 'done'}
                        </Badge>
                      </div>
                      {h.finishedAt && (
                        <span className="text-[11px] font-mono text-zinc-500">
                          {new Date(h.finishedAt).toLocaleTimeString('ru-RU')}
                        </span>
                      )}
                    </div>
                    {h.summary && (
                      <div className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">{h.summary}</div>
                    )}
                    {h.error && (
                      <div className="text-[11px] font-mono text-rose-400 bg-rose-500/10 rounded px-2 py-1 whitespace-pre-wrap">
                        {h.error}
                      </div>
                    )}
                    {(h.live?.length || h.submitted?.length || h.captcha?.length || h.failed?.length) ? (
                      <div className="flex flex-wrap gap-2 text-[11px] text-zinc-500">
                        {h.live?.length > 0 && <span className="text-emerald-500">LIVE: {h.live.length}</span>}
                        {h.submitted?.length > 0 && <span className="text-sky-500">Отправлено: {h.submitted.length}</span>}
                        {h.captcha?.length > 0 && <span className="text-amber-500">CAPTCHA: {h.captcha.length}</span>}
                        {h.failed?.length > 0 && <span className="text-rose-500">Пропуск: {h.failed.length}</span>}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Pipeline Configuration */}
        <div className="lg:col-span-5 surface-card rounded-xl p-4 space-y-4 h-fit">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Настройка пайплайна</h3>

          <div className="grid grid-cols-2 gap-3">
            <Field label="CLI-агент">
              <select
                value={cfg.provider}
                onChange={e => setCfg({ ...cfg, provider: e.target.value })}
                className={selectCls}
              >
                <option value="agy-cli">Antigravity CLI (Chrome)</option>
                <option value="claude-cli">Claude CLI</option>
                <option value="codex-cli">Codex CLI</option>
                <option value="gemini-cli">Gemini CLI</option>
              </select>
            </Field>
            <Field label="Циклов (0 = без лимита)">
              <input
                type="number"
                min={0}
                value={cfg.maxCycles}
                onChange={e => setCfg({ ...cfg, maxCycles: Number(e.target.value) })}
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Модель (опционально)">
            <input
              value={cfg.model}
              onChange={e => setCfg({ ...cfg, model: e.target.value })}
              placeholder="По умолчанию"
              className={inputCls}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Email для регистраций">
              <input
                value={cfg.registrationEmail}
                onChange={e => setCfg({ ...cfg, registrationEmail: e.target.value })}
                placeholder="info@clean-riesa.de"
                className={inputCls}
              />
            </Field>
            <Field label="Пароль для каталогов">
              <input
                type="password"
                value={cfg.registrationPassword}
                onChange={e => setCfg({ ...cfg, registrationPassword: e.target.value })}
                placeholder="По умолчанию"
                className={inputCls}
              />
            </Field>
          </div>

          {state?.presets && Object.keys(state.presets).length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-zinc-500">Готовые SEO-стратегии</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(state.presets).map(([key, preset]: any) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCfg({ ...cfg, goal: preset.goal || cfg.goal })}
                    className="px-2 py-1 rounded-md text-[11px] border border-zinc-200 dark:border-zinc-800 hover:border-emerald-500/40 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {preset.label || key}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.rotateStrategies}
                onChange={e => setCfg({ ...cfg, rotateStrategies: e.target.checked })}
                className="rounded accent-emerald-500"
              />
              Авто-ротация 4 SEO-стратегий (каждые 2 цикла)
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.autoResume}
                onChange={e => setCfg({ ...cfg, autoResume: e.target.checked })}
                className="rounded accent-emerald-500"
              />
              Автопродолжение после перезапуска сервера
            </label>
          </div>

          <Field label="Инструкция для агента">
            <textarea
              rows={7}
              value={cfg.goal}
              onChange={e => setCfg({ ...cfg, goal: e.target.value })}
              className={`${textareaCls} text-xs leading-relaxed`}
            />
          </Field>

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={busy === 'cfg'}
              onClick={() =>
                runAction('cfg', () => api.post('/api/autonomous/config', cfg), 'Конфигурация сохранена')
              }
            >
              Сохранить настройки
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
