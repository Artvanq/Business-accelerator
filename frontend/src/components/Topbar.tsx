import React, { useEffect, useRef, useState } from 'react';
import { Bell, Sun, Moon, Sparkles, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { RouteId } from '../types';
import { Button } from './ui';

const ROUTE_TITLES: Record<RouteId, { title: string; subtitle: string }> = {
  overview: { title: 'Обзор бизнеса', subtitle: 'Ключевые метрики, денежный поток и срочные дела' },
  tasks: { title: 'Задачи', subtitle: 'План работ, проверка черновиков и канбан-доска' },
  crm: { title: 'CRM и сделки', subtitle: 'Воронка продаж, drag-and-drop по этапам и аналитика' },
  clients: { title: 'Клиенты и КП', subtitle: 'База клиентов 360° и коммерческие предложения' },
  finance: { title: 'Финансы и счета', subtitle: 'Выручка, расходы, счета и движение денежных средств' },
  projects: { title: 'Проекты', subtitle: 'Этапы, прогресс выполнения и контроль бюджетов' },
  promo: { title: 'Продвижение и SEO', subtitle: 'Позиции ключей, контент-план, видимость в ИИ и аутрич' },
  autonomous: { title: 'Авто-бэклинки 24/7', subtitle: 'Автономный пайплайн регистраций, Chrome 9222 и реестр ссылок' },
  ai: { title: 'ИИ-советник', subtitle: 'Консультант с живым контекстом вашего бизнеса' },
  settings: { title: 'Настройки', subtitle: 'Профиль бизнеса, провайдеры ИИ, диагностика и бэкап' },
};

export function Topbar({
  route,
  theme,
  onToggleTheme,
  onRefresh,
  onOpenAi,
  notifications,
  onNavigate,
  action,
}: {
  route: RouteId;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenAi: () => void;
  notifications: Array<{ id: string; title: string; detail?: string; route?: RouteId }>;
  onNavigate: (r: RouteId) => void;
  action?: React.ReactNode;
}) {
  const meta = ROUTE_TITLES[route];
  const [notifOpen, setNotifOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!popRef.current?.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [notifOpen]);

  return (
    <header className="h-[52px] sticky top-0 z-20 flex items-center justify-between gap-4 px-6 border-b border-zinc-200/80 dark:border-white/[0.06] bg-white/85 dark:bg-[#09090b]/85 backdrop-blur-md">
      <div className="min-w-0 flex items-baseline gap-3">
        <h1 className="text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
          {meta.title}
        </h1>
        <span className="hidden md:inline text-xs text-zinc-500 dark:text-zinc-400 truncate">
          {meta.subtitle}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {action}

        <Button
          variant="ghost"
          size="sm"
          onClick={onRefresh}
          title="Обновить данные"
          aria-label="Обновить данные"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </Button>

        {route !== 'ai' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenAi}
            className="hidden sm:inline-flex"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
            <span>ИИ</span>
          </Button>
        )}

        <div className="relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setNotifOpen(o => !o)}
            aria-label="Уведомления"
            className="relative h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 surface-elevated rounded-xl overflow-hidden animate-fade-scale z-50">
              <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Уведомления
                </span>
                <span className="text-[11px] text-zinc-500 tabular-nums">{notifications.length}</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center flex flex-col items-center gap-1.5 text-xs text-zinc-500">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500/70" />
                    <span>Срочных уведомлений нет</span>
                  </div>
                ) : (
                  notifications.map(n => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (n.route) onNavigate(n.route);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {n.title}
                        </div>
                        {n.detail && (
                          <div className="text-[11px] text-zinc-500 truncate mt-0.5">{n.detail}</div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Переключить тему"
          title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
