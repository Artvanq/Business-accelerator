import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Activity,
  Download,
  Database,
  CheckCircle2,
  Save,
  Sparkles,
  KeyRound,
  Plus,
  Trash2,
  ShieldCheck,
  Terminal,
  Cloud,
  Upload,
  ChevronDown,
  ChevronUp,
  Settings2,
} from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Field, cn, inputCls, selectCls, textareaCls } from '../components/ui';
import { useToast } from '../components/Toast';

type SettingsTab = 'ai' | 'integrations' | 'business' | 'system';

interface AiProvider {
  id: string;
  label: string;
  profileName: string;
  kind: 'cli' | 'api';
  installed?: boolean;
  enabled?: boolean;
  configured: boolean;
  model: string;
}

interface AiPreferences {
  defaultProvider: string;
  model: string;
  strict: boolean;
}

interface IntegrationProfile {
  name: string;
  parameters: Record<string, any>;
  keys: string[];
}

interface PendingKeyRow {
  id: string;
  keyName: string;
  value: string;
  file: File | null;
}

const INTEGRATION_TEMPLATES: Array<{
  name: string;
  params: Record<string, any>;
  suggestedKey: string;
  hint: string;
}> = [
  {
    name: 'OpenAI',
    params: { model: 'gpt-6.1-sol', dailyRequestLimit: 100 },
    suggestedKey: 'API_KEY',
    hint: 'API_KEY + model, опционально dailyRequestLimit и tokenPrices',
  },
  {
    name: 'Gemini',
    params: { model: 'gemini-3.8-flash' },
    suggestedKey: 'API_KEY',
    hint: 'API_KEY + опционально model',
  },
  {
    name: 'Anthropic',
    params: { model: 'claude-sonnet-5-5' },
    suggestedKey: 'API_KEY',
    hint: 'API_KEY + опционально model',
  },
  {
    name: 'Claude CLI',
    params: { enabled: true, model: '' },
    suggestedKey: '',
    hint: 'Переопределение модели или включение/отключение подписки Claude CLI',
  },
  {
    name: 'Codex CLI',
    params: { enabled: true, model: '' },
    suggestedKey: '',
    hint: 'Переопределение модели или включение/отключение подписки Codex CLI',
  },
  {
    name: 'Gemini CLI',
    params: { enabled: true, model: '' },
    suggestedKey: '',
    hint: 'Переопределение модели или включение/отключение подписки Gemini CLI',
  },
  {
    name: 'Telegram',
    params: { chat_id: '@example_channel' },
    suggestedKey: 'BOT_TOKEN',
    hint: 'Ключ BOT_TOKEN и параметр chat_id',
  },
  {
    name: 'Email (SMTP)',
    params: { host: 'smtp.gmail.com', port: 465, from: '', from_name: '', user: '' },
    suggestedKey: 'PASSWORD',
    hint: 'Для отправки отчётов и писем (для Gmail используйте пароль приложения)',
  },
  {
    name: 'Email (IMAP)',
    params: { enabled: true, host: 'imap.gmail.com', port: 993, user: '', mailbox: 'INBOX' },
    suggestedKey: 'PASSWORD',
    hint: 'Для автоматических подтверждений и ответов по бэклинкам',
  },
  {
    name: 'Google Search Console',
    params: { site_url: 'https://example.com', client_id: '' },
    suggestedKey: 'CLIENT_SECRET',
    hint: 'Параметры site_url, client_id и ключи CLIENT_SECRET, REFRESH_TOKEN',
  },
  {
    name: 'WordPress',
    params: { site_url: 'https://example.com', username: 'editor' },
    suggestedKey: 'APP_PASSWORD',
    hint: 'Параметры site_url, username и ключ APP_PASSWORD',
  },
  {
    name: 'Shopify',
    params: { shop_domain: 'store.myshopify.com', blog_id: '' },
    suggestedKey: 'ACCESS_TOKEN',
    hint: 'Параметры shop_domain, blog_id и ключ ACCESS_TOKEN',
  },
  {
    name: 'Webflow',
    params: { collection_id: '', site_url: 'https://example.com/blog' },
    suggestedKey: 'API_TOKEN',
    hint: 'Параметры collection_id, site_url и ключ API_TOKEN',
  },
  {
    name: 'LinkedIn',
    params: { author_urn: 'urn:li:organization:12345' },
    suggestedKey: 'ACCESS_TOKEN',
    hint: 'Параметр author_urn и ключ ACCESS_TOKEN',
  },
  {
    name: 'Facebook',
    params: { page_id: '' },
    suggestedKey: 'PAGE_TOKEN',
    hint: 'Параметр page_id и ключ PAGE_TOKEN',
  },
  {
    name: 'Instagram',
    params: { ig_user_id: '' },
    suggestedKey: 'ACCESS_TOKEN',
    hint: 'Параметр ig_user_id и ключ ACCESS_TOKEN',
  },
  {
    name: 'X',
    params: { handle: '' },
    suggestedKey: 'ACCESS_TOKEN',
    hint: 'Ключ ACCESS_TOKEN (OAuth 2.0 с tweet.write) и опционально handle',
  },
  {
    name: 'Dropbox Sign',
    params: { test_mode: true },
    suggestedKey: 'API_KEY',
    hint: 'Ключ API_KEY, для боевой отправки установите test_mode: false',
  },
  {
    name: 'Serper',
    params: { country: 'de', language: 'de' },
    suggestedKey: 'API_KEY',
    hint: 'Поиск B2B-лидов и SERP через serper.dev (ключ API_KEY)',
  },
  {
    name: 'DataForSEO',
    params: { login: '' },
    suggestedKey: 'PASSWORD',
    hint: 'SEO-аналитика и поиск B2B-лидов (параметр login + ключ PASSWORD)',
  },
];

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
  const [tab, setTab] = useState<SettingsTab>('ai');

  // --- AI Providers & Routing ---
  const [aiProviders, setAiProviders] = useState<AiProvider[]>([]);
  const [aiPrefs, setAiPrefs] = useState<AiPreferences>({ defaultProvider: '', model: '', strict: false });
  const [modelPresets, setModelPresets] = useState<Record<string, Array<[string, string]>>>({});
  const [selectedProvider, setSelectedProvider] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [strictMode, setStrictMode] = useState(false);
  const [loadingAi, setLoadingAi] = useState(true);
  const [savingAi, setSavingAi] = useState(false);

  // --- Integrations & API Keys ---
  const [profiles, setProfiles] = useState<IntegrationProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [selectedProfileName, setSelectedProfileName] = useState<string>('');
  const [serviceName, setServiceName] = useState('');
  const [paramsText, setParamsText] = useState('{}');
  const [keysToDelete, setKeysToDelete] = useState<string[]>([]);
  const [pendingKeys, setPendingKeys] = useState<PendingKeyRow[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // --- Business Profile ---
  const [form, setForm] = useState({
    company: '',
    niche: '',
    owner: '',
    website: '',
    email: '',
    phone: '',
    address: '',
    region: '',
    vatId: '',
    currency: 'EUR',
    summary: '',
  });
  const [savingBusiness, setSavingBusiness] = useState(false);

  // --- Health ---
  const [health, setHealth] = useState<any>(null);

  const visibleProfiles = useMemo(
    () => profiles.filter(p => p.name !== 'AI Routing'),
    [profiles]
  );

  const activeProfile = useMemo(
    () => visibleProfiles.find(p => p.name === selectedProfileName) ?? null,
    [visibleProfiles, selectedProfileName]
  );

  const currentPresets = useMemo(
    () => modelPresets[selectedProvider] || modelPresets[''] || [['', 'По умолчанию (авто)']],
    [modelPresets, selectedProvider]
  );

  function syncModelInputs(providerId: string, model: string, presetsMap: Record<string, Array<[string, string]>>) {
    const list = presetsMap[providerId] || presetsMap[''] || [['', 'По умолчанию (авто)']];
    const hasPreset = list.some(([val]) => val === model);
    if (hasPreset) {
      setSelectedPreset(model);
      setCustomModel('');
    } else {
      setSelectedPreset('');
      setCustomModel(model || '');
    }
  }

  async function loadAiPreferences() {
    setLoadingAi(true);
    try {
      const data = await api.get<{
        preferences: AiPreferences;
        providers: AiProvider[];
        modelPresets: Record<string, Array<[string, string]>>;
      }>('/api/ai/preferences');
      const prefs = data.preferences || { defaultProvider: '', model: '', strict: false };
      const presets = data.modelPresets || {};
      setAiProviders(Array.isArray(data.providers) ? data.providers : []);
      setAiPrefs(prefs);
      setModelPresets(presets);
      setSelectedProvider(prefs.defaultProvider || '');
      setStrictMode(Boolean(prefs.strict && prefs.defaultProvider));
      syncModelInputs(prefs.defaultProvider || '', prefs.model || '', presets);
    } catch (err: any) {
      toast(err.message || 'Не удалось загрузить настройки ИИ', 'error');
    } finally {
      setLoadingAi(false);
    }
  }

  async function loadProfiles(preferName?: string) {
    setLoadingProfiles(true);
    try {
      const list = await api.get<IntegrationProfile[]>('/api/settings');
      const arr = Array.isArray(list) ? list : [];
      setProfiles(arr);
      const visible = arr.filter(p => p.name !== 'AI Routing');
      const targetName =
        preferName !== undefined
          ? preferName
          : selectedProfileName && visible.some(p => p.name === selectedProfileName)
            ? selectedProfileName
            : visible[0]?.name || '';
      selectProfileFromList(visible, targetName);
    } catch (err: any) {
      toast(err.message || 'Не удалось загрузить профили интеграций', 'error');
    } finally {
      setLoadingProfiles(false);
    }
  }

  function selectProfileFromList(list: IntegrationProfile[], name: string) {
    const found = list.find(p => p.name === name);
    setSelectedProfileName(found ? found.name : '');
    setServiceName(found ? found.name : '');
    setParamsText(JSON.stringify(found?.parameters ?? {}, null, 2));
    setKeysToDelete([]);
    setPendingKeys([]);
  }

  function openIntegrationFor(profileName: string, template?: (typeof INTEGRATION_TEMPLATES)[number]) {
    setTab('integrations');
    const existing = visibleProfiles.find(p => p.name === profileName);
    if (existing) {
      selectProfileFromList(visibleProfiles, existing.name);
      return;
    }
    setSelectedProfileName('');
    setServiceName(profileName);
    setParamsText(JSON.stringify(template?.params ?? {}, null, 2));
    setKeysToDelete([]);
    setPendingKeys(
      template?.suggestedKey
        ? [{ id: crypto.randomUUID(), keyName: template.suggestedKey, value: '', file: null }]
        : []
    );
  }

  useEffect(() => {
    void loadAiPreferences();
    void loadProfiles();
    api.get('/api/health').then(setHealth).catch(() => {});
  }, []);

  useEffect(() => {
    if (business) {
      setForm({
        company: business.company || '',
        niche: business.niche || business.industry || '',
        owner: business.owner || '',
        website: business.website || '',
        email: business.email || '',
        phone: business.phone || '',
        address: business.address || '',
        region: business.region || '',
        vatId: business.vatId || '',
        currency: business.currency || 'EUR',
        summary: business.summary || '',
      });
    }
  }, [business]);

  function handleProviderChange(providerId: string) {
    setSelectedProvider(providerId);
    setStrictMode(Boolean(providerId));
    syncModelInputs(providerId, '', modelPresets);
  }

  async function saveAiPreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingAi(true);
    try {
      const model = customModel.trim() || selectedPreset;
      const strict = Boolean(selectedProvider && strictMode);
      const data = await api.put<{
        preferences: AiPreferences;
        providers: AiProvider[];
        modelPresets: Record<string, Array<[string, string]>>;
      }>('/api/ai/preferences', {
        defaultProvider: selectedProvider,
        model,
        strict,
      });
      setAiPrefs(data.preferences);
      setAiProviders(Array.isArray(data.providers) ? data.providers : aiProviders);
      if (data.modelPresets) setModelPresets(data.modelPresets);
      const chosen = (data.providers || aiProviders).find(p => p.id === data.preferences.defaultProvider);
      const label = chosen
        ? `${chosen.label}${data.preferences.model ? ` · ${data.preferences.model}` : ''}${data.preferences.strict ? ' (только он)' : ''}`
        : 'Авто (все доступные)';
      toast(`Настройки ИИ сохранены: ${label}`);
    } catch (err: any) {
      toast(err.message || 'Ошибка сохранения настроек ИИ', 'error');
    } finally {
      setSavingAi(false);
    }
  }

  function addKeyRow() {
    setPendingKeys(prev => [...prev, { id: crypto.randomUUID(), keyName: '', value: '', file: null }]);
  }

  function updateKeyRow(id: string, patch: Partial<PendingKeyRow>) {
    setPendingKeys(prev => prev.map(row => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeKeyRow(id: string) {
    setPendingKeys(prev => prev.filter(row => row.id !== id));
  }

  function toggleDeleteStoredKey(keyName: string) {
    setKeysToDelete(prev =>
      prev.includes(keyName) ? prev.filter(k => k !== keyName) : [...prev, keyName]
    );
  }

  async function saveIntegration(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      let parameters: Record<string, any>;
      try {
        parameters = JSON.parse(paramsText || '{}');
      } catch {
        throw new Error('Исправьте синтаксис JSON в поле «Параметры».');
      }
      const name = serviceName.trim();
      if (!name) throw new Error('Укажите название сервиса.');
      if (!selectedProfileName && visibleProfiles.some(p => p.name === name)) {
        throw new Error('Такой профиль уже существует. Выберите его в списке слева.');
      }

      const updates: Record<string, string> = {};
      for (const row of pendingKeys) {
        const key = row.keyName.trim();
        if (!key) throw new Error('Укажите имя ключа (например, API_KEY).');
        if (!/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/.test(key)) {
          throw new Error(`Некорректное имя ключа «${key}». Используйте латиницу, цифры, _, . или -.`);
        }
        if (Object.hasOwn(updates, key) || keysToDelete.includes(key)) {
          throw new Error(`Для ключа «${key}» выбрано несколько конфликтующих действий.`);
        }
        if (row.file && row.value) {
          throw new Error(`Для ключа «${key}» выберите либо файл, либо текстовое значение.`);
        }
        if (row.file && row.file.size > 24000) {
          throw new Error(`Файл ключа «${key}» не должен превышать 24 КБ.`);
        }
        updates[key] = row.file ? await row.file.text() : row.value;
      }

      const updated = await api.put<IntegrationProfile[]>('/api/settings', {
        name,
        parameters,
        updates,
        remove: keysToDelete,
      });
      const arr = Array.isArray(updated) ? updated : [];
      setProfiles(arr);
      selectProfileFromList(arr.filter(p => p.name !== 'AI Routing'), name);
      toast(`Профиль «${name}» сохранён`);
      void loadAiPreferences();
    } catch (err: any) {
      toast(err.message || 'Не удалось сохранить интеграцию', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    setSavingBusiness(true);
    try {
      await api.put('/api/business', {
        ...form,
        industry: form.niche,
      });
      toast('Профиль компании сохранён');
      await onReload();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSavingBusiness(false);
    }
  }

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'ai', label: 'ИИ и агенты', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'integrations', label: 'Интеграции и ключи', icon: <KeyRound className="w-3.5 h-3.5" />, count: visibleProfiles.length },
    { id: 'business', label: 'Профиль компании', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'system', label: 'Система и бэкап', icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  const configuredCount = aiProviders.filter(p => p.configured).length;

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-200/80 dark:border-white/[0.06] pb-3">
        {tabs.map(t => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all cursor-pointer',
                active
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.04] border border-transparent'
              )}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined && t.count > 0 && (
                <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-zinc-200/80 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: AI & AGENTS */}
      {tab === 'ai' && (
        <div className="space-y-5">
          {/* Providers Overview Grid */}
          <div className="surface-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-500" />
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Доступные ИИ-провайдеры и агенты
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Нажмите на провайдер, чтобы выбрать его основным для чата агентов, черновиков задач, брифов и AI-видимости
                  </p>
                </div>
              </div>
              <Badge tone={configuredCount > 0 ? 'emerald' : 'amber'}>
                Подключено: {configuredCount} из {aiProviders.length}
              </Badge>
            </div>

            {loadingAi ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="h-24 rounded-xl bg-zinc-100 dark:bg-white/[0.03] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {aiProviders.map(p => {
                  const isSavedDefault = aiPrefs.defaultProvider === p.id;
                  const isSelected = selectedProvider === p.id;
                  const tpl = INTEGRATION_TEMPLATES.find(t => t.name === p.profileName);
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleProviderChange(p.id)}
                      className={cn(
                        'rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-3',
                        isSelected
                          ? 'border-emerald-500/60 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.08]'
                          : 'border-zinc-200/80 dark:border-white/[0.07] bg-white/50 dark:bg-white/[0.02] hover:border-zinc-300 dark:hover:border-white/[0.15]'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {p.kind === 'cli' ? (
                            <Terminal className="w-4 h-4 text-sky-500 shrink-0" />
                          ) : (
                            <Cloud className="w-4 h-4 text-violet-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {p.label}
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono truncate">
                              {p.model || (p.kind === 'cli' ? 'CLI подписка' : 'API ключ')}
                            </div>
                          </div>
                        </div>
                        <Badge tone={isSavedDefault ? 'emerald' : p.configured ? 'sky' : 'neutral'}>
                          {isSavedDefault ? 'Активный' : p.configured ? 'Готов' : 'Не настроен'}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-100 dark:border-white/[0.05]">
                        <span className="text-[11px] text-zinc-500">
                          {p.kind === 'cli' ? 'Локальный CLI' : 'Облачный API'}
                        </span>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openIntegrationFor(p.profileName, tpl);
                          }}
                          className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {p.kind === 'api' ? (p.configured ? 'Ключ API' : 'Добавить ключ') : 'Настроить'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Routing & Model Selection Form */}
          <form onSubmit={saveAiPreferences} className="surface-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Активный провайдер и модель по умолчанию
                </h2>
              </div>
              <Button type="submit" variant="primary" size="sm" loading={savingAi}>
                <Save className="w-3.5 h-3.5" /> Сохранить выбор ИИ
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <Field label="Провайдер по умолчанию">
                <select
                  value={selectedProvider}
                  onChange={e => handleProviderChange(e.target.value)}
                  className={selectCls}
                >
                  <option value="">Авто (все доступные)</option>
                  {aiProviders.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.label} {p.configured ? '●' : '○'}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Модель (пресет)">
                <select
                  value={selectedPreset}
                  onChange={e => {
                    setSelectedPreset(e.target.value);
                    if (e.target.value) setCustomModel('');
                  }}
                  className={selectCls}
                >
                  {currentPresets.map(([val, label]) => (
                    <option key={val || '__default'} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Своя модель (необязательно)">
                <input
                  value={customModel}
                  onChange={e => {
                    setCustomModel(e.target.value);
                    if (e.target.value.trim()) setSelectedPreset('');
                  }}
                  maxLength={120}
                  placeholder="Оставьте пустым для пресета"
                  className={inputCls}
                />
              </Field>
            </div>

            <label
              className={cn(
                'flex items-center gap-2.5 text-xs select-none pt-1',
                selectedProvider ? 'text-zinc-700 dark:text-zinc-300 cursor-pointer' : 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
              )}
            >
              <input
                type="checkbox"
                checked={strictMode}
                disabled={!selectedProvider}
                onChange={e => setStrictMode(e.target.checked)}
                className="rounded border-zinc-300 dark:border-zinc-700 accent-emerald-500"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>Работать ТОЛЬКО с выбранным провайдером (без автопереключения на другие при ошибке)</span>
            </label>
          </form>
        </div>
      )}

      {/* TAB 2: INTEGRATIONS & API KEYS */}
      {tab === 'integrations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left column: saved profiles + quick templates */}
          <div className="lg:col-span-4 space-y-4">
            <div className="surface-card rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Профили интеграций
                </h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedProfileName('');
                    setServiceName('');
                    setParamsText('{}');
                    setKeysToDelete([]);
                    setPendingKeys([]);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Новый
                </Button>
              </div>

              {loadingProfiles ? (
                <div className="space-y-2">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-10 rounded-lg bg-zinc-100 dark:bg-white/[0.03] animate-pulse" />
                  ))}
                </div>
              ) : visibleProfiles.length === 0 ? (
                <p className="text-xs text-zinc-500 py-2">
                  Пока нет сохранённых профилей. Выберите шаблон ниже или создайте новый.
                </p>
              ) : (
                <div className="space-y-1">
                  {visibleProfiles.map(p => {
                    const active = selectedProfileName === p.name;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => selectProfileFromList(visibleProfiles, p.name)}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-[13px] transition-colors cursor-pointer',
                          active
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-medium border border-emerald-500/30'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.04] border border-transparent'
                        )}
                      >
                        <span className="truncate">{p.name}</span>
                        <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                          {p.keys?.length ? `${p.keys.length} ключ.` : 'JSON'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick templates */}
            <div className="surface-card rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Быстрое добавление сервиса
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {INTEGRATION_TEMPLATES.map(tpl => {
                  const exists = visibleProfiles.some(p => p.name === tpl.name);
                  return (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => openIntegrationFor(tpl.name, tpl)}
                      title={tpl.hint}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer',
                        exists
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/40'
                      )}
                    >
                      {exists ? '● ' : '+ '}
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: editor */}
          <form onSubmit={saveIntegration} className="lg:col-span-8 surface-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {selectedProfileName ? `Настройка: ${selectedProfileName}` : 'Новый профиль интеграции'}
                </h2>
              </div>
              <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                <Save className="w-3.5 h-3.5" /> Сохранить интеграцию
              </Button>
            </div>

            <Field label="Название сервиса">
              <input
                value={serviceName}
                onChange={e => setServiceName(e.target.value)}
                readOnly={Boolean(selectedProfileName)}
                required
                maxLength={80}
                placeholder="Например: OpenAI, Gemini, Anthropic, Telegram, Email (SMTP)"
                className={cn(inputCls, selectedProfileName && 'opacity-70 cursor-not-allowed')}
              />
            </Field>

            <Field label="Параметры (JSON)">
              <textarea
                rows={5}
                value={paramsText}
                onChange={e => setParamsText(e.target.value)}
                spellCheck={false}
                className={cn(textareaCls, 'font-mono text-xs')}
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Указывайте здесь модель, URL сайта, ID проекта, chat_id и обычные параметры. Секретные токены и пароли добавляйте ниже.
              </p>
            </Field>

            {/* Stored keys */}
            <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Ключи доступа и токены
                </span>
                <Button size="sm" variant="secondary" onClick={addKeyRow}>
                  <Plus className="w-3.5 h-3.5" /> Добавить или заменить ключ
                </Button>
              </div>

              {activeProfile && activeProfile.keys?.length > 0 && (
                <div className="space-y-1.5">
                  {activeProfile.keys.map(keyName => {
                    const marked = keysToDelete.includes(keyName);
                    return (
                      <div
                        key={keyName}
                        className={cn(
                          'flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs',
                          marked
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                            : 'border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/70 dark:bg-white/[0.02]'
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{keyName}</span>
                          <Badge tone={marked ? 'rose' : 'emerald'}>
                            {marked ? 'Будет удалён при сохранении' : 'Сохранён (зашифрован)'}
                          </Badge>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDeleteStoredKey(keyName)}
                          className="text-xs text-rose-500 hover:underline cursor-pointer"
                        >
                          {marked ? 'Отменить удаление' : 'Удалить'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {pendingKeys.length > 0 && (
                <div className="space-y-2.5">
                  {pendingKeys.map(row => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/50 dark:bg-white/[0.02] p-3 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <Field label="Имя ключа">
                          <input
                            value={row.keyName}
                            onChange={e => updateKeyRow(row.id, { keyName: e.target.value })}
                            placeholder="API_KEY"
                            className={cn(inputCls, 'font-mono text-xs')}
                          />
                        </Field>
                        <Field label="Значение ключа / токена">
                          <input
                            type="password"
                            autoComplete="new-password"
                            maxLength={24000}
                            value={row.value}
                            onChange={e => updateKeyRow(row.id, { value: e.target.value, file: null })}
                            placeholder="Вставьте секретный ключ"
                            className={cn(inputCls, 'font-mono text-xs')}
                          />
                        </Field>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{row.file ? `Файл: ${row.file.name}` : 'Или загрузить текстовый файл ключа'}</span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={e => {
                              const file = e.target.files?.[0] || null;
                              updateKeyRow(row.id, { file, value: file ? '' : row.value });
                            }}
                          />
                        </label>
                        <Button size="sm" variant="danger" onClick={() => removeKeyRow(row.id)}>
                          <Trash2 className="w-3.5 h-3.5" /> Убрать поле
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(!activeProfile || !activeProfile.keys?.length) && pendingKeys.length === 0 && (
                <p className="text-xs text-zinc-500">
                  У этого профиля пока нет сохранённых ключей. Нажмите «Добавить или заменить ключ», чтобы задать API-ключ или пароль.
                </p>
              )}
            </div>

            {/* Collapsible guide */}
            <div className="pt-2 border-t border-zinc-100 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setShowGuide(v => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                Подсказки по параметрам и ключам сервисов
              </button>
              {showGuide && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {INTEGRATION_TEMPLATES.map(tpl => (
                    <div
                      key={tpl.name}
                      className="rounded-lg border border-zinc-200/70 dark:border-white/[0.05] p-2.5 bg-zinc-50/50 dark:bg-white/[0.015]"
                    >
                      <div className="font-semibold text-zinc-800 dark:text-zinc-200">{tpl.name}</div>
                      <div className="mt-0.5">{tpl.hint}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: BUSINESS PROFILE */}
      {tab === 'business' && (
        <form onSubmit={saveBusiness} className="max-w-3xl surface-card rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Профиль компании</h2>
            </div>
            <Button type="submit" variant="primary" size="sm" loading={savingBusiness}>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Владелец / Контактное лицо">
              <input value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })} placeholder="Fotios Tsoulfas" className={inputCls} />
            </Field>
            <Field label="Регион">
              <input value={form.region} onChange={e => setForm({ ...form, region: e.target.value })} placeholder="Landkreis Meißen, Sachsen" className={inputCls} />
            </Field>
            <Field label="USt-IdNr / ИНН (VAT ID)">
              <input value={form.vatId} onChange={e => setForm({ ...form, vatId: e.target.value })} placeholder="DE338685782" className={inputCls} />
            </Field>
          </div>

          <Field label="Описание бизнеса (используется ИИ-советником и для генерации КП)">
            <textarea rows={4} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} className={textareaCls} />
          </Field>
        </form>
      )}

      {/* TAB 4: SYSTEM & BACKUP */}
      {tab === 'system' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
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
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Данные и резервные копии</h2>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
