export function formatCurrency(amount: number | undefined | null, currency = 'EUR'): string {
  const num = Number(amount || 0);
  const code = (currency || 'EUR').toUpperCase();
  try {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `${num.toLocaleString('ru-RU')} ${code}`;
  }
}

export function formatNumber(value: number | undefined | null): string {
  return new Intl.NumberFormat('ru-RU').format(Number(value || 0));
}

export function formatDate(input: number | string | undefined | null, withTime = false): string {
  if (!input) return '—';
  const d = typeof input === 'number' ? new Date(input) : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function formatRelativeDue(dueMs: number | undefined): { text: string; overdue: boolean } {
  if (!dueMs) return { text: 'Без срока', overdue: false };
  const diff = dueMs - Date.now();
  const days = Math.round(diff / 86_400_000);
  if (days < -1) return { text: `Просрочено на ${Math.abs(days)} дн.`, overdue: true };
  if (days === -1) return { text: 'Вчера', overdue: true };
  if (days === 0) return { text: 'Сегодня', overdue: diff < 0 };
  if (days === 1) return { text: 'Завтра', overdue: false };
  return { text: formatDate(dueMs), overdue: false };
}

export const AREA_LABELS: Record<string, string> = {
  social: 'Соцсети',
  seo: 'SEO и маркетинг',
  research: 'Исследования',
  strategy: 'Стратегия',
  deals: 'КП и договоры',
  ops: 'Операции',
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  scheduled: 'Запланировано',
  review: 'На проверке',
  revision: 'На доработке',
  approved: 'Утверждено',
  done: 'Выполнено',
  cancelled: 'Отменено',
};

export const DEAL_STAGE_LABELS: Record<string, string> = {
  lead: 'Новый лид',
  qualified: 'Квалификация',
  proposal: 'Предложение',
  negotiation: 'Переговоры',
  won: 'Выиграна',
  lost: 'Проиграна',
};

export const PROJECT_STATUS_LABELS: Record<string, string> = {
  planning: 'Планирование',
  active: 'В работе',
  on_hold: 'На паузе',
  completed: 'Завершён',
  cancelled: 'Отменён',
};

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  draft: 'Черновик',
  sent: 'Отправлен',
  paid: 'Оплачен',
  overdue: 'Просрочен',
  cancelled: 'Отменён',
};

export const CLIENT_STATUS_LABELS: Record<string, string> = {
  lead: 'Лид',
  active: 'Активный',
  vip: 'VIP',
  inactive: 'Неактивный',
  churned: 'Ушёл',
};

export const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  draft: 'Черновик',
  sent: 'Отправлено',
  viewed: 'Просмотрено',
  accepted: 'Принято',
  declined: 'Отклонено',
};
