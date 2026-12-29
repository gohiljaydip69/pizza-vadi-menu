(() => {
  const cfg = window.PIZZA_VADI_CONFIG || {};
  const CATEGORIES = window.MENU_CATEGORIES || [];
  const ITEMS = (window.MENU_ITEMS || []).map((item, idx) => ({
    ...item,
    id: `pv-item-${idx + 1}`,
  }));
  const CUSTOMS = window.MENU_CUSTOMIZATIONS || [];

  const TABLE_KEY = 'pv_qr_table_v1';
  const CART_KEY = 'pv_qr_cart_v1';

  const state = {
    activeCat: 'all',
    filter: 'all', // all | jain | popular
    search: '',
    orderMode: 'Dine-In',
    tableNumber: '',
    cart: [],
    customItem: null,
    customQty: 1,
    customSelected: new Set(),
    customNote: '',
  };

  const el = (id) => document.getElementById(id);
  const formatINR = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

  let toastTimer = null;
  function showToast(msg) {
    const t = el('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  function loadInitialState() {
    el('brandSub').textContent = cfg.hours || 'Open Daily • 11:00 AM – 11:00 PM';
    try {
      const savedCart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (Array.isArray(savedCart)) state.cart = savedCart;
    } catch {}

    // Auto-detect table number from QR URL (?table=4 or ?t=T4)
    const params = new URLSearchParams(window.location.search);
    const qrTable = (params.get('table') || params.get('t') || '').trim().slice(0, 30);
    if (qrTable) {
      state.tableNumber = qrTable;
      try { sessionStorage.setItem(TABLE_KEY, qrTable); } catch {}
    } else {
      try { state.tableNumber = sessionStorage.getItem(TABLE_KEY) || ''; } catch {}
    }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch {}
  }

  function renderTableBar() {
    const hasTable = Boolean(state.tableNumber);
    el('tableEyebrow').textContent = hasTable ? 'Dine-In Table Active' : 'Dine-In Table Ordering';
    el('tableDisplay').textContent = hasTable
      ? `Ordering for Table ${state.tableNumber}`
      : 'Scan table QR or enter table number';
    el('tableForm').classList.toggle('hidden', hasTable);
    el('tableChangeBtn').classList.toggle('hidden', !hasTable);
    el('tableQuickInput').value = state.tableNumber;
    el('drawerTableInput').value = state.tableNumber;
  }

  function renderCategories() {
    const bar = el('categoryBar');
    const chips = [
      `<button type="button" class="cat-chip ${state.activeCat === 'all' ? 'active' : ''}" data-cat="all">All (${ITEMS.length})</button>`,
      ...CATEGORIES.map((c) => {
        const count = ITEMS.filter((i) => i.cat === c.slug).length;
        return `<button type="button" class="cat-chip ${state.activeCat === c.slug ? 'active' : ''}" data-cat="${c.slug}">${c.name} (${count})</button>`;
      }),
    ];
    bar.innerHTML = chips.join('');
    bar.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCat = btn.dataset.cat;
        renderCategories();
        renderMenu();
      });
    });
  }

  function getFilteredItems() {
    const q = state.search.trim().toLowerCase();
    return ITEMS.filter((item) => {
      if (state.activeCat !== 'all' && item.cat !== state.activeCat) return false;
      if (state.filter === 'jain' && !item.jain) return false;
      if (state.filter === 'popular' && !item.popular && !item.bestseller) return false;
      if (q) {
        const hay = `${item.name} ${item.desc || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMenu() {
    const filtered = getFilteredItems();
    el('resultCount').textContent = `Showing ${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;
    const list = el('menuList');
    if (filtered.length === 0) {
      list.innerHTML = `<div class="empty-state"><h3>No matching dishes found</h3><p style="font-size:.82rem;color:#51615c;margin-top:6px;">Try clearing your search or switching category.</p></div>`;
      return;
    }

    const catsToShow =
      state.activeCat === 'all'
        ? CATEGORIES
        : CATEGORIES.filter((c) => c.slug === state.activeCat);

    const html = catsToShow
      .map((cat) => {
        const items = filtered.filter((i) => i.cat === cat.slug);
        if (!items.length) return '';
        const cards = items
          .map(
            (item) => `
          <article class="item-card">
            <div>
              <div class="item-badges">
                <span class="veg-box" title="Vegetarian"><span></span></span>
                ${item.jain ? '<span class="badge badge-jain">Jain (J)</span>' : ''}
                ${item.bestseller ? '<span class="badge badge-best">★ Bestseller</span>' : ''}
              </div>
              <h3 class="item-name">${item.name}</h3>
              ${item.desc ? `<p class="item-desc">${item.desc}</p>` : ''}
            </div>
            <div class="item-bottom">
              <span class="item-price">${formatINR(item.price)}</span>
              <button type="button" class="add-btn ${item.custom ? '' : 'quick'}" data-id="${item.id}">
                ${item.custom ? 'Customize +' : 'Add +'}
              </button>
            </div>
          </article>`
          )
          .join('');
        return `
        <div>
          <h2 class="cat-section-title">${cat.name}</h2>
          <p class="cat-section-desc">${cat.description || ''}</p>
          <div class="items-grid">${cards}</div>
        </div>`;
      })
      .join('');

    list.innerHTML = html;
    list.querySelectorAll('.add-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = ITEMS.find((x) => x.id === btn.dataset.id);
        if (!item) return;
        if (item.custom) openCustomize(item);
        else addToCart(item, 1, []);
      });
    });
  }

  function addToCart(item, qty, customLabels, extraPrice = 0) {
    const unitPrice = Number(item.price) + Number(extraPrice);
    const key = `${item.id}::${customLabels.slice().sort().join('|')}`;
    const existing = state.cart.find((e) => e.key === key);
    if (existing) existing.qty += qty;
    else state.cart.push({ key, id: item.id, name: item.name, qty, unitPrice, customLabels });
    saveCart();
    updateCartBadges();
    showToast(`${item.name} added to order`);
  }

  function updateCartBadges() {
    const count = state.cart.reduce((s, e) => s + e.qty, 0);
    const subtotal = state.cart.reduce((s, e) => s + e.unitPrice * e.qty, 0);

    el('headerCartCount').textContent = count;
    el('headerCartCount').classList.toggle('hidden', count === 0);
    el('floatingCartBtn').classList.toggle('hidden', count === 0);
    el('floatingCartCount').textContent = count;
    el('floatingCartText').textContent = count === 1 ? 'item in order' : 'items in order';
    el('floatingCartTotal').textContent = formatINR(subtotal);
  }

  // Customization Sheet
  function openCustomize(item) {
    state.customItem = item;
    state.customQty = 1;
    state.customSelected = new Set();
    state.customNote = '';
    el('customTitle').textContent = item.name;
    el('customQtyVal').textContent = '1';

    const groups = [
      { key: 'crust', title: 'Crust Upgrade' },
      { key: 'extraCheese', title: 'Extra Cheese' },
      { key: 'topping', title: 'Extra Toppings (₹30)' },
      { key: 'vegetableTopping', title: 'Vegetable Toppings (₹30)' },
      { key: 'sauce', title: 'Dips & Thecha' },
      { key: 'spiceLevel', title: 'Spice Level' },
    ];

    const bodyHtml = groups
      .map((g) => {
        const opts = CUSTOMS.filter((o) => o.group === g.key && o.priceDelta > 0 || (g.key === 'spiceLevel' && o.group === g.key));
        if (!opts.length) return '';
        return `
        <div class="cust-group">
          <h3>${g.title}</h3>
          <div class="cust-options">
            ${opts
              .map(
                (o) => `<button type="button" class="cust-opt" data-opt="${o.group}::${o.name}" data-delta="${o.priceDelta}">${o.name}${o.priceDelta > 0 ? ` (+${formatINR(o.priceDelta)})` : ''}</button>`
              )
              .join('')}
          </div>
        </div>`;
      })
      .join('');

    el('customBody').innerHTML =
      bodyHtml +
      `<div class="cust-group"><h3>Special Note</h3><input type="text" id="customNoteInput" placeholder="e.g. Make it Jain, cut into 8 slices..." style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid #e0d4bc;background:#fffdf7;outline:none;" /></div>`;

    el('customBody').querySelectorAll('.cust-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.opt;
        if (state.customSelected.has(k)) state.customSelected.delete(k);
        else state.customSelected.add(k);
        btn.classList.toggle('selected');
        updateCustomTotal();
      });
    });

    el('customNoteInput').addEventListener('input', (e) => {
      state.customNote = e.target.value;
    });

    updateCustomTotal();
    el('customModal').classList.remove('hidden');
  }

  function updateCustomTotal() {
    if (!state.customItem) return;
    let delta = 0;
    state.customSelected.forEach((k) => {
      const [group, name] = k.split('::');
      const opt = CUSTOMS.find((o) => o.group === group && o.name === name);
      if (opt) delta += opt.priceDelta;
    });
    const total = (state.customItem.price + delta) * state.customQty;
    el('confirmCustomBtn').textContent = `Add to Order • ${formatINR(total)}`;
  }

  // Cart Drawer
  function renderCart() {
    const count = state.cart.reduce((s, e) => s + e.qty, 0);
    const subtotal = Math.round(state.cart.reduce((s, e) => s + e.unitPrice * e.qty, 0));
    const gst = Math.round(subtotal * (cfg.gstRate || 0.05));
    const total = subtotal + gst;

    el('cartSub').textContent = `${count} ${count === 1 ? 'item' : 'items'} selected`;
    el('sumSubtotal').textContent = formatINR(subtotal);
    el('sumGst').textContent = formatINR(gst);
    el('sumTotal').textContent = formatINR(total);
    el('clearCartBtn').classList.toggle('hidden', count === 0);
    el('orderDetailsBox').classList.toggle('hidden', count === 0);
    el('cartFooter').classList.toggle('hidden', count === 0);

    if (count === 0) {
      el('cartItemsList').innerHTML = `<div class="empty-state"><h3>Your order is empty</h3><p style="font-size:.82rem;color:#51615c;margin-top:6px;">Tap any pizza, bread, pasta, or mojito to start your order.</p></div>`;
      return;
    }

    el('cartItemsList').innerHTML = state.cart
      .map(
        (entry, i) => `
      <div class="cart-item">
        <div class="cart-item-top">
          <div>
            <p class="cart-item-name">${entry.name}</p>
            ${entry.customLabels?.length ? `<p class="cart-item-cust">${entry.customLabels.join(' • ')}</p>` : ''}
          </div>
          <button type="button" class="remove-btn" data-remove="${i}">Remove</button>
        </div>
        <div class="cart-item-bottom">
          <div class="qty-control">
            <button type="button" data-dec="${i}">−</button>
            <span>${entry.qty}</span>
            <button type="button" data-inc="${i}">+</button>
          </div>
          <strong>${formatINR(entry.unitPrice * entry.qty)}</strong>
        </div>
      </div>`
      )
      .join('');

    el('cartItemsList').querySelectorAll('[data-dec]').forEach((b) =>
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.dec);
        state.cart[idx].qty -= 1;
        if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
        saveCart();
        updateCartBadges();
        renderCart();
      })
    );
    el('cartItemsList').querySelectorAll('[data-inc]').forEach((b) =>
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.inc);
        state.cart[idx].qty += 1;
        saveCart();
        updateCartBadges();
        renderCart();
      })
    );
    el('cartItemsList').querySelectorAll('[data-remove]').forEach((b) =>
      b.addEventListener('click', () => {
        state.cart.splice(Number(b.dataset.remove), 1);
        saveCart();
        updateCartBadges();
        renderCart();
      })
    );
  }

  function buildOrderTemplate({ orderNumber, tableNumber, guestName, guestPhone, guestNote, items, subtotal, gst, total }) {
    const head = [
      `New Order — ${orderNumber}`,
      cfg.brandName || 'Pizza Vaડી',
      `Mode: ${state.orderMode}`,
      tableNumber ? `Table No: ${tableNumber}` : null,
      guestName ? `Guest: ${guestName}` : null,
      guestPhone ? `Phone: ${guestPhone}` : null,
    ].filter(Boolean);
    const lines = items.map((e, i) => {
      const c = e.customLabels?.length ? `\n   (${e.customLabels.join(' • ')})` : '';
      return `${i + 1}. ${e.name} × ${e.qty} — ${formatINR(e.unitPrice * e.qty)}${c}`;
    });
    const foot = [
      `Subtotal: ${formatINR(subtotal)}`,
      `Est. GST (5%): ${formatINR(gst)}`,
      `Total: ${formatINR(total)}`,
      guestNote ? `Note: ${guestNote}` : null,
    ].filter(Boolean);
    return `${head.join('\n')}\n\nOrder Items:\n${lines.join('\n')}\n\n${foot.join('\n')}`;
  }

  async function placeOrder() {
    if (state.cart.length === 0) return;
    const tNum = el('drawerTableInput').value.trim();
    if (state.orderMode === 'Dine-In' && !tNum) {
      el('tableError').classList.remove('hidden');
      el('drawerTableInput').focus();
      return;
    }
    el('tableError').classList.add('hidden');
    if (tNum) {
      state.tableNumber = tNum;
      try { sessionStorage.setItem(TABLE_KEY, tNum); } catch {}
      renderTableBar();
    }

    const guestName = el('guestNameInput').value.trim();
    const guestPhone = el('guestPhoneInput').value.trim();
    const guestNote = el('guestNoteInput').value.trim();
    const subtotal = Math.round(state.cart.reduce((s, e) => s + e.unitPrice * e.qty, 0));
    const gst = Math.round(subtotal * (cfg.gstRate || 0.05));
    const total = subtotal + gst;
    const fallbackOrderNo = `PV-${Math.floor(10000 + Math.random() * 90000)}`;

    const btn = el('placeOrderBtn');
    btn.disabled = true;
    btn.textContent = 'Placing Order...';

    let finalOrderNo = fallbackOrderNo;
    let finalMsg = buildOrderTemplate({
      orderNumber: fallbackOrderNo,
      tableNumber: tNum,
      guestName,
      guestPhone,
      guestNote,
      items: state.cart,
      subtotal,
      gst,
      total,
    });
    let statusNote = `Order prepared for admin number (+${cfg.adminWhatsappNumber || '919875041143'}). Please keep this screen or show it at the counter — you remain right in the menu.`;

    // If backend API URL is configured, send order directly to server (MongoDB + optional WhatsApp API push)
    if (cfg.apiUrl) {
      try {
        const res = await fetch(`${cfg.apiUrl.replace(/\/+$/, '')}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderMode: state.orderMode,
            tableNumber: tNum,
            customerName: guestName,
            customerPhone: guestPhone,
            guestNote,
            items: state.cart.map((e) => ({
              name: e.name,
              quantity: e.qty,
              unitPrice: e.unitPrice,
              customizationSummary: e.customLabels || [],
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'Order failed');
        finalOrderNo = data.data.orderNumber;
        finalMsg = data.data.formattedMessage;
        statusNote =
          data.data.whatsappDispatch?.status === 'sent'
            ? `Your order has been sent directly to our admin WhatsApp (+${data.data.adminWhatsappNumber}) and kitchen dashboard.`
            : `Your order is saved in our kitchen dashboard and the message below is prepared for admin (+${data.data.adminWhatsappNumber}).`;
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Place Order';
        showToast(err.message || 'Could not reach order server');
        return;
      }
    }

    state.cart = [];
    saveCart();
    updateCartBadges();
    el('guestNoteInput').value = '';
    btn.disabled = false;
    btn.textContent = 'Place Order';

    el('cartContent').classList.add('hidden');
    el('cartFooter').classList.add('hidden');
    el('confirmView').classList.remove('hidden');
    el('confirmMeta').textContent = `${finalOrderNo} • ${state.orderMode}${tNum ? ` • Table ${tNum}` : ''}`;
    el('confirmNote').textContent = statusNote;
    el('preparedMsg').textContent = finalMsg;
    showToast(`Order ${finalOrderNo} placed!`);
  }

  // Event wiring
  function bindEvents() {
    el('tableForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = el('tableQuickInput').value.trim();
      if (!val) return;
      state.tableNumber = val;
      try { sessionStorage.setItem(TABLE_KEY, val); } catch {}
      renderTableBar();
      showToast(`Table ${val} active`);
    });

    el('tableChangeBtn').addEventListener('click', () => {
      el('tableForm').classList.remove('hidden');
      el('tableChangeBtn').classList.add('hidden');
      el('tableQuickInput').focus();
    });

    el('searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      el('clearSearchBtn').classList.toggle('hidden', !state.search);
      renderMenu();
    });

    el('clearSearchBtn').addEventListener('click', () => {
      state.search = '';
      el('searchInput').value = '';
      el('clearSearchBtn').classList.add('hidden');
      renderMenu();
    });

    document.querySelectorAll('.pill').forEach((btn) =>
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        state.filter = btn.dataset.filter;
        renderMenu();
      })
    );

    const openCart = () => {
      el('confirmView').classList.add('hidden');
      el('cartContent').classList.remove('hidden');
      renderCart();
      el('drawerTableInput').value = state.tableNumber;
      el('cartDrawer').classList.remove('hidden');
    };
    const closeCart = () => el('cartDrawer').classList.add('hidden');

    el('headerCartBtn').addEventListener('click', openCart);
    el('floatingCartBtn').addEventListener('click', openCart);
    el('closeCartBtn').addEventListener('click', closeCart);
    el('cartDrawer').addEventListener('click', closeCart);
    el('backToMenuBtn').addEventListener('click', closeCart);

    document.querySelectorAll('.mode-btn').forEach((btn) =>
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.orderMode = btn.dataset.mode;
        el('tableFieldWrap').classList.toggle('hidden', state.orderMode !== 'Dine-In');
      })
    );

    el('clearCartBtn').addEventListener('click', () => {
      state.cart = [];
      saveCart();
      updateCartBadges();
      renderCart();
      showToast('Order cleared');
    });

    el('placeOrderBtn').addEventListener('click', placeOrder);

    el('copyOrderBtn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(el('preparedMsg').textContent);
        el('copyOrderBtn').textContent = 'Copied!';
        setTimeout(() => (el('copyOrderBtn').textContent = 'Copy'), 1800);
      } catch {}
    });

    // Custom modal events
    const closeCustom = () => el('customModal').classList.add('hidden');
    el('closeCustomBtn').addEventListener('click', closeCustom);
    el('customModal').addEventListener('click', closeCustom);
    el('customQtyMinus').addEventListener('click', () => {
      state.customQty = Math.max(1, state.customQty - 1);
      el('customQtyVal').textContent = String(state.customQty);
      updateCustomTotal();
    });
    el('customQtyPlus').addEventListener('click', () => {
      state.customQty += 1;
      el('customQtyVal').textContent = String(state.customQty);
      updateCustomTotal();
    });
    el('confirmCustomBtn').addEventListener('click', () => {
      if (!state.customItem) return;
      let delta = 0;
      const labels = [];
      state.customSelected.forEach((k) => {
        const [group, name] = k.split('::');
        const opt = CUSTOMS.find((o) => o.group === group && o.name === name);
        if (opt) {
          delta += opt.priceDelta;
          labels.push(opt.name);
        }
      });
      if (state.customNote.trim()) labels.push(`Note: "${state.customNote.trim()}"`);
      addToCart(state.customItem, state.customQty, labels, delta);
      closeCustom();
    });
  }

  loadInitialState();
  renderTableBar();
  renderCategories();
  renderMenu();
  updateCartBadges();
  bindEvents();
})();
