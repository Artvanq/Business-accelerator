import React from 'react';
import {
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
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Building2,
  Activity,
} from 'lucide-react';
import type { RouteId } from '../types';
import { cn } from './ui';

interface NavEntry {
  id: RouteId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeTone?: 'emerald' | 'amber' | 'rose' | 'violet';
}

export function Sidebar({
  route,
  onNavigate,
  collapsed,
  onToggleCollapse,
  onOpenCommand,
  companyName,
  niche,
  badges,
  autonomousRunning,
}: {
  route: RouteId;
  onNavigate: (r: RouteId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCommand: () => void;
  companyName: string;
  niche?: string;
  badges: { tasks?: number; deals?: number; overdueInvoices?: number };
  autonomousRunning?: boolean;
}) {
  const core: NavEntry[] = [
    { id: 'overview', label: 'Обзор', icon: LayoutDashboard },
    { id: 'tasks', label: 'Задачи', icon: CheckSquare, badge: badges.tasks || undefined, badgeTone: 'amber' },
    { id: 'crm', label: 'CRM и сделки', icon: Briefcase, badge: badges.deals || undefined },
    { id: 'clients', label: 'Клиенты и КП', icon: Users },
    {
      id: 'finance',
      label: 'Финансы',
      icon: Wallet,
      badge: badges.overdueInvoices || undefined,
      badgeTone: 'rose',
    },
    { id: 'projects', label: 'Проекты', icon: FolderKanban },
  ];

  const growth: NavEntry[] = [
    { id: 'promo', label: 'Продвижение и SEO', icon: TrendingUp },
    {
      id: 'autonomous',
      label: 'Авто-бэклинки',
      icon: Bot,
      badge: autonomousRunning ? 'LIVE' : undefined,
      badgeTone: 'emerald',
    },
    { id: 'ai', label: 'ИИ-советник', icon: Sparkles },
  ];

  const renderItem = (item: NavEntry) => {
    const Icon = item.icon;
    const active = route === item.id;
    const toneCls =
      item.badgeTone === 'emerald'
        ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
        : item.badgeTone === 'rose'
          ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
          : item.badgeTone === 'amber'
            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
            : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onNavigate(item.id)}
        title={collapsed ? item.label : undefined}
        className={cn(
          'w-full flex items-center gap-2.5 rounded-lg px-2.5 h-8 text-[13px] font-medium transition-all cursor-pointer relative group',
          active
            ? 'bg-zinc-200/80 dark:bg-white/[0.08] text-zinc-950 dark:text-white'
            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-100',
          collapsed && 'justify-center px-0'
        )}
      >
        {active && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-emerald-500" />
        )}
        <Icon
          className={cn(
            'w-4 h-4 shrink-0 transition-colors',
            active
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300'
          )}
        />
        {!collapsed && <span className="flex-1 truncate text-left">{item.label}</span>}
        {!collapsed && item.badge !== undefined && (
          <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums leading-none', toneCls)}>
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      className={cn(
        'h-screen sticky top-0 flex flex-col shrink-0 border-r border-zinc-200/80 dark:border-white/[0.06] bg-zinc-50 dark:bg-[#0c0c0f] transition-all duration-200 select-none z-30',
        collapsed ? 'w-[60px]' : 'w-[236px]'
      )}
    >
      {/* Brand Header */}
      <div className={cn('h-[52px] flex items-center px-3 border-b border-zinc-200/70 dark:border-white/[0.05]', collapsed ? 'justify-center' : 'justify-between')}>
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-sm shadow-emerald-500/20 shrink-0">
              <Activity className="w-4 h-4 text-zinc-950 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
                Business OS
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 mt-0.5 truncate">
                Workspace
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/70 dark:hover:text-zinc-200 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Company Pill + Quick Search */}
      <div className="p-2.5 space-y-2">
        {!collapsed && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06] hover:border-emerald-500/30 transition-colors text-left cursor-pointer"
          >
            <div className="w-6 h-6 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {companyName || 'Мой бизнес'}
              </div>
              {niche && <div className="text-[10px] text-zinc-500 truncate">{niche}</div>}
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCommand}
          title="Быстрый поиск (Ctrl+K)"
          className={cn(
            'w-full h-8 flex items-center gap-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-zinc-950/60 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.14] transition-colors cursor-pointer',
            collapsed ? 'justify-center px-0' : 'px-2.5'
          )}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left text-xs">Поиск…</span>
              <kbd className="text-[10px] font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded px-1 py-0.5 text-zinc-400">
                Ctrl K
              </kbd>
            </>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-5">
        <div className="space-y-0.5">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Основное
            </div>
          )}
          {core.map(renderItem)}
        </div>

        <div className="space-y-0.5">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Рост и ИИ
            </div>
          )}
          {growth.map(renderItem)}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-2.5 border-t border-zinc-200/70 dark:border-white/[0.05] space-y-1">
        {renderItem({ id: 'settings', label: 'Настройки', icon: Settings })}
        {!collapsed && (
          <div className="flex items-center gap-2 px-2.5 pt-1.5 text-[11px] text-zinc-500">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)]" />
            <span>Планировщик активен</span>
          </div>
        )}
      </div>
    </aside>
  );
}
