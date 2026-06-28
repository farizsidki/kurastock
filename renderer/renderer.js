/* global Chart */
(() => {
  'use strict';

  /* ----------------------------- State ----------------------------- */
  const state = {
    demoDataGenerated: false,
    demoData: null,
    currentRoute: 'input',
    theme: 'light',
  };

  const VALID_CREDENTIALS = { username: 'admin', password: 'admin123' };

  /* ----------------------- Theme management ----------------------- */
  const THEME_KEY = 'fs_portfolio_theme';
  const ICON_SUN  = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const ICON_MOON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  function applyTheme(theme) {
    state.theme = theme;
    document.body.dataset.theme = theme;
    const ttIco   = document.getElementById('tt-ico');
    const ttLabel = document.getElementById('tt-label');
    if (ttIco)   ttIco.innerHTML = theme === 'dark' ? ICON_MOON : ICON_SUN  ;
    if (ttLabel) ttLabel.textContent = theme === 'dark' ? 'Dark' : 'Light';
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* noop */ }
    // Re-render dashboard charts if they exist so axis/grid colors update
    if (state.currentRoute === 'dashboard' && typeof navigateTo === 'function') {
      navigateTo('dashboard');
    }
  }
  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  }
  function loadTheme() {
    let saved = 'light';
    try { saved = localStorage.getItem(THEME_KEY) || 'light'; } catch (_) { /* noop */ }
    applyTheme(saved);
  }
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  /* --------------------------- DOM Helpers ------------------------- */
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const screens = {
    welcome:   $('#screen-welcome'),
    login:     $('#screen-login'),
    dashboard: $('#screen-dashboard'),
  };

  /** Show one screen with a smooth fade transition. */
  function showScreen(name) {
    const next = screens[name];
    if (!next) return;

    const current = Object.values(screens).find((s) => s.classList.contains('active'));

    const swap = () => {
      Object.values(screens).forEach((s) => {
        s.classList.remove('active');
        s.classList.add('hidden');
        s.classList.remove('fade-out');
      });
      next.classList.remove('hidden');
      next.classList.add('active');
      // Re-trigger reveal animation
      const card = next.querySelector('.reveal');
      if (card) {
        card.style.animation = 'none';
        // force reflow
        void card.offsetWidth;
        card.style.animation = '';
      }
    };

    if (current && current !== next) {
      current.classList.add('fade-out');
      setTimeout(swap, 320);
    } else {
      swap();
    }
  }

  /* --------------------------- Demo Data --------------------------- */
  function generateDemoData() {
    // Wipe DB & seed 12 months of historical IN/OUT + losses
    window.DB.resetAll();
    return window.DB.seedHistoricalData();
  }

  /* ------------------------- Welcome Screen ------------------------ */
  const btnGenerate = $('#btn-generate-data');
  const btnGotoLogin = $('#btn-goto-login');
  const generateStatus = $('#generate-status');

  btnGenerate.addEventListener('click', () => {
    if (btnGenerate.dataset.loading === '1') return;

    // Loading state
    btnGenerate.dataset.loading = '1';
    btnGenerate.classList.add('opacity-90', 'pointer-events-none');
    btnGenerate.querySelector('.btn-label').textContent = 'Generating';
    btnGenerate.querySelector('.btn-loader').classList.remove('hidden');
    generateStatus.textContent = 'Preparing demo dataset…';
    generateStatus.style.color = 'var(--c-ink-soft)';

    // Simulate async demo data generation
    setTimeout(() => {
      state.demoData = generateDemoData();
      state.demoDataGenerated = true;

      btnGenerate.querySelector('.btn-label').textContent = 'Demo Data Ready';
      btnGenerate.querySelector('.btn-loader').classList.add('hidden');
      btnGenerate.classList.remove('opacity-90');
      btnGenerate.classList.add('pointer-events-none');
      btnGenerate.style.backgroundColor = 'var(--c-mint-200)';

      generateStatus.innerHTML = '✓ Demo data generated successfully. You may continue.';
      generateStatus.style.color = '#3a8a63';

      // Enable login button
      btnGotoLogin.classList.remove('opacity-50', 'pointer-events-none');
      btnGotoLogin.removeAttribute('disabled');

      // Auto-transition after a brief beat
      setTimeout(() => showScreen('login'), 900);
    }, 1100);
  });

  btnGotoLogin.addEventListener('click', () => {
    if (!state.demoDataGenerated) return;
    showScreen('login');
  });

  /* -------------------------- Login Screen ------------------------- */
  const loginForm = $('#login-form');
  const loginError = $('#login-error');
  const btnBackWelcome = $('#btn-back-welcome');

  function showLoginError(msg) {
    loginError.textContent = msg;
    loginError.classList.remove('hidden');
  }
  function clearLoginError() {
    loginError.textContent = '';
    loginError.classList.add('hidden');
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearLoginError();
    const username = $('#username').value.trim();
    const password = $('#password').value;

    if (!username || !password) {
      showLoginError('Username dan password tidak boleh kosong.');
      return;
    }
    if (
      username === VALID_CREDENTIALS.username &&
      password === VALID_CREDENTIALS.password
    ) {
      // Success → go to dashboard
      showScreen('dashboard');
      navigateTo('input');
      // Reset form for cleanliness
      loginForm.reset();
    } else {
      showLoginError('Kredensial tidak valid. Coba admin / admin123.');
    }
  });

  btnBackWelcome.addEventListener('click', () => {
    clearLoginError();
    loginForm.reset();
    showScreen('welcome');
  });

  /* ---------------------- Reusable: Toast -------------------------- */
  const toastEl = $('#toast');
  let toastTimer = null;
  function showToast(message, kind = 'success') {
    toastEl.textContent = message;
    toastEl.classList.remove('is-error');
    if (kind === 'error') toastEl.classList.add('is-error');
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2600);
  }

  /* ---------------------- Reusable: Modal -------------------------- */
  const modalRoot = $('#modal-root');
  const modalCard = $('#modal-card');
  function openModal(html, { onConfirm, onCancel } = {}) {
    modalCard.innerHTML = html;
    modalRoot.classList.add('is-open');

    const cancelBtn = modalCard.querySelector('[data-modal-cancel]');
    const confirmBtn = modalCard.querySelector('[data-modal-confirm]');
    const close = () => {
      modalRoot.classList.remove('is-open');
      modalCard.innerHTML = '';
    };
    cancelBtn?.addEventListener('click', () => { close(); onCancel && onCancel(); });
    confirmBtn?.addEventListener('click', () => { close(); onConfirm && onConfirm(); });

    const backdropHandler = (e) => {
      if (e.target === modalRoot) { close(); onCancel && onCancel(); modalRoot.removeEventListener('click', backdropHandler); }
    };
    modalRoot.addEventListener('click', backdropHandler);
  }

  /* ----------------- Reusable: Searchable Combobox ----------------- */
  function createCombobox(mountEl, opts = {}) {
    const root = document.createElement('div');
    root.className = 'combobox';
    if (opts.disabled) root.classList.add('is-disabled');

    root.innerHTML = `
      <input type="text" class="combobox-input" placeholder="${opts.placeholder || 'Pilih…'}" autocomplete="off" />
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="combobox-caret w-4 h-4" fill="none">
        <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="combobox-menu" style="display:none"></div>
    `;
    mountEl.replaceWith(root);

    const input = root.querySelector('.combobox-input');
    const menu = root.querySelector('.combobox-menu');

    let options = Array.isArray(opts.options) ? [...opts.options] : [];
    let currentValue = opts.value || '';
    let highlightIdx = -1;

    if (currentValue) input.value = currentValue;
    if (opts.disabled) input.disabled = true;

    function openMenu() {
      if (root.classList.contains('is-disabled')) return;
      renderMenu(input.value.trim());
      menu.style.display = 'block';
    }
    function closeMenu() { menu.style.display = 'none'; highlightIdx = -1; }

    function renderMenu(filter) {
      const f = (filter || '').toLowerCase();
      const matches = options.filter(o => o.toLowerCase().includes(f));
      if (!matches.length) {
        menu.innerHTML = `<div class="combobox-empty">Tidak ditemukan</div>`;
        return;
      }
      menu.innerHTML = matches.map((o, i) =>
        `<div class="combobox-option ${i === highlightIdx ? 'is-active' : ''}" data-val="${o.replace(/"/g, '&quot;')}">${o}</div>`
      ).join('');
    }

    function validate() {
      if (!input.value) { root.classList.remove('is-invalid'); return; }
      const ok = options.includes(input.value);
      root.classList.toggle('is-invalid', !ok);
    }

    input.addEventListener('focus', openMenu);
    input.addEventListener('input', () => {
      highlightIdx = -1;
      renderMenu(input.value.trim());
      menu.style.display = 'block';
      validate();
    });
    input.addEventListener('blur', () => {
      setTimeout(() => {
        closeMenu();
        if (input.value && !options.includes(input.value)) {
          input.value = currentValue && options.includes(currentValue) ? currentValue : '';
        }
        currentValue = input.value;
        root.classList.remove('is-invalid');
        opts.onChange && opts.onChange(currentValue);
      }, 140);
    });
    input.addEventListener('keydown', (e) => {
      const visibleOptions = options.filter(o => o.toLowerCase().includes(input.value.trim().toLowerCase()));
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlightIdx = Math.min(highlightIdx + 1, visibleOptions.length - 1);
        renderMenu(input.value.trim());
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlightIdx = Math.max(highlightIdx - 1, 0);
        renderMenu(input.value.trim());
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (highlightIdx >= 0 && visibleOptions[highlightIdx]) {
          input.value = visibleOptions[highlightIdx];
          currentValue = input.value;
          root.classList.remove('is-invalid');
          closeMenu();
          opts.onChange && opts.onChange(currentValue);
        }
      } else if (e.key === 'Escape') {
        closeMenu(); input.blur();
      }
    });

    menu.addEventListener('mousedown', (e) => {
      const opt = e.target.closest('.combobox-option');
      if (!opt) return;
      input.value = opt.dataset.val;
      currentValue = input.value;
      root.classList.remove('is-invalid');
      closeMenu();
      opts.onChange && opts.onChange(currentValue);
    });

    return {
      root,
      setOptions(list) {
        options = Array.isArray(list) ? [...list] : [];
        if (currentValue && !options.includes(currentValue)) {
          currentValue = ''; input.value = '';
          opts.onChange && opts.onChange('');
        }
      },
      setValue(v) { currentValue = v || ''; input.value = currentValue; root.classList.remove('is-invalid'); },
      getValue() { return currentValue; },
      setDisabled(disabled) {
        input.disabled = !!disabled;
        root.classList.toggle('is-disabled', !!disabled);
        if (disabled) closeMenu();
      },
    };
  }

  /* ------------------------- Format helpers ------------------------ */
  function fmtIDR(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 0 });
  }
  function fmtNum(n) {
    return Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); }
    catch { return iso; }
  }

  /* ----------------------- Dashboard Routing ----------------------- */
  const pageTitle   = $('#page-title');
  const pageEyebrow = $('#page-eyebrow');
  const pageContent = $('#page-content');
  const sidebarNav  = $('#sidebar-nav');

  const routes = {
    input:     { title: 'Input',     eyebrow: 'Workspace',  render: renderInput     },
    output:    { title: 'Output',    eyebrow: 'Workspace',  render: renderOutput    },
    history:   { title: 'History',   eyebrow: 'Records',    render: renderHistory   },
    dashboard: { title: 'Dashboard', eyebrow: 'Overview',   render: renderDashboard },
  };

  function navigateTo(route) {
    if (route === 'logout') return handleLogout();
    const def = routes[route];
    if (!def) return;

    state.currentRoute = route;

    // Update active nav
    $$('.nav-item', sidebarNav).forEach((el) => {
      el.classList.toggle('active', el.dataset.route === route);
    });

    // Update header
    pageTitle.textContent   = def.title;
    pageEyebrow.textContent = def.eyebrow;

    // Render content with subtle fade
    pageContent.style.opacity = '0';
    pageContent.style.transform = 'translateY(6px)';
    setTimeout(() => {
      pageContent.innerHTML = '';
      def.render(pageContent);
      pageContent.style.transition = 'opacity 320ms ease, transform 320ms ease';
      pageContent.style.opacity = '1';
      pageContent.style.transform = 'translateY(0)';
    }, 140);
  }

  // Bind all nav buttons (sidebar + logout + mobile logout)
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-route]');
    if (!target) return;
    navigateTo(target.dataset.route);
  });
  $('#mobile-logout')?.addEventListener('click', handleLogout);

  function handleLogout() {
    state.demoDataGenerated = false;
    state.demoData = null;
    // Reset welcome screen buttons
    btnGenerate.dataset.loading = '0';
    btnGenerate.classList.remove('pointer-events-none', 'opacity-90');
    btnGenerate.style.backgroundColor = '';
    btnGenerate.querySelector('.btn-label').textContent = 'Generate Demo Data';
    btnGotoLogin.classList.add('opacity-50', 'pointer-events-none');
    btnGotoLogin.setAttribute('disabled', '');
    generateStatus.textContent = '';

    showScreen('welcome');
  }

  /* ---------------------- Page Renderers --------------------------- */
  /* ----------- INPUT (Barang Masuk) — Batch + Modal ringkasan ----- */
  function renderInput(root) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="batch-card p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h3 class="font-display text-lg font-semibold text-ink">Batch Input — Barang Masuk</h3>
            <p class="text-sm text-inkSoft mt-0.5">Tentukan jumlah baris, lalu lengkapi data tiap baris.</p>
          </div>
          <div class="flex items-center gap-3">
            <label class="text-xs font-semibold uppercase tracking-[0.14em] text-inkSoft">Jumlah Baris</label>
            <div class="flex items-center gap-2">
              <button type="button" id="batch-minus" class="circle-btn is-minus" data-testid="batch-minus" aria-label="Kurangi baris">−</button>
              <input type="number" min="1" max="50" value="3"
                     class="input-pastel text-center" style="width:70px;padding:.55rem 0;"
                     id="batch-count" data-testid="batch-count" />
              <button type="button" id="batch-plus" class="circle-btn" data-testid="batch-plus" aria-label="Tambah baris">+</button>
            </div>
            <button type="button" class="btn-pastel btn-mint" id="apply-batch" data-testid="apply-batch">Apply</button>
          </div>
        </div>

        <div class="mt-5 rounded-2xl border border-lavender-50 batch-rows-wrap">
          <div class="batch-header">
            <span>#</span><span>Nama Barang</span><span>Vendor</span><span>Satuan</span><span>Qty</span><span>Harga / Unit</span><span></span>
          </div>
          <div id="batch-rows" data-testid="batch-rows"></div>
        </div>

        <div class="mt-5 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <button type="button" class="btn-pastel btn-ghost" id="add-row" data-testid="add-row">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4 mr-1" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
            Tambah Baris
          </button>
          <div class="flex gap-3">
            <button type="button" class="btn-pastel btn-ghost" id="reset-batch" data-testid="reset-batch">Reset</button>
            <button type="button" class="btn-pastel btn-lavender" id="save-in" data-testid="save-in">Simpan Data Masuk</button>
          </div>
        </div>
      </div>
    `;
    root.appendChild(wrap);

    const rowsContainer = $('#batch-rows', root);
    const countInput    = $('#batch-count', root);
    const allItems   = window.DB.getItems();
    const allVendors = window.DB.getVendors();
    const allUnits   = window.DB.getUnits();

    /** Each row: { comboItem, comboVendor, comboUnit, qtyEl, priceEl } */
    const rowState = [];

    function buildRow(idx) {
      const row = document.createElement('div');
      row.className = 'batch-row';
      row.dataset.testid = `batch-row-${idx}`;
      row.innerHTML = `
        <span class="row-no">${idx + 1}</span>
        <span data-mount="item"></span>
        <span data-mount="vendor"></span>
        <span data-mount="unit"></span>
        <input type="number" min="0" step="any" placeholder="0"
               class="input-pastel" style="padding:.6rem .7rem;font-size:.9rem"
               data-testid="row-qty-${idx}" />
        <input type="number" min="0" step="any" placeholder="0"
               class="input-pastel" style="padding:.6rem .7rem;font-size:.9rem"
               data-testid="row-price-${idx}" />
        <button type="button" class="row-delete" data-testid="row-delete-${idx}" aria-label="Hapus baris">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      `;
      rowsContainer.appendChild(row);

      const comboItem = createCombobox(row.querySelector('[data-mount="item"]'), {
        options: allItems, placeholder: 'Cari barang…',
      });
      const comboVendor = createCombobox(row.querySelector('[data-mount="vendor"]'), {
        options: allVendors, placeholder: 'Cari vendor…',
      });
      const comboUnit = createCombobox(row.querySelector('[data-mount="unit"]'), {
        options: allUnits, placeholder: 'Satuan',
      });
      const qtyEl   = row.querySelector('input[data-testid^="row-qty"]');
      const priceEl = row.querySelector('input[data-testid^="row-price"]');

      row.querySelector('.row-delete').addEventListener('click', () => removeRow(row));

      rowState.push({ row, comboItem, comboVendor, comboUnit, qtyEl, priceEl });
    }

    function rebuildIndexes() {
      $$('.batch-row', rowsContainer).forEach((r, i) => {
        r.querySelector('.row-no').textContent = i + 1;
      });
    }

    function removeRow(row) {
      const idx = rowState.findIndex(s => s.row === row);
      if (idx === -1) return;
      if (rowState.length <= 1) {
        showToast('Minimal harus ada 1 baris.', 'error');
        return;
      }
      rowState.splice(idx, 1);
      row.remove();
      rebuildIndexes();
      countInput.value = rowState.length;
    }

    function setRowCount(n) {
      n = Math.max(1, Math.min(50, Number(n) || 1));
      rowsContainer.innerHTML = '';
      rowState.length = 0;
      for (let i = 0; i < n; i++) buildRow(i);
      countInput.value = n;
    }

    // initial
    setRowCount(3);

    // +/- buttons
    $('#batch-plus', root).addEventListener('click', () => setRowCount((+countInput.value || 0) + 1));
    $('#batch-minus', root).addEventListener('click', () => setRowCount((+countInput.value || 0) - 1));
    $('#apply-batch', root).addEventListener('click', () => setRowCount(+countInput.value));
    $('#add-row', root).addEventListener('click', () => {
      buildRow(rowState.length);
      countInput.value = rowState.length;
    });
    $('#reset-batch', root).addEventListener('click', () => setRowCount(3));

    // Save → Modal summary → Confirm → DB
    $('#save-in', root).addEventListener('click', () => {
      // Collect & validate
      const rows = [];
      let hasError = false;
      rowState.forEach((s, i) => {
        const item   = s.comboItem.getValue();
        const vendor = s.comboVendor.getValue();
        const unit   = s.comboUnit.getValue();
        const qty    = Number(s.qtyEl.value);
        const price  = Number(s.priceEl.value);

        // mark errors
        s.comboItem.root.classList.toggle('is-invalid',   !item);
        s.comboVendor.root.classList.toggle('is-invalid', !vendor);
        s.comboUnit.root.classList.toggle('is-invalid',   !unit);
        s.qtyEl.classList.toggle('is-invalid',   !(qty > 0));
        s.priceEl.classList.toggle('is-invalid', !(price >= 0));

        if (!item || !vendor || !unit || !(qty > 0) || !(price >= 0)) {
          hasError = true; return;
        }
        rows.push({ item, vendor, unit, qty, price_per_unit: price });
      });

      if (hasError) {
        showToast('Lengkapi semua kolom dengan benar.', 'error');
        return;
      }

      const grandTotal = rows.reduce((acc, r) => acc + r.qty * r.price_per_unit, 0);
      const summaryRows = rows.map((r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${r.item}</td>
          <td>${r.vendor}</td>
          <td>${fmtNum(r.qty)} ${r.unit}</td>
          <td>${fmtIDR(r.price_per_unit)}</td>
          <td class="font-medium">${fmtIDR(r.qty * r.price_per_unit)}</td>
        </tr>
      `).join('');

      openModal(`
        <h3>Ringkasan Data Masuk</h3>
        <p class="text-sm text-inkSoft mt-1">Periksa kembali sebelum disimpan ke database.</p>
        <div class="mt-3 overflow-x-auto">
          <table class="summary-table" data-testid="summary-table">
            <thead><tr><th>#</th><th>Barang</th><th>Vendor</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr></thead>
            <tbody>${summaryRows}</tbody>
          </table>
        </div>
        <div class="summary-total">
          <span>Total Nilai</span>
          <span data-testid="summary-grand-total">${fmtIDR(grandTotal)}</span>
        </div>
        <div class="mt-5 flex justify-end gap-3">
          <button class="btn-pastel btn-ghost" data-modal-cancel data-testid="modal-cancel">Batal</button>
          <button class="btn-pastel btn-mint"  data-modal-confirm data-testid="modal-confirm">Konfirmasi & Simpan</button>
        </div>
      `, {
        onConfirm: () => {
          try {
            const res = window.DB.insertStockInBatch(rows);
            showToast(`${res.inserted} baris berhasil disimpan.`);
            setRowCount(3);
          } catch (e) {
            showToast(e.message, 'error');
          }
        },
      });
    });
  }

  /* ---------- OUTPUT (Barang Keluar) — Batch + Cascading + FIFO ----------- */
  function renderOutput(root) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="batch-card p-5 sm:p-6">
        <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h3 class="font-display text-lg font-semibold text-ink">Batch Output — Barang Keluar</h3>
            <p class="text-sm text-inkSoft mt-0.5">Pilih Barang → Vendor → Satuan per baris. Nilai dihitung otomatis dengan metode FIFO.</p>
          </div>
          <div class="flex items-center gap-3">
            <label class="text-xs font-semibold uppercase tracking-[0.14em] text-inkSoft">Jumlah Baris</label>
            <div class="flex items-center gap-2">
              <button type="button" id="out-batch-minus" class="circle-btn is-minus" data-testid="out-batch-minus" aria-label="Kurangi baris">−</button>
              <input type="number" min="1" max="50" value="3"
                     class="input-pastel text-center" style="width:70px;padding:.55rem 0;"
                     id="out-batch-count" data-testid="out-batch-count" />
              <button type="button" id="out-batch-plus" class="circle-btn" data-testid="out-batch-plus" aria-label="Tambah baris">+</button>
            </div>
            <button type="button" class="btn-pastel btn-mint" id="out-apply-batch" data-testid="out-apply-batch">Apply</button>
          </div>
        </div>

        <div class="mt-5 rounded-2xl border border-lavender-50 batch-rows-wrap">
          <div class="batch-header batch-header-out">
            <span>#</span><span>Nama Barang</span><span>Vendor</span><span>Satuan</span><span>Qty Keluar</span><span>Estimasi Nilai (FIFO)</span><span></span>
          </div>
          <div id="out-batch-rows" data-testid="out-batch-rows"></div>
        </div>

        <div class="mt-5 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <button type="button" class="btn-pastel btn-ghost" id="out-add-row" data-testid="out-add-row">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4 mr-1" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
            Tambah Baris
          </button>
          <div class="flex gap-3">
            <button type="button" class="btn-pastel btn-ghost" id="out-reset-batch" data-testid="out-reset-batch">Reset</button>
            <button type="button" class="btn-pastel btn-lavender" id="out-save-batch" data-testid="out-save-batch">Simpan Data Keluar</button>
          </div>
        </div>
      </div>
    `;
    root.appendChild(wrap);

    const rowsContainer = $('#out-batch-rows', root);
    const countInput    = $('#out-batch-count', root);
    const itemsWithStock = window.DB.getItemsWithStock();

    /** Each row state: { row, comboItem, comboVendor, comboUnit, qtyEl, stockHintEl, valueEl } */
    const rowState = [];

    function buildRow(idx) {
      const row = document.createElement('div');
      row.className = 'batch-row batch-row-out';
      row.dataset.testid = `out-row-${idx}`;
      row.innerHTML = `
        <span class="row-no">${idx + 1}</span>
        <span data-mount="item"></span>
        <span data-mount="vendor"></span>
        <span data-mount="unit"></span>
        <div class="out-qty-wrap">
          <p class="row-stock-hint" data-testid="row-out-stock-${idx}">Pilih barang, vendor & satuan</p>
          <input type="number" min="0" step="any" placeholder="0"
                 class="input-pastel" style="padding:.6rem .7rem;font-size:.9rem"
                 data-testid="row-out-qty-${idx}" />
        </div>
        <div class="out-value-cell" data-testid="row-out-value-${idx}">
          <span class="text-inkSoft text-sm">Rp 0</span>
        </div>
        <button type="button" class="row-delete" data-testid="row-out-delete-${idx}" aria-label="Hapus baris">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      `;
      rowsContainer.appendChild(row);

      const s = {};
      s.row = row;
      s.comboItem = createCombobox(row.querySelector('[data-mount="item"]'), {
        options: itemsWithStock,
        placeholder: itemsWithStock.length ? 'Cari barang…' : 'Tidak ada stok',
        onChange: () => onItemChange(s),
      });
      s.comboVendor = createCombobox(row.querySelector('[data-mount="vendor"]'), {
        options: [], placeholder: 'Pilih barang dulu', disabled: true,
        onChange: () => onVendorChange(s),
      });
      s.comboUnit = createCombobox(row.querySelector('[data-mount="unit"]'), {
        options: [], placeholder: 'Pilih vendor dulu', disabled: true,
        onChange: () => recomputeAllRows(),
      });
      s.qtyEl       = row.querySelector('input[data-testid^="row-out-qty"]');
      s.stockHintEl = row.querySelector('.row-stock-hint');
      s.valueEl     = row.querySelector('.out-value-cell');

      s.qtyEl.addEventListener('input', recomputeAllRows);
      row.querySelector('.row-delete').addEventListener('click', () => removeRow(row));

      rowState.push(s);
    }

    function onItemChange(s) {
      s.comboVendor.setOptions([]);
      s.comboVendor.setValue('');
      s.comboUnit.setOptions([]);
      s.comboUnit.setValue('');
      const val = s.comboItem.getValue();
      if (!val) {
        s.comboVendor.setDisabled(true);
        s.comboUnit.setDisabled(true);
      } else {
        s.comboVendor.setOptions(window.DB.getVendorsForItem(val));
        s.comboVendor.setDisabled(false);
        s.comboUnit.setDisabled(true);
      }
      recomputeAllRows();
    }
    function onVendorChange(s) {
      s.comboUnit.setOptions([]);
      s.comboUnit.setValue('');
      const item = s.comboItem.getValue();
      const vendor = s.comboVendor.getValue();
      if (!item || !vendor) {
        s.comboUnit.setDisabled(true);
      } else {
        s.comboUnit.setOptions(window.DB.getUnitsForItemVendor(item, vendor));
        s.comboUnit.setDisabled(false);
      }
      recomputeAllRows();
    }

    function recomputeAllRows() {
      const lotsCache = {};
      function getLots(item, vendor, unit) {
        const key = `${item}|${vendor}|${unit}`;
        if (!lotsCache[key]) {
          const { lots } = window.DB.getAvailableStock(item, vendor, unit);
          lotsCache[key] = lots.map(l => ({ ...l }));
        }
        return lotsCache[key];
      }

      rowState.forEach(s => {
        const item   = s.comboItem.getValue();
        const vendor = s.comboVendor.getValue();
        const unit   = s.comboUnit.getValue();
        const qty    = Number(s.qtyEl.value);

        s.qtyEl.classList.remove('is-invalid');
        s.valueEl.classList.remove('is-invalid');
        s.stockHintEl.classList.remove('is-warn');

        if (!item || !vendor || !unit) {
          s.stockHintEl.textContent = 'Pilih barang, vendor & satuan';
          s.valueEl.innerHTML = '<span class="text-inkSoft text-sm">Rp 0</span>';
          return;
        }

        const lots = getLots(item, vendor, unit);
        const available = lots.reduce((acc, l) => acc + l.qty_remaining, 0);
        s.stockHintEl.innerHTML = `Tersedia: <strong>${fmtNum(available)} ${unit}</strong>`;

        if (!(qty > 0)) {
          s.valueEl.innerHTML = '<span class="text-inkSoft text-sm">Rp 0</span>';
          return;
        }
        if (qty > available) {
          s.qtyEl.classList.add('is-invalid');
          s.valueEl.classList.add('is-invalid');
          s.stockHintEl.classList.add('is-warn');
          s.stockHintEl.innerHTML = `Melebihi stok! Tersedia <strong>${fmtNum(available)} ${unit}</strong>`;
          s.valueEl.innerHTML = '<span class="text-rose-500 text-sm font-semibold">— tidak valid —</span>';
          return;
        }

        // valid: allocate FIFO from cloned lots so subsequent rows see reduced stock
        let remaining = qty, value = 0;
        for (const lot of lots) {
          if (remaining <= 0) break;
          const take = Math.min(lot.qty_remaining, remaining);
          if (take <= 0) continue;
          value += take * lot.price_per_unit;
          lot.qty_remaining -= take;
          remaining -= take;
        }
        s.valueEl.innerHTML = `<span class="font-semibold text-ink">${fmtIDR(value)}</span>`;
      });
    }

    function rebuildIndexes() {
      $$('.batch-row', rowsContainer).forEach((r, i) => {
        r.querySelector('.row-no').textContent = i + 1;
      });
    }

    function removeRow(row) {
      const idx = rowState.findIndex(s => s.row === row);
      if (idx === -1) return;
      if (rowState.length <= 1) {
        showToast('Minimal harus ada 1 baris.', 'error');
        return;
      }
      rowState.splice(idx, 1);
      row.remove();
      rebuildIndexes();
      countInput.value = rowState.length;
      recomputeAllRows();
    }

    function setRowCount(n) {
      n = Math.max(1, Math.min(50, Number(n) || 1));
      rowsContainer.innerHTML = '';
      rowState.length = 0;
      for (let i = 0; i < n; i++) buildRow(i);
      countInput.value = n;
      recomputeAllRows();
    }

    // initial
    setRowCount(3);

    $('#out-batch-plus', root).addEventListener('click', () => setRowCount((+countInput.value || 0) + 1));
    $('#out-batch-minus', root).addEventListener('click', () => setRowCount((+countInput.value || 0) - 1));
    $('#out-apply-batch', root).addEventListener('click', () => setRowCount(+countInput.value));
    $('#out-add-row', root).addEventListener('click', () => {
      buildRow(rowState.length);
      countInput.value = rowState.length;
      recomputeAllRows();
    });
    $('#out-reset-batch', root).addEventListener('click', () => setRowCount(3));

    // Save → validate combined FIFO → Modal summary → Confirm → DB
    $('#out-save-batch', root).addEventListener('click', () => {
      const lotsCache = {};
      function getLots(item, vendor, unit) {
        const key = `${item}|${vendor}|${unit}`;
        if (!lotsCache[key]) {
          const { lots } = window.DB.getAvailableStock(item, vendor, unit);
          lotsCache[key] = lots.map(l => ({ ...l }));
        }
        return lotsCache[key];
      }

      const rows = [];
      let hasError = false;

      rowState.forEach(s => {
        const item   = s.comboItem.getValue();
        const vendor = s.comboVendor.getValue();
        const unit   = s.comboUnit.getValue();
        const qty    = Number(s.qtyEl.value);

        s.comboItem.root.classList.toggle('is-invalid',   !item);
        s.comboVendor.root.classList.toggle('is-invalid', !vendor);
        s.comboUnit.root.classList.toggle('is-invalid',   !unit);
        s.qtyEl.classList.toggle('is-invalid', !(qty > 0));

        if (!item || !vendor || !unit || !(qty > 0)) { hasError = true; return; }

        const lots = getLots(item, vendor, unit);
        const available = lots.reduce((a, l) => a + l.qty_remaining, 0);
        if (qty > available) {
          s.qtyEl.classList.add('is-invalid');
          s.valueEl.classList.add('is-invalid');
          s.stockHintEl.classList.add('is-warn');
          hasError = true;
          return;
        }

        let remaining = qty, value = 0;
        const allocations = [];
        for (const lot of lots) {
          if (remaining <= 0) break;
          const take = Math.min(lot.qty_remaining, remaining);
          if (take <= 0) continue;
          const subtotal = take * lot.price_per_unit;
          allocations.push({
            lot_id: lot.id, date: lot.created_at,
            take, price: lot.price_per_unit, subtotal,
          });
          lot.qty_remaining -= take;
          remaining -= take;
          value += subtotal;
        }
        rows.push({ item, vendor, unit, qty, value, allocations });
      });

      if (hasError) {
        showToast('Lengkapi semua kolom dengan benar atau stok tidak cukup.', 'error');
        return;
      }

      const grandTotal = rows.reduce((a, r) => a + r.value, 0);

      const rowSections = rows.map((r, i) => `
        <div class="out-summary-section" data-testid="out-summary-section-${i}">
          <div class="out-summary-head">
            <div>
              <span class="row-tag">Baris ${i + 1}</span>
              <p class="font-semibold text-ink">${r.item} · ${r.vendor}</p>
              <p class="text-xs text-inkSoft">${fmtNum(r.qty)} ${r.unit}</p>
            </div>
            <div class="text-right">
              <span class="row-tag">Subtotal</span>
              <p class="font-semibold text-ink">${fmtIDR(r.value)}</p>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="summary-table" data-testid="out-summary-table-${i}">
              <thead><tr><th>#</th><th>Lot</th><th>Tgl Masuk</th><th>Qty Diambil</th><th>Harga</th><th>Subtotal</th></tr></thead>
              <tbody>
                ${r.allocations.map((a, j) => `
                  <tr>
                    <td>${j + 1}</td>
                    <td class="font-mono text-xs">${a.lot_id}</td>
                    <td>${fmtDate(a.date)}</td>
                    <td>${fmtNum(a.take)} ${r.unit}</td>
                    <td>${fmtIDR(a.price)}</td>
                    <td class="font-medium">${fmtIDR(a.subtotal)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `).join('');

      openModal(`
        <h3>Ringkasan Barang Keluar (FIFO)</h3>
        <p class="text-sm text-inkSoft mt-1">${rows.length} baris siap disimpan. Periksa rincian alokasi lot tiap baris.</p>
        <div class="out-summary-list">${rowSections}</div>
        <div class="summary-total">
          <span>Total Nilai Keluar (FIFO)</span>
          <span data-testid="out-grand-total">${fmtIDR(grandTotal)}</span>
        </div>
        <div class="mt-5 flex justify-end gap-3">
          <button class="btn-pastel btn-ghost" data-modal-cancel data-testid="out-modal-cancel">Batal</button>
          <button class="btn-pastel btn-mint"  data-modal-confirm data-testid="out-modal-confirm">Konfirmasi & Simpan</button>
        </div>
      `, {
        onConfirm: () => {
          let saved = 0, totalValue = 0;
          try {
            for (const r of rows) {
              const res = window.DB.processStockOut({
                item: r.item, vendor: r.vendor, unit: r.unit, qty: r.qty,
              });
              saved++;
              totalValue += res.value;
            }
            showToast(`${saved} baris tersimpan. Total nilai: ${fmtIDR(totalValue)}`);
            setRowCount(3);
          } catch (e) {
            showToast(`${saved} tersimpan, error: ${e.message}`, 'error');
            setRowCount(3);
          }
        },
      });
    });
  }

  /* ----------------- HISTORY (Immutable Ledger + Tabs + Date filter) ------------------- */
  const historyState = { tab: 'all', from: '', to: '' };

  function renderHistory(root) {
    const wrap = document.createElement('div');
    wrap.className = 'space-y-5';
    wrap.innerHTML = `
      <div class="readonly-banner" data-testid="readonly-banner">
        <div class="lock-ico">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4" fill="none">
            <rect x="4" y="11" width="16" height="9" rx="2" stroke="currentColor" stroke-width="1.8"/>
            <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8"/>
          </svg>
        </div>
        <div>
          <p class="font-semibold">Catatan Bersifat Final (Immutable Ledger)</p>
          <p>Data pada halaman ini bersifat <strong>read-only</strong>. Tidak ada tombol ubah / hapus.
          Jika terdapat kesalahan pencatatan, lakukan <strong>input penyeimbang</strong> (koreksi positif/negatif) melalui form
          <strong>Input</strong> atau <strong>Output</strong> agar audit trail tetap utuh.</p>
        </div>
      </div>

      <div class="batch-card history-controls p-4 sm:p-5" data-testid="history-controls">
        <div class="history-tabs" role="tablist" data-testid="history-tabs">
          <button class="history-tab" data-tab="all"  data-testid="tab-all">Semua</button>
          <button class="history-tab" data-tab="in"   data-testid="tab-in">Masuk</button>
          <button class="history-tab" data-tab="out"  data-testid="tab-out">Keluar</button>
          <button class="history-tab" data-tab="loss" data-testid="tab-loss">Loss</button>
        </div>
        <div class="history-filter">
          <div class="history-filter-group">
            <label class="text-[11px] font-semibold uppercase tracking-[0.14em] text-inkSoft">Dari</label>
            <input type="date" class="input-pastel date-input" id="hist-from" data-testid="hist-from" value="${historyState.from}" />
          </div>
          <div class="history-filter-group">
            <label class="text-[11px] font-semibold uppercase tracking-[0.14em] text-inkSoft">Sampai</label>
            <input type="date" class="input-pastel date-input" id="hist-to" data-testid="hist-to" value="${historyState.to}" />
          </div>
          <button type="button" class="btn-pastel btn-ghost btn-sm" id="hist-clear" data-testid="hist-clear">Reset Filter</button>
        </div>
      </div>

      <div id="history-content" class="space-y-5" data-testid="history-content"></div>
    `;
    root.appendChild(wrap);

    const fromEl = $('#hist-from', root);
    const toEl   = $('#hist-to', root);
    const content = $('#history-content', root);

    function setActiveTab(tab) {
      historyState.tab = tab;
      $$('.history-tab', root).forEach(b => {
        b.classList.toggle('is-active', b.dataset.tab === tab);
      });
      renderContent();
    }

    $$('.history-tab', root).forEach(btn => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });
    setActiveTab(historyState.tab);

    fromEl.addEventListener('change', () => { historyState.from = fromEl.value; renderContent(); });
    toEl.addEventListener('change',   () => { historyState.to   = toEl.value;   renderContent(); });
    $('#hist-clear', root).addEventListener('click', () => {
      historyState.from = ''; historyState.to = '';
      fromEl.value = ''; toEl.value = '';
      renderContent();
    });

    /** Inclusive day-based range filter. Empty fields = open-ended. */
    function inRange(iso) {
      const t = new Date(iso).getTime();
      if (historyState.from) {
        const f = new Date(historyState.from + 'T00:00:00').getTime();
        if (t < f) return false;
      }
      if (historyState.to) {
        const e = new Date(historyState.to + 'T23:59:59.999').getTime();
        if (t > e) return false;
      }
      return true;
    }

    function getFiltered() {
      return {
        stockIn:  window.DB.getAllStockIn().filter(r => inRange(r.created_at)),
        stockOut: window.DB.getAllStockOut().filter(r => inRange(r.created_at)),
        losses:   window.DB.getAllLosses().filter(r => inRange(r.created_at)),
      };
    }

    function emptyHint() {
      if (historyState.from && historyState.to && historyState.from === historyState.to) {
        return `Tidak ada data pada tanggal ${historyState.from}.`;
      }
      if (historyState.from || historyState.to) {
        return `Tidak ada data pada rentang yang dipilih.`;
      }
      return null;
    }

    function sectionIn(stockIn) {
      return `
        <div class="batch-card p-5" data-testid="history-in-section">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="font-display text-lg font-semibold text-ink">Riwayat Barang Masuk</h3>
              <p class="text-xs text-inkSoft mt-0.5">Diurutkan dari yang terbaru.</p>
            </div>
            <span class="tag tag-mint">${stockIn.length} entri</span>
          </div>
          <div class="overflow-x-auto rounded-2xl border border-lavender-50">
            <table class="history-table" data-testid="history-in-table">
              <thead><tr>
                <th>ID</th><th>Tanggal</th><th>Barang</th><th>Vendor</th>
                <th>Qty</th><th>Sisa</th><th>Harga</th><th>Subtotal</th>
              </tr></thead>
              <tbody>
                ${stockIn.map(r => `
                  <tr>
                    <td class="font-mono text-xs text-inkSoft">${r.id}</td>
                    <td class="text-inkSoft">${fmtDate(r.created_at)}</td>
                    <td class="font-medium">${r.item}</td>
                    <td>${r.vendor}</td>
                    <td>${fmtNum(r.qty)} ${r.unit}</td>
                    <td>${fmtNum(r.qty_remaining)} ${r.unit}</td>
                    <td>${fmtIDR(r.price_per_unit)}</td>
                    <td class="font-medium">${fmtIDR(r.qty * r.price_per_unit)}</td>
                  </tr>
                `).join('') || `<tr><td colspan="8" class="text-center text-inkSoft py-6">${emptyHint() || 'Belum ada data masuk.'}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    function sectionOut(stockOut) {
      return `
        <div class="batch-card p-5" data-testid="history-out-section">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="font-display text-lg font-semibold text-ink">Riwayat Barang Keluar</h3>
              <p class="text-xs text-inkSoft mt-0.5">Nilai = COGS (FIFO) · Pendapatan = harga jual aktual.</p>
            </div>
            <span class="tag tag-peach">${stockOut.length} entri</span>
          </div>
          <div class="overflow-x-auto rounded-2xl border border-lavender-50">
            <table class="history-table" data-testid="history-out-table">
              <thead><tr>
                <th>ID</th><th>Tanggal</th><th>Barang</th><th>Vendor</th>
                <th>Qty</th><th>HPP (FIFO)</th><th>Pendapatan</th>
              </tr></thead>
              <tbody>
                ${stockOut.map(r => `
                  <tr>
                    <td class="font-mono text-xs text-inkSoft">${r.id}</td>
                    <td class="text-inkSoft">${fmtDate(r.created_at)}</td>
                    <td class="font-medium">${r.item}</td>
                    <td>${r.vendor}</td>
                    <td>${fmtNum(r.qty)} ${r.unit}</td>
                    <td>${fmtIDR(r.value)}</td>
                    <td class="font-medium">${fmtIDR(r.revenue || 0)}</td>
                  </tr>
                `).join('') || `<tr><td colspan="7" class="text-center text-inkSoft py-6">${emptyHint() || 'Belum ada data keluar.'}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    function sectionLoss(losses) {
      return `
        <div class="batch-card p-5" data-testid="history-loss-section">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="font-display text-lg font-semibold text-ink">Riwayat Loss (Reject / Retur)</h3>
              <p class="text-xs text-inkSoft mt-0.5">Tercatat sebagai kerugian inventori.</p>
            </div>
            <span class="tag tag-lavender">${losses.length} entri</span>
          </div>
          <div class="overflow-x-auto rounded-2xl border border-lavender-50">
            <table class="history-table" data-testid="history-losses-table">
              <thead><tr>
                <th>ID</th><th>Tanggal</th><th>Tipe</th><th>Barang</th>
                <th>Qty</th><th>Nilai Kerugian</th>
              </tr></thead>
              <tbody>
                ${losses.map(l => `
                  <tr>
                    <td class="font-mono text-xs text-inkSoft">${l.id}</td>
                    <td class="text-inkSoft">${fmtDate(l.created_at)}</td>
                    <td><span class="tag ${l.type === 'REJECT' ? 'tag-reject' : 'tag-retur'}">${l.type}</span></td>
                    <td class="font-medium">${l.item}</td>
                    <td>${fmtNum(l.qty)}</td>
                    <td class="font-medium">${fmtIDR(l.value)}</td>
                  </tr>
                `).join('') || `<tr><td colspan="6" class="text-center text-inkSoft py-6">${emptyHint() || 'Belum ada loss tercatat.'}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    function renderContent() {
      const { stockIn, stockOut, losses } = getFiltered();
      let html = '';
      if (historyState.tab === 'all') {
        html = sectionIn(stockIn) + sectionOut(stockOut) + sectionLoss(losses);
      } else if (historyState.tab === 'in') {
        html = sectionIn(stockIn);
      } else if (historyState.tab === 'out') {
        html = sectionOut(stockOut);
      } else if (historyState.tab === 'loss') {
        html = sectionLoss(losses);
      }
      content.innerHTML = html;
    }
  }

  /* --------------------- DASHBOARD analytics ----------------------- */
  const PASTEL = {
    pink:   '#F4B5C7',
    blue:   '#B5D0EE',
    green:  '#B5E0C9',
    yellow: '#F4DAA5',
    purple: '#C8B6E2',
    peach:  '#F2C5B0',
  };
  // Theme-aware text/grid colors read at render time from CSS variables
  function getChartThemeColors() {
    const cs = getComputedStyle(document.body);
    return {
      ink:     cs.getPropertyValue('--c-ink').trim()      || '#3A3D5C',
      inkSoft: cs.getPropertyValue('--c-ink-soft').trim() || '#6B6E8A',
      grid:    cs.getPropertyValue('--chart-grid').trim() || 'rgba(58,61,92,0.08)',
      cardBg:  cs.getPropertyValue('--bg-card').trim()    || '#fff',
      borderSoft: cs.getPropertyValue('--border-medium').trim() || '#E7DCF5',
    };
  }
  function _withAlpha(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  function buildBaseChartOpts() {
    const c = getChartThemeColors();
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: c.inkSoft, font: { family: 'Plus Jakarta Sans', size: 11, weight: '500' }, padding: 12, boxWidth: 12, boxHeight: 12, usePointStyle: true },
        },
        tooltip: {
          backgroundColor: c.cardBg,
          titleColor: c.ink,
          bodyColor: c.ink,
          borderColor: c.borderSoft,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 12,
          titleFont: { family: 'Plus Jakarta Sans', weight: '600' },
          bodyFont:  { family: 'Plus Jakarta Sans' },
        },
      },
      scales: {
        x: { ticks: { color: c.inkSoft, font: { family: 'Plus Jakarta Sans', size: 10 } }, grid: { display: false } },
        y: { ticks: { color: c.inkSoft, font: { family: 'Plus Jakarta Sans', size: 10 } }, grid: { color: c.grid, drawBorder: false } },
      },
    };
  }

  // Keep references to destroy on re-render
  const chartInstances = {};

  function renderDashboard(root) {
    const s = window.DB.getDashboardStats();
    const flow = window.DB.getMonthlyCashFlow(12);
    const loss = window.DB.getLossSummary();
    const abc  = window.DB.getABCClassification();
    const fc   = window.DB.getDemandForecast(3);

    const stats = [
      { label: 'Transaksi Masuk', value: s.totalIn,  hint: '12 bln',            tone: 'lavender' },
      { label: 'Transaksi Keluar',value: s.totalOut, hint: 'Pengeluaran',       tone: 'peach' },
      { label: 'Sisa Stok',       value: fmtNum(s.stockOnHand), hint: 'Unit',   tone: 'mint' },
      { label: 'Nilai Inventaris',value: fmtIDR(s.inventoryValue), hint: 'FIFO valuation', tone: 'lavender' },
    ];
    const toneMap = {
      lavender: 'bg-lavender-50 border-lavender-100',
      mint:     'bg-mint-50 border-mint-100',
      peach:    'bg-peach-50 border-peach-100',
    };

    const wrap = document.createElement('div');
    wrap.className = 'space-y-5';
    wrap.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 class="font-display text-lg font-semibold text-ink">Analytics & Forecasting</h3>
          <p class="text-sm text-inkSoft">Ringkasan kinerja inventori 12 bulan terakhir.</p>
        </div>
        <button type="button" class="btn-pastel btn-peach" id="reset-regen" data-testid="reset-regen">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-4 h-4 mr-1.5" fill="none">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M3 3v5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Reset &amp; Generate Ulang Data
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        ${stats.map(st => `
          <div class="stat-card ${toneMap[st.tone]}" data-testid="stat-${st.label.toLowerCase().replace(/\s+/g,'-')}">
            <p class="text-xs uppercase tracking-[0.18em] text-inkSoft font-semibold">${st.label}</p>
            <p class="font-display text-2xl font-semibold text-ink mt-2">${st.value}</p>
            <p class="text-xs text-inkSoft mt-1.5">${st.hint}</p>
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="chart-card lg:col-span-2" data-testid="chart-cashflow">
          <div class="chart-card-header">
            <div>
              <h3>Arus Kas Bulanan</h3>
              <p>Pengeluaran (IN) vs Pendapatan (OUT) — 12 bulan terakhir</p>
            </div>
            <span class="tag tag-lavender">Line</span>
          </div>
          <div class="chart-wrap tall"><canvas id="chart-cashflow-canvas"></canvas></div>
        </div>

        <div class="chart-card" data-testid="chart-loss">
          <div class="chart-card-header">
            <div>
              <h3>Loss Tracker</h3>
              <p>Reject vs Retur (total: <strong>${fmtIDR(loss.total)}</strong>)</p>
            </div>
            <span class="tag tag-peach">Pie</span>
          </div>
          <div class="chart-wrap"><canvas id="chart-loss-canvas"></canvas></div>
        </div>

        <div class="chart-card" data-testid="chart-abc">
          <div class="chart-card-header">
            <div>
              <h3>Klasifikasi ABC (Pareto)</h3>
              <p>Item berdasarkan nilai aset (kelas A/B/C)</p>
            </div>
            <span class="tag tag-mint">Bar</span>
          </div>
          <div class="chart-wrap"><canvas id="chart-abc-canvas"></canvas></div>
        </div>

        <div class="chart-card lg:col-span-2" data-testid="chart-forecast">
          <div class="chart-card-header">
            <div>
              <h3>Demand Forecasting — Moving Average (window=${fc.window})</h3>
              <p>Prediksi total qty keluar bulan depan: <strong>${fmtNum(fc.nextForecast)} unit</strong></p>
            </div>
            <span class="tag tag-lavender">Forecast</span>
          </div>
          <div class="chart-wrap tall"><canvas id="chart-forecast-canvas"></canvas></div>
        </div>
      </div>

      <div class="batch-card p-5" data-testid="abc-table">
        <h3 class="font-display text-lg font-semibold text-ink mb-3">Rincian Pareto ABC</h3>
        <div class="overflow-x-auto rounded-2xl border border-lavender-50">
          <table class="history-table">
            <thead><tr><th>Kelas</th><th>Barang</th><th>Nilai Aset</th><th>Share</th><th>Kumulatif</th></tr></thead>
            <tbody>
              ${abc.map(r => `
                <tr>
                  <td><span class="abc-badge abc-${r.class}">${r.class}</span></td>
                  <td class="font-medium">${r.item}</td>
                  <td>${fmtIDR(r.value)}</td>
                  <td>${r.share.toFixed(1)}%</td>
                  <td>${r.cumulative.toFixed(1)}%</td>
                </tr>
              `).join('') || `<tr><td colspan="5" class="text-center text-inkSoft py-6">Belum ada data inventori.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
    root.appendChild(wrap);

    /* ---- Bind Reset & Regenerate ---- */
    $('#reset-regen', root).addEventListener('click', () => {
      openModal(`
        <h3>Reset &amp; Generate Ulang Data</h3>
        <p class="text-sm text-inkSoft mt-2">Aksi ini akan <strong>menghapus seluruh transaksi</strong> (IN, OUT, Loss) lalu menulis ulang dataset historis 12 bulan. Tindakan tidak dapat dibatalkan.</p>
        <div class="mt-5 flex justify-end gap-3">
          <button class="btn-pastel btn-ghost" data-modal-cancel data-testid="reset-cancel">Batal</button>
          <button class="btn-pastel btn-peach"  data-modal-confirm data-testid="reset-confirm">Reset Sekarang</button>
        </div>
      `, {
        onConfirm: () => {
          try {
            window.DB.resetAll();
            const r = window.DB.seedHistoricalData();
            showToast(`Database direset. ${r.in} IN · ${r.out} OUT · ${r.losses} Loss.`);
            navigateTo('dashboard'); // re-render
          } catch (e) {
            showToast(e.message, 'error');
          }
        },
      });
    });

    /* ---- Destroy old charts before recreating ---- */
    Object.keys(chartInstances).forEach(k => {
      try { chartInstances[k].destroy(); } catch (_) { /* noop */ }
      delete chartInstances[k];
    });

    if (!window.Chart) { showToast('Chart.js gagal dimuat.', 'error'); return; }

    // Build chart options based on current theme
    const baseChartOpts = buildBaseChartOpts();
    const chartC = getChartThemeColors();

    /* 1) Cash Flow Line */
    chartInstances.cashflow = new Chart(document.getElementById('chart-cashflow-canvas'), {
      type: 'line',
      data: {
        labels: flow.map(b => b.label),
        datasets: [
          {
            label: 'Pengeluaran (IN)',
            data: flow.map(b => b.in_amount),
            borderColor: PASTEL.pink,
            backgroundColor: _withAlpha(PASTEL.pink, 0.18),
            pointBackgroundColor: PASTEL.pink,
            pointRadius: 3, pointHoverRadius: 5,
            borderWidth: 2.5, tension: 0.36, fill: true,
          },
          {
            label: 'Pendapatan (OUT)',
            data: flow.map(b => b.out_amount),
            borderColor: PASTEL.green,
            backgroundColor: _withAlpha(PASTEL.green, 0.18),
            pointBackgroundColor: PASTEL.green,
            pointRadius: 3, pointHoverRadius: 5,
            borderWidth: 2.5, tension: 0.36, fill: true,
          },
        ],
      },
      options: {
        ...baseChartOpts,
        scales: {
          ...baseChartOpts.scales,
          y: {
            ...baseChartOpts.scales.y,
            ticks: { ...baseChartOpts.scales.y.ticks, callback: v => 'Rp ' + (v / 1e6).toFixed(1) + ' jt' },
          },
        },
      },
    });

    /* 2) Loss Tracker Pie */
    chartInstances.loss = new Chart(document.getElementById('chart-loss-canvas'), {
      type: 'doughnut',
      data: {
        labels: ['Reject', 'Retur'],
        datasets: [{
          data: [loss.reject, loss.retur],
          backgroundColor: [PASTEL.pink, PASTEL.yellow],
          borderColor: chartC.cardBg,
          borderWidth: 4,
          hoverOffset: 8,
        }],
      },
      options: {
        ...baseChartOpts,
        cutout: '62%',
        scales: {}, // doughnut has none
        plugins: {
          ...baseChartOpts.plugins,
          tooltip: {
            ...baseChartOpts.plugins.tooltip,
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed;
                const total = ctx.dataset.data.reduce((a, b) => a + b, 0) || 1;
                const pct = ((v / total) * 100).toFixed(1);
                return `${ctx.label}: ${fmtIDR(v)} (${pct}%)`;
              },
            },
          },
        },
      },
    });

    /* 3) ABC Pareto Bar */
    chartInstances.abc = new Chart(document.getElementById('chart-abc-canvas'), {
      type: 'bar',
      data: {
        labels: abc.map(r => r.item),
        datasets: [{
          label: 'Nilai Aset',
          data: abc.map(r => r.value),
          backgroundColor: abc.map(r =>
            r.class === 'A' ? PASTEL.green :
            r.class === 'B' ? PASTEL.purple : PASTEL.peach
          ),
          borderRadius: 10,
          borderSkipped: false,
          maxBarThickness: 32,
        }],
      },
      options: {
        ...baseChartOpts,
        indexAxis: 'y',
        plugins: {
          ...baseChartOpts.plugins,
          legend: { display: false },
          tooltip: {
            ...baseChartOpts.plugins.tooltip,
            callbacks: {
              label: (ctx) => {
                const r = abc[ctx.dataIndex];
                return `Kelas ${r.class} · ${fmtIDR(r.value)} (${r.share.toFixed(1)}%)`;
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: chartC.inkSoft, font: { size: 10 }, callback: v => 'Rp ' + (v / 1e6).toFixed(1) + ' jt' }, grid: { color: chartC.grid, drawBorder: false } },
          y: { ticks: { color: chartC.inkSoft, font: { size: 10 } }, grid: { display: false } },
        },
      },
    });

    /* 4) Demand Forecast (Moving Average) */
    chartInstances.forecast = new Chart(document.getElementById('chart-forecast-canvas'), {
      type: 'line',
      data: {
        labels: fc.labels,
        datasets: [
          {
            label: 'Aktual',
            data: fc.actual,
            borderColor: PASTEL.blue,
            backgroundColor: _withAlpha(PASTEL.blue, 0.20),
            pointBackgroundColor: PASTEL.blue,
            pointRadius: 3, pointHoverRadius: 5,
            borderWidth: 2.5, tension: 0.32, fill: true, spanGaps: false,
          },
          {
            label: 'Forecast (MA-3)',
            data: fc.forecast,
            borderColor: PASTEL.purple,
            backgroundColor: 'transparent',
            pointBackgroundColor: PASTEL.purple,
            pointRadius: 3, pointHoverRadius: 5,
            borderWidth: 2.5, borderDash: [6, 4], tension: 0.32, fill: false, spanGaps: true,
          },
        ],
      },
      options: {
        ...baseChartOpts,
        scales: {
          ...baseChartOpts.scales,
          y: { ...baseChartOpts.scales.y, ticks: { ...baseChartOpts.scales.y.ticks, callback: v => fmtNum(v) + ' u' } },
        },
      },
    });
  }

  /* ----------------------------- Boot ------------------------------ */
  function init() {
    loadTheme();
    showScreen('welcome');
  }
  document.addEventListener('DOMContentLoaded', init);
})();