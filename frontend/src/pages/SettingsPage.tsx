import React, { useEffect, useState } from 'react';
import { Building2, Activity, Download, Database, ExternalLink, CheckCircle2, Save } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Field, inputCls, selectCls, textareaCls } from '../components/ui';
import { useToast } from '../components/Toast';

export function SettingsPage({
  business,
  onReload,
  onSeedDemo,
  seeding,
}: {
  business: any;
  onReload: () => Promise<void>;
  onSeedDemo: () => void;
  seeding: boolean;
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    company: '',
    niche: '',
    website: '',
    email: '',
    phone: '',
    address: '',
    currency: 'EUR',
    summary: '',
  });
  const [health, setHealth] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (business) {
      setForm({
        company: business.company || '',
        niche: business.niche || '',
        website: business.website || '',
        email: business.email || '',
        phone: business.phone || '',
        address: business.address || '',
        currency: business.currency || 'EUR',
        summary: business.summary || '',
      });
    }
  }, [business]);

  useEffect(() => {
    api.get('/api/health').then(setHealth).catch(() => {});
  }, []);

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/business', form);
      toast('Профиль бизнеса сохранён');
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Business Profile */}
      <form onSubmit={saveBusiness} className="lg:col-span-7 surface-card rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Профиль компании</h2>
          </div>
          <Button type="submit" variant="primary" size="sm" loading={saving}>
            <Save className="w-3.5 h-3.5" /> Сохранить
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Название компании">
            <input value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Ниша / Сфера">
            <input value={form.niche} onChange={e => setForm({ ...form, niche: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Веб-сайт">
            <input value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} placeholder="https://" className={inputCls} />
          </Field>
          <Field label="Основная валюта">
            <select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} className={selectCls}>
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
              <option value="UAH">UAH (₴)</option>
              <option value="RUB">RUB (₽)</option>
            </select>
          </Field>
          <Field label="Email">
            <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Телефон">
            <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </Field>
        </div>

        <Field label="Адрес">
          <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className={inputCls} />
        </Field>

        <Field label="Описание бизнеса (используется ИИ-советником и для генерации КП)">
          <textarea rows={4} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} className={textareaCls} />
        </Field>
      </form>

      {/* Diagnostics & Utilities */}
      <div className="lg:col-span-5 space-y-4">
        <div className="surface-card rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Диагностика системы</h2>
            </div>
            <Badge tone="emerald">
              <CheckCircle2 className="w-3 h-3" /> Онлайн
            </Badge>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-zinc-100 dark:border-white/[0.05]">
              <span className="text-zinc-500">Запуск сервера</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {health?.startedAt ? new Date(health.startedAt).toLocaleString('ru-RU') : '—'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-zinc-100 dark:border-white/[0.05]">
              <span className="text-zinc-500">Последний цикл планировщика</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {health?.lastTick ? new Date(health.lastTick).toLocaleTimeString('ru-RU') : 'Активен'}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-zinc-500">Хранилище данных</span>
              <span className="text-emerald-500 font-medium">Локальный JSON (ОК)</span>
            </div>
          </div>
        </div>

        <div className="surface-card rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Данные и инструменты</h2>
          <div className="space-y-2">
            <Button variant="secondary" className="w-full justify-start" loading={seeding} onClick={onSeedDemo}>
              <Database className="w-4 h-4 text-sky-500" />
              Загрузить демо-данные для тестирования
            </Button>
            <a
              href="/api/backup/export"
              className="w-full h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[13px] font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-500" />
              Скачать резервную копию (JSON)
            </a>
            <a
              href="/legacy"
              target="_blank"
              rel="noreferrer"
              className="w-full h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-[13px] font-medium text-zinc-500 inline-flex items-center justify-between transition-colors"
            >
              <span>Открыть старый интерфейс (Legacy)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
