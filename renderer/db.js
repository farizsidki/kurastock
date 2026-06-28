(() => {
  'use strict';

  const STORAGE_KEY = 'fs_portfolio_db_v1';

  /* --------------------------- Seed --------------------------- */
  const SEED = {
    items: [
      'Beras Premium 5kg',
      'Gula Pasir Putih',
      'Minyak Goreng',
      'Tepung Terigu',
      'Susu UHT Coklat',
      'Kopi Bubuk Arabika',
      'Garam Halus',
      'Mie Instan',
    ],
    vendors: [
      'PT Sumber Pangan',
      'CV Mitra Abadi',
      'UD Sejahtera Niaga',
      'PT Boga Nusantara',
      'CV Tani Makmur',
    ],
    units: ['Dus', 'Karton', 'Sak', 'Botol', 'Pak', 'Kg', 'Pcs'],
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const initial = {
      masters: { ...SEED },
      stock_in: [],
      stock_out: [],
      allocations: [],
      losses: [],
      seq: { in: 1000, out: 5000, alloc: 9000, loss: 7000 },
    };
    persist(initial);
    return initial;
  }

  function persist(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  let _data = load();
  const save = () => persist(_data);

  /* ---------------------- Master Data API --------------------- */
  function getItems()   { return [..._data.masters.items].sort((a, b) => a.localeCompare(b)); }
  function getVendors() { return [..._data.masters.vendors].sort((a, b) => a.localeCompare(b)); }
  function getUnits()   { return [..._data.masters.units].sort((a, b) => a.localeCompare(b)); }

  /* -------------------- Cascading lookups --------------------- */
  /** Items that still have any remaining stock (qty_remaining > 0). */
  function getItemsWithStock() {
    const set = new Set();
    for (const r of _data.stock_in) if (r.qty_remaining > 0) set.add(r.item);
    return [...set].sort((a, b) => a.localeCompare(b));
  }
  function getVendorsForItem(item) {
    const set = new Set();
    for (const r of _data.stock_in) {
      if (r.item === item && r.qty_remaining > 0) set.add(r.vendor);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }
  function getUnitsForItemVendor(item, vendor) {
    const set = new Set();
    for (const r of _data.stock_in) {
      if (r.item === item && r.vendor === vendor && r.qty_remaining > 0) set.add(r.unit);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  /** Returns { qty, lots[] } where lots is sorted FIFO (oldest first). */
  function getAvailableStock(item, vendor, unit) {
    const lots = _data.stock_in
      .filter(r => r.item === item && r.vendor === vendor && r.unit === unit && r.qty_remaining > 0)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const qty = lots.reduce((acc, l) => acc + l.qty_remaining, 0);
    return { qty, lots };
  }

  /* --------------------- Stock IN (batch) --------------------- */
  /**
   * rows: [{ item, vendor, unit, qty, price_per_unit }]
   * Validates that item/vendor/unit are in master list (cannot be free text).
   */
  function insertStockInBatch(rows) {
    const items   = new Set(_data.masters.items);
    const vendors = new Set(_data.masters.vendors);
    const units   = new Set(_data.masters.units);

    const cleaned = [];
    rows.forEach((r, idx) => {
      const item   = (r.item   || '').trim();
      const vendor = (r.vendor || '').trim();
      const unit   = (r.unit   || '').trim();
      const qty    = Number(r.qty);
      const price  = Number(r.price_per_unit);

      if (!items.has(item))     throw new Error(`Baris ${idx + 1}: Nama Barang "${item}" tidak ada di master.`);
      if (!vendors.has(vendor)) throw new Error(`Baris ${idx + 1}: Vendor "${vendor}" tidak ada di master.`);
      if (!units.has(unit))     throw new Error(`Baris ${idx + 1}: Satuan "${unit}" tidak valid.`);
      if (!(qty > 0))           throw new Error(`Baris ${idx + 1}: Jumlah harus > 0.`);
      if (!(price >= 0))        throw new Error(`Baris ${idx + 1}: Harga tidak valid.`);

      cleaned.push({ item, vendor, unit, qty, price_per_unit: price, created_at: r.created_at });
    });

    const now = new Date();
    cleaned.forEach((c, i) => {
      _data.seq.in += 1;
      _data.stock_in.push({
        id: `IN-${_data.seq.in}`,
        item: c.item,
        vendor: c.vendor,
        unit: c.unit,
        qty: c.qty,
        qty_remaining: c.qty,
        price_per_unit: c.price_per_unit,
        // micro-offset preserves insertion order for FIFO
        created_at: c.created_at || new Date(now.getTime() + i).toISOString(),
      });
    });
    save();
    return { inserted: cleaned.length };
  }

  /* --------------------- Stock OUT (FIFO) --------------------- */
  /**
   * payload: { item, vendor, unit, qty, markupPct?, createdAt? }
   * Returns { id, value, revenue, allocations }.
   * `value`   = COGS (FIFO),  `revenue` = value * (1 + markupPct/100).
   * Default markupPct = 30%.
   */
  function processStockOut({ item, vendor, unit, qty, markupPct = 30, createdAt }) {
    qty = Number(qty);
    if (!(qty > 0)) throw new Error('Jumlah keluar harus > 0.');

    const { qty: available, lots } = getAvailableStock(item, vendor, unit);
    if (qty > available) {
      throw new Error(`Stok tidak cukup. Tersedia: ${available} ${unit}, diminta: ${qty}.`);
    }

    let remaining = qty;
    let totalValue = 0;
    const allocations = [];

    for (const lot of lots) {
      if (remaining <= 0) break;
      const take = Math.min(lot.qty_remaining, remaining);
      const subtotal = take * lot.price_per_unit;
      allocations.push({
        stock_in_id: lot.id,
        qty_consumed: take,
        price_per_unit: lot.price_per_unit,
        subtotal,
      });
      lot.qty_remaining -= take;
      remaining -= take;
      totalValue += subtotal;
    }

    const revenue = Math.round(totalValue * (1 + markupPct / 100));

    _data.seq.out += 1;
    const outRecord = {
      id: `OUT-${_data.seq.out}`,
      item, vendor, unit, qty,
      value: totalValue,
      revenue,
      created_at: (createdAt || new Date().toISOString()),
    };
    _data.stock_out.push(outRecord);

    allocations.forEach(a => {
      _data.seq.alloc += 1;
      _data.allocations.push({
        id: `ALC-${_data.seq.alloc}`,
        stock_out_id: outRecord.id,
        stock_in_id: a.stock_in_id,
        qty_consumed: a.qty_consumed,
        price_per_unit: a.price_per_unit,
        subtotal: a.subtotal,
      });
    });

    save();
    return { id: outRecord.id, value: totalValue, revenue, allocations };
  }

  /* ------------------------ Losses ---------------------------- */
  function recordLoss({ type, item, qty, value, createdAt }) {
    type = String(type || '').toUpperCase();
    if (!['REJECT', 'RETUR'].includes(type)) throw new Error('Tipe loss tidak valid.');
    _data.seq.loss += 1;
    const rec = {
      id: `LS-${_data.seq.loss}`,
      type, item, qty: Number(qty), value: Number(value),
      created_at: createdAt || new Date().toISOString(),
    };
    _data.losses.push(rec);
    save();
    return { id: rec.id };
  }

  /* ----------------------- Reports ---------------------------- */
  function getAllStockIn()  { return [..._data.stock_in].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); }
  function getAllStockOut() { return [..._data.stock_out].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); }

  function getDashboardStats() {
    const totalIn  = _data.stock_in.length;
    const totalOut = _data.stock_out.length;
    const stockOnHand = _data.stock_in.reduce((acc, r) => acc + r.qty_remaining, 0);
    const inventoryValue = _data.stock_in.reduce(
      (acc, r) => acc + r.qty_remaining * r.price_per_unit, 0
    );
    return { totalIn, totalOut, stockOnHand, inventoryValue };
  }

  /* ------------------------ Util ------------------------------ */
  function resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    _data = load();
  }

  function getAllLosses() {
    return [..._data.losses].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  /* ===================================================
     SEED HISTORICAL DATA (12 months back-dated)
     ===================================================*/
  function _rand(min, max) { return Math.random() * (max - min) + min; }
  function _pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function _isoMonthsAgo(monthsAgo, dayOffset = 1) {
    const d = new Date();
    d.setMonth(d.getMonth() - monthsAgo);
    d.setDate(dayOffset);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  }

  function seedHistoricalData() {
    // wipe everything
    _data.stock_in = []; _data.stock_out = [];
    _data.allocations = []; _data.losses = [];
    _data.seq = { in: 1000, out: 5000, alloc: 9000, loss: 7000 };
    save();

    // Pricing table per (item, unit) for consistency
    const pricing = {
      'Beras Premium 5kg|Dus':    75000,
      'Beras Premium 5kg|Karton': 145000,
      'Gula Pasir Putih|Sak':     220000,
      'Minyak Goreng|Botol':      32000,
      'Minyak Goreng|Dus':        380000,
      'Tepung Terigu|Sak':        195000,
      'Susu UHT Coklat|Pak':      9500,
      'Susu UHT Coklat|Karton':  115000,
      'Kopi Bubuk Arabika|Pak':   38000,
      'Garam Halus|Kg':           4500,
      'Mie Instan|Dus':           90000,
      'Mie Instan|Pak':           3500,
    };
    const combos = Object.keys(pricing).map(k => {
      const [item, unit] = k.split('|');
      return { item, unit, price: pricing[k] };
    });
    const vendors = _data.masters.vendors;

    // 1) Generate stock_in across last 12 months
    const inRows = [];
    for (let m = 11; m >= 0; m--) {
      // 2-3 lots per month
      const lotsThisMonth = Math.floor(_rand(2, 4.5));
      for (let i = 0; i < lotsThisMonth; i++) {
        const c = _pick(combos);
        const vendor = _pick(vendors);
        const qty = Math.floor(_rand(15, 80));
        // small price drift each month
        const priceDrift = 1 + (Math.random() * 0.06 - 0.02);
        const price = Math.round(c.price * priceDrift / 500) * 500;
        inRows.push({
          item: c.item, vendor, unit: c.unit, qty, price_per_unit: price,
          created_at: _isoMonthsAgo(m, Math.floor(_rand(1, 26))),
        });
      }
    }
    insertStockInBatch(inRows);

    // 2) Generate stock_out across last 12 months (respect FIFO availability)
    let outCount = 0;
    for (let m = 11; m >= 0; m--) {
      const outsThisMonth = Math.floor(_rand(3, 7));
      for (let i = 0; i < outsThisMonth; i++) {
        const c = _pick(combos);
        // find any vendor that has stock at this point
        const vs = getVendorsForItem(c.item);
        if (!vs.length) continue;
        const vendor = _pick(vs);
        const units = getUnitsForItemVendor(c.item, vendor);
        if (!units.includes(c.unit)) continue;
        const { qty: avail } = getAvailableStock(c.item, vendor, c.unit);
        if (avail < 1) continue;
        const desired = Math.floor(_rand(2, Math.max(3, avail * 0.4)));
        const qty = Math.max(1, Math.min(avail, desired));
        try {
          processStockOut({
            item: c.item, vendor, unit: c.unit, qty,
            markupPct: Math.round(_rand(20, 45)),
            createdAt: _isoMonthsAgo(m, Math.floor(_rand(2, 27))),
          });
          outCount++;
        } catch (_) {}
      }
    }

    // 3) Generate losses (REJECT + RETUR)
    const lossCount = 14;
    for (let i = 0; i < lossCount; i++) {
      const c = _pick(combos);
      const type = Math.random() < 0.55 ? 'REJECT' : 'RETUR';
      const qty = Math.floor(_rand(1, 10));
      const value = Math.round(qty * c.price * _rand(0.8, 1.1));
      recordLoss({
        type, item: c.item, qty, value,
        createdAt: _isoMonthsAgo(Math.floor(_rand(0, 12)), Math.floor(_rand(1, 27))),
      });
    }

    return { in: inRows.length, out: outCount, losses: lossCount };
  }

  /* ===================================================
     ANALYTICS
     ===================================================*/
  function _yearMonth(iso) {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  function _monthLabel(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleString('id-ID', { month: 'short', year: '2-digit' });
  }

  /** Last N months cash flow (IN expense vs OUT revenue). */
  function getMonthlyCashFlow(months = 12) {
    const now = new Date();
    const buckets = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ ym, label: _monthLabel(ym), in_amount: 0, out_amount: 0 });
    }
    const map = new Map(buckets.map(b => [b.ym, b]));

    for (const r of _data.stock_in) {
      const b = map.get(_yearMonth(r.created_at));
      if (b) b.in_amount += r.qty * r.price_per_unit;
    }
    for (const r of _data.stock_out) {
      const b = map.get(_yearMonth(r.created_at));
      if (b) b.out_amount += (r.revenue || 0);
    }
    return buckets;
  }

  /** Loss split by REJECT vs RETUR. */
  function getLossSummary() {
    let reject = 0, retur = 0;
    for (const l of _data.losses) {
      if (l.type === 'REJECT') reject += l.value;
      else if (l.type === 'RETUR') retur += l.value;
    }
    return { reject, retur, total: reject + retur };
  }

  /** ABC (Pareto) classification by current inventory asset value. */
  function getABCClassification() {
    const valueByItem = new Map();
    for (const r of _data.stock_in) {
      if (r.qty_remaining <= 0) continue;
      const v = r.qty_remaining * r.price_per_unit;
      valueByItem.set(r.item, (valueByItem.get(r.item) || 0) + v);
    }
    const rows = [...valueByItem.entries()]
      .map(([item, value]) => ({ item, value }))
      .sort((a, b) => b.value - a.value);
    const total = rows.reduce((acc, r) => acc + r.value, 0) || 1;
    let cum = 0;
    return rows.map(r => {
      cum += r.value;
      const cumPct = (cum / total) * 100;
      const share = (r.value / total) * 100;
      let cls = 'C';
      if (cumPct <= 80) cls = 'A';
      else if (cumPct <= 95) cls = 'B';
      return { item: r.item, value: r.value, share, cumulative: cumPct, class: cls };
    });
  }

  /**
   * Demand forecast using Moving Average (window=3 by default).
   * Returns { labels, actual, forecast } where forecast has one extra
   * point at the end = predicted next month's total OUT qty.
   */
  function getDemandForecast(window = 3) {
    const flow = getMonthlyCashFlow(12);
    const labels = flow.map(b => b.label);
    // Aggregate OUT qty per month
    const qtyByMonth = new Map(flow.map(b => [b.ym, 0]));
    for (const r of _data.stock_out) {
      const ym = _yearMonth(r.created_at);
      if (qtyByMonth.has(ym)) qtyByMonth.set(ym, qtyByMonth.get(ym) + r.qty);
    }
    const actual = flow.map(b => qtyByMonth.get(b.ym) || 0);

    // Build forecast series: moving average aligned to each point (from index >= window-1)
    const forecast = new Array(actual.length).fill(null);
    for (let i = window - 1; i < actual.length; i++) {
      const slice = actual.slice(i - window + 1, i + 1);
      forecast[i] = Math.round(slice.reduce((a, b) => a + b, 0) / window);
    }

    // Predict next month
    const nextSlice = actual.slice(actual.length - window);
    const nextForecast = Math.round(nextSlice.reduce((a, b) => a + b, 0) / window);

    // Append next month label
    const lastYm = flow[flow.length - 1].ym;
    const [ly, lm] = lastYm.split('-').map(Number);
    const nd = new Date(ly, lm, 1);
    const nextYm = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}`;

    return {
      labels: [...labels, _monthLabel(nextYm)],
      actual: [...actual, null],
      forecast: [...forecast, nextForecast],
      window,
      nextForecast,
    };
  }

  /* ---------------------- Public API -------------------------- */
  window.DB = {
    getItems, getVendors, getUnits,
    getItemsWithStock, getVendorsForItem, getUnitsForItemVendor,
    getAvailableStock,
    insertStockInBatch, processStockOut, recordLoss,
    seedHistoricalData,
    getAllStockIn, getAllStockOut, getAllLosses,
    getDashboardStats,
    getMonthlyCashFlow, getLossSummary, getABCClassification, getDemandForecast,
    resetAll,
  };
})();