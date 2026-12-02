import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Trash2, Paperclip, X, Bot, User, Loader2, Check, ArrowUpRight, Rocket, Copy } from 'lucide-react';
import type { RouteId } from '../types';
import { api } from '../lib/api';
import { Button } from '../components/ui';
import { Markdown } from '../components/Markdown';
import { useToast } from '../components/Toast';

interface ChatAction {
  id: string;
  action: string;
  title: string;
  description?: string;
  buttonLabel?: string;
  payload?: any;
  done?: boolean;
}

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
  points?: string[];
  actions?: ChatAction[];
}

interface AiAdvisorPageProps {
  onNavigate?: (route: RouteId) => void;
  onReload?: () => Promise<void> | void;
  onQuickCreate?: (action: 'new-task' | 'new-deal' | 'new-invoice' | 'new-client' | 'seed-demo') => void;
}

const STARTERS = [
  'Сделай краткий разбор текущего состояния бизнеса: воронка, финансы и задачи',
  'Какие 3 приоритетные задачи принесут максимум выручки на этой неделе?',
  'Напиши сильное коммерческое предложение для нового клиента',
  'Проанализируй риски и узкие места в текущих сделках',
];

const STORAGE_KEY = 'biz_ai_chat_histories_v1';
const PERSONA_KEY = 'biz_ai_chat_persona_v1';
const PROVIDER_KEY = 'biz_ai_chat_provider_v1';

function loadHistories(): Record<string, Msg[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveHistories(histories: Record<string, Msg[]>) {
  const trimmed: Record<string, Msg[]> = {};
  for (const [k, list] of Object.entries(histories)) {
    if (!Array.isArray(list) || !list.length) continue;
    trimmed[k] = list.slice(-60).map(m => ({
      ...m,
      // Avoid blowing up localStorage with raw base64 data URLs; keep server /api/chat/uploads URLs
      images: m.images?.filter(src => typeof src === 'string' && !src.startsWith('data:')),
    }));
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Fallback: keep last 20 messages per persona without images
    try {
      const compact: Record<string, Msg[]> = {};
      for (const [k, list] of Object.entries(trimmed)) {
        compact[k] = list.slice(-20).map(({ images: _img, ...rest }) => rest);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {}
  }
}

export function AiAdvisorPage({ onNavigate, onReload, onQuickCreate }: AiAdvisorPageProps) {
  const toast = useToast();
  const [personas, setPersonas] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [persona, setPersona] = useState<string>(() => localStorage.getItem(PERSONA_KEY) || 'advisor');
  const [provider, setProvider] = useState<string>(() => localStorage.getItem(PROVIDER_KEY) || '');

  const personaName = (p: any) =>
    typeof p?.name === 'string' ? p.name : p?.name?.ru || p?.name?.en || p?.name?.uk || p?.id || '';
  const [histories, setHistories] = useState<Record<string, Msg[]>>(() => loadHistories());
  const messages = histories[persona] || [];
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [sending, setSending] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function setPersonaMessages(targetPersona: string, updater: Msg[] | ((prev: Msg[]) => Msg[])) {
    setHistories(prev => {
      const current = prev[targetPersona] || [];
      const nextList = typeof updater === 'function' ? updater(current) : updater;
      const next = { ...prev, [targetPersona]: nextList };
      saveHistories(next);
      return next;
    });
  }

  useEffect(() => {
    try {
      localStorage.setItem(PERSONA_KEY, persona);
    } catch {}
  }, [persona]);

  useEffect(() => {
    try {
      if (provider) localStorage.setItem(PROVIDER_KEY, provider);
    } catch {}
  }, [provider]);

  useEffect(() => {
    api
      .get('/api/chat/personas')
      .then(res => {
        const list = res.personas || [];
        setPersonas(list);
        if (list.length && !list.some((p: any) => p.id === persona)) {
          setPersona(list[0].id);
        }
        const provs = res.providers || [];
        setProviders(provs);
        const saved = localStorage.getItem(PROVIDER_KEY);
        if (saved && provs.some((p: any) => p.id === saved)) {
          setProvider(saved);
        } else {
          setProvider(
            res.preferences?.defaultProvider ||
              res.preferences?.provider ||
              provs.find((p: any) => p.configured)?.id ||
              ''
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  function attachFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files)
      .filter(f => f.type.startsWith('image/'))
      .slice(0, 4)
      .forEach(file => {
        const reader = new FileReader();
        reader.onload = () => {
          setAttachments(prev => [...prev, { name: file.name, dataUrl: String(reader.result || '') }]);
        };
        reader.readAsDataURL(file);
      });
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text && attachments.length === 0) return;
    const activePersona = persona;
    const prevMessages = histories[activePersona] || [];
    const userMsg: Msg = { role: 'user', content: text, images: attachments.map(a => a.dataUrl) };
    const nextHistory = [...prevMessages, userMsg];
    setPersonaMessages(activePersona, nextHistory);
    setInput('');
    const currentAttachments = attachments;
    setAttachments([]);
    setSending(true);
    try {
      const res = await api.post('/api/chat', {
        persona: activePersona,
        provider: provider || undefined,
        message: text,
        history: prevMessages.map(m => ({ role: m.role, content: m.content })),
        images: currentAttachments.map(a => ({ name: a.name, dataUrl: a.dataUrl })),
      });
      const persistedUserImages = Array.isArray(res.uploadedImages) && res.uploadedImages.length
        ? res.uploadedImages.map((u: any) => u.url).filter(Boolean)
        : userMsg.images;
      const updatedHistory = [
        ...prevMessages,
        { ...userMsg, images: persistedUserImages },
        {
          role: 'assistant' as const,
          content: res.reply || res.text || res.message || 'Нет ответа от ИИ',
          points: Array.isArray(res.points) ? res.points : [],
          actions: Array.isArray(res.actions) ? res.actions : [],
        },
      ];
      setPersonaMessages(activePersona, updatedHistory);
    } catch (err: any) {
      toast(err.message, 'error');
      setPersonaMessages(activePersona, [
        ...nextHistory,
        { role: 'assistant', content: `Ошибка запроса к ИИ: ${err.message}` },
      ]);
    } finally {
      setSending(false);
    }
  }

  function markActionDone(msgIdx: number, actionId: string) {
    setPersonaMessages(persona, prev =>
      prev.map((m, i) =>
        i !== msgIdx
          ? m
          : {
              ...m,
              actions: (m.actions || []).map(a => (a.id === actionId ? { ...a, done: true } : a)),
            }
      )
    );
  }

  async function handleAction(msgIdx: number, act: ChatAction) {
    if (act.done) return;
    const key = `${msgIdx}:${act.id}`;

    if (act.action === 'start-autonomous') {
      if (!act.payload?.goal) return;
      setBusyAction(key);
      try {
        await api.post('/api/autonomous/start', { goal: act.payload.goal });
        markActionDone(msgIdx, act.id);
        toast('Автономный агент запущен в фоне');
        await onReload?.();
        onNavigate?.('autonomous');
      } catch (err: any) {
        toast(err.message || 'Не удалось запустить агента', 'error');
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (act.action === 'create-task' || act.action === 'create-deal') {
      if (!act.payload) return;
      const isTask = act.action === 'create-task';
      setBusyAction(key);
      try {
        await api.post(isTask ? '/api/tasks' : '/api/deals', act.payload);
        markActionDone(msgIdx, act.id);
        toast(isTask ? 'Задача создана' : 'Сделка создана');
        await onReload?.();
      } catch (err: any) {
        toast(err.message || 'Не удалось выполнить действие', 'error');
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (act.action === 'open-new-task') {
      onQuickCreate?.('new-task');
      return;
    }
    const routeMap: Record<string, RouteId> = {
      'open-crm': 'crm',
      'open-finance': 'finance',
      'open-settings': 'settings',
      'open-brief': 'overview',
      'open-goals': 'overview',
      'open-time': 'projects',
      'open-wiki': 'projects',
      'open-processes': 'tasks',
    };
    const target = routeMap[act.action];
    if (target) onNavigate?.(target);
  }

  return (
    <div className="surface-card rounded-xl flex flex-col h-[calc(100vh-116px)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {personas.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPersona(p.id)}
              className={`px-2.5 h-7 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                persona === p.id
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
              }`}
            >
              {personaName(p)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={provider}
            onChange={e => setProvider(e.target.value)}
            aria-label="Провайдер ИИ"
            className="h-7 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-700 dark:text-zinc-200"
          >
            {providers.map(p => (
              <option key={p.id} value={p.id}>
                {p.label} {!p.configured ? '(не настроен)' : ''}
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPersonaMessages(persona, [])}
            title="Очистить историю"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-violet-500/20 border border-emerald-500/20 flex items-center justify-center text-emerald-500 mb-3">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              ИИ-советник с живыми данными бизнеса
            </h2>
            <p className="text-xs text-zinc-500 mt-1 mb-5">
              Видит ваши сделки, финансы, задачи и профиль компании. Можно вставлять скриншоты через Ctrl+V.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
              {STARTERS.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="text-left p-3 rounded-xl border border-zinc-200/80 dark:border-white/[0.07] hover:border-emerald-500/40 hover:bg-zinc-50 dark:hover:bg-white/[0.03] text-xs text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer leading-relaxed"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, idx) => (
            <div key={idx} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`group/msg relative max-w-[78%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-emerald-500 text-zinc-950 font-medium whitespace-pre-wrap'
                    : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {m.role === 'assistant' && m.content && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(m.content);
                      toast('Ответ скопирован');
                    }}
                    title="Скопировать ответ"
                    className="absolute top-2 right-2 p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] opacity-0 group-hover/msg:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
                {m.images && m.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {m.images.map((src, i) => (
                      <img key={i} src={src} alt="" className="max-h-40 rounded-lg border border-black/10" />
                    ))}
                  </div>
                )}
                {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
                {m.role === 'assistant' && m.points && m.points.length > 0 && (
                  <ul className="mt-2.5 pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {m.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-500 mt-0.5">•</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-zinc-200/70 dark:border-white/[0.08] space-y-2 whitespace-normal">
                    {m.actions.map(act => {
                      const key = `${idx}:${act.id}`;
                      const isBusy = busyAction === key;
                      const isExecutable =
                        act.action === 'start-autonomous' ||
                        act.action === 'create-task' ||
                        act.action === 'create-deal';
                      return (
                        <div
                          key={act.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-2.5 bg-white/80 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-white/[0.08]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {act.title}
                            </div>
                            {act.description && (
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                                {act.description}
                              </div>
                            )}
                          </div>
                          <Button
                            variant={act.done ? 'secondary' : isExecutable ? 'primary' : 'secondary'}
                            size="sm"
                            loading={isBusy}
                            disabled={Boolean(act.done || (busyAction && !isBusy))}
                            onClick={() => void handleAction(idx, act)}
                            className="shrink-0"
                          >
                            {act.done ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>{act.action === 'start-autonomous' ? 'Запущен в фоне' : 'Готово'}</span>
                              </>
                            ) : (
                              <>
                                {act.action === 'start-autonomous' ? (
                                  <Rocket className="w-3.5 h-3.5" />
                                ) : !isExecutable ? (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                ) : null}
                                <span>{act.buttonLabel || 'Открыть'}</span>
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))
        )}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
            <span>ИИ анализирует данные бизнеса…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="p-3 border-t border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-zinc-950/40">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachments.map((a, idx) => (
              <div key={idx} className="relative group">
                <img src={a.dataUrl} alt={a.name} className="h-14 rounded-lg border border-zinc-700" />
                <button
                  type="button"
                  onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}
                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-zinc-900 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={e => attachFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Прикрепить изображение"
            className="h-9 w-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <textarea
            rows={1}
            value={input}
            onChange={e => setInput(e.target.value)}
            onPaste={e => {
              const items = e.clipboardData?.files;
              if (items && items.length > 0) attachFiles(items);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="Задайте вопрос по бизнесу или вставьте скриншот (Ctrl+V)…"
            className="flex-1 min-h-[36px] max-h-32 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-[13px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500/60 resize-none"
          />
          <Button variant="primary" size="md" loading={sending} onClick={() => void sendMessage()}>
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
