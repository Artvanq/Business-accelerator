// Language for pages your clients see (lead forms, booking, proposals, surveys, client portal, invoices).
// Taken from the business profile: "Content language" first, then country; English otherwise.

const LANG_HINTS = [
  ['uk', /^(uk|ua|укр|україн|украин|ukrain)/i],
  ['ru', /^(ru|рус|russ)/i],
  ['de', /^(de|deu|ger|нем|нім|deutsch)/i],
  ['en', /^(en|eng|англ)/i],
];
const COUNTRY_HINTS = [
  ['uk', /(ukrain|україн|украин|^ua$)/i],
  ['de', /(german|deutschland|austria|österreich|switzerland|schweiz|германи|німеччин|австри|швейцари|^(de|at|ch)$)/i],
  ['ru', /(russia|росси|kazakh|казах|belarus|беларус|білорус|^(ru|kz|by)$)/i],
];
export function publicLang(business = {}) {
  const language = String(business.language || '').trim();
  for (const [code, re] of LANG_HINTS) if (re.test(language)) return code;
  const country = String(business.country || '').trim();
  for (const [code, re] of COUNTRY_HINTS) if (re.test(country)) return code;
  return 'en';
}
export const localeOf = lang => ({ ru: 'ru-RU', uk: 'uk-UA', de: 'de-DE' })[lang] || 'en-GB';
export function fmtDate(value, lang) {
  const d = typeof value === 'number' ? new Date(value) : new Date(String(value).length === 10 ? value + 'T12:00:00Z' : value);
  if (Number.isNaN(d.getTime())) return String(value ?? '');
  return d.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
/** Currency in the client's local format, e.g. "1 200,00 ₴" (uk) or "1.200,00 €" (de). */
export function money(lang) {
  return (amount, currency = 'USD') => {
    try { return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency }).format(Number(amount) || 0); }
    catch { return `${(Number(amount) || 0).toFixed(2)} ${currency}`; }
  };
}
export const fill = (text, vars = {}) => String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

const T = {
  en: {
    form: { name: 'Your name *', company: 'Company (optional)', email: 'Email *', phone: 'Phone (optional)', budget: 'Estimated budget ({c})', budgetPh: 'e.g. 2500', details: 'Project details / goals *', submit: 'Submit inquiry', failed: 'Submission failed' },
    book: { title: 'Book: {x}', minutes: '{n} min', date: 'Date *', time: 'Time (UTC) *', name: 'Your name *', email: 'Your email *', agenda: 'Agenda / notes (optional)', submit: 'Confirm booking', failed: 'Booking failed', confirmed: 'Booking confirmed for {d} at {t}!', ics: '📅 Download calendar invite (.ics)' },
    prop: { preparedFor: 'Prepared for', validUntil: 'Valid until', total: 'Total investment', summary: 'Executive summary', scope: 'Scope & deliverables', accepted: '✅ Proposal accepted', acceptedBy: 'Electronically accepted by {n} on {d}.', acceptTitle: 'Accept & e-sign proposal', acceptText: 'By typing your full name below and clicking Accept, you approve the scope and total investment of {a}.', namePh: 'Type your full name', acceptBtn: '✓ Accept & sign proposal', failed: 'Could not accept proposal', thanks: 'Thank you, {n}! Your acceptance has been recorded.' },
    survey: { question: 'How likely are you to recommend us to a friend or colleague?', pulse: 'Feedback', low: '0 · Not likely', high: '10 · Extremely likely', who: 'Your name / company (optional)', whoPh: 'Jane Doe', comment: 'What did you love or what can we improve?', submit: 'Submit feedback', thanks: 'Thank you for your feedback! It helps us serve you even better.', pick: 'Please select a score from 0 to 10.', failed: 'Submission failed' },
    portal: { title: '{c} — {b} client portal', industry: 'Client portal', welcome: 'Welcome, {n}', portal: 'Client portal', updated: 'Updated {d}', noDeals: 'No active projects or proposals yet.', due: 'Due {d}', issued: 'Issued {d}', view: 'View / PDF', noInv: 'No invoices issued yet.', deals: 'Projects & proposals ({n})', invoices: 'Invoices & billing ({n})', projects: 'Active projects ({n})', milestones: '{a}/{b} milestones completed', dueShort: 'due {d}', tickets: 'Support requests ({n})', priority: 'Priority: {p}', footer: 'Powered by {b} · read-only live status portal' },
    inv: { title: 'Invoice {n} — {c}', heading: 'INVOICE', issued: 'Issued: {d}', due: 'Due: {d}', from: 'From', to: 'Bill to', desc: 'Description', qty: 'Qty', unit: 'Unit price', amount: 'Amount', subtotal: 'Subtotal', tax: 'Tax ({r}%)', total: 'Total', notes: 'Notes:', print: 'Print / Save PDF' },
    notFound: { portal: 'Client portal link not found or expired.', form: 'Lead form not found.', book: 'Booking page not found.', prop: 'Proposal not found.', survey: 'Survey not found.' },
    stage: { lead: 'New lead', qualified: 'Qualified', proposal: 'Proposal', negotiation: 'Negotiation', won: 'Won', lost: 'Lost' },
    invStatus: { draft: 'Draft', sent: 'Sent', paid: 'Paid', overdue: 'Overdue', cancelled: 'Cancelled' },
    projStatus: { planning: 'Planning', active: 'Active', on_hold: 'On hold', completed: 'Completed' },
    priority: { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' },
    ticket: { open: 'Open', in_progress: 'In progress', waiting: 'Waiting on you', resolved: 'Resolved' },
    errors: {},
  },
  ru: {
    form: { name: 'Ваше имя *', company: 'Компания (необязательно)', email: 'E-mail *', phone: 'Телефон (необязательно)', budget: 'Примерный бюджет ({c})', budgetPh: 'например, 2500', details: 'Задача / цели проекта *', submit: 'Отправить заявку', failed: 'Не удалось отправить заявку' },
    book: { title: 'Запись: {x}', minutes: '{n} мин', date: 'Дата *', time: 'Время (UTC) *', name: 'Ваше имя *', email: 'Ваш e-mail *', agenda: 'Повестка / комментарий (необязательно)', submit: 'Подтвердить запись', failed: 'Не удалось записаться', confirmed: 'Запись подтверждена: {d}, {t}!', ics: '📅 Скачать приглашение в календарь (.ics)' },
    prop: { preparedFor: 'Подготовлено для', validUntil: 'Действует до', total: 'Общая стоимость', summary: 'Краткое резюме', scope: 'Состав работ и результаты', accepted: '✅ Предложение принято', acceptedBy: 'Принято в электронном виде: {n}, {d}.', acceptTitle: 'Принять и подписать предложение', acceptText: 'Введя полное имя и нажав «Принять», вы соглашаетесь с составом работ и общей стоимостью {a}.', namePh: 'Ваше полное имя', acceptBtn: '✓ Принять и подписать', failed: 'Не удалось принять предложение', thanks: 'Спасибо, {n}! Ваше согласие записано.' },
    survey: { question: 'Насколько вероятно, что вы порекомендуете нас другу или коллеге?', pulse: 'Обратная связь', low: '0 · Маловероятно', high: '10 · Обязательно порекомендую', who: 'Ваше имя / компания (необязательно)', whoPh: 'Иван Петров', comment: 'Что понравилось и что нам улучшить?', submit: 'Отправить отзыв', thanks: 'Спасибо за отзыв! Он помогает нам работать лучше.', pick: 'Выберите оценку от 0 до 10.', failed: 'Не удалось отправить отзыв' },
    portal: { title: '{c} — портал клиента {b}', industry: 'Портал клиента', welcome: 'Здравствуйте, {n}', portal: 'Портал клиента', updated: 'Обновлено {d}', noDeals: 'Активных проектов и предложений пока нет.', due: 'Оплатить до {d}', issued: 'Выставлен {d}', view: 'Открыть / PDF', noInv: 'Счетов пока нет.', deals: 'Проекты и предложения ({n})', invoices: 'Счета и оплата ({n})', projects: 'Проекты в работе ({n})', milestones: 'Выполнено этапов: {a} из {b}', dueShort: 'срок {d}', tickets: 'Обращения ({n})', priority: 'Приоритет: {p}', footer: 'Портал {b} · только просмотр, данные обновляются автоматически' },
    inv: { title: 'Счёт {n} — {c}', heading: 'СЧЁТ', issued: 'Выставлен: {d}', due: 'Оплатить до: {d}', from: 'Исполнитель', to: 'Плательщик', desc: 'Описание', qty: 'Кол-во', unit: 'Цена', amount: 'Сумма', subtotal: 'Подытог', tax: 'Налог ({r}%)', total: 'Итого', notes: 'Примечание:', print: 'Печать / сохранить в PDF' },
    notFound: { portal: 'Ссылка на портал не найдена или устарела.', form: 'Форма не найдена.', book: 'Страница записи не найдена.', prop: 'Предложение не найдено.', survey: 'Опрос не найден.' },
    stage: { lead: 'Новая заявка', qualified: 'Уточняем задачу', proposal: 'Предложение', negotiation: 'Обсуждение', won: 'В работе', lost: 'Закрыто' },
    invStatus: { draft: 'Черновик', sent: 'Ожидает оплаты', paid: 'Оплачен', overdue: 'Просрочен', cancelled: 'Отменён' },
    projStatus: { planning: 'Планирование', active: 'В работе', on_hold: 'Приостановлен', completed: 'Завершён' },
    priority: { low: 'низкий', normal: 'обычный', high: 'высокий', urgent: 'срочный' },
    ticket: { open: 'Открыто', in_progress: 'В работе', waiting: 'Ждём вашего ответа', resolved: 'Решено' },
    errors: {
      'Enter your name': 'Укажите имя', 'Enter a valid email': 'Укажите корректный e-mail', 'Select a valid date (YYYY-MM-DD)': 'Выберите корректную дату',
      'Select an available time slot': 'Выберите свободное время', 'Select a future time slot': 'Выберите время в будущем',
      'This time slot is already booked. Please choose another time.': 'Это время уже занято. Выберите другое.', 'Enter your full name to accept': 'Введите полное имя, чтобы принять предложение',
      'Score must be an integer between 0 and 10': 'Оценка — целое число от 0 до 10', 'Lead form not found': 'Форма не найдена', 'Booking page not found': 'Страница записи не найдена',
      'Proposal not found': 'Предложение не найдено', 'Survey not found': 'Опрос не найден',
    },
  },
  uk: {
    form: { name: 'Ваше ім’я *', company: 'Компанія (необов’язково)', email: 'E-mail *', phone: 'Телефон (необов’язково)', budget: 'Орієнтовний бюджет ({c})', budgetPh: 'наприклад, 2500', details: 'Завдання / цілі проєкту *', submit: 'Надіслати заявку', failed: 'Не вдалося надіслати заявку' },
    book: { title: 'Запис: {x}', minutes: '{n} хв', date: 'Дата *', time: 'Час (UTC) *', name: 'Ваше ім’я *', email: 'Ваш e-mail *', agenda: 'Порядок денний / коментар (необов’язково)', submit: 'Підтвердити запис', failed: 'Не вдалося записатися', confirmed: 'Запис підтверджено: {d}, {t}!', ics: '📅 Завантажити запрошення в календар (.ics)' },
    prop: { preparedFor: 'Підготовлено для', validUntil: 'Дійсна до', total: 'Загальна вартість', summary: 'Короткий підсумок', scope: 'Склад робіт і результати', accepted: '✅ Пропозицію прийнято', acceptedBy: 'Прийнято в електронному вигляді: {n}, {d}.', acceptTitle: 'Прийняти та підписати пропозицію', acceptText: 'Ввівши повне ім’я та натиснувши «Прийняти», ви погоджуєтеся зі складом робіт і загальною вартістю {a}.', namePh: 'Ваше повне ім’я', acceptBtn: '✓ Прийняти та підписати', failed: 'Не вдалося прийняти пропозицію', thanks: 'Дякуємо, {n}! Вашу згоду записано.' },
    survey: { question: 'Наскільки ймовірно, що ви порекомендуєте нас другові чи колезі?', pulse: 'Зворотний зв’язок', low: '0 · Малоймовірно', high: '10 · Обов’язково порекомендую', who: 'Ваше ім’я / компанія (необов’язково)', whoPh: 'Олена Коваль', comment: 'Що сподобалося і що нам покращити?', submit: 'Надіслати відгук', thanks: 'Дякуємо за відгук! Він допомагає нам працювати краще.', pick: 'Оберіть оцінку від 0 до 10.', failed: 'Не вдалося надіслати відгук' },
    portal: { title: '{c} — портал клієнта {b}', industry: 'Портал клієнта', welcome: 'Вітаємо, {n}', portal: 'Портал клієнта', updated: 'Оновлено {d}', noDeals: 'Активних проєктів і пропозицій поки немає.', due: 'Сплатити до {d}', issued: 'Виставлено {d}', view: 'Відкрити / PDF', noInv: 'Рахунків поки немає.', deals: 'Проєкти та пропозиції ({n})', invoices: 'Рахунки та оплата ({n})', projects: 'Проєкти в роботі ({n})', milestones: 'Виконано етапів: {a} з {b}', dueShort: 'термін {d}', tickets: 'Звернення ({n})', priority: 'Пріоритет: {p}', footer: 'Портал {b} · лише перегляд, дані оновлюються автоматично' },
    inv: { title: 'Рахунок {n} — {c}', heading: 'РАХУНОК', issued: 'Виставлено: {d}', due: 'Сплатити до: {d}', from: 'Виконавець', to: 'Платник', desc: 'Опис', qty: 'К-сть', unit: 'Ціна', amount: 'Сума', subtotal: 'Проміжний підсумок', tax: 'Податок ({r}%)', total: 'Разом', notes: 'Примітка:', print: 'Друк / зберегти в PDF' },
    notFound: { portal: 'Посилання на портал не знайдено або воно застаріло.', form: 'Форму не знайдено.', book: 'Сторінку запису не знайдено.', prop: 'Пропозицію не знайдено.', survey: 'Опитування не знайдено.' },
    stage: { lead: 'Нова заявка', qualified: 'Уточнюємо завдання', proposal: 'Пропозиція', negotiation: 'Обговорення', won: 'У роботі', lost: 'Закрито' },
    invStatus: { draft: 'Чернетка', sent: 'Очікує оплати', paid: 'Сплачено', overdue: 'Прострочено', cancelled: 'Скасовано' },
    projStatus: { planning: 'Планування', active: 'У роботі', on_hold: 'Призупинено', completed: 'Завершено' },
    priority: { low: 'низький', normal: 'звичайний', high: 'високий', urgent: 'терміновий' },
    ticket: { open: 'Відкрито', in_progress: 'У роботі', waiting: 'Чекаємо на вашу відповідь', resolved: 'Вирішено' },
    errors: {
      'Enter your name': 'Вкажіть ім’я', 'Enter a valid email': 'Вкажіть коректний e-mail', 'Select a valid date (YYYY-MM-DD)': 'Оберіть коректну дату',
      'Select an available time slot': 'Оберіть вільний час', 'Select a future time slot': 'Оберіть час у майбутньому',
      'This time slot is already booked. Please choose another time.': 'Цей час уже зайнято. Оберіть інший.', 'Enter your full name to accept': 'Введіть повне ім’я, щоб прийняти пропозицію',
      'Score must be an integer between 0 and 10': 'Оцінка — ціле число від 0 до 10', 'Lead form not found': 'Форму не знайдено', 'Booking page not found': 'Сторінку запису не знайдено',
      'Proposal not found': 'Пропозицію не знайдено', 'Survey not found': 'Опитування не знайдено',
    },
  },
  de: {
    form: { name: 'Ihr Name *', company: 'Firma (optional)', email: 'E-Mail *', phone: 'Telefon (optional)', budget: 'Geschätztes Budget ({c})', budgetPh: 'z. B. 2500', details: 'Projektdetails / Ziele *', submit: 'Anfrage senden', failed: 'Senden fehlgeschlagen' },
    book: { title: 'Termin: {x}', minutes: '{n} Min.', date: 'Datum *', time: 'Uhrzeit (UTC) *', name: 'Ihr Name *', email: 'Ihre E-Mail *', agenda: 'Agenda / Notizen (optional)', submit: 'Termin bestätigen', failed: 'Buchung fehlgeschlagen', confirmed: 'Termin bestätigt: {d}, {t}!', ics: '📅 Kalendereinladung herunterladen (.ics)' },
    prop: { preparedFor: 'Erstellt für', validUntil: 'Gültig bis', total: 'Gesamtinvestition', summary: 'Zusammenfassung', scope: 'Leistungsumfang & Ergebnisse', accepted: '✅ Angebot angenommen', acceptedBy: 'Elektronisch angenommen von {n} am {d}.', acceptTitle: 'Angebot annehmen & unterschreiben', acceptText: 'Mit Eingabe Ihres vollständigen Namens und Klick auf „Annehmen“ bestätigen Sie den Leistungsumfang und die Gesamtinvestition von {a}.', namePh: 'Vollständiger Name', acceptBtn: '✓ Angebot annehmen & unterschreiben', failed: 'Angebot konnte nicht angenommen werden', thanks: 'Vielen Dank, {n}! Ihre Annahme wurde erfasst.' },
    survey: { question: 'Wie wahrscheinlich ist es, dass Sie uns einem Freund oder Kollegen empfehlen?', pulse: 'Feedback', low: '0 · Unwahrscheinlich', high: '10 · Äußerst wahrscheinlich', who: 'Ihr Name / Ihre Firma (optional)', whoPh: 'Erika Mustermann', comment: 'Was hat Ihnen gefallen, was können wir verbessern?', submit: 'Feedback senden', thanks: 'Vielen Dank für Ihr Feedback! Es hilft uns, noch besser zu werden.', pick: 'Bitte wählen Sie einen Wert von 0 bis 10.', failed: 'Senden fehlgeschlagen' },
    portal: { title: '{c} — Kundenportal {b}', industry: 'Kundenportal', welcome: 'Willkommen, {n}', portal: 'Kundenportal', updated: 'Aktualisiert am {d}', noDeals: 'Noch keine aktiven Projekte oder Angebote.', due: 'Fällig am {d}', issued: 'Ausgestellt am {d}', view: 'Ansehen / PDF', noInv: 'Noch keine Rechnungen.', deals: 'Projekte & Angebote ({n})', invoices: 'Rechnungen & Zahlungen ({n})', projects: 'Laufende Projekte ({n})', milestones: '{a}/{b} Meilensteine erledigt', dueShort: 'fällig {d}', tickets: 'Supportanfragen ({n})', priority: 'Priorität: {p}', footer: 'Bereitgestellt von {b} · Live-Status, nur Lesezugriff' },
    inv: { title: 'Rechnung {n} — {c}', heading: 'RECHNUNG', issued: 'Rechnungsdatum: {d}', due: 'Fällig am: {d}', from: 'Von', to: 'Rechnung an', desc: 'Beschreibung', qty: 'Menge', unit: 'Einzelpreis', amount: 'Betrag', subtotal: 'Zwischensumme', tax: 'MwSt. ({r} %)', total: 'Gesamt', notes: 'Hinweise:', print: 'Drucken / als PDF speichern' },
    notFound: { portal: 'Portal-Link nicht gefunden oder abgelaufen.', form: 'Formular nicht gefunden.', book: 'Buchungsseite nicht gefunden.', prop: 'Angebot nicht gefunden.', survey: 'Umfrage nicht gefunden.' },
    stage: { lead: 'Neue Anfrage', qualified: 'In Abstimmung', proposal: 'Angebot', negotiation: 'Verhandlung', won: 'In Umsetzung', lost: 'Geschlossen' },
    invStatus: { draft: 'Entwurf', sent: 'Offen', paid: 'Bezahlt', overdue: 'Überfällig', cancelled: 'Storniert' },
    projStatus: { planning: 'Planung', active: 'In Arbeit', on_hold: 'Pausiert', completed: 'Abgeschlossen' },
    priority: { low: 'niedrig', normal: 'normal', high: 'hoch', urgent: 'dringend' },
    ticket: { open: 'Offen', in_progress: 'In Bearbeitung', waiting: 'Wartet auf Ihre Antwort', resolved: 'Gelöst' },
    errors: {
      'Enter your name': 'Bitte Namen angeben', 'Enter a valid email': 'Bitte gültige E-Mail angeben', 'Select a valid date (YYYY-MM-DD)': 'Bitte gültiges Datum wählen',
      'Select an available time slot': 'Bitte freie Uhrzeit wählen', 'Select a future time slot': 'Bitte eine Uhrzeit in der Zukunft wählen',
      'This time slot is already booked. Please choose another time.': 'Dieser Termin ist bereits vergeben. Bitte wählen Sie eine andere Zeit.', 'Enter your full name to accept': 'Bitte vollständigen Namen eingeben, um anzunehmen',
      'Score must be an integer between 0 and 10': 'Bewertung muss eine ganze Zahl von 0 bis 10 sein', 'Lead form not found': 'Formular nicht gefunden', 'Booking page not found': 'Buchungsseite nicht gefunden',
      'Proposal not found': 'Angebot nicht gefunden', 'Survey not found': 'Umfrage nicht gefunden',
    },
  },
};
export function publicText(business = {}) {
  const lang = publicLang(business);
  return { lang, t: { ...T[lang], defaultQuestion: T.en.survey.question } };
}
/** Inline script helper: translate an English server error on the page. */
export const errorMapScript = t => `const ERR = ${JSON.stringify(t.errors).replace(/</g, '\\u003c')}; const tErr = m => ERR[m] || m;`;
