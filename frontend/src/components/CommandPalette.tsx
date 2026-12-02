import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  Briefcase,
  Users,
  Wallet,
  FolderKanban,
  TrendingUp,
  Bot,
  Sparkles,
  Settings,
  Plus,
  Sun,
  Moon,
  Database,
  CornerDownLeft,
} from 'lucide-react';
import type { RouteId } from '../types';
import { api } from '../lib/api';

const TARGET_ROUTE_MAP: Record<string, RouteId> = {
  '#open-crm': 'crm',
  '#open-clients': 'clients',
  '#open-proposals': 'clients',
  '#open-finance': 'finance',
  '#open-projects': 'projects',
  '#open-tickets': 'tasks',
  '#open-wiki': 'projects',
  '#open-competitors': 'promo',
  '#open-keywords': 'promo',
  '#open-content-plan': 'promo',
};

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickAction,
  theme,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: RouteId) => void;
  onQuickAction: (action: 'new-task' | 'new-deal' | 'new-invoice' | 'new-client' | 'seed-demo') => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [remoteItems, setRemoteItems] = useState<CommandItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setRemoteItems([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get<{ results?: Array<{ icon?: string; label: string; hint?: string; target?: string }> }>(
          `/api/search?q=${encodeURIComponent(q)}`
        )
        .then(res => {
          if (cancelled) return;
          const list = Array.isArray(res?.results) ? res.results : [];
          setRemoteItems(
            list.slice(0, 8).map((r, idx) => {
              const targetRoute: RouteId = (r.target && TARGET_ROUTE_MAP[r.target]) || 'overview';
              return {
                id: `remote-${idx}-${r.label}`,
                group: 'Найдено в базе',
                label: r.label,
                hint: r.hint,
                icon: <span className="text-sm leading-none">{r.icon || '🔎'}</span>,
                run: () => onNavigate(targetRoute),
              };
            })
          );
        })
        .catch(() => {
          if (!cancelled) setRemoteItems([]);
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, onNavigate]);

  const items: CommandItem[] = useMemo(
    () => [
      { id: 'act-task', group: 'Быстрые действия', label: 'Создать новую задачу', hint: 'Задачи', icon: <Plus className="w-4 h-4 text-emerald-500" />, run: () => onQuickAction('new-task') },
      { id: 'act-deal', group: 'Быстрые действия', label: 'Создать новую сделку', hint: 'CRM', icon: <Plus className="w-4 h-4 text-emerald-500" />, run: () => onQuickAction('new-deal') },
      { id: 'act-invoice', group: 'Быстрые действия', label: 'Выставить счёт', hint: 'Финансы', icon: <Plus className="w-4 h-4 text-emerald-500" />, run: () => onQuickAction('new-invoice') },
      { id: 'act-client', group: 'Быстрые действия', label: 'Добавить клиента', hint: 'Клиенты', icon: <Plus className="w-4 h-4 text-emerald-500" />, run: () => onQuickAction('new-client') },
      { id: 'act-theme', group: 'Быстрые действия', label: theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему', hint: 'Оформление', icon: theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-500" />, run: onToggleTheme },
      { id: 'act-demo', group: 'Быстрые действия', label: 'Загрузить демо-данные', hint: 'Заполнить разделы', icon: <Database className="w-4 h-4 text-sky-400" />, run: () => onQuickAction('seed-demo') },

      { id: 'nav-overview', group: 'Навигация', label: 'Обзор бизнеса', icon: <LayoutDashboard className="w-4 h-4" />, run: () => onNavigate('overview') },
      { id: 'nav-tasks', group: 'Навигация', label: 'Задачи и канбан', icon: <CheckSquare className="w-4 h-4" />, run: () => onNavigate('tasks') },
      { id: 'nav-crm', group: 'Навигация', label: 'CRM и воронка сделок', icon: <Briefcase className="w-4 h-4" />, run: () => onNavigate('crm') },
      { id: 'nav-clients', group: 'Навигация', label: 'Клиенты и КП', icon: <Users className="w-4 h-4" />, run: () => onNavigate('clients') },
      { id: 'nav-finance', group: 'Навигация', label: 'Финансы и счета', icon: <Wallet className="w-4 h-4" />, run: () => onNavigate('finance') },
      { id: 'nav-projects', group: 'Навигация', label: 'Проекты', icon: <FolderKanban className="w-4 h-4" />, run: () => onNavigate('projects') },
      { id: 'nav-promo', group: 'Навигация', label: 'Продвижение и SEO', icon: <TrendingUp className="w-4 h-4" />, run: () => onNavigate('promo') },
      { id: 'nav-autonomous', group: 'Навигация', label: 'Авто-бэклинки 24/7', icon: <Bot className="w-4 h-4" />, run: () => onNavigate('autonomous') },
      { id: 'nav-ai', group: 'Навигация', label: 'ИИ-советник', icon: <Sparkles className="w-4 h-4 text-violet-400" />, run: () => onNavigate('ai') },
      { id: 'nav-settings', group: 'Навигация', label: 'Настройки и диагностика', icon: <Settings className="w-4 h-4" />, run: () => onNavigate('settings') },
    ],
    [onNavigate, onQuickAction, onToggleTheme, theme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const local = !q
      ? items
      : items.filter(
          item =>
            item.label.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q) ||
            (item.hint?.toLowerCase().includes(q) ?? false)
        );
    return q.length >= 2 ? [...remoteItems, ...local] : local;
  }, [items, remoteItems, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected(s => (filtered.length ? (s + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected(s => (filtered.length ? (s - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selected]) {
        e.preventDefault();
        filtered[selected].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selected, onClose]);

  if (!open) return null;

  const groups = Array.from(new Set(filtered.map(i => i.group)));

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[14vh] px-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl surface-elevated rounded-2xl overflow-hidden animate-fade-scale">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800/80">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Перейти в раздел или выполнить действие…"
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="text-[11px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>
        <div className="max-h-[360px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">Ничего не найдено</div>
          ) : (
            groups.map(group => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {group}
                </div>
                {filtered
                  .filter(i => i.group === group)
                  .map(item => {
                    const idx = filtered.indexOf(item);
                    const active = idx === selected;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelected(idx)}
                        onClick={() => {
                          item.run();
                          onClose();
                        }}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-[13px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/12 text-zinc-950 dark:text-zinc-50'
                            : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <span className="text-zinc-400 dark:text-zinc-400">{item.icon}</span>
                        <span className="flex-1 truncate font-medium">{item.label}</span>
                        {item.hint && <span className="text-[11px] text-zinc-400">{item.hint}</span>}
                        {active && <CornerDownLeft className="w-3.5 h-3.5 text-emerald-500" />}
                      </button>
                    );
                  })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
