import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { RouteId } from './types';
import { api } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { CommandPalette } from './components/CommandPalette';
import { ToastProvider, useToast } from './components/Toast';
import { OverviewPage } from './pages/OverviewPage';
import { TasksPage } from './pages/TasksPage';
import { CrmPage } from './pages/CrmPage';
import { ClientsPage } from './pages/ClientsPage';
import { FinancePage } from './pages/FinancePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { PromoPage } from './pages/PromoPage';
import { AutonomousPage } from './pages/AutonomousPage';
import { AiAdvisorPage } from './pages/AiAdvisorPage';
import { SettingsPage } from './pages/SettingsPage';

const VALID_ROUTES: RouteId[] = [
  'overview',
  'tasks',
  'crm',
  'clients',
  'finance',
  'projects',
  'promo',
  'autonomous',
  'ai',
  'settings',
];

function routeFromHash(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] as RouteId;
  return VALID_ROUTES.includes(raw) ? raw : 'overview';
}

function AppInner() {
  const toast = useToast();
  const [route, setRoute] = useState<RouteId>(routeFromHash);
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('biz_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  // Shared live workspace state
  const [tasks, setTasks] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [telemetry, setTelemetry] = useState<any>(null);
  const [business, setBusiness] = useState<any>({});
  const [autonomous, setAutonomous] = useState<any>(null);

  // Quick-create signals
  const [signals, setSignals] = useState({ task: 0, deal: 0, client: 0, invoice: 0 });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('biz_theme', theme);
  }, [theme]);

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    const targetHash = next === 'overview' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(routeFromHash());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(o => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadFinance = useCallback(async (days = 0) => {
    const res = await api.get(`/api/finance/summary${days ? `?days=${days}` : ''}`).catch(() => null);
    if (res) setFinance(res);
  }, []);

  const loadAll = useCallback(async () => {
    const [t, d, c, p, f, pr, b, tel, biz, auto] = await Promise.all([
      api.get('/api/tasks').catch(() => []),
      api.get('/api/deals').catch(() => ({ deals: [] })),
      api.get('/api/clients').catch(() => ({ clients: [] })),
      api.get('/api/proposals').catch(() => ({ proposals: [] })),
      api.get('/api/finance/summary').catch(() => null),
      api.get('/api/projects').catch(() => ({ projects: [] })),
      api.get('/api/bookings').catch(() => ({ bookings: [] })),
      api.get('/api/telemetry').catch(() => null),
      api.get('/api/business').catch(() => ({})),
      api.get('/api/autonomous').catch(() => null),
    ]);
    setTasks(Array.isArray(t) ? t : []);
    setDeals(d?.deals || []);
    setClients(c?.clients || []);
    setProposals(p?.proposals || []);
    setFinance(f);
    setProjects(pr?.projects || []);
    setBookings(b?.bookings || []);
    setTelemetry(tel);
    setBusiness(biz || {});
    setAutonomous(auto);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeedDemo = useCallback(async () => {
    setSeeding(true);
    try {
      await api.post('/api/demo/seed', {});
      toast('Демо-данные загружены во все разделы');
      await loadAll();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSeeding(false);
    }
  }, [loadAll, toast]);

  const handleQuickAction = useCallback(
    (action: 'new-task' | 'new-deal' | 'new-invoice' | 'new-client' | 'seed-demo') => {
      if (action === 'seed-demo') {
        void handleSeedDemo();
        return;
      }
      if (action === 'new-task') {
        navigate('tasks');
        setSignals(s => ({ ...s, task: s.task + 1 }));
      } else if (action === 'new-deal') {
        navigate('crm');
        setSignals(s => ({ ...s, deal: s.deal + 1 }));
      } else if (action === 'new-invoice') {
        navigate('finance');
        setSignals(s => ({ ...s, invoice: s.invoice + 1 }));
      } else if (action === 'new-client') {
        navigate('clients');
        setSignals(s => ({ ...s, client: s.client + 1 }));
      }
    },
    [handleSeedDemo, navigate]
  );

  const now = Date.now();
  const overdueInvoices = useMemo(
    () => (finance?.invoices || []).filter((i: any) => i.effectiveStatus === 'overdue'),
    [finance]
  );
  const urgentTasks = useMemo(
    () =>
      tasks.filter(
        t => !['done', 'cancelled'].includes(t.status) && (t.status === 'review' || (t.due && t.due < now))
      ),
    [tasks, now]
  );

  const notifications = useMemo(() => {
    const list: Array<{ id: string; title: string; detail?: string; route?: RouteId }> = [];
    for (const inv of overdueInvoices) {
      list.push({ id: 'inv-' + inv.id, title: `Просрочен счёт ${inv.number}`, detail: inv.client, route: 'finance' });
    }
    for (const t of urgentTasks.slice(0, 6)) {
      list.push({
        id: 'task-' + t.id,
        title: t.title,
        detail: t.status === 'review' ? 'Ждёт проверки' : 'Просрочен срок',
        route: 'tasks',
      });
    }
    return list;
  }, [overdueInvoices, urgentTasks]);

  const activeTasksCount = tasks.filter(t => !['done', 'cancelled'].includes(t.status)).length;
  const openDealsCount = deals.filter(d => !['won', 'lost'].includes(d.stage)).length;
  const currency = (business?.currency || telemetry?.business?.currency || 'EUR').toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#fafafa] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      <Sidebar
        route={route}
        onNavigate={navigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(c => !c)}
        onOpenCommand={() => setCmdOpen(true)}
        companyName={business?.company || telemetry?.business?.company || 'Business OS'}
        niche={business?.niche || telemetry?.business?.niche}
        badges={{
          tasks: activeTasksCount,
          deals: openDealsCount,
          overdueInvoices: overdueInvoices.length,
        }}
        autonomousRunning={Boolean(autonomous?.running)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar
          route={route}
          theme={theme}
          onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
          onRefresh={() => {
            void loadAll();
            toast('Данные обновлены', 'info');
          }}
          onOpenAi={() => navigate('ai')}
          notifications={notifications}
          onNavigate={navigate}
        />

        <main className="flex-1 p-6 max-w-[1480px] w-full mx-auto">
          {route === 'overview' && (
            <OverviewPage
              data={{ tasks, deals, finance, bookings, projects, telemetry, autonomous }}
              currency={currency}
              onNavigate={navigate}
              onSeedDemo={handleSeedDemo}
              onQuickCreate={handleQuickAction}
              seeding={seeding}
            />
          )}
          {route === 'tasks' && (
            <TasksPage tasks={tasks} onReload={loadAll} openCreateSignal={signals.task} />
          )}
          {route === 'crm' && (
            <CrmPage deals={deals} currency={currency} onReload={loadAll} openCreateSignal={signals.deal} />
          )}
          {route === 'clients' && (
            <ClientsPage
              clients={clients}
              proposals={proposals}
              onReload={loadAll}
              openCreateSignal={signals.client}
            />
          )}
          {route === 'finance' && (
            <FinancePage
              finance={finance}
              currency={currency}
              onReload={loadFinance}
              openCreateSignal={signals.invoice}
            />
          )}
          {route === 'projects' && <ProjectsPage projects={projects} onReload={loadAll} />}
          {route === 'promo' && <PromoPage onNavigate={navigate} />}
          {route === 'autonomous' && (
            <AutonomousPage
              business={business}
              onGlobalStatus={running => setAutonomous((prev: any) => ({ ...(prev || {}), running }))}
            />
          )}
          {route === 'ai' && (
            <AiAdvisorPage
              onNavigate={navigate}
              onReload={loadAll}
              onQuickCreate={handleQuickAction}
            />
          )}
          {route === 'settings' && (
            <SettingsPage
              business={business}
              onReload={loadAll}
              onSeedDemo={handleSeedDemo}
              seeding={seeding}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={navigate}
        onQuickAction={handleQuickAction}
        theme={theme}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
