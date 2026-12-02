/* Promotion hub: keyword rank tracker + content plan (RU / UK / EN) */
const $ = s => document.querySelector(s);
const lang = () => (['ru', 'uk', 'en', 'de'].includes(window.BIZ_LANG) ? window.BIZ_LANG : 'ru');

const L = {
  ru: {
    autoPrepare: 'Автоматически подготовить ТЗ и задачу на черновик',
    avTitleShort: 'Видимость в ИИ', avTitle: '🤖 Видимость в ИИ', avNote: 'Промпты прогоняются через ваш ИИ-провайдер (API). Ответы близки к тому, что видят пользователи ChatGPT/Gemini, но не идентичны: там есть персонализация и веб-поиск. Смотрите на динамику и сравнение с конкурентами.', avAiMissing: 'ИИ-провайдер не подключён — добавьте ключ OpenAI, Gemini или Anthropic в «Интеграции и ключи ИИ».', avRun: '▶ Проверить все промпты', avRunning: 'Проверяю: {d} из {t}…', avDone: 'Готово: {d} из {t}', avErrors: 'ошибок: {n}', avLimit: 'Дневной лимит запросов к ИИ исчерпан.', avLast: 'Последняя проверка: {d}', avNever: 'Ещё не проверялось', avAuto: 'Проверять автоматически раз в неделю', avVis: 'Видимость бренда', avSov: 'Доля голоса', avPos: 'Средняя позиция в ответе', avFirst: 'Упомянуты первыми', avCited: 'Ссылаются на сайт', avPromptsRun: 'Промптов проверено', avCompare: 'Вы и конкуренты', avColName: 'Бренд', avColVis: 'Видимость', avColSov: 'Доля голоса', avColPos: 'Ср. позиция', avColFirst: 'Первые', avColCited: 'Ссылки', avYou: 'вы', avTrend: 'Видимость по неделям', avGaps: 'Пробелы: конкурентов упоминают, а вас нет', avNoGaps: 'Пробелов нет — или ещё не было проверок.', avPrompts: 'Промпты', avPromptPh: 'Вопросы, которые задают ИИ ваши клиенты, — по одному на строку', avAdd: '＋ Добавить', avSuggest: '✨ Предложить из ключей', avSuggested: 'Добавлено промптов: {n}', avNoPrompts: 'Промптов пока нет. Добавьте вопросы, которые клиенты задают ChatGPT или Gemini, или нажмите «Предложить из ключей».', avMentioned: 'есть, #{p}', avNotMentioned: 'нет', avAnswer: '👁 Ответ', avRunOne: '▶', avSettings: '⚙️ Бренд и конкуренты', avBrand: 'Ваш бренд', avAliases: 'Другие написания (через запятую)', avDomain: 'Домен сайта', avCompetitors: 'Конкуренты — по одному на строку: Название | другие написания | домен', avCompHint: 'Пример: Netpeak | Нетпик, Нетпік | netpeak.net', avSaved: 'Сохранено. Прошлые ответы пересчитаны.', avGapPlan: 'Попасть в ответы ИИ: «{x}»', avGapNotes: 'ИИ на этот вопрос называет: {c}. Нужен материал, который прямо отвечает на вопрос, с фактами о нас, кейсами и сравнением; добавьте FAQ и упоминания на сторонних площадках.', cnTitle: '⚔️ Каннибализация: несколько ваших страниц борются за один запрос', cnNone: 'Каннибализации не найдено (данные из последней синхронизации с Search Console).', cnNeedSync: 'Появится после синхронизации с Search Console.', cnAdvice: 'Выберите главную страницу, остальные объедините с ней (301-редирект) или переориентируйте на другие запросы; поправьте внутренние ссылки.', cnPlan: 'Устранить каннибализацию: «{x}»', cnTracked: 'отслеживается', clTitle: '🧩 Кластеры ключей: одна страница на группу запросов', clNone: 'Пока нечего группировать — добавьте ключи или синхронизируйте Search Console.', clNoPage: 'нет страницы', clOnePage: 'страница: {u}', clManyPages: 'разные страницы: {n} — проверьте, не нужна ли одна', clDemand: 'спрос: {n}', clPlan: 'Страница под группу «{x}»', clNotes: 'Запросы группы: {k}', clFound: 'найден в GSC', dcTitle: "📉 Падение трафика: страницы теряют клики", dcNeedSync: "Появится после синхронизации с Search Console.", dcNone: "Страниц с заметным падением нет — сравнение {a} и {b}.", dcSite: "Весь сайт: клики {p} → {c} ({d})", dcPeriods: "Сравнение: {b} против {a}", dcLost: "−{n} кликов ({p}%)", dcClicks: "клики {p} → {c}", dcQueries: "Больше всего потеряли:", dcPlan: "Обновить страницу: {x}", dcError: "Не удалось сравнить периоды: {e}", dcCause_rankings: "Упали позиции ({p} → {c}). Обновите материал: свежие данные, недостающие подтемы из выдачи, внутренние ссылки; проверьте, не обошли ли конкуренты.", dcCause_demand: "Позиции на месте, но показов меньше — упал спрос или сезонность. Сравните с прошлым годом, прежде чем переписывать.", dcCause_ctr: "Показы на месте, а кликов меньше — упал CTR. Перепишите title и description; проверьте, не появились ли в выдаче ответы ИИ или блоки, забирающие клики.", dcCause_lost: "Страница пропала из выдачи. Проверьте индексацию, коды ответа, canonical и редиректы.", dcCause_mixed: "Несколько причин понемногу. Освежите контент и проверьте сниппет.", chTitle: "📈 Динамика позиции", chOpen: "Открыть график с событиями", chNoData: "Пока мало замеров для графика — нужна хотя бы одна позиция.", chTarget: "цель", chPub: "Публикация", chEvents: "События", chNoEvents: "Событий нет. Добавьте изменение на сайте ниже — и потом будет видно, как оно повлияло на позицию.", chImpact: "поз. {a} → {b} через {d} дн.", chImpactNow: "поз. до: {a}", chAdd: "＋ Отметить изменение", chDate: "Дата", chKind: "Тип", chText: "Что сделали", chTextPh: "Например: переписали title, добавили FAQ", chScope: "Относится к", chScopePage: "этой странице", chScopeSite: "всему сайту", chAdded: "Отмечено", chDel: "Удалить отметку", chConfirm: "Удалить отметку «{x}»?", chSite: "весь сайт", chOutside: "вне периода графика", annKinds: {"change": "✏️ Изменение на странице", "technical": "⚙️ Техническое", "links": "🔗 Ссылки", "google": "🌐 Апдейт Google", "other": "📌 Другое"}, spShort: "Конкуренты в выдаче", spOvertakes: "🏁 обгонов с прошлой проверки: {n}", spTitle: "🏁 Конкуренты в выдаче Google", spNote: "Раз в неделю (или по кнопке) ваши Google-ключи проверяются через SERP API: видно, где стоите вы и конкуренты, кто вас обгоняет и кто ещё появился в выдаче. Оплата у провайдера — за каждые 10 результатов.", spAuto: "Проверять автоматически раз в неделю", spRun: "▶ Проверить выдачу", spRunning: "Проверяю: {d} из {t}…", spDone: "Готово: {d} из {t}", spErrors: "ошибок: {n}", spLast: "Последняя проверка: {d}", spNever: "Ещё не проверялось", spEstimate: "≈ {r} запросов за проверку ({k} ключей)", spSkipped: "ключи Yandex/Bing не проверяются: {n}", spCompare: "Вы и конкуренты", spColName: "Сайт", spColVis: "Видимость", spColSov: "Доля видимости", spColAvg: "Ср. позиция", spColTop3: "ТОП-3", spColTop10: "ТОП-10", spColRanked: "В выдаче", spYou: "вы", spVisTip: "Видимость — доля возможных кликов по вашим ключам с учётом позиций и частотности; 100% — первое место везде.", spOutranked: "⚠️ Где конкуренты выше вас", spNoOut: "Конкуренты нигде не выше вас — или ещё не было проверок.", spAhead: "{n}: {p}", spYouPos: "вы: {p}", spYouMissing: "вас нет в ТОП-{d}", spPlan: "Обойти конкурентов: «{x}»", spPlanNotes: "Сейчас: вы — {o}; выше: {a}. Разберите страницы конкурентов из ТОП-3: структуру, объём, ответы на вопросы, свежесть, внутренние ссылки — и усильте свою.", spDiscovered: "🔎 Кто ещё часто в ТОП-10 по вашим ключам", spNoDisc: "Пока никого — появится после проверки.", spDiscLine: "в ТОП-10 по {n} ключам · ср. позиция {p}", spAddComp: "＋ В конкуренты", spAdded: "Добавлено в конкуренты", spByKeyword: "Позиции по ключам", spColKw: "Ключ", spNoChecks: "Проверок ещё не было. Подключите провайдера и нажмите «Проверить выдачу».", spSettings: "⚙️ Провайдер и регион", spProvider: "Провайдер", spCountry: "Страна (2 буквы)", spLanguage: "Язык (2 буквы)", spDepth: "Глубина", spLocation: "Город (необязательно)", spLocationPh: "Serper: Kyiv, Ukraine · DataForSEO: Kyiv,Kyiv city,Ukraine", spDevice: "Устройство", spExtra: "Ещё домены конкурентов (через запятую)", spExtraPh: "rival.ua, other.com", spTracked: "Отслеживаем: {d}. Конкуренты берутся из раздела «Конкуренты», из настроек «Видимости в ИИ» и из поля выше (до 10).", spSetupHint: "Подключение — в «Интеграциях»: профиль «Serper» с ключом API_KEY (serper.dev, 2 500 бесплатных запросов) или «DataForSEO» с параметром login и ключом PASSWORD. Ваш сайт берётся из профиля бизнеса.", spMissingProvider: "Провайдер {p} не подключён — добавьте профиль «{n}» в «Интеграциях».", spMissingSite: "Укажите сайт в профиле бизнеса — без него непонятно, какой домен ваш.", spSaved: "Сохранено", spNoKw: "Нет Google-ключей для проверки.",
    alPublic: 'Это канал, куда публикуются посты, — оповещения увидят подписчики. Укажите личный чат или закрытую рабочую группу.', alBadChat: 'Chat ID: число вида 123456789 / -100… или @username',
    alertsTitle: '🔔 Оповещения в Telegram', alEnabled: 'Включить оповещения', alChat: 'Chat ID получателя', alChatHint: 'Укажите личный чат или рабочую группу, а не публичный канал. Личный ID подскажет бот @userinfobot; для группы добавьте в неё вашего бота. Напишите боту /start, иначе он не сможет вам писать.', alLang: 'Язык сообщений', alThreshold: 'Порог падения (позиций)', alDrops: 'Сообщать о падениях после синхронизации', alDecay: "Сообщать о страницах, теряющих трафик (не чаще раза в неделю на страницу)", alDecayThreshold: "Порог падения кликов, %", alOvertake: "Сообщать, когда конкурент обогнал вас в Google (после проверки выдачи)", alWeekly: 'Еженедельная сводка', alDay: 'День', alHour: 'Час', save2: '💾 Сохранить', alTest: '✉️ Тестовое сообщение', alDigest: '📊 Отправить сводку сейчас', rsTitle: "📬 Отчёт клиентам по расписанию", rsEnabled: "Отправлять SEO-отчёт автоматически", rsFreq: "Как часто", rsWeekly: "Раз в неделю", rsMonthly: "Раз в месяц", rsMonthDay: "Число месяца (1–28)", rsClients: "Клиенты из CRM (у кого указан e-mail)", rsNoClients: "Нет клиентов с e-mail — добавьте их в разделе «Клиенты» или впишите адреса ниже.", rsEmails: "Другие e-mail (через запятую или с новой строки)", rsChats: "Telegram-чаты клиентов (ID или @username)", rsSubject: "Тема письма", rsSubjectPh: "По умолчанию: SEO-отчёт · {c} · {m} — {c} компания, {m} месяц", rsMessage: "Текст письма", rsMessagePh: "По умолчанию — короткое вступление и ключевые цифры", rsHint: "Письмо уходит каждому получателю отдельно: клиенты не видят адресов друг друга. Отчёт — в теле письма и вложением .html (открыть в браузере → сохранить в PDF).", rsSendNow: "📤 Отправить сейчас", rsPreview: "👁 Предпросмотр", rsSmtpMissing: "Почта не настроена: создайте в «Интеграциях» профиль «Email (SMTP)» с параметрами host, port, from, user и ключом PASSWORD. Telegram-чаты работают и без почты.", rsBotMissing: "Для Telegram-чатов нужен бот: добавьте BOT_TOKEN в интеграции Telegram.", rsOn: "включено · {d}", rsOff: "выключено", rsNext: "следующая отправка: {d}", rsSaved: "Сохранено", rsSending: "Отправляю…", rsSent: "Отправлено: {ok} из {n}", rsHistory: "Журнал отправок", rsManual: "вручную", rsAuto: "по расписанию", rsConfirm: "Отправить отчёт всем получателям сейчас?", rsNeedRecipients: "Добавьте хотя бы одного получателя", alSaved: 'Настройки сохранены', alSent: 'Отправлено в Telegram', alRejected: 'Telegram отклонил сообщение (код {c}). Проверьте chat ID и что бот добавлен в чат.', alUnknown: 'Telegram не подтвердил доставку', alBotMissing: '⚠️ Бот Telegram не настроен: добавьте BOT_TOKEN в «Интеграции и ключи ИИ» → Telegram.', alStatusOn: 'включены', alStatusOff: 'выключены',
    briefBtn: '📝 ТЗ', briefHas: '📝 ТЗ ✓', briefTitle: 'ТЗ: {x}', genBrief: '✨ Сгенерировать ТЗ', regenBrief: '✨ Пересоздать', saveBrief: '💾 Сохранить правки', copy: '📋 Копировать', copied: 'Скопировано', generating: 'Готовлю ТЗ…', srcTemplate: 'шаблон по вашим данным', srcAi: 'ИИ: {x}', srcManual: 'отредактировано вручную', noticeNotConf: 'ИИ не подключён — ТЗ собрано по шаблону из ваших данных. Подключите ИИ в «Интеграции и ключи ИИ», чтобы получать развёрнутые ТЗ.', noticeLimit: 'Дневной лимит запросов к ИИ исчерпан — ТЗ собрано по шаблону.', noticeFailed: 'ИИ не ответил — ТЗ собрано по шаблону.', briefSaved: 'ТЗ сохранено',
    sync: '🔄 Синхронизировать с Search Console', syncing: 'Синхронизация…', lastSync: 'Последняя синхронизация: {d} · далее автоматически раз в сутки', neverSynced: 'Ещё не синхронизировалось', syncDone: 'Обновлено ключей: {n}. Новых запросов найдено: {m}', gscNotConfigured: '⚙️ Подключить Search Console', gscHint: 'Search Console не подключён — позиции можно вносить вручную', syncErr: 'Ошибка синхронизации: {e}', discovered: 'Найдены запросы, по которым сайт уже показывается, но их нет в отслеживании', addSelected: '＋ Добавить выбранные', added: 'Добавлено: {n}', report: '🖨️ SEO-отчёт (PDF)', csv: '⬇ Экспорт CSV', opps: '📈 Точки роста', noOpps: 'Точек роста пока нет: укажите частотность ключам или подключите Search Console.', striking: 'Близко к ТОП-3', lowctr: 'Низкий CTR', toPlan: '→ В контент-план', inPlan: 'Добавлено в контент-план', gainMo: '+{n} кликов/мес', planStriking: 'Усилить страницу под «{x}»', planLowctr: 'Переписать title и description: «{x}»', planNotesStriking: 'Сейчас позиция {p}. Цель — ТОП-3: расширить текст, добавить внутренние ссылки и FAQ. Потенциал: +{g} кликов/мес.', planNotesLowctr: 'CTR {c}% при ожидаемых ~{e}% на позиции {p}. Нужен цепляющий title и description. Потенциал: +{g} кликов/мес.', gscLine: 'GSC: {c} кл. · {i} пок. · CTR {r}%', impr: 'показов', pos2: 'поз.', selectAll: 'Выбрать все',
    promoTitle: '🚀 Продвижение — сводка', kwTitle: '🔑 Позиции ключевых слов', cpTitle: '📅 Контент-план',
    close: 'Закрыть', avgPos: 'Средняя позиция', top3: 'В ТОП-3', top10: 'В ТОП-10', estClicks: 'Оценка кликов/мес',
    improved: 'Выросли', declined: 'Упали', next7: 'Публикаций за 7 дней', overdue: 'Просрочено', tracked: 'Ключей отслеживается',
    attention: 'Требует внимания', allGood: 'Всё в порядке — срочных дел по продвижению нет 🎉',
    staleKw: 'Позиции не обновлялись больше 7 дней', droppedKw: 'Позиция упала', overdueCp: 'Публикация просрочена', soonCp: 'Скоро публикация',
    tools: 'Инструменты', toKw: 'Позиции ключей', toCp: 'Контент-план', toGsc: 'Search Console', toAudit: 'SEO-аудит страницы', toOutreach: 'Ссылки и аутрич', toCampaigns: 'Кампании и UTM', toCompetitors: 'Конкуренты', toSocial: 'Задачи: соцсети', toSeoTasks: 'Задачи: SEO',
    upcoming: 'Ближайшие публикации', noUpcoming: 'В плане пока нет публикаций с датой.',
    phrase: 'Ключевая фраза', volume: 'Частотность/мес', position: 'Текущая позиция', url: 'Продвигаемая страница (URL)', group: 'Группа', engine: 'Поисковик', region: 'Регион', target: 'Цель (позиция)',
    addKw: '＋ Добавить ключ', bulk: 'Массовый импорт', bulkHint: 'По одному ключу на строку: фраза; частотность; позиция; URL', bulkBtn: 'Импортировать', imported: 'Добавлено: {n}', skipped: 'пропущено: {n}',
    search: 'Поиск…', allGroups: 'Все группы', colPhrase: 'Ключ', colPos: 'Позиция', colBest: 'Лучшая', colTarget: 'Цель', colVol: 'Частота', colClicks: 'Клики', colTrend: 'Динамика', colChecked: 'Проверено', colActions: '',
    noKw: 'Ключей пока нет. Добавьте первый ключ выше или импортируйте список.', newPos: 'нов.', save: '✓', del: 'Удалить', confirmDel: 'Удалить «{x}»?', notRanking: 'вне ТОП-100', never: 'никогда', posPh: 'поз.',
    title: 'Тема / заголовок', type: 'Формат', channel: 'Канал', status: 'Статус', date: 'Дата публикации', keyword: 'Ключ', owner: 'Ответственный', notes: 'Заметки / ТЗ',
    addCp: '＋ Добавить в план', saveCp: '💾 Сохранить', cancelEdit: 'Отмена', board: 'Доска', calendar: 'Календарь', list: 'Список',
    makeTask: '⚡ В задачи (ИИ-черновик)', taskMade: 'Задача создана — черновик подготовится автоматически', hasTask: '✓ есть задача', edit: '✎', next: '→', noCp: 'План пуст. Добавьте идею выше.',
    prevM: '‹', nextM: '›', noDate: 'Без даты',
    types: { article: 'Статья', post: 'Пост', video: 'Видео', newsletter: 'Рассылка', landing: 'Лендинг', case: 'Кейс', other: 'Другое' },
    channels: { blog: 'Блог/сайт', telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X', email: 'Email', other: 'Другое' },
    statuses: { idea: '💡 Идея', writing: '✍️ Пишется', review: '👀 На проверке', scheduled: '⏰ Запланировано', published: '✅ Опубликовано' },
    days: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  },
  uk: {
    autoPrepare: 'Автоматично підготувати ТЗ і завдання на чернетку',
    avTitleShort: 'Видимість у ШІ', avTitle: '🤖 Видимість у ШІ', avNote: 'Промпти проганяються через ваш ШІ-провайдер (API). Відповіді близькі до того, що бачать користувачі ChatGPT/Gemini, але не ідентичні: там є персоналізація й веб-пошук. Дивіться на динаміку та порівняння з конкурентами.', avAiMissing: 'ШІ-провайдера не підключено — додайте ключ OpenAI, Gemini або Anthropic в «Інтеграції та ключі ШІ».', avRun: '▶ Перевірити всі промпти', avRunning: 'Перевіряю: {d} з {t}…', avDone: 'Готово: {d} з {t}', avErrors: 'помилок: {n}', avLimit: 'Денний ліміт запитів до ШІ вичерпано.', avLast: 'Остання перевірка: {d}', avNever: 'Ще не перевірялося', avAuto: 'Перевіряти автоматично раз на тиждень', avVis: 'Видимість бренду', avSov: 'Частка голосу', avPos: 'Середня позиція у відповіді', avFirst: 'Згадані першими', avCited: 'Посилаються на сайт', avPromptsRun: 'Промптів перевірено', avCompare: 'Ви та конкуренти', avColName: 'Бренд', avColVis: 'Видимість', avColSov: 'Частка голосу', avColPos: 'Сер. позиція', avColFirst: 'Перші', avColCited: 'Посилання', avYou: 'ви', avTrend: 'Видимість за тижнями', avGaps: 'Прогалини: конкурентів згадують, а вас ні', avNoGaps: 'Прогалин немає — або ще не було перевірок.', avPrompts: 'Промпти', avPromptPh: 'Запитання, які ваші клієнти ставлять ШІ, — по одному на рядок', avAdd: '＋ Додати', avSuggest: '✨ Запропонувати з ключів', avSuggested: 'Додано промптів: {n}', avNoPrompts: 'Промптів поки немає. Додайте запитання, які клієнти ставлять ChatGPT або Gemini, або натисніть «Запропонувати з ключів».', avMentioned: 'є, #{p}', avNotMentioned: 'немає', avAnswer: '👁 Відповідь', avRunOne: '▶', avSettings: '⚙️ Бренд і конкуренти', avBrand: 'Ваш бренд', avAliases: 'Інші написання (через кому)', avDomain: 'Домен сайту', avCompetitors: 'Конкуренти — по одному на рядок: Назва | інші написання | домен', avCompHint: 'Приклад: Netpeak | Нетпик, Нетпік | netpeak.net', avSaved: 'Збережено. Минулі відповіді перераховано.', avGapPlan: 'Потрапити у відповіді ШІ: «{x}»', avGapNotes: 'ШІ на це запитання називає: {c}. Потрібен матеріал, що прямо відповідає на запитання, з фактами про нас, кейсами й порівнянням; додайте FAQ і згадки на сторонніх майданчиках.', cnTitle: '⚔️ Канібалізація: кілька ваших сторінок борються за один запит', cnNone: 'Канібалізації не знайдено (дані з останньої синхронізації з Search Console).', cnNeedSync: 'З’явиться після синхронізації з Search Console.', cnAdvice: 'Оберіть головну сторінку, решту об’єднайте з нею (301-редирект) або переорієнтуйте на інші запити; виправте внутрішні посилання.', cnPlan: 'Усунути канібалізацію: «{x}»', cnTracked: 'відстежується', clTitle: '🧩 Кластери ключів: одна сторінка на групу запитів', clNone: 'Поки нічого групувати — додайте ключі або синхронізуйте Search Console.', clNoPage: 'немає сторінки', clOnePage: 'сторінка: {u}', clManyPages: 'різні сторінки: {n} — перевірте, чи не потрібна одна', clDemand: 'попит: {n}', clPlan: 'Сторінка під групу «{x}»', clNotes: 'Запити групи: {k}', clFound: 'знайдено в GSC', dcTitle: "📉 Падіння трафіку: сторінки втрачають кліки", dcNeedSync: "З’явиться після синхронізації з Search Console.", dcNone: "Сторінок із помітним падінням немає — порівняння {a} і {b}.", dcSite: "Увесь сайт: кліки {p} → {c} ({d})", dcPeriods: "Порівняння: {b} проти {a}", dcLost: "−{n} кліків ({p}%)", dcClicks: "кліки {p} → {c}", dcQueries: "Найбільше втратили:", dcPlan: "Оновити сторінку: {x}", dcError: "Не вдалося порівняти періоди: {e}", dcCause_rankings: "Впали позиції ({p} → {c}). Оновіть матеріал: свіжі дані, відсутні підтеми з видачі, внутрішні посилання; перевірте, чи не обійшли конкуренти.", dcCause_demand: "Позиції на місці, але показів менше — впав попит або сезонність. Порівняйте з минулим роком, перш ніж переписувати.", dcCause_ctr: "Покази на місці, а кліків менше — впав CTR. Перепишіть title і description; перевірте, чи не з’явилися у видачі відповіді ШІ або блоки, що забирають кліки.", dcCause_lost: "Сторінка зникла з видачі. Перевірте індексацію, коди відповіді, canonical і редиректи.", dcCause_mixed: "Кілька причин потроху. Освіжіть контент і перевірте сніпет.", chTitle: "📈 Динаміка позиції", chOpen: "Відкрити графік із подіями", chNoData: "Поки замало замірів для графіка — потрібна хоча б одна позиція.", chTarget: "ціль", chPub: "Публікація", chEvents: "Події", chNoEvents: "Подій немає. Додайте зміну на сайті нижче — і згодом буде видно, як вона вплинула на позицію.", chImpact: "поз. {a} → {b} через {d} дн.", chImpactNow: "поз. до: {a}", chAdd: "＋ Позначити зміну", chDate: "Дата", chKind: "Тип", chText: "Що зробили", chTextPh: "Наприклад: переписали title, додали FAQ", chScope: "Стосується", chScopePage: "цієї сторінки", chScopeSite: "усього сайту", chAdded: "Позначено", chDel: "Видалити позначку", chConfirm: "Видалити позначку «{x}»?", chSite: "увесь сайт", chOutside: "поза періодом графіка", annKinds: {"change": "✏️ Зміна на сторінці", "technical": "⚙️ Технічне", "links": "🔗 Посилання", "google": "🌐 Апдейт Google", "other": "📌 Інше"}, spShort: "Конкуренти у видачі", spOvertakes: "🏁 обгонів із минулої перевірки: {n}", spTitle: "🏁 Конкуренти у видачі Google", spNote: "Раз на тиждень (або за кнопкою) ваші Google-ключі перевіряються через SERP API: видно, де стоїте ви й конкуренти, хто вас обганяє і хто ще з’явився у видачі. Оплата в провайдера — за кожні 10 результатів.", spAuto: "Перевіряти автоматично раз на тиждень", spRun: "▶ Перевірити видачу", spRunning: "Перевіряю: {d} з {t}…", spDone: "Готово: {d} з {t}", spErrors: "помилок: {n}", spLast: "Остання перевірка: {d}", spNever: "Ще не перевірялося", spEstimate: "≈ {r} запитів за перевірку ({k} ключів)", spSkipped: "ключі Yandex/Bing не перевіряються: {n}", spCompare: "Ви та конкуренти", spColName: "Сайт", spColVis: "Видимість", spColSov: "Частка видимості", spColAvg: "Сер. позиція", spColTop3: "ТОП-3", spColTop10: "ТОП-10", spColRanked: "У видачі", spYou: "ви", spVisTip: "Видимість — частка можливих кліків за вашими ключами з урахуванням позицій і частотності; 100% — перше місце всюди.", spOutranked: "⚠️ Де конкуренти вище за вас", spNoOut: "Конкуренти ніде не вище за вас — або ще не було перевірок.", spAhead: "{n}: {p}", spYouPos: "ви: {p}", spYouMissing: "вас немає в ТОП-{d}", spPlan: "Обійти конкурентів: «{x}»", spPlanNotes: "Зараз: ви — {o}; вище: {a}. Розберіть сторінки конкурентів із ТОП-3: структуру, обсяг, відповіді на запитання, свіжість, внутрішні посилання — і посильте свою.", spDiscovered: "🔎 Хто ще часто в ТОП-10 за вашими ключами", spNoDisc: "Поки нікого — з’явиться після перевірки.", spDiscLine: "у ТОП-10 за {n} ключами · сер. позиція {p}", spAddComp: "＋ До конкурентів", spAdded: "Додано до конкурентів", spByKeyword: "Позиції за ключами", spColKw: "Ключ", spNoChecks: "Перевірок ще не було. Підключіть провайдера й натисніть «Перевірити видачу».", spSettings: "⚙️ Провайдер і регіон", spProvider: "Провайдер", spCountry: "Країна (2 літери)", spLanguage: "Мова (2 літери)", spDepth: "Глибина", spLocation: "Місто (необов’язково)", spLocationPh: "Serper: Kyiv, Ukraine · DataForSEO: Kyiv,Kyiv city,Ukraine", spDevice: "Пристрій", spExtra: "Ще домени конкурентів (через кому)", spExtraPh: "rival.ua, other.com", spTracked: "Відстежуємо: {d}. Конкуренти беруться з розділу «Конкуренти», з налаштувань «Видимості у ШІ» та з поля вище (до 10).", spSetupHint: "Підключення — в «Інтеграціях»: профіль «Serper» з ключем API_KEY (serper.dev, 2 500 безкоштовних запитів) або «DataForSEO» з параметром login і ключем PASSWORD. Ваш сайт береться з профілю бізнесу.", spMissingProvider: "Провайдера {p} не підключено — додайте профіль «{n}» в «Інтеграціях».", spMissingSite: "Вкажіть сайт у профілі бізнесу — без нього незрозуміло, який домен ваш.", spSaved: "Збережено", spNoKw: "Немає Google-ключів для перевірки.",
    alPublic: 'Це канал, куди публікуються пости, — сповіщення побачать підписники. Вкажіть особистий чат або закриту робочу групу.', alBadChat: 'Chat ID: число на кшталт 123456789 / -100… або @username',
    alertsTitle: '🔔 Сповіщення в Telegram', alEnabled: 'Увімкнути сповіщення', alChat: 'Chat ID отримувача', alChatHint: 'Вкажіть особистий чат або робочу групу, а не публічний канал. Особистий ID підкаже бот @userinfobot; для групи додайте до неї свого бота. Напишіть боту /start, інакше він не зможе вам писати.', alLang: 'Мова повідомлень', alThreshold: 'Поріг падіння (позицій)', alDrops: 'Повідомляти про падіння після синхронізації', alDecay: "Повідомляти про сторінки, що втрачають трафік (не частіше разу на тиждень на сторінку)", alDecayThreshold: "Поріг падіння кліків, %", alOvertake: "Повідомляти, коли конкурент обігнав вас у Google (після перевірки видачі)", alWeekly: 'Щотижневе зведення', alDay: 'День', alHour: 'Година', save2: '💾 Зберегти', alTest: '✉️ Тестове повідомлення', alDigest: '📊 Надіслати зведення зараз', rsTitle: "📬 Звіт клієнтам за розкладом", rsEnabled: "Надсилати SEO-звіт автоматично", rsFreq: "Як часто", rsWeekly: "Раз на тиждень", rsMonthly: "Раз на місяць", rsMonthDay: "Число місяця (1–28)", rsClients: "Клієнти з CRM (у кого вказано e-mail)", rsNoClients: "Немає клієнтів з e-mail — додайте їх у розділі «Клієнти» або впишіть адреси нижче.", rsEmails: "Інші e-mail (через кому або з нового рядка)", rsChats: "Telegram-чати клієнтів (ID або @username)", rsSubject: "Тема листа", rsSubjectPh: "За замовчуванням: SEO-звіт · {c} · {m} — {c} компанія, {m} місяць", rsMessage: "Текст листа", rsMessagePh: "За замовчуванням — короткий вступ і ключові цифри", rsHint: "Лист іде кожному отримувачу окремо: клієнти не бачать адрес одне одного. Звіт — у тілі листа та вкладенням .html (відкрити в браузері → зберегти в PDF).", rsSendNow: "📤 Надіслати зараз", rsPreview: "👁 Попередній перегляд", rsSmtpMissing: "Пошту не налаштовано: створіть в «Інтеграціях» профіль «Email (SMTP)» з параметрами host, port, from, user і ключем PASSWORD. Telegram-чати працюють і без пошти.", rsBotMissing: "Для Telegram-чатів потрібен бот: додайте BOT_TOKEN в інтеграцію Telegram.", rsOn: "увімкнено · {d}", rsOff: "вимкнено", rsNext: "наступне надсилання: {d}", rsSaved: "Збережено", rsSending: "Надсилаю…", rsSent: "Надіслано: {ok} з {n}", rsHistory: "Журнал надсилань", rsManual: "вручну", rsAuto: "за розкладом", rsConfirm: "Надіслати звіт усім отримувачам зараз?", rsNeedRecipients: "Додайте хоча б одного отримувача", alSaved: 'Налаштування збережено', alSent: 'Надіслано в Telegram', alRejected: 'Telegram відхилив повідомлення (код {c}). Перевірте chat ID і що бота додано в чат.', alUnknown: 'Telegram не підтвердив доставку', alBotMissing: '⚠️ Бота Telegram не налаштовано: додайте BOT_TOKEN в «Інтеграції та ключі ШІ» → Telegram.', alStatusOn: 'увімкнено', alStatusOff: 'вимкнено',
    briefBtn: '📝 ТЗ', briefHas: '📝 ТЗ ✓', briefTitle: 'ТЗ: {x}', genBrief: '✨ Згенерувати ТЗ', regenBrief: '✨ Перестворити', saveBrief: '💾 Зберегти правки', copy: '📋 Копіювати', copied: 'Скопійовано', generating: 'Готую ТЗ…', srcTemplate: 'шаблон за вашими даними', srcAi: 'ШІ: {x}', srcManual: 'відредаговано вручну', noticeNotConf: 'ШІ не підключено — ТЗ зібрано за шаблоном із ваших даних. Підключіть ШІ в «Інтеграції та ключі ШІ», щоб отримувати розгорнуті ТЗ.', noticeLimit: 'Денний ліміт запитів до ШІ вичерпано — ТЗ зібрано за шаблоном.', noticeFailed: 'ШІ не відповів — ТЗ зібрано за шаблоном.', briefSaved: 'ТЗ збережено',
    sync: '🔄 Синхронізувати з Search Console', syncing: 'Синхронізація…', lastSync: 'Остання синхронізація: {d} · далі автоматично раз на добу', neverSynced: 'Ще не синхронізувалось', syncDone: 'Оновлено ключів: {n}. Нових запитів знайдено: {m}', gscNotConfigured: '⚙️ Підключити Search Console', gscHint: 'Search Console не підключено — позиції можна вносити вручну', syncErr: 'Помилка синхронізації: {e}', discovered: 'Знайдено запити, за якими сайт уже показується, але їх немає у відстеженні', addSelected: '＋ Додати вибрані', added: 'Додано: {n}', report: '🖨️ SEO-звіт (PDF)', csv: '⬇ Експорт CSV', opps: '📈 Точки зростання', noOpps: 'Точок зростання поки немає: вкажіть частотність ключам або підключіть Search Console.', striking: 'Близько до ТОП-3', lowctr: 'Низький CTR', toPlan: '→ У контент-план', inPlan: 'Додано в контент-план', gainMo: '+{n} кліків/міс', planStriking: 'Посилити сторінку під «{x}»', planLowctr: 'Переписати title і description: «{x}»', planNotesStriking: 'Зараз позиція {p}. Мета — ТОП-3: розширити текст, додати внутрішні посилання та FAQ. Потенціал: +{g} кліків/міс.', planNotesLowctr: 'CTR {c}% при очікуваних ~{e}% на позиції {p}. Потрібен чіпкий title і description. Потенціал: +{g} кліків/міс.', gscLine: 'GSC: {c} кл. · {i} пок. · CTR {r}%', impr: 'показів', pos2: 'поз.', selectAll: 'Вибрати всі',
    promoTitle: '🚀 Просування — зведення', kwTitle: '🔑 Позиції ключових слів', cpTitle: '📅 Контент-план',
    close: 'Закрити', avgPos: 'Середня позиція', top3: 'У ТОП-3', top10: 'У ТОП-10', estClicks: 'Оцінка кліків/міс',
    improved: 'Зросли', declined: 'Впали', next7: 'Публікацій за 7 днів', overdue: 'Прострочено', tracked: 'Ключів відстежується',
    attention: 'Потребує уваги', allGood: 'Все гаразд — термінових справ із просування немає 🎉',
    staleKw: 'Позиції не оновлювались понад 7 днів', droppedKw: 'Позиція впала', overdueCp: 'Публікацію прострочено', soonCp: 'Скоро публікація',
    tools: 'Інструменти', toKw: 'Позиції ключів', toCp: 'Контент-план', toGsc: 'Search Console', toAudit: 'SEO-аудит сторінки', toOutreach: 'Посилання та аутріч', toCampaigns: 'Кампанії та UTM', toCompetitors: 'Конкуренти', toSocial: 'Задачі: соцмережі', toSeoTasks: 'Задачі: SEO',
    upcoming: 'Найближчі публікації', noUpcoming: 'У плані поки немає публікацій з датою.',
    phrase: 'Ключова фраза', volume: 'Частотність/міс', position: 'Поточна позиція', url: 'Сторінка, що просувається (URL)', group: 'Група', engine: 'Пошуковик', region: 'Регіон', target: 'Ціль (позиція)',
    addKw: '＋ Додати ключ', bulk: 'Масовий імпорт', bulkHint: 'Один ключ на рядок: фраза; частотність; позиція; URL', bulkBtn: 'Імпортувати', imported: 'Додано: {n}', skipped: 'пропущено: {n}',
    search: 'Пошук…', allGroups: 'Усі групи', colPhrase: 'Ключ', colPos: 'Позиція', colBest: 'Найкраща', colTarget: 'Ціль', colVol: 'Частота', colClicks: 'Кліки', colTrend: 'Динаміка', colChecked: 'Перевірено', colActions: '',
    noKw: 'Ключів поки немає. Додайте перший ключ вище або імпортуйте список.', newPos: 'нов.', save: '✓', del: 'Видалити', confirmDel: 'Видалити «{x}»?', notRanking: 'поза ТОП-100', never: 'ніколи', posPh: 'поз.',
    title: 'Тема / заголовок', type: 'Формат', channel: 'Канал', status: 'Статус', date: 'Дата публікації', keyword: 'Ключ', owner: 'Відповідальний', notes: 'Нотатки / ТЗ',
    addCp: '＋ Додати в план', saveCp: '💾 Зберегти', cancelEdit: 'Скасувати', board: 'Дошка', calendar: 'Календар', list: 'Список',
    makeTask: '⚡ У задачі (ШІ-чернетка)', taskMade: 'Задачу створено — чернетка підготується автоматично', hasTask: '✓ є задача', edit: '✎', next: '→', noCp: 'План порожній. Додайте ідею вище.',
    prevM: '‹', nextM: '›', noDate: 'Без дати',
    types: { article: 'Стаття', post: 'Пост', video: 'Відео', newsletter: 'Розсилка', landing: 'Лендінг', case: 'Кейс', other: 'Інше' },
    channels: { blog: 'Блог/сайт', telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X', email: 'Email', other: 'Інше' },
    statuses: { idea: '💡 Ідея', writing: '✍️ Пишеться', review: '👀 На перевірці', scheduled: '⏰ Заплановано', published: '✅ Опубліковано' },
    days: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
  },
  en: {
    autoPrepare: 'Automatically prepare a brief and draft task',
    avTitleShort: 'AI visibility', avTitle: '🤖 AI visibility', avNote: 'Prompts are run through your AI provider (API). Answers are close to what ChatGPT/Gemini users see but not identical — consumer apps add personalisation and web search. Focus on trends and how you compare with competitors.', avAiMissing: 'No AI provider connected — add an OpenAI, Gemini or Anthropic key in “Integrations & AI keys”.', avRun: '▶ Check all prompts', avRunning: 'Checking: {d} of {t}…', avDone: 'Done: {d} of {t}', avErrors: 'errors: {n}', avLimit: 'Daily AI request limit reached.', avLast: 'Last check: {d}', avNever: 'Not checked yet', avAuto: 'Check automatically once a week', avVis: 'Brand visibility', avSov: 'Share of voice', avPos: 'Avg. position in answer', avFirst: 'Mentioned first', avCited: 'Site cited', avPromptsRun: 'Prompts checked', avCompare: 'You vs competitors', avColName: 'Brand', avColVis: 'Visibility', avColSov: 'Share of voice', avColPos: 'Avg. pos.', avColFirst: 'First', avColCited: 'Cited', avYou: 'you', avTrend: 'Visibility by week', avGaps: 'Gaps: competitors are mentioned, you are not', avNoGaps: 'No gaps — or no checks yet.', avPrompts: 'Prompts', avPromptPh: 'Questions your customers ask AI — one per line', avAdd: '＋ Add', avSuggest: '✨ Suggest from keywords', avSuggested: 'Prompts added: {n}', avNoPrompts: 'No prompts yet. Add questions customers ask ChatGPT or Gemini, or click “Suggest from keywords”.', avMentioned: 'yes, #{p}', avNotMentioned: 'no', avAnswer: '👁 Answer', avRunOne: '▶', avSettings: '⚙️ Brand & competitors', avBrand: 'Your brand', avAliases: 'Other spellings (comma-separated)', avDomain: 'Website domain', avCompetitors: 'Competitors — one per line: Name | other spellings | domain', avCompHint: 'Example: Netpeak | Net Peak | netpeak.net', avSaved: 'Saved. Past answers re-analysed.', avGapPlan: 'Get into AI answers: “{x}”', avGapNotes: 'For this question the AI names: {c}. Create content that answers it directly, with facts about us, case studies and comparisons; add an FAQ and earn mentions on third-party sites.', cnTitle: '⚔️ Cannibalization: several of your pages compete for one query', cnNone: 'No cannibalization found (data from the last Search Console sync).', cnNeedSync: 'Appears after a Search Console sync.', cnAdvice: 'Pick the main page; merge the others into it (301 redirect) or retarget them to other queries; fix internal links.', cnPlan: 'Fix cannibalization: “{x}”', cnTracked: 'tracked', clTitle: '🧩 Keyword clusters: one page per group of queries', clNone: 'Nothing to group yet — add keywords or sync Search Console.', clNoPage: 'no page', clOnePage: 'page: {u}', clManyPages: 'different pages: {n} — check whether one would be better', clDemand: 'demand: {n}', clPlan: 'Page for the “{x}” group', clNotes: 'Queries in this group: {k}', clFound: 'found in GSC', dcTitle: "📉 Traffic decay: pages losing clicks", dcNeedSync: "Appears after a Search Console sync.", dcNone: "No pages with a notable drop — comparing {a} and {b}.", dcSite: "Whole site: clicks {p} → {c} ({d})", dcPeriods: "Comparing {b} with {a}", dcLost: "−{n} clicks ({p}%)", dcClicks: "clicks {p} → {c}", dcQueries: "Biggest losses:", dcPlan: "Refresh page: {x}", dcError: "Could not compare periods: {e}", dcCause_rankings: "Rankings dropped ({p} → {c}). Refresh the content: fresh data, missing subtopics from the SERP, internal links; check whether competitors overtook you.", dcCause_demand: "Rankings held but impressions fell — lower demand or seasonality. Compare with last year before rewriting.", dcCause_ctr: "Impressions held but clicks fell — CTR dropped. Rewrite the title and description; check for AI answers or SERP features taking the clicks.", dcCause_lost: "The page dropped out of search. Check indexing, status codes, canonical and redirects.", dcCause_mixed: "Several small causes. Refresh the content and review the snippet.", chTitle: "📈 Ranking history", chOpen: "Open chart with events", chNoData: "Not enough checks for a chart yet — at least one position is needed.", chTarget: "target", chPub: "Publication", chEvents: "Events", chNoEvents: "No events yet. Log a site change below to see later how it affected the ranking.", chImpact: "pos. {a} → {b} after {d} d", chImpactNow: "pos. before: {a}", chAdd: "＋ Log a change", chDate: "Date", chKind: "Type", chText: "What was done", chTextPh: "E.g. rewrote the title, added an FAQ", chScope: "Applies to", chScopePage: "this page", chScopeSite: "the whole site", chAdded: "Logged", chDel: "Delete note", chConfirm: "Delete note “{x}”?", chSite: "whole site", chOutside: "outside the chart period", annKinds: {"change": "✏️ Page change", "technical": "⚙️ Technical", "links": "🔗 Links", "google": "🌐 Google update", "other": "📌 Other"}, spShort: "Competitors in Google", spOvertakes: "🏁 overtakes since last check: {n}", spTitle: "🏁 Competitors in Google results", spNote: "Once a week (or on demand) your Google keywords are checked through a SERP API: see where you and your competitors rank, who outranks you and who else shows up. Providers bill per 10 results.", spAuto: "Check automatically once a week", spRun: "▶ Check rankings", spRunning: "Checking: {d} of {t}…", spDone: "Done: {d} of {t}", spErrors: "errors: {n}", spLast: "Last check: {d}", spNever: "Not checked yet", spEstimate: "≈ {r} requests per check ({k} keywords)", spSkipped: "Yandex/Bing keywords are not checked: {n}", spCompare: "You vs competitors", spColName: "Site", spColVis: "Visibility", spColSov: "Share of visibility", spColAvg: "Avg. pos.", spColTop3: "TOP-3", spColTop10: "TOP-10", spColRanked: "Ranking", spYou: "you", spVisTip: "Visibility is the share of possible clicks on your keywords given positions and search volume; 100% means #1 everywhere.", spOutranked: "⚠️ Where competitors rank above you", spNoOut: "Competitors are not above you anywhere — or there were no checks yet.", spAhead: "{n}: {p}", spYouPos: "you: {p}", spYouMissing: "you are not in TOP-{d}", spPlan: "Outrank competitors: “{x}”", spPlanNotes: "Now: you — {o}; above you: {a}. Review the competitors’ TOP-3 pages: structure, depth, answers to questions, freshness, internal links — and strengthen yours.", spDiscovered: "🔎 Who else often appears in TOP-10 for your keywords", spNoDisc: "Nobody yet — appears after a check.", spDiscLine: "in TOP-10 for {n} keywords · avg. position {p}", spAddComp: "＋ Add as competitor", spAdded: "Added to competitors", spByKeyword: "Rankings by keyword", spColKw: "Keyword", spNoChecks: "No checks yet. Connect a provider and click “Check rankings”.", spSettings: "⚙️ Provider & region", spProvider: "Provider", spCountry: "Country (2 letters)", spLanguage: "Language (2 letters)", spDepth: "Depth", spLocation: "City (optional)", spLocationPh: "Serper: Kyiv, Ukraine · DataForSEO: Kyiv,Kyiv city,Ukraine", spDevice: "Device", spExtra: "More competitor domains (comma-separated)", spExtraPh: "rival.com, other.com", spTracked: "Tracking: {d}. Competitors come from “Competitors”, the AI visibility settings and the field above (up to 10).", spSetupHint: "Connect under Integrations: a “Serper” profile with an API_KEY key (serper.dev, 2,500 free queries) or “DataForSEO” with a login parameter and a PASSWORD key. Your site is taken from the business profile.", spMissingProvider: "{p} is not connected — add a “{n}” profile under Integrations.", spMissingSite: "Enter your website in the business profile so we know which domain is yours.", spSaved: "Saved", spNoKw: "No Google keywords to check.",
    alPublic: 'This is the channel your posts are published to — subscribers would see the alerts. Use your personal chat or a private team group.', alBadChat: 'Chat ID: a number like 123456789 / -100… or @username',
    alertsTitle: '🔔 Telegram alerts', alEnabled: 'Enable alerts', alChat: 'Recipient chat ID', alChatHint: 'Use your personal chat or a team group, not a public channel. @userinfobot will tell you your personal ID; for a group, add your bot to it. Send /start to the bot first, otherwise it cannot message you.', alLang: 'Message language', alThreshold: 'Drop threshold (positions)', alDrops: 'Alert on drops after each sync', alDecay: "Alert on pages losing traffic (at most once a week per page)", alDecayThreshold: "Click drop threshold, %", alOvertake: "Alert when a competitor overtakes you in Google (after each rankings check)", alWeekly: 'Weekly digest', alDay: 'Day', alHour: 'Hour', save2: '💾 Save', alTest: '✉️ Send test message', alDigest: '📊 Send digest now', rsTitle: "📬 Scheduled report to clients", rsEnabled: "Send the SEO report automatically", rsFreq: "How often", rsWeekly: "Weekly", rsMonthly: "Monthly", rsMonthDay: "Day of month (1–28)", rsClients: "CRM clients (with an email address)", rsNoClients: "No clients with an email yet — add them under “Clients” or type addresses below.", rsEmails: "Other emails (comma or new line separated)", rsChats: "Client Telegram chats (ID or @username)", rsSubject: "Email subject", rsSubjectPh: "Default: SEO report · {c} · {m} — {c} company, {m} month", rsMessage: "Email text", rsMessagePh: "Default: a short intro and key figures", rsHint: "Each recipient gets a separate email, so clients never see each other’s addresses. The report is in the email body and attached as .html (open in a browser → save as PDF).", rsSendNow: "📤 Send now", rsPreview: "👁 Preview", rsSmtpMissing: "Email is not set up: create an “Email (SMTP)” profile under Integrations with host, port, from, user and a PASSWORD key. Telegram chats work without email.", rsBotMissing: "Telegram chats need a bot: add BOT_TOKEN to the Telegram integration.", rsOn: "on · {d}", rsOff: "off", rsNext: "next send: {d}", rsSaved: "Saved", rsSending: "Sending…", rsSent: "Sent: {ok} of {n}", rsHistory: "Delivery log", rsManual: "manual", rsAuto: "scheduled", rsConfirm: "Send the report to all recipients now?", rsNeedRecipients: "Add at least one recipient", alSaved: 'Settings saved', alSent: 'Sent to Telegram', alRejected: 'Telegram rejected the message (code {c}). Check the chat ID and that the bot is in the chat.', alUnknown: 'Telegram did not confirm delivery', alBotMissing: '⚠️ Telegram bot not configured: add BOT_TOKEN in “Integrations & AI keys” → Telegram.', alStatusOn: 'on', alStatusOff: 'off',
    briefBtn: '📝 Brief', briefHas: '📝 Brief ✓', briefTitle: 'Brief: {x}', genBrief: '✨ Generate brief', regenBrief: '✨ Regenerate', saveBrief: '💾 Save edits', copy: '📋 Copy', copied: 'Copied', generating: 'Preparing the brief…', srcTemplate: 'template from your data', srcAi: 'AI: {x}', srcManual: 'edited manually', noticeNotConf: 'No AI provider connected — the brief was built from a template using your data. Connect AI in “Integrations & AI keys” for in-depth briefs.', noticeLimit: 'Daily AI request limit reached — the brief was built from a template.', noticeFailed: 'The AI did not respond — the brief was built from a template.', briefSaved: 'Brief saved',
    sync: '🔄 Sync with Search Console', syncing: 'Syncing…', lastSync: 'Last sync: {d} · then automatically once a day', neverSynced: 'Not synced yet', syncDone: 'Keywords updated: {n}. New queries found: {m}', gscNotConfigured: '⚙️ Connect Search Console', gscHint: 'Search Console is not connected — you can enter rankings manually', syncErr: 'Sync failed: {e}', discovered: 'Queries your site already appears for that are not tracked yet', addSelected: '＋ Track selected', added: 'Added: {n}', report: '🖨️ SEO report (PDF)', csv: '⬇ Export CSV', opps: '📈 Growth opportunities', noOpps: 'No opportunities yet: add search volume to keywords or connect Search Console.', striking: 'Close to TOP-3', lowctr: 'Low CTR', toPlan: '→ To content plan', inPlan: 'Added to the content plan', gainMo: '+{n} clicks/mo', planStriking: 'Strengthen the page for “{x}”', planLowctr: 'Rewrite title & description: “{x}”', planNotesStriking: 'Currently at position {p}. Goal: TOP-3 — expand the copy, add internal links and an FAQ. Potential: +{g} clicks/mo.', planNotesLowctr: 'CTR {c}% vs ~{e}% expected at position {p}. Needs a compelling title and description. Potential: +{g} clicks/mo.', gscLine: 'GSC: {c} clicks · {i} impr. · CTR {r}%', impr: 'impressions', pos2: 'pos.', selectAll: 'Select all',
    promoTitle: '🚀 Promotion — overview', kwTitle: '🔑 Keyword rankings', cpTitle: '📅 Content plan',
    close: 'Close', avgPos: 'Avg. position', top3: 'In TOP-3', top10: 'In TOP-10', estClicks: 'Est. clicks/mo',
    improved: 'Improved', declined: 'Declined', next7: 'Publishing in 7 days', overdue: 'Overdue', tracked: 'Keywords tracked',
    attention: 'Needs attention', allGood: 'All clear — nothing urgent in promotion 🎉',
    staleKw: 'Rankings not updated for 7+ days', droppedKw: 'Ranking dropped', overdueCp: 'Publication overdue', soonCp: 'Publishing soon',
    tools: 'Tools', toKw: 'Keyword rankings', toCp: 'Content plan', toGsc: 'Search Console', toAudit: 'Page SEO audit', toOutreach: 'Links & outreach', toCampaigns: 'Campaigns & UTM', toCompetitors: 'Competitors', toSocial: 'Tasks: social', toSeoTasks: 'Tasks: SEO',
    upcoming: 'Upcoming publications', noUpcoming: 'No dated publications in the plan yet.',
    phrase: 'Keyword phrase', volume: 'Monthly volume', position: 'Current position', url: 'Target page (URL)', group: 'Group', engine: 'Search engine', region: 'Region', target: 'Target position',
    addKw: '＋ Add keyword', bulk: 'Bulk import', bulkHint: 'One keyword per line: phrase; volume; position; URL', bulkBtn: 'Import', imported: 'Added: {n}', skipped: 'skipped: {n}',
    search: 'Search…', allGroups: 'All groups', colPhrase: 'Keyword', colPos: 'Position', colBest: 'Best', colTarget: 'Target', colVol: 'Volume', colClicks: 'Clicks', colTrend: 'Trend', colChecked: 'Checked', colActions: '',
    noKw: 'No keywords yet. Add your first one above or import a list.', newPos: 'new', save: '✓', del: 'Delete', confirmDel: 'Delete “{x}”?', notRanking: 'not in TOP-100', never: 'never', posPh: 'pos.',
    title: 'Topic / headline', type: 'Format', channel: 'Channel', status: 'Status', date: 'Publish date', keyword: 'Keyword', owner: 'Owner', notes: 'Notes / brief',
    addCp: '＋ Add to plan', saveCp: '💾 Save', cancelEdit: 'Cancel', board: 'Board', calendar: 'Calendar', list: 'List',
    makeTask: '⚡ To tasks (AI draft)', taskMade: 'Task created — the draft will be prepared automatically', hasTask: '✓ task linked', edit: '✎', next: '→', noCp: 'The plan is empty. Add an idea above.',
    prevM: '‹', nextM: '›', noDate: 'No date',
    types: { article: 'Article', post: 'Post', video: 'Video', newsletter: 'Newsletter', landing: 'Landing page', case: 'Case study', other: 'Other' },
    channels: { blog: 'Blog/site', telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X', email: 'Email', other: 'Other' },
    statuses: { idea: '💡 Idea', writing: '✍️ Writing', review: '👀 In review', scheduled: '⏰ Scheduled', published: '✅ Published' },
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
  de: {
    autoPrepare: 'Briefing und Entwurfsaufgabe automatisch erstellen',
    avTitleShort: 'KI-Sichtbarkeit', avTitle: '🤖 KI-Sichtbarkeit', avNote: 'Die Prompts laufen über Ihren KI-Anbieter (API). Die Antworten ähneln dem, was ChatGPT-/Gemini-Nutzer sehen, sind aber nicht identisch — dort kommen Personalisierung und Websuche hinzu. Achten Sie auf Trends und den Vergleich mit Wettbewerbern.', avAiMissing: 'Kein KI-Anbieter verbunden — fügen Sie unter „Integrationen & KI-Schlüssel“ einen OpenAI-, Gemini- oder Anthropic-Schlüssel hinzu.', avRun: '▶ Alle Prompts prüfen', avRunning: 'Prüfe: {d} von {t}…', avDone: 'Fertig: {d} von {t}', avErrors: 'Fehler: {n}', avLimit: 'Tageslimit für KI-Anfragen erreicht.', avLast: 'Letzte Prüfung: {d}', avNever: 'Noch nicht geprüft', avAuto: 'Automatisch einmal pro Woche prüfen', avVis: 'Marken-Sichtbarkeit', avSov: 'Share of Voice', avPos: 'Ø Position in der Antwort', avFirst: 'Zuerst genannt', avCited: 'Website zitiert', avPromptsRun: 'Geprüfte Prompts', avCompare: 'Sie und die Wettbewerber', avColName: 'Marke', avColVis: 'Sichtbarkeit', avColSov: 'Share of Voice', avColPos: 'Ø Pos.', avColFirst: 'Erste', avColCited: 'Zitiert', avYou: 'Sie', avTrend: 'Sichtbarkeit nach Wochen', avGaps: 'Lücken: Wettbewerber werden genannt, Sie nicht', avNoGaps: 'Keine Lücken — oder noch keine Prüfungen.', avPrompts: 'Prompts', avPromptPh: 'Fragen, die Ihre Kunden einer KI stellen — eine pro Zeile', avAdd: '＋ Hinzufügen', avSuggest: '✨ Aus Keywords vorschlagen', avSuggested: 'Hinzugefügte Prompts: {n}', avNoPrompts: 'Noch keine Prompts. Fügen Sie Fragen hinzu, die Kunden ChatGPT oder Gemini stellen, oder klicken Sie auf „Aus Keywords vorschlagen“.', avMentioned: 'ja, #{p}', avNotMentioned: 'nein', avAnswer: '👁 Antwort', avRunOne: '▶', avSettings: '⚙️ Marke & Wettbewerber', avBrand: 'Ihre Marke', avAliases: 'Andere Schreibweisen (durch Komma getrennt)', avDomain: 'Website-Domain', avCompetitors: 'Wettbewerber — einer pro Zeile: Name | andere Schreibweisen | Domain', avCompHint: 'Beispiel: Netpeak | Net Peak | netpeak.net', avSaved: 'Gespeichert. Frühere Antworten neu ausgewertet.', avGapPlan: 'In KI-Antworten erscheinen: „{x}“', avGapNotes: 'Auf diese Frage nennt die KI: {c}. Erstellen Sie Inhalte, die sie direkt beantworten — mit Fakten über uns, Fallstudien und Vergleichen; ergänzen Sie ein FAQ und sorgen Sie für Erwähnungen auf externen Seiten.', cnTitle: '⚔️ Kannibalisierung: mehrere Ihrer Seiten konkurrieren um eine Suchanfrage', cnNone: 'Keine Kannibalisierung gefunden (Daten der letzten Search-Console-Synchronisierung).', cnNeedSync: 'Erscheint nach einer Search-Console-Synchronisierung.', cnAdvice: 'Wählen Sie die Hauptseite; führen Sie die anderen per 301 zusammen oder richten Sie sie auf andere Suchanfragen aus; passen Sie interne Links an.', cnPlan: 'Kannibalisierung beheben: „{x}“', cnTracked: 'verfolgt', clTitle: '🧩 Keyword-Cluster: eine Seite pro Gruppe von Suchanfragen', clNone: 'Noch nichts zu gruppieren — Keywords hinzufügen oder Search Console synchronisieren.', clNoPage: 'keine Seite', clOnePage: 'Seite: {u}', clManyPages: 'verschiedene Seiten: {n} — prüfen, ob eine besser wäre', clDemand: 'Nachfrage: {n}', clPlan: 'Seite für die Gruppe „{x}“', clNotes: 'Suchanfragen der Gruppe: {k}', clFound: 'in GSC gefunden', dcTitle: "📉 Traffic-Verlust: Seiten verlieren Klicks", dcNeedSync: "Erscheint nach einer Search-Console-Synchronisierung.", dcNone: "Keine Seiten mit deutlichem Rückgang — Vergleich {a} und {b}.", dcSite: "Gesamte Website: Klicks {p} → {c} ({d})", dcPeriods: "Vergleich: {b} gegenüber {a}", dcLost: "−{n} Klicks ({p} %)", dcClicks: "Klicks {p} → {c}", dcQueries: "Größte Verluste:", dcPlan: "Seite aktualisieren: {x}", dcError: "Zeiträume konnten nicht verglichen werden: {e}", dcCause_rankings: "Rankings gefallen ({p} → {c}). Inhalt aktualisieren: frische Daten, fehlende Unterthemen aus den Suchergebnissen, interne Links; prüfen, ob Wettbewerber vorbeigezogen sind.", dcCause_demand: "Rankings stabil, aber weniger Impressionen — geringere Nachfrage oder Saisonalität. Vor dem Umschreiben mit dem Vorjahr vergleichen.", dcCause_ctr: "Impressionen stabil, aber weniger Klicks — die CTR ist gesunken. Title und Description überarbeiten; prüfen, ob KI-Antworten oder SERP-Elemente die Klicks abziehen.", dcCause_lost: "Die Seite ist aus der Suche verschwunden. Indexierung, Statuscodes, Canonical und Weiterleitungen prüfen.", dcCause_mixed: "Mehrere kleine Ursachen. Inhalt auffrischen und Snippet prüfen.", chTitle: "📈 Ranking-Verlauf", chOpen: "Diagramm mit Ereignissen öffnen", chNoData: "Noch zu wenige Messungen für ein Diagramm — mindestens eine Position ist nötig.", chTarget: "Ziel", chPub: "Veröffentlichung", chEvents: "Ereignisse", chNoEvents: "Noch keine Ereignisse. Tragen Sie unten eine Änderung an der Website ein, um später ihre Wirkung auf das Ranking zu sehen.", chImpact: "Pos. {a} → {b} nach {d} T.", chImpactNow: "Pos. vorher: {a}", chAdd: "＋ Änderung eintragen", chDate: "Datum", chKind: "Art", chText: "Was wurde gemacht", chTextPh: "z. B. Title neu geschrieben, FAQ ergänzt", chScope: "Gilt für", chScopePage: "diese Seite", chScopeSite: "die gesamte Website", chAdded: "Eingetragen", chDel: "Notiz löschen", chConfirm: "Notiz „{x}“ löschen?", chSite: "gesamte Website", chOutside: "außerhalb des Diagrammzeitraums", annKinds: {"change": "✏️ Seitenänderung", "technical": "⚙️ Technisch", "links": "🔗 Links", "google": "🌐 Google-Update", "other": "📌 Sonstiges"}, spShort: "Wettbewerber in Google", spOvertakes: "🏁 Überholungen seit der letzten Prüfung: {n}", spTitle: "🏁 Wettbewerber in den Google-Ergebnissen", spNote: "Einmal pro Woche (oder per Klick) werden Ihre Google-Keywords über eine SERP-API geprüft: wo Sie und Ihre Wettbewerber stehen, wer Sie überholt und wer sonst auftaucht. Abgerechnet wird beim Anbieter pro 10 Ergebnisse.", spAuto: "Automatisch einmal pro Woche prüfen", spRun: "▶ Rankings prüfen", spRunning: "Prüfe: {d} von {t}…", spDone: "Fertig: {d} von {t}", spErrors: "Fehler: {n}", spLast: "Letzte Prüfung: {d}", spNever: "Noch nicht geprüft", spEstimate: "≈ {r} Anfragen pro Prüfung ({k} Keywords)", spSkipped: "Yandex/Bing-Keywords werden nicht geprüft: {n}", spCompare: "Sie und die Wettbewerber", spColName: "Website", spColVis: "Sichtbarkeit", spColSov: "Sichtbarkeitsanteil", spColAvg: "Ø Pos.", spColTop3: "TOP-3", spColTop10: "TOP-10", spColRanked: "Im Ranking", spYou: "Sie", spVisTip: "Sichtbarkeit ist der Anteil möglicher Klicks auf Ihre Keywords nach Position und Suchvolumen; 100 % heißt überall Platz 1.", spOutranked: "⚠️ Wo Wettbewerber vor Ihnen stehen", spNoOut: "Wettbewerber stehen nirgends vor Ihnen — oder es gab noch keine Prüfung.", spAhead: "{n}: {p}", spYouPos: "Sie: {p}", spYouMissing: "Sie sind nicht in den TOP-{d}", spPlan: "Wettbewerber überholen: „{x}“", spPlanNotes: "Jetzt: Sie — {o}; vor Ihnen: {a}. Analysieren Sie die TOP-3-Seiten der Wettbewerber: Aufbau, Umfang, Antworten auf Fragen, Aktualität, interne Links — und stärken Sie Ihre Seite.", spDiscovered: "🔎 Wer sonst oft in den TOP-10 Ihrer Keywords steht", spNoDisc: "Noch niemand — erscheint nach einer Prüfung.", spDiscLine: "in den TOP-10 bei {n} Keywords · Ø Position {p}", spAddComp: "＋ Als Wettbewerber", spAdded: "Zu den Wettbewerbern hinzugefügt", spByKeyword: "Rankings nach Keyword", spColKw: "Keyword", spNoChecks: "Noch keine Prüfung. Anbieter verbinden und auf „Rankings prüfen“ klicken.", spSettings: "⚙️ Anbieter & Region", spProvider: "Anbieter", spCountry: "Land (2 Buchstaben)", spLanguage: "Sprache (2 Buchstaben)", spDepth: "Tiefe", spLocation: "Stadt (optional)", spLocationPh: "Serper: Berlin, Germany · DataForSEO: Berlin,Berlin,Germany", spDevice: "Gerät", spExtra: "Weitere Wettbewerber-Domains (durch Komma getrennt)", spExtraPh: "rival.de, other.com", spTracked: "Verfolgt: {d}. Wettbewerber stammen aus „Wettbewerber“, den KI-Sichtbarkeits-Einstellungen und dem Feld oben (bis zu 10).", spSetupHint: "Verbindung unter Integrationen: Profil „Serper“ mit Schlüssel API_KEY (serper.dev, 2.500 kostenlose Anfragen) oder „DataForSEO“ mit Parameter login und Schlüssel PASSWORD. Ihre Website stammt aus dem Unternehmensprofil.", spMissingProvider: "{p} ist nicht verbunden — Profil „{n}“ unter Integrationen anlegen.", spMissingSite: "Tragen Sie Ihre Website im Unternehmensprofil ein, damit klar ist, welche Domain Ihre ist.", spSaved: "Gespeichert", spNoKw: "Keine Google-Keywords zum Prüfen.",
    alPublic: 'Das ist der Kanal, in dem Ihre Beiträge veröffentlicht werden — Abonnenten würden die Benachrichtigungen sehen. Verwenden Sie Ihren privaten Chat oder eine geschlossene Team-Gruppe.', alBadChat: 'Chat-ID: eine Zahl wie 123456789 / -100… oder @username',
    alertsTitle: '🔔 Telegram-Benachrichtigungen', alEnabled: 'Benachrichtigungen aktivieren', alChat: 'Chat-ID des Empfängers', alChatHint: 'Verwenden Sie Ihren privaten Chat oder eine Team-Gruppe, keinen öffentlichen Kanal. Ihre private ID nennt Ihnen @userinfobot; für eine Gruppe fügen Sie Ihren Bot hinzu. Senden Sie dem Bot zuerst /start, sonst kann er Ihnen nicht schreiben.', alLang: 'Sprache der Nachrichten', alThreshold: 'Schwelle für Verluste (Positionen)', alDrops: 'Nach jeder Synchronisierung über Verluste informieren', alDecay: "Über Seiten mit Traffic-Verlust informieren (höchstens einmal pro Woche je Seite)", alDecayThreshold: "Schwelle für Klickverlust, %", alOvertake: "Benachrichtigen, wenn ein Wettbewerber Sie in Google überholt (nach jeder Ranking-Prüfung)", alWeekly: 'Wöchentliche Übersicht', alDay: 'Tag', alHour: 'Uhrzeit', save2: '💾 Speichern', alTest: '✉️ Testnachricht senden', alDigest: '📊 Übersicht jetzt senden', rsTitle: "📬 Bericht an Kunden nach Zeitplan", rsEnabled: "SEO-Bericht automatisch versenden", rsFreq: "Wie oft", rsWeekly: "Wöchentlich", rsMonthly: "Monatlich", rsMonthDay: "Tag des Monats (1–28)", rsClients: "Kunden aus dem CRM (mit E-Mail-Adresse)", rsNoClients: "Noch keine Kunden mit E-Mail — unter „Kunden“ hinzufügen oder Adressen unten eintragen.", rsEmails: "Weitere E-Mails (durch Komma oder Zeilenumbruch getrennt)", rsChats: "Telegram-Chats der Kunden (ID oder @username)", rsSubject: "Betreff", rsSubjectPh: "Standard: SEO-Bericht · {c} · {m} — {c} Firma, {m} Monat", rsMessage: "E-Mail-Text", rsMessagePh: "Standard: kurze Einleitung und Kennzahlen", rsHint: "Jeder Empfänger erhält eine eigene E-Mail — Kunden sehen die Adressen der anderen nicht. Der Bericht steht im E-Mail-Text und als .html-Anhang (im Browser öffnen → als PDF speichern).", rsSendNow: "📤 Jetzt senden", rsPreview: "👁 Vorschau", rsSmtpMissing: "E-Mail ist nicht eingerichtet: Legen Sie unter Integrationen ein Profil „Email (SMTP)“ mit host, port, from, user und dem Schlüssel PASSWORD an. Telegram-Chats funktionieren auch ohne E-Mail.", rsBotMissing: "Für Telegram-Chats wird ein Bot benötigt: BOT_TOKEN in der Telegram-Integration hinzufügen.", rsOn: "an · {d}", rsOff: "aus", rsNext: "nächster Versand: {d}", rsSaved: "Gespeichert", rsSending: "Sende…", rsSent: "Gesendet: {ok} von {n}", rsHistory: "Versandprotokoll", rsManual: "manuell", rsAuto: "nach Zeitplan", rsConfirm: "Bericht jetzt an alle Empfänger senden?", rsNeedRecipients: "Mindestens einen Empfänger hinzufügen", alSaved: 'Einstellungen gespeichert', alSent: 'An Telegram gesendet', alRejected: 'Telegram hat die Nachricht abgelehnt (Code {c}). Prüfen Sie die Chat-ID und ob der Bot im Chat ist.', alUnknown: 'Telegram hat die Zustellung nicht bestätigt', alBotMissing: '⚠️ Telegram-Bot nicht eingerichtet: BOT_TOKEN unter „Integrationen & KI-Schlüssel“ → Telegram hinzufügen.', alStatusOn: 'an', alStatusOff: 'aus',
    briefBtn: '📝 Briefing', briefHas: '📝 Briefing ✓', briefTitle: 'Briefing: {x}', genBrief: '✨ Briefing erstellen', regenBrief: '✨ Neu erstellen', saveBrief: '💾 Änderungen speichern', copy: '📋 Kopieren', copied: 'Kopiert', generating: 'Briefing wird erstellt…', srcTemplate: 'Vorlage aus Ihren Daten', srcAi: 'KI: {x}', srcManual: 'manuell bearbeitet', noticeNotConf: 'Kein KI-Anbieter verbunden — das Briefing wurde aus einer Vorlage mit Ihren Daten erstellt. Verbinden Sie KI unter „Integrationen & KI-Schlüssel“ für ausführliche Briefings.', noticeLimit: 'Tageslimit für KI-Anfragen erreicht — das Briefing wurde aus einer Vorlage erstellt.', noticeFailed: 'Die KI hat nicht geantwortet — das Briefing wurde aus einer Vorlage erstellt.', briefSaved: 'Briefing gespeichert',
    sync: '🔄 Mit Search Console synchronisieren', syncing: 'Synchronisiere…', lastSync: 'Letzte Synchronisierung: {d} · danach automatisch einmal täglich', neverSynced: 'Noch nicht synchronisiert', syncDone: 'Aktualisierte Keywords: {n}. Neue Suchanfragen: {m}', gscNotConfigured: '⚙️ Search Console verbinden', gscHint: 'Search Console ist nicht verbunden — Rankings können manuell eingetragen werden', syncErr: 'Synchronisierung fehlgeschlagen: {e}', discovered: 'Suchanfragen, für die Ihre Website bereits erscheint, die aber noch nicht verfolgt werden', addSelected: '＋ Auswahl verfolgen', added: 'Hinzugefügt: {n}', report: '🖨️ SEO-Bericht (PDF)', csv: '⬇ CSV-Export', opps: '📈 Wachstumschancen', noOpps: 'Noch keine Chancen: Suchvolumen eintragen oder Search Console verbinden.', striking: 'Nah an TOP-3', lowctr: 'Niedrige CTR', toPlan: '→ In den Redaktionsplan', inPlan: 'Zum Redaktionsplan hinzugefügt', gainMo: '+{n} Klicks/Monat', planStriking: 'Seite für „{x}“ stärken', planLowctr: 'Title & Description überarbeiten: „{x}“', planNotesStriking: 'Aktuell Position {p}. Ziel: TOP-3 — Text erweitern, interne Links und FAQ ergänzen. Potenzial: +{g} Klicks/Monat.', planNotesLowctr: 'CTR {c}% statt erwarteter ~{e}% auf Position {p}. Braucht einen packenden Title und Description. Potenzial: +{g} Klicks/Monat.', gscLine: 'GSC: {c} Klicks · {i} Impr. · CTR {r}%', impr: 'Impressionen', pos2: 'Pos.', selectAll: 'Alle auswählen',
    promoTitle: '🚀 Online-Marketing — Übersicht', kwTitle: '🔑 Keyword-Rankings', cpTitle: '📅 Redaktionsplan',
    close: 'Schließen', avgPos: 'Ø Position', top3: 'In TOP-3', top10: 'In TOP-10', estClicks: 'Geschätzte Klicks/Monat',
    improved: 'Gestiegen', declined: 'Gefallen', next7: 'Beiträge in 7 Tagen', overdue: 'Überfällig', tracked: 'Verfolgte Keywords',
    attention: 'Braucht Aufmerksamkeit', allGood: 'Alles im grünen Bereich — nichts Dringendes im Marketing 🎉',
    staleKw: 'Rankings seit über 7 Tagen nicht aktualisiert', droppedKw: 'Ranking gefallen', overdueCp: 'Veröffentlichung überfällig', soonCp: 'Bald fällig',
    tools: 'Werkzeuge', toKw: 'Keyword-Rankings', toCp: 'Redaktionsplan', toGsc: 'Search Console', toAudit: 'SEO-Seitenaudit', toOutreach: 'Links & Outreach', toCampaigns: 'Kampagnen & UTM', toCompetitors: 'Wettbewerber', toSocial: 'Aufgaben: Social Media', toSeoTasks: 'Aufgaben: SEO',
    upcoming: 'Nächste Veröffentlichungen', noUpcoming: 'Noch keine datierten Beiträge im Plan.',
    phrase: 'Keyword', volume: 'Suchvolumen/Monat', position: 'Aktuelle Position', url: 'Zielseite (URL)', group: 'Gruppe', engine: 'Suchmaschine', region: 'Region', target: 'Zielposition',
    addKw: '＋ Keyword hinzufügen', bulk: 'Massenimport', bulkHint: 'Ein Keyword pro Zeile: Keyword; Volumen; Position; URL', bulkBtn: 'Importieren', imported: 'Hinzugefügt: {n}', skipped: 'übersprungen: {n}',
    search: 'Suchen…', allGroups: 'Alle Gruppen', colPhrase: 'Keyword', colPos: 'Position', colBest: 'Beste', colTarget: 'Ziel', colVol: 'Volumen', colClicks: 'Klicks', colTrend: 'Verlauf', colChecked: 'Geprüft', colActions: '',
    noKw: 'Noch keine Keywords. Fügen Sie oben das erste hinzu oder importieren Sie eine Liste.', newPos: 'neu', save: '✓', del: 'Löschen', confirmDel: '„{x}“ löschen?', notRanking: 'nicht in TOP-100', never: 'nie', posPh: 'Pos.',
    title: 'Thema / Überschrift', type: 'Format', channel: 'Kanal', status: 'Status', date: 'Veröffentlichungsdatum', keyword: 'Keyword', owner: 'Verantwortlich', notes: 'Notizen / Briefing',
    addCp: '＋ Zum Plan hinzufügen', saveCp: '💾 Speichern', cancelEdit: 'Abbrechen', board: 'Board', calendar: 'Kalender', list: 'Liste',
    makeTask: '⚡ Als Aufgabe (KI-Entwurf)', taskMade: 'Aufgabe erstellt — der Entwurf wird automatisch vorbereitet', hasTask: '✓ Aufgabe verknüpft', edit: '✎', next: '→', noCp: 'Der Plan ist leer. Fügen Sie oben eine Idee hinzu.',
    prevM: '‹', nextM: '›', noDate: 'Ohne Datum',
    types: { article: 'Artikel', post: 'Beitrag', video: 'Video', newsletter: 'Newsletter', landing: 'Landingpage', case: 'Fallstudie', other: 'Sonstiges' },
    channels: { blog: 'Blog/Website', telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', x: 'X', email: 'E-Mail', other: 'Sonstiges' },
    statuses: { idea: '💡 Idee', writing: '✍️ In Arbeit', review: '👀 In Prüfung', scheduled: '⏰ Geplant', published: '✅ Veröffentlicht' },
    days: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  },
};
const t = (k, vars = {}) => String(L[lang()][k] ?? L.ru[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
const toast = m => window.showToast?.(m);

async function api(path, method = 'GET', input) {
  const res = await fetch('/api/' + path, { method, ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node[k] = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c instanceof Node ? c : String(c));
  return node;
}
const fmtDate = ms => (ms ? new Date(ms).toLocaleDateString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short' }) : t('never'));
const fmtIso = iso => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short', weekday: 'short' }) : t('noDate'));
const num = n => Number(n || 0).toLocaleString(lang() === 'en' ? 'en-US' : lang());

function sparkline(history) {
  const pts = (history || []).filter(h => h.position > 0).slice(-12);
  if (pts.length < 2) return el('span', { class: 'muted' }, '—');
  const w = 90, h = 24;
  const max = Math.max(...pts.map(p => p.position)), min = Math.min(...pts.map(p => p.position));
  const span = Math.max(1, max - min);
  const coords = pts.map((p, i) => `${(i / (pts.length - 1)) * w},${2 + ((p.position - min) / span) * (h - 4)}`).join(' ');
  const up = pts.at(-1).position <= pts[0].position;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('class', 'pr-spark');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', coords); line.setAttribute('fill', 'none'); line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke', up ? 'var(--up)' : 'var(--down)'); line.setAttribute('stroke-linecap', 'round'); line.setAttribute('stroke-linejoin', 'round');
  svg.append(line);
  return svg;
}
function changeBadge(change) {
  if (change === null || change === undefined) return el('span', { class: 'pr-chg muted' }, '');
  if (change === 0) return el('span', { class: 'pr-chg muted' }, '±0');
  return el('span', { class: 'pr-chg ' + (change > 0 ? 'up' : 'down') }, (change > 0 ? '▲' : '▼') + Math.abs(change));
}
function tile(label, value, cls = '') { return el('div', { class: 'pr-tile ' + cls }, el('span', {}, label), el('strong', {}, value)); }
function applyStatic(root) {
  for (const node of root.querySelectorAll('[data-pt]')) node.textContent = t(node.dataset.pt);
  for (const node of root.querySelectorAll('[data-pph]')) node.placeholder = t(node.dataset.pph);
}
function fillSelect(select, entries, keepValue) {
  const v = keepValue ?? select.value;
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
  if (v && entries.some(([value]) => value === v)) select.value = v;
}

/* ---------- Keywords ---------- */
const kw = { data: { keywords: [], summary: {}, engines: {} }, sort: 'position', dir: 1 };
const kwDialog = $('#keywords-dialog');

async function loadKeywords() {
  const table = $('#kw-table');
  table.inert = true;
  table.setAttribute('aria-busy', 'true');
  try { kw.data = await api('keywords'); renderKeywords(); }
  catch (e) { $('#kw-status').textContent = e.message; }
  finally {
    table.inert = false;
    table.removeAttribute('aria-busy');
  }
}
function renderKeywords() {
  applyStatic(kwDialog);
  const s = kw.data.summary || {};
  $('#kw-kpis').replaceChildren(
    tile(t('tracked'), num(s.total)), tile(t('avgPos'), s.avgPosition ?? '—'), tile(t('top3'), num(s.top3), 'good'),
    tile(t('top10'), num(s.top10), 'good'), tile(t('improved'), num(s.improved), 'good'), tile(t('declined'), num(s.declined), s.declined ? 'bad' : ''),
    tile(t('estClicks'), num(s.estClicks)),
  );
  fillSelect($('#kw-form [name=engine]'), Object.entries(kw.data.engines || {}));
  renderSyncBar();
  $('#kw-opps-list').replaceChildren(...oppRows(kw.data.opportunities || [], loadKeywords));
  renderCannibalization();
  renderDecay();
  renderClusters();
  const groups = [...new Set(kw.data.keywords.map(k => k.group).filter(Boolean))].sort();
  fillSelect($('#kw-group-filter'), [['', t('allGroups')], ...groups.map(g => [g, g])]);
  $('#kw-groups').replaceChildren(...groups.map(g => new Option(g)));
  const q = $('#kw-search').value.trim().toLowerCase();
  const gf = $('#kw-group-filter').value;
  const rows = kw.data.keywords
    .filter(k => (!q || [k.phrase, k.url, k.group].some(x => String(x || '').toLowerCase().includes(q))) && (!gf || k.group === gf))
    .sort((a, b) => {
      const val = k => (kw.sort === 'position' ? (k.position > 0 ? k.position : 999) : kw.sort === 'phrase' ? k.phrase.toLowerCase() : kw.sort === 'change' ? -(k.change ?? -999) : -(k[kw.sort] ?? 0));
      const A = val(a), B = val(b);
      return (A > B ? 1 : A < B ? -1 : 0) * kw.dir;
    });
  const head = [['phrase', 'colPhrase'], ['position', 'colPos'], ['best', 'colBest'], ['target', 'colTarget'], ['volume', 'colVol'], ['estClicks', 'colClicks'], [null, 'colTrend'], [null, 'colChecked'], [null, 'colActions']];
  const thead = el('tr', {}, head.map(([key, label]) => el('th', {
    class: key ? 'sortable' + (kw.sort === key ? ' sorted' : '') : '',
    onclick: key ? () => { kw.dir = kw.sort === key ? -kw.dir : 1; kw.sort = key; renderKeywords(); } : null,
  }, t(label), kw.sort === key ? (kw.dir > 0 ? ' ↑' : ' ↓') : '')));
  const body = rows.map(k => {
    const input = el('input', { type: 'number', min: '0', max: '100', required: true, placeholder: t('posPh'), class: 'pr-pos-input', 'aria-label': t('position') });
    const saveButton = el('button', { type: 'button', 'aria-label': window.bizNavT('saveKeywordPosition'), onclick: savePos }, t('save'));
    async function savePos() {
      if (!input.reportValidity() || saveButton.disabled) return;
      saveButton.disabled = true;
      input.disabled = true;
      const status = $('#kw-status');
      try {
        await api(`keywords/${k.id}/position`, 'POST', { position: input.valueAsNumber });
        status.textContent = '';
        await loadKeywords();
      } catch (e) { status.textContent = e.message; }
      finally {
        saveButton.disabled = false;
        input.disabled = false;
      }
    }
    input.onkeydown = e => { if (e.key === 'Enter') savePos(); };
    const pos = k.position > 0 ? k.position : k.position === 0 ? t('notRanking') : '—';
    const onTarget = k.position > 0 && k.position <= k.target;
    return el('tr', {},
      el('td', {}, el('strong', { class: 'pr-link', title: t('chOpen'), onclick: () => openChart(k) }, k.phrase), el('div', { class: 'pr-sub' }, [k.group, kw.data.engines?.[k.engine], k.region, k.url].filter(Boolean).join(' · ')),
        k.gsc ? el('div', { class: 'pr-sub pr-gsc' }, t('gscLine', { c: num(k.gsc.clicks), i: num(k.gsc.impressions), r: (k.gsc.ctr * 100).toFixed(1) })) : null),
      el('td', {}, el('span', { class: 'pr-pos' + (onTarget ? ' ok' : '') }, pos), ' ', changeBadge(k.change)),
      el('td', {}, k.best ?? '—'), el('td', {}, k.target), el('td', {}, num(k.volume)), el('td', {}, num(k.estClicks)),
      el('td', {}, el('button', { type: 'button', class: 'pr-spark-btn', title: t('chOpen'), onclick: () => openChart(k) }, sparkline(k.history))),
      el('td', { class: k.lastChecked && Date.now() - k.lastChecked < 7 * 86400_000 ? '' : 'pr-stale' }, fmtDate(k.lastChecked)),
      el('td', { class: 'pr-actions' }, input, saveButton,
        el('button', { type: 'button', class: 'del-btn', title: t('del'), onclick: async () => {
          if (!confirm(t('confirmDel', { x: k.phrase }))) return;
          try { await api('keywords/' + k.id, 'DELETE'); await loadKeywords(); } catch (e) { toast(e.message); }
        } }, '🗑')),
    );
  });
  $('#kw-table').replaceChildren(el('thead', {}, thead), el('tbody', {}, body.length ? body : el('tr', {}, el('td', { colspan: 9, class: 'muted' }, t('noKw')))));
}
/* ---------- Ranking chart with events (publications + site change log) ---------- */
const chDialog = $('#kw-chart-dialog');
let chKeyword = null;
const normUrl = u => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
const normText = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
const dayMs = iso => Date.parse(iso + 'T12:00:00Z');
const kindIcon = { change: '✏️', technical: '⚙️', links: '🔗', google: '🌐', other: '📌' };
function keywordEvents(k) {
  const urls = new Set([k.url, k.gsc?.page].map(normUrl).filter(Boolean));
  const phrase = normText(k.phrase);
  const pubs = (kw.data.publications || []).filter(c => c.date && ((c.keyword && normText(c.keyword) === phrase) || (c.url && urls.has(normUrl(c.url)))))
    .map(c => ({ type: 'pub', id: c.id, date: c.date, icon: '📝', text: c.title, scope: c.url || '' }));
  const notes = (kw.data.annotations || []).filter(a => !a.url || urls.has(normUrl(a.url)))
    .map(a => ({ type: 'note', id: a.id, date: a.date, icon: kindIcon[a.kind] || '📌', kind: a.kind, text: a.text, scope: a.url || '' }));
  return [...pubs, ...notes].sort((a, b) => b.date.localeCompare(a.date));
}
function eventImpact(points, date) {
  const at = dayMs(date);
  const before = [...points].reverse().find(p => p.date <= at + 43200_000);
  const after = points.filter(p => p.date > at + 43200_000);
  if (!before) return null;
  if (!after.length) return { before: before.position };
  const target = after.find(p => p.date >= at + 14 * 86400_000) || after.at(-1);
  return { before: before.position, after: target.position, days: Math.max(1, Math.round((target.date - at) / 86400_000)) };
}
function positionChart(k, events) {
  const pts = (k.history || []).filter(h => h.position > 0).sort((a, b) => a.date - b.date);
  if (!pts.length) return el('p', { class: 'muted' }, t('chNoData'));
  const ns = 'http://www.w3.org/2000/svg';
  const W = 720, H = 260, ML = 40, MR = 16, MT = 30, MB = 28;
  let t0 = pts[0].date, t1 = pts.at(-1).date;
  if (t1 - t0 < 6 * 86400_000) { t0 -= 3 * 86400_000; t1 += 3 * 86400_000; }
  const shown = events.filter(e => dayMs(e.date) >= t0 - 86400_000 && dayMs(e.date) <= t1 + 86400_000);
  let lo = Math.min(...pts.map(p => p.position)), hi = Math.max(...pts.map(p => p.position));
  if (k.target && k.target >= lo - 5 && k.target <= hi + 5) { lo = Math.min(lo, k.target); hi = Math.max(hi, k.target); }
  lo = Math.max(1, lo - 1); hi = hi + 1;
  const x = ms => ML + ((ms - t0) / Math.max(1, t1 - t0)) * (W - ML - MR);
  const y = pos => MT + ((pos - lo) / Math.max(1, hi - lo)) * (H - MT - MB);
  const node = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v); if (text !== undefined) n.textContent = text; return n; };
  const svg = node('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pr-chart', role: 'img', 'aria-label': t('chTitle') + ': ' + k.phrase });
  const step = Math.max(1, Math.ceil((hi - lo) / 4));
  for (let v = Math.ceil(lo); v <= hi; v += step) {
    svg.append(node('line', { x1: ML, x2: W - MR, y1: y(v), y2: y(v), class: 'grid' }), node('text', { x: ML - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }, v));
  }
  const fmt = ms => new Date(ms).toLocaleDateString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short' });
  for (const [ms, anchor] of [[t0, 'start'], [(t0 + t1) / 2, 'middle'], [t1, 'end']]) svg.append(node('text', { x: x(ms), y: H - 8, 'text-anchor': anchor, class: 'axis' }, fmt(ms)));
  if (k.target && k.target >= lo && k.target <= hi) {
    svg.append(node('line', { x1: ML, x2: W - MR, y1: y(k.target), y2: y(k.target), class: 'target' }), node('text', { x: W - MR, y: y(k.target) - 4, 'text-anchor': 'end', class: 'axis' }, `${t('chTarget')} ${k.target}`));
  }
  for (const e of shown) {
    const ex = x(dayMs(e.date));
    const g = node('g', { class: 'event ' + e.type });
    g.append(node('title', {}, `${e.date} · ${e.type === 'pub' ? t('chPub') : (L[lang()].annKinds || L.ru.annKinds)[e.kind] || ''}: ${e.text}`),
      node('line', { x1: ex, x2: ex, y1: MT - 4, y2: H - MB }), node('text', { x: ex, y: MT - 10, 'text-anchor': 'middle', class: 'icon' }, e.icon));
    svg.append(g);
  }
  svg.append(node('polyline', { points: pts.map(p => `${x(p.date)},${y(p.position)}`).join(' '), class: 'line' }));
  for (const p of pts) { const c = node('circle', { cx: x(p.date), cy: y(p.position), r: 3.5, class: 'dot' }); c.append(node('title', {}, `${fmt(p.date)}: ${p.position}`)); svg.append(c); }
  return svg;
}
function renderChart() {
  const k = (kw.data.keywords || []).find(x => x.id === chKeyword) ;
  if (!k) { chDialog.close(); return; }
  applyStatic(chDialog);
  $('#ch-title').textContent = `${t('chTitle')}: ${k.phrase}`;
  $('#ch-sub').textContent = [k.url || k.gsc?.page, kw.data.engines?.[k.engine], k.region].filter(Boolean).join(' · ');
  const events = keywordEvents(k);
  const pts = (k.history || []).filter(h => h.position > 0).sort((a, b) => a.date - b.date);
  $('#ch-chart').replaceChildren(positionChart(k, events));
  const first = pts[0]?.date ?? 0, last = pts.at(-1)?.date ?? 0;
  $('#ch-events').replaceChildren(...(events.length ? events.map(e => {
    const imp = eventImpact(pts, e.date);
    const outside = pts.length && (dayMs(e.date) < first - 86400_000 || dayMs(e.date) > last + 86400_000);
    const impText = imp ? (imp.after !== undefined ? t('chImpact', { a: imp.before, b: imp.after, d: imp.days }) : t('chImpactNow', { a: imp.before })) : '';
    const better = imp && imp.after !== undefined ? imp.after < imp.before ? 'up' : imp.after > imp.before ? 'down' : '' : '';
    return el('div', { class: 'pr-issue pr-event ' + e.type },
      el('span', {}, e.icon),
      el('span', {}, el('strong', {}, e.text), el('small', {}, [fmtIso(e.date), e.type === 'pub' ? t('chPub') : (L[lang()].annKinds || L.ru.annKinds)[e.kind], e.scope || (e.type === 'note' ? t('chSite') : ''), outside ? t('chOutside') : ''].filter(Boolean).join(' · '),
        impText ? el('span', { class: 'pr-chg ' + better }, ' · ' + impText) : null)),
      e.type === 'note' ? el('button', { type: 'button', class: 'del-btn', title: t('chDel'), onclick: async () => {
        if (!confirm(t('chConfirm', { x: e.text }))) return;
        try { await api('annotations/' + e.id, 'DELETE'); await loadKeywords(); renderChart(); } catch (err) { toast(err.message); }
      } }, '🗑') : el('span'));
  }) : [el('p', { class: 'muted' }, t('chNoEvents'))]));
  const f = $('#ch-form');
  fillSelect(f.kind, (kw.data.annotationKinds || Object.keys(kindIcon)).map(x => [x, (L[lang()].annKinds || L.ru.annKinds)[x] || x]));
  const pageUrl = k.url || k.gsc?.page || '';
  fillSelect(f.scope, [...(pageUrl ? [['page', t('chScopePage')]] : []), ['site', t('chScopeSite')]]);
  if (!f.date.value) f.date.value = new Date().toISOString().slice(0, 10);
  f.dataset.url = pageUrl;
}
function openChart(k) { chKeyword = k.id; $('#ch-form').reset(); $('#ch-status').textContent = ''; chDialog.showModal(); renderChart(); }
$('#ch-close').onclick = () => chDialog.close();
$('#ch-form').onsubmit = async e => {
  e.preventDefault();
  const f = e.target;
  try {
    await api('annotations', 'POST', { date: f.date.value, kind: f.kind.value, text: f.text.value, url: f.scope.value === 'page' ? f.dataset.url : '' });
    f.text.value = ''; $('#ch-status').textContent = t('chAdded');
    await loadKeywords(); renderChart();
  } catch (err) { $('#ch-status').textContent = err.message; }
};

$('#kw-form').onsubmit = async e => {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(e.target));
  if (fd.position === '') delete fd.position;
  try { await api('keywords', 'POST', fd); e.target.reset(); $('#kw-status').textContent = ''; await loadKeywords(); e.target.phrase.focus(); }
  catch (err) { $('#kw-status').textContent = err.message; }
};
$('#kw-bulk-btn').onclick = async () => {
  const f = $('#kw-form');
  try {
    const r = await api('keywords/bulk', 'POST', { text: $('#kw-bulk').value, engine: f.engine.value, region: f.region.value, group: f.group.value });
    $('#kw-status').textContent = t('imported', { n: r.added }) + (r.skipped.length ? ' · ' + t('skipped', { n: r.skipped.length }) + ': ' + r.skipped.slice(0, 3).map(s => s.reason).join('; ') : '');
    if (r.added) $('#kw-bulk').value = '';
    await loadKeywords();
  } catch (err) { $('#kw-status').textContent = err.message; }
};
$('#kw-search').oninput = renderKeywords;
$('#kw-report').onclick = () => window.open(reportUrl(), '_blank', 'noopener');
$('#kw-group-filter').onchange = renderKeywords;
$('#open-keywords').onclick = async () => { kwDialog.showModal(); renderKeywords(); await loadKeywords(); };
$('#close-keywords').onclick = () => kwDialog.close();


/* ---------- Search Console sync, discovered queries, growth opportunities ---------- */
const reportUrl = () => '/api/report/seo?lang=' + encodeURIComponent(lang());
function renderSyncBar() {
  const btn = $('#kw-sync');
  const status = $('#kw-sync-status');
  if (!kw.data.gscConfigured) {
    btn.textContent = t('gscNotConfigured');
    btn.onclick = () => $('#open-settings')?.click();
    status.textContent = t('gscHint');
    return;
  }
  btn.textContent = t('sync');
  btn.onclick = syncGsc;
  const sync = kw.data.sync || {};
  status.textContent = sync.lastSync ? t('lastSync', { d: new Date(sync.lastSync).toLocaleString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : t('neverSynced');
  if (sync.lastError && (sync.lastErrorAt || 0) > (sync.lastSync || 0)) status.textContent += ' · ' + t('syncErr', { e: sync.lastError });
}
async function syncGsc() {
  const btn = $('#kw-sync');
  btn.disabled = true;
  btn.textContent = t('syncing');
  try {
    const r = await api('keywords/sync-gsc', 'POST', { days: 28 });
    toast(t('syncDone', { n: r.updated, m: r.discovered.length }));
    renderDiscovered(r.discovered);
    await loadKeywords();
  } catch (e) {
    $('#kw-status').textContent = t('syncErr', { e: e.message });
    await loadKeywords();
  } finally { btn.disabled = false; renderSyncBar(); }
}
function renderDiscovered(list) {
  const box = $('#kw-discovered');
  if (!list?.length) { box.hidden = true; box.replaceChildren(); return; }
  const checks = list.map(d => ({ d, cb: el('input', { type: 'checkbox', checked: d.impressions >= 50 }) }));
  const all = el('input', { type: 'checkbox' });
  all.onchange = () => checks.forEach(c => { c.cb.checked = all.checked; });
  box.hidden = false;
  box.replaceChildren(
    el('h3', {}, t('discovered')),
    el('label', { class: 'check' }, all, t('selectAll')),
    el('div', { class: 'pr-disc' }, checks.map(({ d, cb }) => el('label', { class: 'check pr-disc-row' }, cb,
      el('span', {}, el('strong', {}, d.query), el('small', { class: 'pr-sub' }, ` · ${t('pos2')} ${d.position} · ${num(d.impressions)} ${t('impr')} · CTR ${(d.ctr * 100).toFixed(1)}%`))))),
    el('button', { type: 'button', class: 'primary', onclick: async () => {
      let n = 0;
      for (const { d, cb } of checks) {
        if (!cb.checked) continue;
        try { await api('keywords', 'POST', { phrase: d.query, url: d.page, position: Math.round(d.position), engine: 'google', gsc: d }); n++; } catch {}
      }
      toast(t('added', { n }));
      box.hidden = true;
      await loadKeywords();
    } }, t('addSelected')),
  );
}
function oppRows(list, after) {
  if (!list.length) return [el('p', { class: 'muted' }, t('noOpps'))];
  return list.map(o => el('div', { class: 'pr-issue pr-opp' },
    el('span', {}, o.type === 'lowctr' ? '🎯' : '🚀'),
    el('span', {}, el('strong', {}, o.phrase), el('small', {}, [o.type === 'lowctr' ? `${t('lowctr')} ${(o.ctr * 100).toFixed(1)}%` : t('striking'), `${t('pos2')} ${o.position}`, o.url].filter(Boolean).join(' · '))),
    el('span', { class: 'pr-gain' }, t('gainMo', { n: num(o.gain) })),
    el('button', { type: 'button', onclick: async e => {
      const vars = { x: o.phrase, p: o.position, g: num(o.gain), c: ((o.ctr || 0) * 100).toFixed(1), e: ((o.expectedCtr || 0) * 100).toFixed(0) };
      try {
        await api('content-plan', 'POST', {
          title: t(o.type === 'lowctr' ? 'planLowctr' : 'planStriking', vars), type: o.type === 'lowctr' ? 'other' : 'article',
          channel: 'blog', status: 'idea', keyword: o.phrase, url: o.url || '', notes: t(o.type === 'lowctr' ? 'planNotesLowctr' : 'planNotesStriking', vars),
        });
        e.target.disabled = true; e.target.textContent = '✓';
        toast(t('inPlan'));
        after?.();
      } catch (err) { toast(err.message); }
    } }, t('toPlan'))));
}


/* ---------- Cannibalization & keyword clusters (keywords page) ---------- */
const stemSet = phrase => new Set(String(phrase || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3).map(w => w.slice(0, 4)));
function clusterKeywords(keywords, discovered) {
  const items = [
    ...keywords.map(k => ({ phrase: k.phrase, demand: k.volume || k.gsc?.impressions || 0, url: k.url || k.gsc?.page || '', tracked: true })),
    ...(discovered || []).filter(d => !keywords.some(k => k.phrase.toLowerCase() === String(d.query).toLowerCase()))
      .map(d => ({ phrase: d.query, demand: d.impressions || 0, url: d.page || '', tracked: false })),
  ].map(x => ({ ...x, stems: stemSet(x.phrase) })).filter(x => x.stems.size).sort((a, b) => b.demand - a.demand);
  const clusters = [];
  for (const item of items) {
    const home = clusters.find(c => {
      const shared = [...item.stems].filter(s => c.head.stems.has(s)).length;
      return shared / Math.min(item.stems.size, c.head.stems.size) >= 0.6;
    });
    if (home) home.members.push(item); else clusters.push({ head: item, members: [item] });
  }
  return clusters.map(c => ({ ...c, demand: c.members.reduce((s, m) => s + m.demand, 0), urls: [...new Set(c.members.map(m => m.url).filter(Boolean))] }))
    .sort((a, b) => (b.members.length > 1) - (a.members.length > 1) || b.demand - a.demand).slice(0, 30);
}
async function toContentPlan(payload, button) {
  try {
    await api('content-plan', 'POST', { channel: 'blog', status: 'idea', type: 'article', ...payload });
    if (button) { button.disabled = true; button.textContent = '✓'; }
    toast(t('inPlan'));
  } catch (err) { toast(err.message); }
}
function renderCannibalization() {
  const box = $('#kw-cannibal-list');
  const sync = kw.data.sync || {};
  if (!sync.lastSync) { box.replaceChildren(el('p', { class: 'muted' }, t('cnNeedSync'))); return; }
  const list = sync.cannibalization || [];
  $('#kw-cannibal-count').textContent = list.length ? ` · ${list.length}` : '';
  if (!list.length) { box.replaceChildren(el('p', { class: 'muted' }, t('cnNone'))); return; }
  box.replaceChildren(...list.slice(0, 15).map(c => el('div', { class: 'pr-issue pr-cn' },
    el('span', {}, '⚔️'),
    el('span', {}, el('strong', {}, c.query, c.tracked ? el('small', { class: 'pr-sub' }, ' · ' + t('cnTracked')) : null),
      el('small', {}, `${num(c.impressions)} ${t('impr')}`),
      el('ul', { class: 'pr-cn-pages' }, c.pages.map(pg => el('li', {}, el('span', { class: 'url' }, pg.page), el('small', { class: 'pr-sub' }, ` · ${t('pos2')} ${pg.position} · ${num(pg.impressions)} ${t('impr')} · ${num(pg.clicks)} ${lang() === 'en' ? 'clicks' : lang() === 'de' ? 'Klicks' : lang() === 'uk' ? 'кл.' : 'кл.'}`)))),
      el('small', {}, t('cnAdvice'))),
    el('button', { type: 'button', onclick: e => toContentPlan({ title: t('cnPlan', { x: c.query }), keyword: c.query, url: c.pages[0]?.page || '', type: 'other',
      notes: c.pages.map(pg => `${pg.page} — ${t('pos2')} ${pg.position}, ${pg.impressions} ${t('impr')}`).join('\n') + '\n\n' + t('cnAdvice') }, e.target) }, t('toPlan')))));
}
function renderDecay() {
  const box = $('#kw-decay-list');
  const sync = kw.data.sync || {};
  const d = sync.decay;
  $('#kw-decay-count').textContent = d?.pages?.length ? ` · ${d.pages.length}` : '';
  if (!sync.lastSync || !d) { box.replaceChildren(el('p', { class: 'muted' }, t('dcNeedSync'))); return; }
  const range = r => (r ? `${fmtIso(r.startDate)} – ${fmtIso(r.endDate)}` : '');
  const head = [];
  if (d.error) head.push(el('p', { class: 'muted' }, t('dcError', { e: d.error })));
  if (d.totals && d.current) {
    const p = d.totals.prev.clicks, c = d.totals.cur.clicks;
    const diff = p ? Math.round(((c - p) / p) * 100) : 0;
    head.push(el('p', { class: 'pr-sub' }, t('dcPeriods', { a: range(d.previous), b: range(d.current) }), ' · ',
      el('span', { class: diff < 0 ? 'pr-chg down' : 'pr-chg up' }, t('dcSite', { p: num(p), c: num(c), d: (diff > 0 ? '+' : '') + diff + '%' }))));
  }
  const pages = d.pages || [];
  if (!pages.length) { box.replaceChildren(...head, el('p', { class: 'muted' }, t('dcNone', { a: range(d.previous), b: range(d.current) }))); return; }
  const advice = x => t('dcCause_' + x.cause, { p: x.prev.position ?? '—', c: x.cur.position ?? '—' });
  box.replaceChildren(...head, ...pages.slice(0, 20).map(x => el('div', { class: 'pr-issue pr-cn pr-decay ' + x.cause },
    el('span', {}, x.cause === 'lost' ? '🚫' : x.cause === 'rankings' ? '📉' : x.cause === 'ctr' ? '🖱' : x.cause === 'demand' ? '🌦' : '🔻'),
    el('span', {}, el('strong', { class: 'url' }, x.page),
      el('small', {}, el('span', { class: 'pr-chg down' }, t('dcLost', { n: num(x.lost), p: x.dropPct })), ` · ${t('dcClicks', { p: num(x.prev.clicks), c: num(x.cur.clicks) })} · ${num(x.prev.impressions)} → ${num(x.cur.impressions)} ${t('impr')} · ${t('pos2')} ${x.prev.position ?? '—'} → ${x.cur.position ?? '—'}`),
      x.queries?.length ? el('ul', { class: 'pr-cn-pages' }, el('li', { class: 'pr-sub' }, t('dcQueries')), x.queries.map(q => el('li', {}, q.query, el('small', { class: 'pr-sub' }, ` · ${num(q.prevClicks)} → ${num(q.clicks)} · ${t('pos2')} ${q.prevPosition ?? '—'} → ${q.position ?? '—'}`)))) : null,
      el('small', {}, advice(x))),
    el('button', { type: 'button', onclick: e => toContentPlan({ title: t('dcPlan', { x: x.queries?.[0]?.query || x.page }).slice(0, 200), keyword: x.queries?.[0]?.query || '', url: x.page, type: 'other',
      notes: `${x.page}\n${t('dcLost', { n: x.lost, p: x.dropPct })}; ${t('dcClicks', { p: x.prev.clicks, c: x.cur.clicks })}; ${t('pos2')} ${x.prev.position ?? '—'} → ${x.cur.position ?? '—'}\n` +
        (x.queries || []).map(q => `• ${q.query}: ${q.prevClicks} → ${q.clicks}`).join('\n') + '\n\n' + advice(x) }, e.target) }, t('toPlan')))));
}
function renderClusters() {
  const box = $('#kw-clusters-list');
  const clusters = clusterKeywords(kw.data.keywords || [], kw.data.sync?.discovered);
  $('#kw-clusters-count').textContent = clusters.length ? ` · ${clusters.length}` : '';
  if (!clusters.length) { box.replaceChildren(el('p', { class: 'muted' }, t('clNone'))); return; }
  box.replaceChildren(...clusters.map(c => {
    const status = !c.urls.length ? t('clNoPage') : c.urls.length === 1 ? t('clOnePage', { u: c.urls[0] }) : t('clManyPages', { n: c.urls.length });
    return el('div', { class: 'pr-issue pr-cluster' + (!c.urls.length ? ' gap' : c.urls.length > 1 ? ' warn' : '') },
      el('span', {}, !c.urls.length ? '➕' : c.urls.length > 1 ? '⚠️' : '✅'),
      el('span', {}, el('strong', {}, c.head.phrase), el('small', {}, `${t('clDemand', { n: num(c.demand) })} · ${status}`),
        el('div', { class: 'pr-chips' }, c.members.map(m => el('span', { class: 'pr-chip' + (m.tracked ? '' : ' ghost'), title: m.tracked ? '' : t('clFound') }, m.phrase)))),
      !c.urls.length || c.urls.length > 1 ? el('button', { type: 'button', onclick: e => toContentPlan({ title: t('clPlan', { x: c.head.phrase }), keyword: c.head.phrase,
        type: c.urls.length > 1 ? 'other' : 'article', notes: t('clNotes', { k: c.members.map(m => m.phrase).join(', ') }) + (c.urls.length > 1 ? '\n' + c.urls.join('\n') : '') }, e.target) }, t('toPlan')) : el('span'));
  }));
}

/* ---------- AI visibility ---------- */
const av = { data: null, poll: null };
const avDialog = $('#ai-visibility-dialog');
const avDate = ms => new Date(ms).toLocaleString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
async function loadAiVis() {
  try { av.data = await api('ai-visibility'); renderAiVis(); } catch (e) { $('#av-status').textContent = e.message; }
  clearTimeout(av.poll);
  if (av.data?.job?.running && avDialog.open) av.poll = setTimeout(loadAiVis, 2500);
}
function renderAiVis() {
  applyStatic(avDialog);
  const d = av.data; if (!d) return;
  const cfg = d.config || {};
  $('#av-ai-missing').hidden = d.aiReady; $('#av-ai-missing').textContent = t('avAiMissing');
  const brand = d.table.find(x => x.key === 'brand') || {};
  $('#av-kpis').replaceChildren(
    tile(t('avVis'), d.promptsRun ? brand.visibility + '%' : '—', brand.visibility >= 50 ? 'good' : brand.visibility ? '' : d.promptsRun ? 'bad' : ''),
    tile(t('avSov'), d.promptsRun ? brand.shareOfVoice + '%' : '—'), tile(t('avPos'), brand.avgPosition ?? '—'),
    tile(t('avFirst'), num(brand.firstPlace)), tile(t('avCited'), num(brand.cited)), tile(t('avPromptsRun'), `${num(d.promptsRun)} / ${num(d.prompts.length)}`));
  // run bar
  const job = d.job || {};
  const runBtn = $('#av-run');
  runBtn.textContent = t('avRun'); runBtn.disabled = job.running || !d.aiReady || !d.prompts.length || !cfg.brand;
  const parts = [];
  if (job.running) parts.push(t('avRunning', { d: job.done, t: job.total }));
  else if (job.finishedAt) parts.push(t('avDone', { d: job.done, t: job.total }));
  if (job.errors?.length) parts.push(job.errors.some(e => e.error === 'ai_limit') ? t('avLimit') : t('avErrors', { n: job.errors.length }) + ' — ' + job.errors[0].error);
  if (!job.running) parts.push(d.lastRunAt ? t('avLast', { d: avDate(d.lastRunAt) }) : t('avNever'));
  $('#av-progress').textContent = parts.join(' · ');
  $('#av-auto').checked = Boolean(cfg.autoWeekly);
  // comparison table
  const head = el('tr', {}, ['avColName', 'avColVis', 'avColSov', 'avColPos', 'avColFirst', 'avColCited'].map(k => el('th', {}, t(k))));
  const rows = [...d.table].sort((a, b) => b.visibility - a.visibility || b.shareOfVoice - a.shareOfVoice).map(x => el('tr', { class: x.key === 'brand' ? 'pr-you' : '' },
    el('td', {}, el('strong', {}, x.name || '—'), x.key === 'brand' ? el('small', { class: 'pr-sub' }, ' · ' + t('avYou')) : null),
    el('td', {}, el('div', { class: 'pr-bar' }, el('span', { style: `width:${x.visibility}%` })), ` ${x.visibility}%`),
    el('td', {}, x.shareOfVoice + '%'), el('td', {}, x.avgPosition ?? '—'), el('td', {}, num(x.firstPlace)), el('td', {}, num(x.cited))));
  $('#av-table').replaceChildren(el('thead', {}, head), el('tbody', {}, rows));
  $('#av-trend').replaceChildren(...(d.trend.length > 1 ? [el('h4', {}, t('avTrend')), el('div', { class: 'pr-trend' }, d.trend.map(w => el('div', { class: 'pr-trend-col', title: `${w.week}: ${w.visibility}% (${w.mentioned}/${w.runs})` },
    el('span', { style: `height:${Math.max(4, w.visibility)}%` }), el('small', {}, w.week.slice(5)))))] : []));
  // gaps
  $('#av-gaps').replaceChildren(...(d.gaps.length ? d.gaps.map(g => el('div', { class: 'pr-issue pr-opp' }, el('span', {}, '🕳'),
    el('span', {}, el('strong', {}, g.text), el('small', {}, g.competitors.join(', '))), el('span'),
    el('button', { type: 'button', onclick: e => toContentPlan({ title: t('avGapPlan', { x: g.text }).slice(0, 200), notes: t('avGapNotes', { c: g.competitors.join(', ') }) }, e.target) }, t('toPlan'))))
    : [el('p', { class: 'muted' }, t('avNoGaps'))]));
  // prompts
  $('#av-prompts').replaceChildren(...(d.prompts.length ? d.prompts.map(p => {
    const r = p.lastRun;
    const answer = el('pre', { class: 'pr-answer', hidden: true }, r?.answer || '');
    const comps = r ? Object.entries(r.competitors || {}).filter(([, c]) => c.mentioned).map(([n, c]) => el('span', { class: 'pr-chip ghost' }, `${n} #${c.position}`)) : [];
    return el('div', { class: 'pr-av-row' },
      el('div', { class: 'pr-av-main' }, el('strong', {}, p.text),
        el('div', { class: 'pr-chips' },
          r ? el('span', { class: 'pr-chip ' + (r.brand?.mentioned ? 'ok' : 'bad') }, (cfg.brand || t('avYou')) + ': ' + (r.brand?.mentioned ? t('avMentioned', { p: r.brand.position }) : t('avNotMentioned')) + (r.brand?.cited ? ' 🔗' : '')) : el('span', { class: 'pr-sub' }, t('avNever')),
          ...comps, r ? el('small', { class: 'pr-sub' }, avDate(r.at) + (r.model ? ' · ' + r.model : '')) : null)),
      el('div', { class: 'pr-card-actions' },
        r ? el('button', { type: 'button', onclick: () => { answer.hidden = !answer.hidden; } }, t('avAnswer')) : null,
        el('button', { type: 'button', title: t('avRun'), disabled: job.running || !d.aiReady || !cfg.brand, onclick: async () => {
          try { await api('ai-visibility/run', 'POST', { promptIds: [p.id], lang: lang() }); await loadAiVis(); } catch (e) { toast(e.message); }
        } }, t('avRunOne')),
        el('button', { type: 'button', class: 'del-btn', onclick: async () => {
          if (!confirm(t('confirmDel', { x: p.text }))) return;
          try { await api('ai-visibility/prompts/' + p.id, 'DELETE'); await loadAiVis(); } catch (e) { toast(e.message); }
        } }, '🗑')),
      answer);
  }) : [el('p', { class: 'muted' }, t('avNoPrompts'))]));
  // settings form (fill only when not being edited)
  const f = $('#av-form');
  if (!f.contains(document.activeElement)) {
    f.brand.value = cfg.brand || ''; f.aliases.value = (cfg.aliases || []).join(', '); f.domain.value = cfg.domain || '';
    f.competitors.value = (cfg.competitors || []).map(c => [c.name, c.aliases.join(', '), c.domain].join(' | ').replace(/( \| )+$/, '')).join('\n');
  }
  if (!cfg.brand) $('#av-settings').open = true;
}
function avConfigPayload() {
  const f = $('#av-form');
  return {
    brand: f.brand.value, aliases: f.aliases.value, domain: f.domain.value, autoWeekly: $('#av-auto').checked,
    competitors: f.competitors.value.split(/\r?\n/).map(l => l.split('|').map(x => x.trim())).filter(([n]) => n).map(([name, aliases = '', domain = '']) => ({ name, aliases, domain })),
  };
}
$('#av-save').onclick = async () => {
  try { await api('ai-visibility/config', 'PUT', avConfigPayload()); $('#av-status').textContent = t('avSaved'); await loadAiVis(); }
  catch (e) { $('#av-status').textContent = e.message; }
};
$('#av-auto').onchange = async () => {
  if (!av.data?.config?.brand) return;
  try { await api('ai-visibility/config', 'PUT', { ...av.data.config, aliases: av.data.config.aliases.join(','), competitors: av.data.config.competitors.map(c => ({ ...c, aliases: c.aliases.join(',') })), autoWeekly: $('#av-auto').checked }); }
  catch (e) { toast(e.message); }
};
$('#av-add').onclick = async () => {
  try { const r = await api('ai-visibility/prompts', 'POST', { text: $('#av-new').value }); $('#av-new').value = ''; toast(t('avSuggested', { n: r.added })); await loadAiVis(); }
  catch (e) { toast(e.message); }
};
$('#av-suggest').onclick = async () => {
  try { const r = await api('ai-visibility/suggest', 'POST', { lang: lang() }); $('#av-new').value = r.prompts.join('\n'); $('#av-new').focus(); }
  catch (e) { toast(e.message); }
};
$('#av-run').onclick = async () => {
  try { await api('ai-visibility/run', 'POST', { lang: lang() }); await loadAiVis(); } catch (e) { $('#av-status').textContent = e.message; }
};
$('#open-ai-visibility').onclick = async () => { avDialog.showModal(); renderAiVis(); await loadAiVis(); };
$('#close-ai-visibility').onclick = () => avDialog.close();
avDialog.addEventListener('close', () => clearTimeout(av.poll));

/* ---------- Content plan ---------- */
const cp = { data: { items: [], summary: {}, types: [], channels: [], statuses: [] }, loaded: false, view: localStorage.getItem('biz_cp_view') || 'board', month: new Date(), editId: null };
const cpDialog = $('#content-dialog');

async function loadContent() {
  const status = $('#cp-status');
  const retry = $('#cp-retry');
  retry.hidden = true;
  status.textContent = 'Loading…';
  try {
    cp.data = await api('content-plan');
    cp.loaded = true;
    status.textContent = '';
    renderContent();
  } catch (e) {
    status.textContent = e.message;
    retry.hidden = false;
  }
}
function setCpForm(item, publishDate = '', show = Boolean(item)) {
  const f = $('#cp-form');
  cp.editId = item?.id ?? null;
  f.elements.autoPrepare.checked = item?.autoPrepare === true;
  for (const name of ['title', 'type', 'channel', 'status', 'publishDate', 'keyword', 'url', 'owner', 'notes']) {
    if (f[name]) f[name].value = item?.[name] ?? (name === 'type' ? 'article' : name === 'channel' ? 'blog' : name === 'status' ? 'idea' : '');
  }
  $('#cp-submit').textContent = item ? t('saveCp') : t('addCp');
  f.hidden = !show;
  $('#cp-create').setAttribute('aria-expanded', String(show));
  if (publishDate) f.elements.publishDate.value = publishDate;
  if (show) f.elements.title.focus();
}
function cpCard(item) {
  const L1 = L[lang()];
  const idx = cp.data.statuses.indexOf(item.status);
  const nextStatus = cp.data.statuses[idx + 1];
  const card = el('div', { class: 'pr-card' + (item.overdue ? ' overdue' : ''), draggable: 'true' },
    el('div', { class: 'pr-card-top' }, el('span', { class: 'pr-chip ch-' + item.channel }, L1.channels[item.channel] || item.channel), el('span', { class: 'pr-sub' }, L1.types[item.type] || item.type)),
    el('strong', {}, item.title),
    el('div', { class: 'pr-sub' }, [fmtIso(item.publishDate), item.keyword ? '🔑 ' + item.keyword : '', item.owner ? '👤 ' + item.owner : ''].filter(Boolean).join(' · ')),
    el('div', { class: 'pr-card-actions' },
      item.taskId ? el('span', { class: 'pr-sub ok' }, t('hasTask')) : el('button', { type: 'button', onclick: async () => {
        try {
          await api(`content-plan/${item.id}/task`, 'POST', {});
          await Promise.all([loadContent(), window.bizRefreshTasks?.()]);
          toast(t('taskMade'));
        } catch (e) { toast(e.message); }
      } }, t('makeTask')),
      el('button', { type: 'button', class: item.brief ? 'pr-has-brief' : '', onclick: () => openBrief(item) }, item.brief ? t('briefHas') : t('briefBtn')),
      el('button', { type: 'button', title: 'Edit', onclick: () => setCpForm(item) }, t('edit')),
      nextStatus ? el('button', { type: 'button', title: L1.statuses[nextStatus], onclick: () => moveItem(item, nextStatus) }, t('next')) : null,
      el('button', { type: 'button', class: 'del-btn', onclick: async () => {
        if (!confirm(t('confirmDel', { x: item.title }))) return;
        try { await api('content-plan/' + item.id, 'DELETE'); if (cp.editId === item.id) setCpForm(null); await loadContent(); } catch (e) { toast(e.message); }
      } }, '🗑'),
    ),
  );
  card.ondragstart = e => e.dataTransfer.setData('text/plain', item.id);
  return card;
}
async function moveItem(item, status, publishDate) {
  try { await api('content-plan/' + item.id, 'PUT', { ...item, status, ...(publishDate !== undefined ? { publishDate } : {}) }); await loadContent(); } catch (e) { toast(e.message); }
}
function dropZone(node, onDrop) {
  node.ondragover = e => { e.preventDefault(); node.classList.add('drop'); };
  node.ondragleave = () => node.classList.remove('drop');
  node.ondrop = e => { e.preventDefault(); node.classList.remove('drop'); const item = cp.data.items.find(i => i.id === e.dataTransfer.getData('text/plain')); if (item) onDrop(item); };
}
function renderContent() {
  applyStatic(cpDialog);
  for (const b of cpDialog.querySelectorAll('[data-cp-view]')) {
    b.setAttribute('aria-pressed', String(b.dataset.cpView === cp.view));
  }
  $('#cp-create').disabled = !cp.loaded;
  if (!cp.loaded) return;
  const L1 = L[lang()];
  const s = cp.data.summary || {};
  $('#cp-kpis').replaceChildren(
    ...cp.data.statuses.map(st => tile(L1.statuses[st], num(s.counts?.[st]))),
    tile(t('next7'), num(s.next7), 'good'), tile(t('overdue'), num(s.overdue), s.overdue ? 'bad' : ''),
  );
  const f = $('#cp-form');
  fillSelect(f.type, cp.data.types.map(x => [x, L1.types[x] || x]));
  fillSelect(f.channel, cp.data.channels.map(x => [x, L1.channels[x] || x]));
  fillSelect(f.status, cp.data.statuses.map(x => [x, L1.statuses[x] || x]));
  $('#cp-submit').textContent = cp.editId ? t('saveCp') : t('addCp');
  const host = $('#cp-view');
  if (!cp.data.items.length && cp.view !== 'calendar') { host.replaceChildren(el('p', { class: 'muted' }, t('noCp'))); return; }
  if (cp.view === 'board') {
    host.replaceChildren(el('div', { class: 'pr-board' }, cp.data.statuses.map(st => {
      const col = el('div', { class: 'pr-col' }, el('h3', {}, L1.statuses[st], el('small', {}, ' ' + (s.counts?.[st] ?? 0))), ...cp.data.items.filter(i => i.status === st).map(cpCard));
      dropZone(col, item => item.status !== st && moveItem(item, st));
      return col;
    })));
  } else if (cp.view === 'calendar') {
    const m = cp.month;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysIn = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const todayIso = new Date().toISOString().slice(0, 10);
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(el('div', { class: 'pr-day empty' }));
    for (let d = 1; d <= daysIn; d++) {
      const iso = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const items = cp.data.items.filter(i => i.publishDate === iso);
      const createForDate = el('button', {
        type: 'button',
        class: 'pr-daynum',
        'aria-label': t('addCp') + ' · ' + new Date(m.getFullYear(), m.getMonth(), d).toLocaleDateString(lang(), { dateStyle: 'long' }),
        onclick: () => setCpForm(null, iso, true),
      }, d);
      const cell = el('div', { class: 'pr-day' + (iso === todayIso ? ' today' : '') }, createForDate,
        ...items.map(i => el('button', { type: 'button', class: 'pr-cal-item st-' + i.status + (i.overdue ? ' overdue' : ''), draggable: 'true', title: `${L1.statuses[i.status]} · ${L1.channels[i.channel]}`, onclick: () => setCpForm(i), ondragstart: e => e.dataTransfer.setData('text/plain', i.id) }, i.title)));
      dropZone(cell, item => item.publishDate !== iso && moveItem(item, item.status, iso));
      cells.push(cell);
    }
    const title = first.toLocaleDateString(lang() === 'en' ? 'en-GB' : lang(), { month: 'long', year: 'numeric' });
    const undated = cp.data.items.filter(i => !i.publishDate);
    host.replaceChildren(...[
      el('div', { class: 'pr-cal-head' },
        el('button', { type: 'button', onclick: () => { cp.month = new Date(m.getFullYear(), m.getMonth() - 1, 1); renderContent(); } }, t('prevM')),
        el('strong', {}, title),
        el('button', { type: 'button', onclick: () => { cp.month = new Date(m.getFullYear(), m.getMonth() + 1, 1); renderContent(); } }, t('nextM'))),
      el('div', { class: 'pr-cal' }, ...L1.days.map(d => el('div', { class: 'pr-dow' }, d)), ...cells),
      undated.length ? el('div', { class: 'pr-undated' }, el('h3', {}, t('noDate')), el('div', { class: 'pr-board-row' }, undated.map(cpCard))) : null,
    ].filter(Boolean));
  } else {
    host.replaceChildren(el('div', { class: 'pr-list' }, cp.data.items.map(cpCard)));
  }
}
$('#cp-form').onsubmit = async e => {
  e.preventDefault();
  const submit = $('#cp-submit');
  submit.disabled = true;
  const fd = Object.fromEntries(new FormData(e.target));
  fd.autoPrepare = e.target.elements.autoPrepare.checked;
  try {
    if (cp.editId) await api('content-plan/' + cp.editId, 'PUT', fd); else await api('content-plan', 'POST', fd);
    setCpForm(null); $('#cp-create').focus(); $('#cp-status').textContent = ''; await loadContent();
  } catch (err) { $('#cp-status').textContent = err.message; }
  finally { submit.disabled = false; }
};
$('#cp-create').onclick = () => { if ($('#cp-form').hidden) setCpForm(null, '', true); else $('#cp-form').elements.title.focus(); };
$('#cp-cancel').onclick = () => { setCpForm(null); $('#cp-create').focus(); };
$('#cp-retry').onclick = loadContent;
for (const b of cpDialog.querySelectorAll('[data-cp-view]')) b.onclick = () => { cp.view = b.dataset.cpView; localStorage.setItem('biz_cp_view', cp.view); renderContent(); };
$('#open-content-plan').onclick = async () => { cpDialog.showModal(); renderContent(); await loadContent(); };
$('#close-content').onclick = () => cpDialog.close();


/* ---------- Content briefs ---------- */
let briefItemId = null;
function briefSourceLabel(item) {
  if (!item.briefSource) return '';
  if (item.briefSource === 'template') return t('srcTemplate');
  if (item.briefSource === 'manual') return t('srcManual');
  return t('srcAi', { x: item.briefSource });
}
function renderBrief(item, notice = '') {
  const box = $('#cp-brief');
  briefItemId = item.id;
  box.hidden = false;
  $('#cp-brief-title').textContent = t('briefTitle', { x: item.title });
  $('#cp-brief-source').textContent = [briefSourceLabel(item), item.briefAt ? new Date(item.briefAt).toLocaleString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ');
  $('#cp-brief-text').value = item.brief || '';
  $('#cp-brief-gen').textContent = item.brief ? t('regenBrief') : t('genBrief');
  const map = { ai_not_configured: 'noticeNotConf', ai_limit: 'noticeLimit' };
  $('#cp-brief-notice').textContent = notice ? t(map[notice] ?? 'noticeFailed') : '';
  $('#cp-brief-notice').hidden = !notice;
}
async function generateBrief(id) {
  const btn = $('#cp-brief-gen');
  btn.disabled = true; btn.textContent = t('generating');
  try {
    const r = await api(`content-plan/${id}/brief`, 'POST', { lang: lang() });
    renderBrief(r.item, r.notice);
    await loadContent();
  } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}
async function openBrief(item) {
  renderBrief(item);
  $('#cp-brief').scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (!item.brief) await generateBrief(item.id);
}
$('#cp-brief-gen').onclick = () => briefItemId && generateBrief(briefItemId);
$('#cp-brief-save').onclick = async () => {
  if (!briefItemId) return;
  try { const r = await api(`content-plan/${briefItemId}/brief`, 'PUT', { brief: $('#cp-brief-text').value }); renderBrief(r.item); toast(t('briefSaved')); await loadContent(); }
  catch (e) { toast(e.message); }
};
$('#cp-brief-copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('#cp-brief-text').value); toast(t('copied')); }
  catch { $('#cp-brief-text').select(); document.execCommand('copy'); toast(t('copied')); }
};
$('#cp-brief-close').onclick = () => { $('#cp-brief').hidden = true; briefItemId = null; };



/* ---------- Competitors in Google results (SERP API) ---------- */
const sp = { data: null, poll: null };
const spDialog = $('#serp-dialog');
async function loadSerp() {
  try { sp.data = await api('serp'); renderSerp(); } catch (e) { $('#sp-status').textContent = e.message; }
  clearTimeout(sp.poll);
  if (sp.data?.job?.running && spDialog.open) sp.poll = setTimeout(loadSerp, 2500);
}
function posCell(cell) {
  if (!cell) return el('td', { class: 'muted' }, '—');
  const pos = cell.position ? el('span', { class: 'pr-pos' + (cell.position <= 10 ? ' ok' : '') }, cell.position) : el('span', { class: 'muted' }, '—');
  const ch = cell.change;
  const badge = ch === null || ch === 0 ? null : ch === 100 ? el('span', { class: 'pr-chg up' }, ' new') : ch === -100 ? el('span', { class: 'pr-chg down' }, ' ✕') : changeBadge(ch);
  return el('td', {}, pos, badge ? ' ' : null, badge);
}
function renderSerp() {
  applyStatic(spDialog);
  const d = sp.data; if (!d) return;
  const a = d.analysis, cfg = d.config, prov = d.providers[cfg.provider];
  const missing = [];
  if (!prov?.ready) missing.push(t('spMissingProvider', { p: prov?.label || cfg.provider, n: prov?.profile || '' }));
  if (!d.ownDomain) missing.push(t('spMissingSite'));
  $('#sp-missing').hidden = !missing.length; $('#sp-missing').textContent = missing.join(' ');
  const you = a.table.find(x => x.key === 'you') || {};
  $('#sp-kpis').replaceChildren(
    tile(t('spColVis'), a.checked ? you.visibility + '%' : '—', you.visibility >= 30 ? 'good' : ''), tile(t('spColSov'), a.checked ? you.shareOfVoice + '%' : '—'),
    tile(t('spColAvg'), you.avgPosition ?? '—'), tile(t('spColTop3'), num(you.top3), 'good'), tile(t('spColTop10'), num(you.top10), 'good'),
    tile(t('spOutranked').replace(/^⚠️\s*/, ''), num(a.outranked.length), a.outranked.length ? 'bad' : ''));
  const job = d.job || {};
  const run = $('#sp-run');
  run.textContent = t('spRun'); run.disabled = job.running || !prov?.ready || !d.ownDomain || !d.estimate.keywords;
  const parts = [];
  if (job.running) parts.push(t('spRunning', { d: job.done, t: job.total }));
  else if (job.finishedAt) parts.push(t('spDone', { d: job.done, t: job.total }));
  if (job.errors?.length) parts.push(t('spErrors', { n: job.errors.length }) + ' — ' + job.errors[0].error);
  if (!job.running && job.overtakes) parts.push(t('spOvertakes', { n: job.overtakes }));
  if (!job.running) parts.push(d.lastRunAt ? t('spLast', { d: avDate(d.lastRunAt) }) : t('spNever'));
  parts.push(d.estimate.keywords ? t('spEstimate', { r: num(d.estimate.requests), k: num(d.estimate.keywords) }) : t('spNoKw'));
  if (d.estimate.skipped) parts.push(t('spSkipped', { n: d.estimate.skipped }));
  $('#sp-progress').textContent = parts.join(' · ');
  $('#sp-auto').checked = Boolean(cfg.autoWeekly);
  const nameOf = key => (key === 'you' ? t('spYou') : a.players.find(p => p.key === key)?.name || key);
  // comparison
  const head = el('tr', {}, ['spColName', 'spColVis', 'spColSov', 'spColAvg', 'spColTop3', 'spColTop10', 'spColRanked'].map(k => el('th', { title: k === 'spColVis' ? t('spVisTip') : null }, t(k))));
  $('#sp-table').replaceChildren(el('thead', {}, head), el('tbody', {}, [...a.table].sort((x, y) => y.visibility - x.visibility).map(x => el('tr', { class: x.key === 'you' ? 'pr-you' : '' },
    el('td', {}, el('strong', {}, x.name || '—'), x.key === 'you' ? el('small', { class: 'pr-sub' }, ' · ' + t('spYou')) : el('small', { class: 'pr-sub' }, ' · ' + x.domain)),
    el('td', {}, el('div', { class: 'pr-bar' }, el('span', { style: `width:${Math.min(100, x.visibility)}%` })), ` ${x.visibility}%`),
    el('td', {}, x.shareOfVoice + '%'), el('td', {}, x.avgPosition ?? '—'), el('td', {}, num(x.top3)), el('td', {}, num(x.top10)), el('td', {}, `${num(x.ranked)} / ${num(a.checked)}`)))));
  // outranked
  $('#sp-out-count').textContent = a.outranked.length ? ` · ${a.outranked.length}` : '';
  $('#sp-outranked').replaceChildren(...(a.outranked.length ? a.outranked.slice(0, 20).map(r => {
    const own = r.cells[0].position;
    const aheadText = r.ahead.sort((x, y) => x.position - y.position).map(x => t('spAhead', { n: nameOf(x.key), p: x.position })).join(' · ');
    const ownText = own ? t('spYouPos', { p: own }) : t('spYouMissing', { d: cfg.depth });
    return el('div', { class: 'pr-issue pr-opp' }, el('span', {}, own ? '🥈' : '🕳'),
      el('span', {}, el('strong', {}, r.phrase), el('small', {}, `${ownText} · ${aheadText}`)), el('span'),
      el('button', { type: 'button', onclick: e => toContentPlan({ title: t('spPlan', { x: r.phrase }).slice(0, 200), keyword: r.phrase, url: r.ownUrl, type: r.ownUrl ? 'other' : 'article',
        notes: t('spPlanNotes', { o: own ?? '—', a: aheadText }) + '\n\nTOP-10:\n' + r.top.map(x => `${x.position}. ${x.url}`).join('\n') }, e.target) }, t('toPlan')));
  }) : [el('p', { class: 'muted' }, a.checked ? t('spNoOut') : t('spNoChecks'))]));
  // discovered
  $('#sp-disc-count').textContent = a.discovered.length ? ` · ${a.discovered.length}` : '';
  $('#sp-discovered').replaceChildren(...(a.discovered.length ? a.discovered.map(x => el('div', { class: 'pr-issue' }, el('span', {}, '🔎'),
    el('span', {}, el('strong', {}, x.domain), el('small', {}, t('spDiscLine', { n: x.count, p: x.avgPosition }) + ' · ' + x.keywords.join(', '))), el('span'),
    el('button', { type: 'button', onclick: async e => {
      try { await api('serp/competitor', 'POST', { domain: x.domain }); e.target.disabled = true; e.target.textContent = '✓'; toast(t('spAdded')); await loadSerp(); } catch (err) { toast(err.message); }
    } }, t('spAddComp')))) : [el('p', { class: 'muted' }, t('spNoDisc'))]));
  // by keyword
  const kwHead = el('tr', {}, el('th', {}, t('spColKw')), a.players.map(p => el('th', { title: p.domain }, p.key === 'you' ? t('spYou') : p.name)));
  $('#sp-kw-table').replaceChildren(el('thead', {}, kwHead), el('tbody', {}, a.rows.length ? a.rows.map(r => el('tr', {},
    el('td', {}, el('strong', {}, r.phrase), el('div', { class: 'pr-sub' }, fmtDate(r.date))), r.cells.map(posCell)))
    : el('tr', {}, el('td', { colspan: a.players.length + 1, class: 'muted' }, t('spNoChecks')))));
  // settings
  const f = $('#sp-form');
  fillSelect(f.provider, Object.entries(d.providers).map(([k, p]) => [k, p.label + (p.ready ? ' ✓' : '')]), cfg.provider);
  f.country.value = cfg.country; f.language.value = cfg.language; f.depth.value = String(cfg.depth); f.location.value = cfg.location || ''; f.device.value = cfg.device;
  f.extraDomains.value = (cfg.extraDomains || []).join(', ');
  $('#sp-tracked').textContent = t('spTracked', { d: [d.ownDomain ? d.ownDomain + ' (' + t('spYou') + ')' : '', ...d.competitors.map(c => c.domain)].filter(Boolean).join(', ') || '—' });
}
$('#open-serp').onclick = async () => { spDialog.showModal(); renderSerp(); await loadSerp(); };
$('#close-serp').onclick = () => { clearTimeout(sp.poll); spDialog.close(); };
$('#sp-run').onclick = async () => {
  try { await api('serp/run', 'POST', {}); await loadSerp(); } catch (e) { $('#sp-status').textContent = e.message; }
};
$('#sp-auto').onchange = async e => {
  try { await api('serp/config', 'PUT', { autoWeekly: e.target.checked }); } catch (err) { toast(err.message); }
};
$('#sp-save').onclick = async () => {
  const f = $('#sp-form');
  try {
    await api('serp/config', 'PUT', { provider: f.provider.value, country: f.country.value, language: f.language.value, depth: Number(f.depth.value), location: f.location.value, device: f.device.value, extraDomains: f.extraDomains.value });
    $('#sp-status').textContent = t('spSaved'); await loadSerp();
  } catch (e) { $('#sp-status').textContent = e.message; }
};

/* ---------- Scheduled SEO report to clients ---------- */
let rsData = null;
const rsDate = ms => new Date(ms).toLocaleString(lang() === 'en' ? 'en-GB' : lang(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
function nextReportAt(s, now = Date.now()) {
  for (let i = 0; i < 70; i++) {
    const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(s.hour, 0, 0, 0);
    const match = s.frequency === 'weekly' ? d.getDay() === s.weekday : d.getDate() === s.monthDay;
    const last = Math.max(s.lastSentAt || 0, s.lastAttemptAt || 0);
    const gap = s.frequency === 'weekly' ? 6 * 86400_000 : 20 * 86400_000;
    if (match && d.getTime() + 3600_000 > now && d.getTime() - last > gap) return Math.max(d.getTime(), now);
  }
  return null;
}
async function loadReportSchedule() {
  try { rsData = await api('report-schedule'); } catch (e) { $('#rs-status').textContent = e.message; return; }
  renderReportSchedule();
}
function renderReportSchedule() {
  const s = rsData; if (!s) return;
  const f = $('#rs-form');
  const L1 = L[lang()];
  fillSelect(f.frequency, [['weekly', t('rsWeekly')], ['monthly', t('rsMonthly')]], s.frequency);
  fillSelect(f.weekday, [1, 2, 3, 4, 5, 6, 0].map((d, i) => [String(d), L1.days[i]]), String(s.weekday));
  f.enabled.checked = s.enabled; f.monthDay.value = s.monthDay; f.hour.value = s.hour; f.lang.value = s.lang;
  f.emails.value = (s.emails || []).join('\n'); f.telegramChats.value = (s.telegramChats || []).join('\n');
  f.subject.value = s.subject || ''; f.message.value = s.message || '';
  const syncFreq = () => { for (const node of f.querySelectorAll('[data-rs]')) node.hidden = node.dataset.rs !== f.frequency.value; };
  f.frequency.onchange = syncFreq; syncFreq();
  const withEmail = (s.clients || []).filter(c => c.email);
  $('#rs-clients').replaceChildren(...(withEmail.length ? withEmail.map(c => el('label', { class: 'pr-chip pr-check-chip' },
    el('input', { type: 'checkbox', value: c.id, checked: s.clientIds.includes(c.id) }), ` ${c.company || c.name} `, el('small', { class: 'pr-sub' }, c.email))) : [el('small', { class: 'muted' }, t('rsNoClients'))]));
  const notes = [];
  if (!s.smtpReady) notes.push(t('rsSmtpMissing'));
  if ((s.telegramChats || []).length && !s.botReady) notes.push(t('rsBotMissing'));
  $('#rs-smtp').hidden = !notes.length; $('#rs-smtp').textContent = notes.join(' ');
  const next = s.enabled ? nextReportAt(s) : null;
  $('#rs-summary-state').textContent = ' · ' + (s.enabled ? t('rsOn', { d: next ? t('rsNext', { d: rsDate(next) }) : '' }) : t('rsOff'));
  $('#rs-preview').href = '/api/report/seo?lang=' + encodeURIComponent(s.lang);
  $('#rs-send').disabled = Boolean(s.running);
  const hist = s.history || [];
  $('#rs-history').replaceChildren(...(hist.length ? [el('h4', {}, t('rsHistory')), ...hist.slice(0, 8).map(h => {
    const ok = h.results.filter(r => r.ok).length;
    return el('div', { class: 'pr-issue ' + (ok === h.results.length ? '' : 'warn') }, el('span', {}, ok === h.results.length ? '✅' : ok ? '⚠️' : '❌'),
      el('span', {}, el('strong', {}, `${rsDate(h.at)} · ${h.trigger === 'manual' ? t('rsManual') : t('rsAuto')} · ${t('rsSent', { ok, n: h.results.length })}`),
        el('small', {}, h.results.map(r => `${r.channel === 'telegram' ? '✈️' : '✉️'} ${r.to}${r.ok ? ' ✓' : ' — ' + (r.error || '✗')}`).join(' · '))), el('span'));
  })] : []));
}
function reportSchedulePayload() {
  const f = $('#rs-form');
  return { enabled: f.enabled.checked, frequency: f.frequency.value, weekday: Number(f.weekday.value), monthDay: Number(f.monthDay.value), hour: Number(f.hour.value), lang: f.lang.value,
    clientIds: [...$('#rs-clients').querySelectorAll('input:checked')].map(x => x.value), emails: f.emails.value, telegramChats: f.telegramChats.value,
    subject: f.subject.value, message: f.message.value };
}
$('#rs-save').onclick = async () => {
  try { await api('report-schedule', 'PUT', reportSchedulePayload()); $('#rs-status').textContent = t('rsSaved'); await loadReportSchedule(); }
  catch (e) { $('#rs-status').textContent = /recipient/.test(e.message) ? t('rsNeedRecipients') : e.message; }
};
$('#rs-send').onclick = async () => {
  if (!confirm(t('rsConfirm'))) return;
  const btn = $('#rs-send');
  try {
    await api('report-schedule', 'PUT', { ...reportSchedulePayload(), enabled: $('#rs-form').enabled.checked });
    btn.disabled = true; $('#rs-status').textContent = t('rsSending');
    const r = await api('report-schedule/send', 'POST', {});
    $('#rs-status').textContent = t('rsSent', { ok: r.results.filter(x => x.ok).length, n: r.results.length });
  } catch (e) { $('#rs-status').textContent = /recipient/.test(e.message) ? t('rsNeedRecipients') : e.message; }
  finally { btn.disabled = false; await loadReportSchedule(); }
};

/* ---------- Telegram alerts ---------- */
async function loadAlerts() {
  const f = $('#al-form');
  let a;
  try { a = await api('alerts'); } catch (e) { $('#al-status').textContent = e.message; return; }
  const L1 = L[lang()];
  // weeklyDay uses JS getDay(): 0 = Sunday; L.days starts on Monday
  fillSelect(f.weeklyDay, [1, 2, 3, 4, 5, 6, 0].map((d, i) => [String(d), L1.days[i]]), String(a.weeklyDay));
  f.enabled.checked = a.enabled; f.chatId.value = a.chatId || ''; f.lang.value = a.lang;
  f.dropThreshold.value = a.dropThreshold; f.notifyDrops.checked = a.notifyDrops; f.notifyDecay.checked = a.notifyDecay !== false; f.decayThreshold.value = a.decayThreshold ?? 30; f.notifyOvertake.checked = a.notifyOvertake !== false; f.weekly.checked = a.weekly; f.weeklyHour.value = a.weeklyHour;
  $('#al-bot').hidden = a.botReady; $('#al-bot').textContent = t('alBotMissing');
  $('#al-summary-state').textContent = ' · ' + (a.enabled ? t('alStatusOn') : t('alStatusOff'));
}
function alertPayload() {
  const f = $('#al-form');
  return { enabled: f.enabled.checked, chatId: f.chatId.value.trim(), lang: f.lang.value, dropThreshold: Number(f.dropThreshold.value), notifyDrops: f.notifyDrops.checked, notifyDecay: f.notifyDecay.checked, decayThreshold: Number(f.decayThreshold.value), notifyOvertake: f.notifyOvertake.checked, weekly: f.weekly.checked, weeklyDay: Number(f.weeklyDay.value), weeklyHour: Number(f.weeklyHour.value) };
}
function alertError(e) {
  const m = String(e?.message || e);
  return m.startsWith('This is the channel') ? t('alPublic') : m.startsWith('Chat ID') ? t('alBadChat') : m;
}
function sendResult(r) {
  return r.state === 'published' ? t('alSent') : r.state === 'rejected' ? t('alRejected', { c: r.code }) : t('alUnknown');
}
$('#al-save').onclick = async () => {
  try { await api('alerts', 'PUT', alertPayload()); $('#al-status').textContent = t('alSaved'); await loadAlerts(); }
  catch (e) { $('#al-status').textContent = alertError(e); }
};
for (const [id, path] of [['#al-test', 'alerts/test'], ['#al-digest', 'alerts/digest']]) {
  $(id).onclick = async () => {
    try { await api('alerts', 'PUT', alertPayload()); const r = await api(path, 'POST', {}); await loadAlerts(); $('#al-status').textContent = sendResult(r); }
    catch (e) { $('#al-status').textContent = alertError(e); }
  };
}

/* ---------- Promotion hub ---------- */
const hub = $('#promo-dialog');
async function loadHub() {
  applyStatic(hub);
  let k = { summary: {}, keywords: [] }, c = { summary: {}, items: [], statuses: [] };
  try { [k, c] = await Promise.all([api('keywords'), api('content-plan')]); } catch (e) { $('#promo-status').textContent = e.message; }
  const L1 = L[lang()];
  const ks = k.summary || {}, cs = c.summary || {};
  $('#promo-kpis').replaceChildren(
    tile(t('avgPos'), ks.avgPosition ?? '—'), tile(t('top10'), `${num(ks.top10)} / ${num(ks.total)}`, 'good'),
    tile(t('estClicks'), num(ks.estClicks)), tile(t('improved') + ' / ' + t('declined'), `${num(ks.improved)} / ${num(ks.declined)}`, ks.declined > ks.improved ? 'bad' : 'good'),
    tile(t('next7'), num(cs.next7)), tile(t('overdue'), num(cs.overdue), cs.overdue ? 'bad' : ''),
  );
  const issues = [];
  const stale = k.keywords.filter(x => !x.lastChecked || Date.now() - x.lastChecked > 7 * 86400_000);
  if (stale.length) issues.push(['⏳', `${t('staleKw')}: ${stale.length}`, stale.slice(0, 4).map(x => x.phrase).join(', '), '#open-keywords']);
  for (const x of k.keywords.filter(x => x.change < 0).sort((a, b) => a.change - b.change).slice(0, 5)) issues.push(['📉', `${t('droppedKw')}: ${x.phrase}`, `${x.position + x.change} → ${x.position}`, '#open-keywords']);
  for (const x of c.items.filter(x => x.overdue).slice(0, 5)) issues.push(['⚠️', `${t('overdueCp')}: ${x.title}`, fmtIso(x.publishDate), '#open-content-plan']);
  $('#promo-attention').replaceChildren(...(issues.length ? issues.map(([ico, title, sub, target]) => el('button', { type: 'button', class: 'pr-issue', onclick: () => $(target)?.click() }, el('span', {}, ico), el('span', {}, el('strong', {}, title), el('small', {}, sub)))) : [el('p', { class: 'muted' }, t('allGood'))]));
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = c.items.filter(x => x.publishDate && x.publishDate >= todayIso && x.status !== 'published').slice(0, 6);
  $('#promo-upcoming').replaceChildren(...(upcoming.length ? upcoming.map(x => el('button', { type: 'button', class: 'pr-issue', onclick: () => $('#open-content-plan').click() }, el('span', {}, '📅'), el('span', {}, el('strong', {}, x.title), el('small', {}, `${fmtIso(x.publishDate)} · ${L1.channels[x.channel]} · ${L1.statuses[x.status]}`)))) : [el('p', { class: 'muted' }, t('noUpcoming'))]));
  $('#promo-opps').replaceChildren(...oppRows((k.opportunities || []).slice(0, 5), loadHub));
  const tools = [['', 'report', () => window.open(reportUrl(), '_blank', 'noopener')], ['🔑', 'toKw', () => $('#open-keywords').click()], ['🤖', 'avTitleShort', () => $('#open-ai-visibility').click()], ['🏁', 'spShort', () => $('#open-serp').click()], ['📅', 'toCp', () => $('#open-content-plan').click()], ['📊', 'toGsc', () => $('#open-seo').click()], ['🔎', 'toAudit', () => $('#open-seo-audit').click()], ['🔗', 'toOutreach', () => $('#open-outreach').click()], ['📣', 'toCampaigns', () => $('#open-campaigns').click()], ['⚔️', 'toCompetitors', () => $('#open-competitors').click()], ['📱', 'toSocial', () => window.bizGoHome?.('social')], ['📝', 'toSeoTasks', () => window.bizGoHome?.('seo')]];
  $('#promo-tools').replaceChildren(...tools.map(([ico, key, run]) => el('button', { type: 'button', class: 'pr-tool', onclick: run }, el('span', {}, ico), t(key))));
  $('#promo-status').textContent = '';
}
$('#open-promo').onclick = async () => { hub.showModal(); await Promise.all([loadHub(), loadAlerts(), loadReportSchedule()]); };
$('#close-promo').onclick = () => hub.close();

window.addEventListener('biz:lang', () => {
  if (kwDialog.open) renderKeywords();
  if (cpDialog.open) { renderContent(); const it = cp.data.items.find(i => i.id === briefItemId); if (it && !$('#cp-brief').hidden) renderBrief(it); }
  if (hub.open) { loadHub(); loadAlerts(); renderReportSchedule(); }
  if (avDialog.open) renderAiVis();
  if (chDialog.open) renderChart();
  if (spDialog.open) renderSerp();
  applyStatic(kwDialog); applyStatic(cpDialog); applyStatic(hub); applyStatic(avDialog);
});
applyStatic(kwDialog); applyStatic(cpDialog); applyStatic(hub); applyStatic(avDialog);
