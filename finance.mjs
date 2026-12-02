import { randomUUID } from 'node:crypto';
import { errorMapScript, fill, fmtDate, money, publicText } from './public-i18n.mjs';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const invoiceStatuses = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

export const transactionCategories = {
  income: ['Client payment', 'Retainer', 'Consulting', 'Product sales', 'Other income'],
  expense: ['Software / SaaS', 'Marketing / Ads', 'Payroll / Contractors', 'Office / Ops', 'Taxes & Fees', 'Other expense'],
};

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function moneyFmt(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    return `${Number(amount || 0).toFixed(2)} ${currency}`;
  }
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function financeStore(folder) {
  const file = new URL('finance.json', folder);
  const temporary = new URL('finance.json.tmp', folder);
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(state.invoices)) state.invoices = [];
    if (!Array.isArray(state.transactions)) state.transactions = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { invoices: [], transactions: [], seq: 0 };
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    state = next;
  }

  function normalizeItems(rawItems) {
    if (!Array.isArray(rawItems) || !rawItems.length) {
      throw new Error('Add at least one line item');
    }
    if (rawItems.length > 50) throw new Error('Too many line items (max 50)');
    return rawItems.map(item => {
      const description = typeof item?.description === 'string' ? item.description.trim() : '';
      const qty = Number(item?.qty ?? 1);
      const unitPrice = Number(item?.unitPrice ?? 0);
      if (!description || description.length > 200) throw new Error('Each line item needs a description (up to 200 chars)');
      if (!Number.isFinite(qty) || qty <= 0 || qty > 1e6) throw new Error('Invalid item quantity');
      if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1e12) throw new Error('Invalid item unit price');
      const amount = Math.round(qty * unitPrice * 100) / 100;
      return { description, qty, unitPrice, amount };
    });
  }

  function computeInvoiceTotals(items, taxRate) {
    const subtotal = Math.round(items.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
    const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
    const total = Math.round((subtotal + taxAmount) * 100) / 100;
    return { subtotal, taxAmount, total };
  }

  function effectiveStatus(inv, now = Date.now()) {
    if (inv.status === 'sent' && inv.dueDate && Date.parse(inv.dueDate + 'T23:59:59Z') < now) {
      return 'overdue';
    }
    return inv.status;
  }

  return {
    listInvoices() {
      const now = Date.now();
      return state.invoices.map(inv => ({ ...inv, effectiveStatus: effectiveStatus(inv, now) }));
    },
    findInvoice: id => state.invoices.find(inv => inv.id === id),
    upsertInvoice(input, previous) {
      const client = typeof input.client === 'string' ? input.client.trim() : '';
      const clientEmail = typeof input.clientEmail === 'string' ? input.clientEmail.trim() : '';
      const currency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : 'USD';
      const status = typeof input.status === 'string' ? input.status : (previous?.status ?? 'draft');
      const dueDate = typeof input.dueDate === 'string' ? input.dueDate.trim() : '';
      const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
      const dealId = typeof input.dealId === 'string' && input.dealId.trim() ? input.dealId.trim() : undefined;
      const taxRate = Number(input.taxRate ?? 0);

      if (!client || client.length > 160) throw new Error('Enter client name (up to 160 chars)');
      if (clientEmail.length > 200) throw new Error('Client email is too long');
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Currency must be a 3-letter code (e.g. USD)');
      if (!Object.hasOwn(invoiceStatuses, status)) throw new Error('Invalid invoice status');
      if (dueDate && !isCalendarDate(dueDate)) throw new Error('Enter a valid due date (YYYY-MM-DD)');
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw new Error('Tax rate must be 0 to 100');
      if (notes.length > 2000) throw new Error('Notes must be up to 2000 characters');

      const items = normalizeItems(input.items);
      const { subtotal, taxAmount, total } = computeInvoiceTotals(items, taxRate);
      const now = Date.now();
      const seq = previous ? state.seq : (state.seq || state.invoices.length) + 1;
      const year = new Date(now).getFullYear();
      const number = previous?.number ?? (typeof input.number === 'string' && input.number.trim() ? input.number.trim().slice(0, 40) : `INV-${year}-${String(seq).padStart(4, '0')}`);

      const invoice = {
        id: previous?.id ?? randomUUID(),
        number,
        client,
        clientEmail,
        ...(dealId && { dealId }),
        status,
        currency,
        items,
        taxRate,
        subtotal,
        taxAmount,
        total,
        dueDate,
        notes,
        paidAt: status === 'paid' ? (previous?.paidAt ?? now) : null,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };

      const nextInvoices = previous
        ? state.invoices.map(i => i.id === invoice.id ? invoice : i)
        : [invoice, ...state.invoices];

      let nextTransactions = state.transactions;
      // Auto-record income transaction when an invoice transitions to paid
      if (status === 'paid' && previous?.status !== 'paid') {
        const alreadyLogged = state.transactions.some(t => t.invoiceId === invoice.id);
        if (!alreadyLogged) {
          nextTransactions = [{
            id: randomUUID(),
            type: 'income',
            category: 'Client payment',
            description: `Invoice ${invoice.number} — ${invoice.client}`,
            amount: invoice.total,
            currency: invoice.currency,
            date: new Date(now).toISOString().slice(0, 10),
            invoiceId: invoice.id,
            ...(invoice.dealId && { dealId: invoice.dealId }),
            notes: 'Auto-logged from paid invoice',
            createdAt: now,
          }, ...state.transactions];
        }
      }

      save({ ...state, seq, invoices: nextInvoices, transactions: nextTransactions });
      return { ...invoice, effectiveStatus: effectiveStatus(invoice, now) };
    },
    deleteInvoice(id) {
      const exists = state.invoices.some(i => i.id === id);
      if (!exists) return false;
      save({ ...state, invoices: state.invoices.filter(i => i.id !== id) });
      return true;
    },

    listTransactions: () => state.transactions,
    addTransaction(input) {
      const type = input?.type === 'expense' ? 'expense' : (input?.type === 'income' ? 'income' : null);
      if (!type) throw new Error('Transaction type must be income or expense');
      const category = typeof input.category === 'string' && input.category.trim() ? input.category.trim().slice(0, 80) : transactionCategories[type][0];
      const description = typeof input.description === 'string' ? input.description.trim() : '';
      const amount = Number(input.amount);
      const currency = typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : 'USD';
      const date = typeof input.date === 'string' ? input.date.trim() : '';
      const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 1000) : '';
      const dealId = typeof input.dealId === 'string' && input.dealId.trim() ? input.dealId.trim() : undefined;

      if (!description || description.length > 200) throw new Error('Enter a description (up to 200 chars)');
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) throw new Error('Amount must be a positive number');
      const roundedAmount = Math.round(amount * 100) / 100;
      if (!roundedAmount) throw new Error('Amount must round to at least 0.01');
      if (date && !isCalendarDate(date)) throw new Error('Enter a valid transaction date (YYYY-MM-DD)');
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Currency must be a 3-letter code');

      const tx = {
        id: randomUUID(),
        type,
        category,
        description,
        amount: roundedAmount,
        currency,
        date: date || new Date().toISOString().slice(0, 10),
        ...(dealId && { dealId }),
        notes,
        createdAt: Date.now(),
      };
      save({ ...state, transactions: [tx, ...state.transactions] });
      return tx;
    },
    deleteTransaction(id) {
      const exists = state.transactions.some(t => t.id === id);
      if (!exists) return false;
      save({ ...state, transactions: state.transactions.filter(t => t.id !== id) });
      return true;
    },

    summary(days = 0) {
      const now = Date.now();
      const cutoff = days > 0 ? new Date(now - days * 86_400_000).toISOString().slice(0, 10) : '';
      const txs = cutoff ? state.transactions.filter(t => t.date >= cutoff) : state.transactions;
      const byCurrency = {};
      const ensure = cur => (byCurrency[cur] ??= { income: 0, expense: 0, net: 0, margin: 0 });

      for (const tx of txs) {
        const bucket = ensure(tx.currency || 'USD');
        if (tx.type === 'income') bucket.income += tx.amount;
        else bucket.expense += tx.amount;
      }
      for (const bucket of Object.values(byCurrency)) {
        bucket.income = Math.round(bucket.income * 100) / 100;
        bucket.expense = Math.round(bucket.expense * 100) / 100;
        bucket.net = Math.round((bucket.income - bucket.expense) * 100) / 100;
        bucket.margin = bucket.income > 0 ? Math.round((bucket.net / bucket.income) * 1000) / 10 : 0;
      }

      const invoices = this.listInvoices();
      const unpaidByCurrency = {};
      let overdueCount = 0;
      let unpaidCount = 0;
      for (const inv of invoices) {
        if (['sent', 'overdue'].includes(inv.effectiveStatus)) {
          unpaidCount++;
          unpaidByCurrency[inv.currency] = Math.round(((unpaidByCurrency[inv.currency] ?? 0) + inv.total) * 100) / 100;
        }
        if (inv.effectiveStatus === 'overdue') overdueCount++;
      }

      const revenue = Math.round(Object.values(byCurrency).reduce((s, b) => s + b.income, 0) * 100) / 100;
      const expenses = Math.round(Object.values(byCurrency).reduce((s, b) => s + b.expense, 0) * 100) / 100;
      const profit = Math.round((revenue - expenses) * 100) / 100;
      const unpaidTotal = Math.round(Object.values(unpaidByCurrency).reduce((s, v) => s + v, 0) * 100) / 100;

      return {
        revenue,
        expenses,
        profit,
        unpaidTotal,
        byCurrency,
        unpaidByCurrency,
        unpaidCount,
        overdueCount,
        invoiceCount: invoices.length,
        transactionCount: txs.length,
      };
    },
  };
}

export function renderInvoiceHtml(invoice, business = {}) {
  const company = esc(business.company || 'Business OS');
  const website = esc(business.website || '');
  const country = esc(business.country || '');
  const { lang, t: T } = publicText(business);
  const fmtMoney = money(lang);
  const t = T.inv;
  const rows = invoice.items.map((item, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${esc(item.description)}</td>
      <td class="num">${item.qty}</td>
      <td class="num">${esc(fmtMoney(item.unitPrice, invoice.currency))}</td>
      <td class="num">${esc(fmtMoney(item.amount, invoice.currency))}</td>
    </tr>
  `).join('');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <title>${esc(fill(t.title, { n: invoice.number, c: invoice.client }))}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
    header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111827; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 28px; letter-spacing: -0.02em; }
    .meta { text-align: right; font-size: 14px; color: #4b5563; }
    .meta strong { color: #111827; font-size: 16px; }
    .parties { display: flex; justify-content: space-between; margin-bottom: 28px; gap: 24px; }
    .party h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b7280; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; text-align: left; }
    th { background: #f9fafb; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #4b5563; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .totals { margin-left: auto; width: 280px; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; }
    .totals .grand { border-top: 2px solid #111827; font-weight: 700; font-size: 18px; padding-top: 10px; margin-top: 4px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; text-transform: uppercase; background: #e5e7eb; }
    .badge.paid { background: #d1fae5; color: #065f46; }
    .badge.overdue { background: #fee2e2; color: #991b1b; }
    .notes { margin-top: 28px; padding: 14px; background: #f9fafb; border-radius: 8px; font-size: 14px; white-space: pre-wrap; }
    .actions { margin-top: 28px; text-align: right; }
    .actions button { padding: 10px 18px; background: #111827; color: #fff; border: 0; border-radius: 8px; cursor: pointer; font-weight: 600; }
    @media print { .actions { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${esc(t.heading)}</h1>
      <span class="badge ${esc(invoice.effectiveStatus || invoice.status)}">${esc(T.invStatus[invoice.effectiveStatus || invoice.status] || invoice.effectiveStatus || invoice.status)}</span>
    </div>
    <div class="meta">
      <div><strong>${esc(invoice.number)}</strong></div>
      <div>${esc(fill(t.issued, { d: fmtDate(invoice.createdAt, lang) }))}</div>
      ${invoice.dueDate ? `<div>${esc(fill(t.due, { d: fmtDate(invoice.dueDate, lang) }))}</div>` : ''}
    </div>
  </header>
  <section class="parties">
    <div class="party">
      <h3>${esc(t.from)}</h3>
      <div><strong>${company}</strong></div>
      ${country ? `<div>${country}</div>` : ''}
      ${website ? `<div>${website}</div>` : ''}
    </div>
    <div class="party">
      <h3>${esc(t.to)}</h3>
      <div><strong>${esc(invoice.client)}</strong></div>
      ${invoice.clientEmail ? `<div>${esc(invoice.clientEmail)}</div>` : ''}
    </div>
  </section>
  <table>
    <thead>
      <tr><th>#</th><th>${esc(t.desc)}</th><th class="num">${esc(t.qty)}</th><th class="num">${esc(t.unit)}</th><th class="num">${esc(t.amount)}</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <section class="totals">
    <div><span>${esc(t.subtotal)}</span><span class="num">${esc(fmtMoney(invoice.subtotal, invoice.currency))}</span></div>
    ${invoice.taxRate ? `<div><span>${esc(fill(t.tax, { r: invoice.taxRate }))}</span><span class="num">${esc(fmtMoney(invoice.taxAmount, invoice.currency))}</span></div>` : ''}
    <div class="grand"><span>${esc(t.total)}</span><span class="num">${esc(fmtMoney(invoice.total, invoice.currency))}</span></div>
  </section>
  ${invoice.notes ? `<section class="notes"><strong>${esc(t.notes)}</strong>\n${esc(invoice.notes)}</section>` : ''}
  <div class="actions"><button onclick="window.print()">${esc(t.print)}</button></div>
</body>
</html>`;
}
