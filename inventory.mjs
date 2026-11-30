import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export function inventoryStore(folder) {
  const file = new URL('inventory.json', folder);
  const temporary = new URL('inventory.json.tmp', folder);
  let items;
  try {
    items = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(items)) items = [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    items = [];
  }

  function save(next) {
    writeFileSync(temporary, JSON.stringify(next, null, 2));
    renameSync(temporary, file);
    items = next;
  }

  function decorate(item) {
    const lowStock = item.quantity <= item.reorderPoint;
    const stockValue = Math.round(item.quantity * item.unitCost * 100) / 100;
    const retailValue = Math.round(item.quantity * item.unitPrice * 100) / 100;
    return { ...item, lowStock, stockValue, retailValue };
  }

  return {
    list: () => items.map(decorate),
    find: id => items.find(i => i.id === id),
    upsert(input, previous) {
      const name = typeof input?.name === 'string' ? input.name.trim() : '';
      const sku = typeof input?.sku === 'string' ? input.sku.trim().slice(0, 48) : '';
      const category = typeof input?.category === 'string' && input.category.trim() ? input.category.trim().slice(0, 80) : 'General';
      const quantity = Number(input?.quantity ?? 0);
      const reorderPoint = Number(input?.reorderPoint ?? 5);
      const unitCost = Number(input?.unitCost ?? 0);
      const unitPrice = Number(input?.unitPrice ?? 0);
      const currency = typeof input?.currency === 'string' && /^[A-Za-z]{3}$/.test(input.currency.trim())
        ? input.currency.trim().toUpperCase()
        : 'USD';

      if (!name || name.length > 160) throw new Error('Enter item name (up to 160 chars)');
      if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('Quantity must be a non-negative whole number');
      if (!Number.isSafeInteger(reorderPoint) || reorderPoint < 0) throw new Error('Reorder point must be a non-negative whole number');
      if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error('Invalid unit cost');
      if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Invalid unit price');

      const now = Date.now();
      const item = {
        id: previous?.id ?? randomUUID(),
        name,
        sku: sku || `SKU-${String(items.length + 1).padStart(4, '0')}`,
        category,
        quantity,
        reorderPoint,
        unitCost: Math.round(unitCost * 100) / 100,
        unitPrice: Math.round(unitPrice * 100) / 100,
        currency,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      save(previous ? items.map(i => i.id === item.id ? item : i) : [item, ...items]);
      return decorate(item);
    },
    adjust(id, delta) {
      const existing = items.find(i => i.id === id);
      if (!existing) return null;
      const d = Number(delta);
      if (!Number.isSafeInteger(d) || d === 0) throw new Error('Adjustment must be a non-zero whole number');
      const nextQty = existing.quantity + d;
      if (nextQty < 0) throw new Error('Adjustment exceeds available stock');
      if (!Number.isSafeInteger(nextQty)) throw new Error('Invalid resulting quantity');
      const updated = { ...existing, quantity: nextQty, updatedAt: Date.now() };
      save(items.map(i => i.id === id ? updated : i));
      return decorate(updated);
    },
    remove(id) {
      if (!items.some(i => i.id === id)) return false;
      save(items.filter(i => i.id !== id));
      return true;
    },
    summary() {
      const list = this.list();
      const valueByCurrency = {};
      for (const i of list) {
        valueByCurrency[i.currency] = Math.round(((valueByCurrency[i.currency] ?? 0) + i.stockValue) * 100) / 100;
      }
      return {
        totalSkus: list.length,
        totalUnits: list.reduce((s, i) => s + i.quantity, 0),
        lowStockCount: list.filter(i => i.lowStock).length,
        valueByCurrency,
      };
    },
  };
}
