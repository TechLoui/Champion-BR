
(async function () {
  'use strict';

  /* Aguarda dashboard popular __championAdminData */
  function waitForData() {
    return new Promise(function (resolve) {
      var tries = 0;
      var check = function () {
        if (window.__championAdminData) return resolve(window.__championAdminData);
        if (++tries > 60) return resolve({ orders: [], customers: [], isDemo: true });
        setTimeout(check, 100);
      };
      check();
    });
  }
  var data = await waitForData();
  var orders = data.orders;
  var customers = data.customers;

  /* ── Helpers ─────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function fmt(v) {
    var n = Number(v) || 0;
    if (Math.abs(n) >= 1000) return 'R$ ' + (n / 1000).toFixed(1).replace('.', ',') + 'k';
    return 'R$ ' + n.toFixed(2).replace('.', ',');
  }
  function fmtFull(v) { return 'R$ ' + (Number(v) || 0).toFixed(2).replace('.', ','); }
  function fmtInt(v) { return Number(v || 0).toLocaleString('pt-BR'); }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString('pt-BR') : '—'; }
  function ago(iso) {
    if (!iso) return '';
    var diff = Date.now() - new Date(iso).getTime();
    var h = Math.floor(diff / 3600000);
    if (h < 1) return Math.floor(diff / 60000) + 'min';
    if (h < 24) return h + 'h';
    return Math.floor(h / 24) + 'd';
  }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name, email) {
    var s = String(name || email || 'A').trim();
    var parts = s.split(/\s+/);
    return ((parts[0] || ' ')[0] + (parts.length > 1 ? (parts[parts.length - 1] || ' ')[0] : '')).toUpperCase();
  }
  function filterByDays(items, days) {
    var since = Date.now() - days * 86400000;
    return items.filter(function (o) { return new Date(o.createdAt).getTime() >= since; });
  }
  var statusMap = {
    pending: { pill: 'amber', label: 'Aguardando pagamento' },
    processing: { pill: 'amber', label: 'Em análise' },
    paid: { pill: 'blue', label: 'Pago' },
    separating: { pill: 'amber', label: 'Em separação' },
    shipped: { pill: 'purple', label: 'Em trânsito' },
    delivered: { pill: 'green', label: 'Entregue' },
    cancelled: { pill: 'gray', label: 'Cancelado' },
    refunded: { pill: 'red', label: 'Estornado' },
    failed: { pill: 'red', label: 'Falhou' }
  };

  /* Backend de pagamentos (mesmo host do checkout) — usado para estorno. */
  var ORDERS_API = 'https://champion-production-cab6.up.railway.app/api/checkout';

  /* Só dá para estornar pedidos pagos via Pagar.me (com cobrança vinculada). */
  function canRefund(o) {
    if (!o || !o.pagarmeChargeId) return false;
    return ['paid', 'separating', 'shipped', 'delivered'].indexOf(o.status) >= 0;
  }
  /* "Avançar" só vale na esteira de fulfillment de um pedido já pago.
     Nunca em pending/processing/failed (senão marcaria pago sem pagamento). */
  function canAdvance(o) {
    return o && ['paid', 'separating', 'shipped'].indexOf(o.status) >= 0;
  }

  /* ── Dropdown Relatórios ─────────────────────────────────── */
  var reportsGroup = $('reportsGroup');
  var reportsToggle = $('reportsToggle');
  if (reportsToggle) {
    reportsToggle.addEventListener('click', function () {
      reportsGroup.classList.toggle('is-open');
    });
  }
  /* Abre se a tab ativa for um relatório */
  document.querySelectorAll('[data-admin-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-admin-tab');
      if (t && t.indexOf('rep-') === 0) reportsGroup.classList.add('is-open');
      /* Re-renderiza quando troca de tab */
      setTimeout(function () { renderForTab(t); }, 30);
    });
  });

  /* ── Pedidos (Kanban + Lista) ────────────────────────────── */
  var ORDER_ICONS = {
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
  };
  function renderOrdersKpis() {
    var toSep = orders.filter(function (o) { return o.status === 'paid' || o.status === 'separating'; }).length;
    var ship = orders.filter(function (o) { return o.status === 'shipped'; }).length;
    var del = orders.filter(function (o) { return o.status === 'delivered'; }).length;
    var revenue = orders.filter(function (o) {
      return ['paid', 'separating', 'shipped', 'delivered'].indexOf(o.status) >= 0;
    }).reduce(function (a, o) { return a + (o.total || 0); }, 0);
    $('ordersKpis').innerHTML = ''
      + kpiCard('A separar', toSep, 'amber', ORDER_ICONS.box)
      + kpiCard('Em trânsito', ship, 'purple', ORDER_ICONS.truck)
      + kpiCard('Entregues', del, 'green', ORDER_ICONS.check)
      + kpiCard('Receita', fmt(revenue), 'orange', ORDER_ICONS.cash);
    $('ordersTotalTag').textContent = orders.length + ' pedidos';
  }
  function kpiCard(label, value, color, svg) {
    return '<div class="dash-kpi">'
      + '<div class="dash-kpi-head"><span class="dash-kpi-label">' + label + '</span>'
      + '<span class="dash-kpi-icon ' + color + '">' + svg + '</span></div>'
      + '<div class="dash-kpi-value">' + value + '</div></div>';
  }
  function filteredOrders() {
    var term = String(($('ordersSearch') || {}).value || '').trim().toLowerCase();
    var st = String(($('ordersStatusFilter') || {}).value || '');
    var fromStr = String(($('ordersDateFrom') || {}).value || '');
    var toStr = String(($('ordersDateTo') || {}).value || '');
    var from = fromStr ? new Date(fromStr + 'T00:00:00').getTime() : null;
    var to = toStr ? new Date(toStr + 'T23:59:59').getTime() : null;
    return orders.filter(function (o) {
      if (st && o.status !== st) return false;
      if (from != null || to != null) {
        var t = new Date(o.createdAt).getTime();
        if (isNaN(t)) return false;
        if (from != null && t < from) return false;
        if (to != null && t > to) return false;
      }
      if (!term) return true;
      var hay = (o.number + ' ' + (o.customer && o.customer.name || '')).toLowerCase();
      return hay.indexOf(term) >= 0;
    });
  }
  function orderCardHtml(o) {
    var s = statusMap[o.status] || { pill: 'gray', label: o.status };
    var cust = (o.customer && o.customer.name) || 'Cliente';
    var qty = (o.items || []).reduce(function (a, b) { return a + (b.qty || 1); }, 0);
    var pay = (o.paymentMethod || 'pix').toUpperCase();
    var actions = '';
    if (canAdvance(o)) actions += '<button class="ap-mini-btn primary" data-advance-order="' + o.id + '">Avançar →</button>';
    if (canRefund(o)) actions += '<button class="ap-mini-btn danger" data-refund-order="' + o.id + '">Estornar</button>';
    return '<div class="ap-ocard">'
      + '<div class="ap-ocard-top"><span class="ap-ocard-num">#' + o.number + '</span><span class="ap-pill ' + s.pill + '">' + s.label + '</span></div>'
      + '<div class="ap-ocard-cust">' + escHtml(cust) + '</div>'
      + '<div class="ap-ocard-meta"><span>' + qty + ' ' + (qty === 1 ? 'item' : 'itens') + '</span><span class="sep">·</span><span>' + pay + '</span><span class="sep">·</span><span>' + fmtDate(o.createdAt) + '</span></div>'
      + '<div class="ap-ocard-foot"><span class="ap-ocard-total">' + fmtFull(o.total) + '</span>'
      + (actions ? '<span class="ap-ocard-actions">' + actions + '</span>' : '')
      + '</div></div>';
  }
  function renderOrdersKanban() {
    var items = filteredOrders();
    var cols = {
      paid: { title: 'A separar', dot: '#2563EB', orders: [] },
      separating: { title: 'Em separação', dot: '#D97706', orders: [] },
      shipped: { title: 'Em trânsito', dot: '#7C3AED', orders: [] },
      delivered: { title: 'Entregue', dot: '#1A9B5F', orders: [] }
    };
    items.forEach(function (o) { if (cols[o.status]) cols[o.status].orders.push(o); });

    var pendingCount = items.filter(function (o) { return o.status === 'pending' || o.status === 'processing'; }).length;
    var alert = pendingCount
      ? '<div class="ap-orders-alert">⏳ <strong style="margin:0 2px">' + pendingCount + '</strong> pedido(s) aguardando pagamento — veja na <button type="button" class="ap-linkbtn" data-orders-view="list">Visão Lista</button>.</div>'
      : '';

    var board = Object.keys(cols).map(function (k) {
      var c = cols[k];
      var body = c.orders.length
        ? c.orders.map(orderCardHtml).join('')
        : '<div class="ap-kanban-empty">Nenhum pedido</div>';
      return '<div class="ap-kanban-col">'
        + '<div class="ap-kanban-head"><span class="ok-dot" style="background:' + c.dot + '"></span><h4>' + c.title + '</h4><span class="ap-kanban-count">' + c.orders.length + '</span></div>'
        + '<div class="ap-kanban-body">' + body + '</div>'
        + '</div>';
    }).join('');
    $('ordersKanban').innerHTML = alert + '<div class="ap-kanban">' + board + '</div>';
  }
  function renderOrdersList() {
    var items = filteredOrders();
    if (!items.length) {
      $('ordersList').innerHTML = '<div class="ap-data-empty"><strong>Nenhum pedido</strong>Os pedidos aparecem aqui quando clientes finalizam compras.</div>';
      return;
    }
    $('ordersList').innerHTML = '<div class="ap-table-scroll"><table class="ap-data-table">'
      + '<thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th class="num">Itens</th><th class="num">Total</th><th>Pagamento</th><th>Status</th><th class="col-actions">Ações</th></tr></thead><tbody>'
      + items.map(function (o) {
          var s = statusMap[o.status] || { pill: 'gray', label: o.status };
          var cust = (o.customer && o.customer.name) || '—';
          var email = (o.customer && o.customer.email) || '';
          var qty = (o.items || []).reduce(function (a, b) { return a + (b.qty || 1); }, 0);
          return '<tr>'
            + '<td class="strong">#' + o.number + '</td>'
            + '<td><div>' + escHtml(cust) + '</div>' + (email ? '<div class="muted">' + escHtml(email) + '</div>' : '') + '</td>'
            + '<td class="muted">' + fmtDate(o.createdAt) + '</td>'
            + '<td class="num">' + qty + '</td>'
            + '<td class="num strong">' + fmtFull(o.total) + '</td>'
            + '<td><span class="ap-tag">' + (o.paymentMethod || 'pix').toUpperCase() + '</span></td>'
            + '<td><span class="ap-pill ' + s.pill + '">' + s.label + '</span></td>'
            + '<td class="col-actions">'
                + (canAdvance(o) ? '<button class="ap-mini-btn primary" data-advance-order="' + o.id + '">Avançar</button>' : '')
                + (canRefund(o) ? (canAdvance(o) ? ' ' : '') + '<button class="ap-mini-btn danger" data-refund-order="' + o.id + '">Estornar</button>' : '')
                + (!canAdvance(o) && !canRefund(o) ? '<span class="muted">—</span>' : '')
              + '</td>'
            + '</tr>';
        }).join('')
      + '</tbody></table></div>';
  }
  function renderOrders() {
    renderOrdersKpis();
    var mode = String(($('ordersViewMode') || {}).value || 'kanban');
    $('ordersKanban').hidden = mode !== 'kanban';
    $('ordersList').hidden = mode !== 'list';
    if (mode === 'kanban') renderOrdersKanban();
    else renderOrdersList();
  }
  $('ordersSearch')?.addEventListener('input', renderOrders);
  $('ordersStatusFilter')?.addEventListener('change', renderOrders);
  $('ordersViewMode')?.addEventListener('change', renderOrders);
  $('ordersDateFrom')?.addEventListener('change', renderOrders);
  $('ordersDateTo')?.addEventListener('change', renderOrders);

  /* Atalho do alerta "aguardando pagamento" → troca para a Visão Lista */
  document.addEventListener('click', function (e) {
    var vb = e.target.closest('[data-orders-view]');
    if (!vb) return;
    var vm = $('ordersViewMode');
    if (vm) { vm.value = vb.getAttribute('data-orders-view'); renderOrders(); }
  });

  document.addEventListener('click', async function (e) {
    var advBtn = e.target.closest('[data-advance-order]');
    if (!advBtn) return;
    var id = advBtn.getAttribute('data-advance-order');
    var order = orders.find(function (o) { return o.id === id; });
    if (!order) return;
    var flow = ['paid', 'separating', 'shipped', 'delivered'];
    var idx = flow.indexOf(order.status);
    if (idx < 0) return; /* pending/processing/failed não avançam (evita marcar pago sem pagamento) */
    var next = flow[idx + 1];
    if (!next) return;
    if (window.ChampionOrders && window.ChampionOrders.mode() !== 'local') {
      try { await window.ChampionOrders.updateStatus(id, next); } catch (err) {}
    }
    order.status = next;
    renderOrders();
  });

  /* Estorno (admin) — chama o backend, que devolve a cobrança via Pagar.me. */
  document.addEventListener('click', async function (e) {
    var rfBtn = e.target.closest('[data-refund-order]');
    if (!rfBtn) return;
    var id = rfBtn.getAttribute('data-refund-order');
    var order = orders.find(function (o) { return o.id === id; });
    if (!order) return;
    if (!window.confirm('Estornar o pedido #' + order.number + '?\nO valor de ' + fmtFull(order.total)
        + ' será devolvido ao cliente. Esta ação não pode ser desfeita.')) return;
    var prev = rfBtn.textContent;
    rfBtn.disabled = true;
    rfBtn.textContent = 'Estornando…';
    try {
      var idToken = window.ChampionCustomers ? await window.ChampionCustomers.getIdToken() : null;
      if (!idToken) { alert('Sua sessão expirou. Faça login novamente.'); rfBtn.disabled = false; rfBtn.textContent = prev; return; }
      var res = await fetch(ORDERS_API + '/' + encodeURIComponent(id) + '/refund', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + idToken }
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || 'Não foi possível estornar.');
      order.status = 'refunded';
      renderOrders();
      if (window.ChampionToast) window.ChampionToast('Pedido #' + order.number + ' estornado.');
    } catch (err) {
      alert((err && err.message) || 'Erro ao estornar o pedido.');
      rfBtn.disabled = false;
      rfBtn.textContent = prev;
    }
  });

  /* ── Clientes ────────────────────────────────────────────── */
  function customerStats(id) {
    var own = orders.filter(function (o) { return o.customerId === id && o.status !== 'cancelled'; });
    return {
      count: own.length,
      total: own.reduce(function (a, b) { return a + (b.total || 0); }, 0),
      last: own.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); })[0]
    };
  }
  function renderCustomersKpis() {
    var active = customers.filter(function (c) { return c.status === 'active'; }).length;
    var b2b = customers.filter(function (c) { return c.profile === 'pecuarista' || c.profile === 'revenda'; }).length;
    var withOrders = customers.filter(function (c) { return customerStats(c.id).count > 0; }).length;
    var totalSpent = customers.reduce(function (a, c) { return a + customerStats(c.id).total; }, 0);
    var avg = customers.length ? totalSpent / customers.length : 0;
    $('customersKpis').innerHTML = ''
      + kpiCard('Clientes ativos', active, 'green', '👥')
      + kpiCard('B2B (pecuarista + revenda)', b2b, 'blue', '🏢')
      + kpiCard('Com pelo menos 1 pedido', withOrders, 'orange', '✓')
      + kpiCard('LTV médio', fmt(avg), 'purple', '$');
    $('customersTotalTag').textContent = customers.length + ' clientes';
  }
  var profileLabel = { 'pessoa-fisica': 'Pessoa Física', 'pecuarista': 'Pecuarista', 'revenda': 'Revenda' };
  function filteredCustomers() {
    var term = String(($('customersSearch') || {}).value || '').trim().toLowerCase();
    var pf = String(($('customersProfileFilter') || {}).value || '');
    var st = String(($('customersStatusFilter') || {}).value || '');
    return customers.filter(function (c) {
      if (pf && c.profile !== pf) return false;
      if (st && c.status !== st) return false;
      if (!term) return true;
      var hay = ((c.name || '') + ' ' + (c.email || '') + ' ' + (c.cpfCnpj || '')).toLowerCase();
      return hay.indexOf(term) >= 0;
    });
  }
  function renderCustomers() {
    renderCustomersKpis();
    var items = filteredCustomers();
    var tbody = document.querySelector('#customersTable tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div style="text-align:center;padding:36px 16px;color:#9EA6B4"><strong style="color:#131F35;display:block;margin-bottom:6px">Nenhum cliente cadastrado ainda</strong>Os clientes aparecem aqui assim que se cadastrarem no site.</div></td></tr>';
      return;
    }
    tbody.innerHTML = items.map(function (c) {
      var s = customerStats(c.id);
      var st = c.status === 'blocked' ? { pill: 'red', label: 'Bloqueado' } : { pill: 'green', label: 'Ativo' };
      return '<tr>'
        + '<td><div style="display:flex;align-items:center;gap:10px">'
        +   '<span class="ap-init">' + initials(c.name, c.email) + '</span>'
        +   '<div><div class="strong">' + escHtml(c.name || '—') + '</div><div class="muted">' + escHtml(c.email) + '</div></div>'
        + '</div></td>'
        + '<td><span class="ap-tag">' + (profileLabel[c.profile] || c.profile) + '</span></td>'
        + '<td>' + (c.address && c.address.city ? escHtml(c.address.city) + ' / ' + escHtml(c.address.uf) : '—') + '</td>'
        + '<td class="num">' + s.count + '</td>'
        + '<td class="num">' + fmt(s.total) + '</td>'
        + '<td class="muted">' + fmtDate(s.last && s.last.createdAt) + '</td>'
        + '<td><span class="ap-pill ' + st.pill + '">' + st.label + '</span></td>'
        + '<td class="col-actions"><button class="ap-mini-btn ' + (c.status === 'active' ? 'danger' : 'primary') + '" data-toggle-customer="' + c.id + '">'
        +   (c.status === 'active' ? 'Bloquear' : 'Reativar')
        + '</button></td>'
        + '</tr>';
    }).join('');
  }
  $('customersSearch')?.addEventListener('input', renderCustomers);
  $('customersProfileFilter')?.addEventListener('change', renderCustomers);
  $('customersStatusFilter')?.addEventListener('change', renderCustomers);
  document.addEventListener('click', async function (e) {
    var tg = e.target.closest('[data-toggle-customer]');
    if (!tg) return;
    var id = tg.getAttribute('data-toggle-customer');
    var c = customers.find(function (x) { return x.id === id; });
    if (!c) return;
    var newStatus = c.status === 'active' ? 'blocked' : 'active';
    if (window.ChampionCustomers && window.ChampionCustomers.mode() !== 'local') {
      try { await window.ChampionCustomers.updateProfile(id, { status: newStatus }); } catch (err) { return; }
    }
    c.status = newStatus;
    renderCustomers();
  });

  /* ── Relatórios ──────────────────────────────────────────── */
  function lineChart(svgId, period) {
    var svg = $(svgId);
    if (!svg) return;
    var w = 700, h = 220, pad = { top: 20, right: 20, bottom: 30, left: 50 };
    var buckets = {};
    for (var i = 0; i < period; i++) {
      var d = new Date(Date.now() - (period - 1 - i) * 86400000);
      buckets[d.toISOString().slice(0, 10)] = 0;
    }
    var inP = filterByDays(orders, period);
    inP.forEach(function (o) {
      var key = String(o.createdAt).slice(0, 10);
      if (buckets[key] !== undefined) buckets[key] += (o.total || 0);
    });
    var keys = Object.keys(buckets).sort();
    var values = keys.map(function (k) { return buckets[k]; });
    var max = Math.max.apply(null, values) || 1;
    var xs = function (i) { return pad.left + i * ((w - pad.left - pad.right) / Math.max(1, values.length - 1)); };
    var ys = function (v) { return pad.top + (h - pad.top - pad.bottom) * (1 - v / max); };
    var linePath = values.map(function (v, i) { return (i === 0 ? 'M' : 'L') + xs(i).toFixed(1) + ',' + ys(v).toFixed(1); }).join(' ');
    var areaPath = linePath + ' L' + xs(values.length - 1).toFixed(1) + ',' + (h - pad.bottom) + ' L' + pad.left + ',' + (h - pad.bottom) + ' Z';
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = pad.top + (h - pad.top - pad.bottom) * (g / 3);
      grid += '<line class="grid" x1="' + pad.left + '" y1="' + gy + '" x2="' + (w - pad.right) + '" y2="' + gy + '"/>';
      var lv = max * (1 - g / 3);
      grid += '<text class="axis" x="' + (pad.left - 8) + '" y="' + (gy + 3) + '" text-anchor="end">' + (lv >= 1000 ? Math.round(lv / 1000) + 'k' : Math.round(lv)) + '</text>';
    }
    svg.innerHTML = '<defs><linearGradient id="' + svgId + 'Grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E4C8F" stop-opacity="0.5"/><stop offset="100%" stop-color="#1E4C8F" stop-opacity="0"/></linearGradient></defs>'
      + grid
      + '<path class="area" d="' + areaPath + '" fill="url(#' + svgId + 'Grad)" opacity="0.5"/>'
      + '<path class="line" d="' + linePath + '"/>'
      + values.map(function (v, i) { return '<circle class="point" cx="' + xs(i) + '" cy="' + ys(v) + '" r="3"/>'; }).join('');
    return values.reduce(function (a, b) { return a + b; }, 0);
  }

  function renderRepSales() {
    var period = parseInt($('repSalesPeriod').value, 10) || 30;
    var inP = filterByDays(orders, period);
    var rev = inP.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var qty = inP.length;
    var items = inP.reduce(function (a, o) { return a + (o.items || []).reduce(function (b, it) { return b + (it.qty || 1); }, 0); }, 0);
    $('repSalesKpis').innerHTML = ''
      + kpiCard('Receita total', fmt(rev), 'orange', '$')
      + kpiCard('Pedidos', fmtInt(qty), 'blue', '#')
      + kpiCard('Itens vendidos', fmtInt(items), 'purple', '◇')
      + kpiCard('Ticket médio', fmt(qty ? rev / qty : 0), 'green', 'R$');
    var total = lineChart('repSalesChart', period);
    $('repSalesTotal').textContent = fmt(total);
  }
  $('repSalesPeriod')?.addEventListener('change', renderRepSales);

  function renderRepBestsellers() {
    var period = parseInt($('repBestsellersPeriod').value, 10) || 30;
    var inP = filterByDays(orders, period);
    var counts = {};
    inP.forEach(function (o) {
      (o.items || []).forEach(function (it) {
        if (!counts[it.name]) counts[it.name] = { qty: 0, revenue: 0, orderIds: new Set() };
        counts[it.name].qty += it.qty || 1;
        counts[it.name].revenue += (it.price || 0) * (it.qty || 1);
        counts[it.name].orderIds.add(o.id);
      });
    });
    var totalRev = Object.values(counts).reduce(function (a, b) { return a + b.revenue; }, 0) || 1;
    var top = Object.entries(counts)
      .map(function (e) { return { name: e[0], qty: e[1].qty, revenue: e[1].revenue, orders: e[1].orderIds.size }; })
      .sort(function (a, b) { return b.revenue - a.revenue; })
      .slice(0, 10);
    var tbody = document.querySelector('#repBestsellersTable tbody');
    tbody.innerHTML = top.length
      ? top.map(function (p, i) {
          var pct = (p.revenue / totalRev * 100).toFixed(1).replace('.', ',');
          return '<tr><td class="strong">' + (i + 1) + '</td><td class="strong">' + escHtml(p.name) + '</td>'
            + '<td class="num">' + p.orders + '</td><td class="num">' + p.qty + '</td>'
            + '<td class="num">' + fmt(p.revenue) + '</td><td class="num">' + pct + '%</td></tr>';
        }).join('')
      : '<tr><td colspan="6"><div class="ap-data-empty">Sem dados no período.</div></td></tr>';
  }
  $('repBestsellersPeriod')?.addEventListener('change', renderRepBestsellers);

  function renderRepTicket() {
    var period = parseInt($('repTicketPeriod').value, 10) || 30;
    var inP = filterByDays(orders, period);
    var rev = inP.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var avg = inP.length ? rev / inP.length : 0;
    var min = inP.length ? Math.min.apply(null, inP.map(function (o) { return o.total || 0; })) : 0;
    var max = inP.length ? Math.max.apply(null, inP.map(function (o) { return o.total || 0; })) : 0;
    $('repTicketKpis').innerHTML = ''
      + kpiCard('Ticket médio', fmt(avg), 'orange', 'R$')
      + kpiCard('Maior pedido', fmt(max), 'green', '↑')
      + kpiCard('Menor pedido', fmt(min), 'amber', '↓')
      + kpiCard('Total pedidos', fmtInt(inP.length), 'blue', '#');

    /* Daily average ticket */
    var buckets = {};
    for (var i = 0; i < period; i++) {
      var d = new Date(Date.now() - (period - 1 - i) * 86400000);
      buckets[d.toISOString().slice(0, 10)] = { sum: 0, count: 0 };
    }
    inP.forEach(function (o) {
      var key = String(o.createdAt).slice(0, 10);
      if (buckets[key]) { buckets[key].sum += (o.total || 0); buckets[key].count += 1; }
    });
    var keys = Object.keys(buckets).sort();
    var values = keys.map(function (k) { return buckets[k].count ? buckets[k].sum / buckets[k].count : 0; });
    drawSimpleLine('repTicketChart', values);

    /* Ranges */
    var ranges = [
      { label: 'Até R$ 100', min: 0, max: 100 },
      { label: 'R$ 100 - 300', min: 100, max: 300 },
      { label: 'R$ 300 - 600', min: 300, max: 600 },
      { label: 'R$ 600 - 1.500', min: 600, max: 1500 },
      { label: 'Acima R$ 1.500', min: 1500, max: Infinity }
    ];
    ranges.forEach(function (r) { r.count = inP.filter(function (o) { return (o.total || 0) >= r.min && (o.total || 0) < r.max; }).length; });
    var maxCount = Math.max.apply(null, ranges.map(function (r) { return r.count; })) || 1;
    $('repTicketRanges').innerHTML = ranges.map(function (r) {
      var pct = (r.count / maxCount) * 100;
      return '<div class="dash-bar-row"><span class="dash-bar-label">' + r.label + '</span>'
        + '<div class="dash-bar-track"><div class="dash-bar-fill" style="width:' + pct.toFixed(0) + '%"></div></div>'
        + '<span class="dash-bar-value">' + r.count + '</span></div>';
    }).join('');
  }
  function drawSimpleLine(svgId, values) {
    var svg = $(svgId);
    if (!svg) return;
    var w = 700, h = 220, pad = { top: 20, right: 20, bottom: 30, left: 50 };
    var max = Math.max.apply(null, values) || 1;
    var xs = function (i) { return pad.left + i * ((w - pad.left - pad.right) / Math.max(1, values.length - 1)); };
    var ys = function (v) { return pad.top + (h - pad.top - pad.bottom) * (1 - v / max); };
    var p = values.map(function (v, i) { return (i === 0 ? 'M' : 'L') + xs(i).toFixed(1) + ',' + ys(v).toFixed(1); }).join(' ');
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = pad.top + (h - pad.top - pad.bottom) * (g / 3);
      grid += '<line class="grid" x1="' + pad.left + '" y1="' + gy + '" x2="' + (w - pad.right) + '" y2="' + gy + '"/>';
    }
    svg.innerHTML = grid + '<path class="line" d="' + p + '"/>';
  }
  $('repTicketPeriod')?.addEventListener('change', renderRepTicket);

  function renderRepPending() {
    var pending = orders.filter(function (o) { return o.status === 'paid' || o.status === 'separating'; });
    var late = pending.filter(function (o) { return (Date.now() - new Date(o.createdAt).getTime()) > 2 * 86400000; });
    var totalValue = pending.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    $('repPendingKpis').innerHTML = ''
      + kpiCard('Total pendentes', pending.length, 'amber', '⏱')
      + kpiCard('Aguardando há +2 dias', late.length, 'red', '⚠')
      + kpiCard('Valor em aberto', fmt(totalValue), 'orange', '$')
      + kpiCard('Aguardando separação', orders.filter(function (o) { return o.status === 'separating'; }).length, 'blue', '📦');

    var tbody = document.querySelector('#repPendingTable tbody');
    tbody.innerHTML = pending.length
      ? pending.sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); }).map(function (o) {
          var s = statusMap[o.status];
          var lateClass = (Date.now() - new Date(o.createdAt).getTime()) > 2 * 86400000 ? 'red' : 'amber';
          return '<tr><td class="strong">#' + o.number + '</td><td>' + escHtml((o.customer && o.customer.name) || '—') + '</td>'
            + '<td><span class="ap-pill ' + lateClass + '">' + ago(o.createdAt) + '</span></td>'
            + '<td><span class="ap-pill ' + s.pill + '">' + s.label + '</span></td>'
            + '<td class="num">' + fmt(o.total) + '</td>'
            + '<td class="col-actions"><button class="ap-mini-btn primary" data-advance-order="' + o.id + '">Avançar</button></td></tr>';
        }).join('')
      : '<tr><td colspan="6"><div class="ap-data-empty"><strong>Tudo em dia!</strong>Nenhum pedido aguardando atendimento.</div></td></tr>';
  }

  function renderRepFinancial() {
    var period = parseInt($('repFinPeriod').value, 10) || 30;
    var inP = filterByDays(orders, period);
    var rev = inP.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var ship = inP.reduce(function (a, o) { return a + (o.shipping || 0); }, 0);
    var avg = inP.length ? rev / inP.length : 0;
    $('repFinKpis').innerHTML = ''
      + kpiCard('Faturamento total', fmt(rev), 'orange', '$')
      + kpiCard('Frete coletado', fmt(ship), 'blue', '🚚')
      + kpiCard('Ticket médio', fmt(avg), 'green', 'R$')
      + kpiCard('Receita líquida', fmt(rev - ship), 'purple', '≈');
    lineChart('repFinChart', period);

    /* Pie: forma de pagamento */
    var methods = [
      { key: 'pix', label: 'Pix', color: '#1E4C8F' },
      { key: 'cartao', label: 'Cartão', color: '#2563EB' },
      { key: 'boleto', label: 'Boleto', color: '#D97706' }
    ];
    var counts = methods.map(function (m) {
      var subset = inP.filter(function (o) { return o.paymentMethod === m.key; });
      return Object.assign({}, m, {
        count: subset.length,
        revenue: subset.reduce(function (a, o) { return a + (o.total || 0); }, 0)
      });
    });
    var totalCount = counts.reduce(function (a, b) { return a + b.count; }, 0);
    var svg = $('repFinPie');
    if (totalCount === 0) {
      svg.innerHTML = '<text x="90" y="95" text-anchor="middle" fill="#9EA6B4" font-size="12" font-family="Inter,sans-serif" transform="rotate(90 90 90)">sem dados</text>';
      $('repFinPieLegend').innerHTML = '';
    } else {
      var cx = 90, cy = 90, r = 78, start = 0;
      svg.style.transform = 'rotate(-90deg)';
      svg.innerHTML = counts.map(function (m) {
        if (!m.count) return '';
        var angle = (m.count / totalCount) * Math.PI * 2;
        var end = start + angle;
        var x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
        var x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
        var large = angle > Math.PI ? 1 : 0;
        var d = 'M' + cx + ',' + cy + ' L' + x1.toFixed(2) + ',' + y1.toFixed(2) + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ',' + y2.toFixed(2) + ' Z';
        start = end;
        return '<path d="' + d + '" fill="' + m.color + '"/>';
      }).join('');
      $('repFinPieLegend').innerHTML = counts.filter(function (m) { return m.count > 0; }).map(function (m) {
        var pct = Math.round(m.count / totalCount * 100);
        return '<div class="dash-legend-row"><span class="dash-legend-dot" style="background:' + m.color + '"></span>'
          + '<span class="dash-legend-label">' + m.label + '</span>'
          + '<span class="dash-legend-value">' + fmt(m.revenue) + '</span>'
          + '<span class="dash-legend-pct">' + pct + '%</span></div>';
      }).join('');
    }
  }
  $('repFinPeriod')?.addEventListener('change', renderRepFinancial);

  function renderRepAbandoned() {
    /* Carrinhos abertos: localStorage de outros usuários não acessamos diretamente.
       Mostramos funil baseado em sessões estimadas (10x pedidos) + visualização. */
    var convertedOrders = orders.length;
    var sessions = Math.max(convertedOrders * 12, 100);
    var visited = sessions;
    var viewedProduct = Math.round(sessions * 0.62);
    var addedCart = Math.round(sessions * 0.18);
    var startedCheckout = Math.round(sessions * 0.08);
    var purchased = convertedOrders;
    var abandonedRate = addedCart ? Math.round((1 - purchased / addedCart) * 100) : 0;
    var lostRevenue = (addedCart - purchased) * (orders.reduce(function (a, o) { return a + (o.total || 0); }, 0) / Math.max(1, orders.length));

    $('repAbandonedKpis').innerHTML = ''
      + kpiCard('Taxa de abandono', abandonedRate + '%', 'red', '↓')
      + kpiCard('Carrinhos com itens', fmtInt(addedCart - purchased), 'amber', '🛒')
      + kpiCard('Receita potencial perdida', fmt(lostRevenue), 'orange', '$')
      + kpiCard('Conversão final', (sessions ? (purchased / sessions * 100).toFixed(1) : '0') + '%', 'green', '✓');

    var funnel = [
      { label: 'Visitou o site', count: visited },
      { label: 'Viu produto', count: viewedProduct },
      { label: 'Adicionou ao carrinho', count: addedCart },
      { label: 'Iniciou checkout', count: startedCheckout },
      { label: 'Comprou', count: purchased }
    ];
    var max = funnel[0].count;
    $('repAbandonedFunnel').innerHTML = funnel.map(function (f, i) {
      var pct = (f.count / max) * 100;
      var color = i === funnel.length - 1 ? 'green' : (i >= 3 ? '' : 'alt');
      return '<div class="dash-bar-row"><span class="dash-bar-label">' + f.label + '</span>'
        + '<div class="dash-bar-track"><div class="dash-bar-fill ' + color + '" style="width:' + pct.toFixed(0) + '%"></div></div>'
        + '<span class="dash-bar-value">' + fmtInt(f.count) + '</span></div>';
    }).join('');

    /* Lista de carrinhos: não temos dados granulares. Mostramos amostra ilustrativa. */
    var sample = [
      { name: 'Visitante 8412', items: 3, value: 487, lastActive: '15min' },
      { name: 'Visitante 8408', items: 1, value: 129, lastActive: '42min' },
      { name: 'Visitante 8402', items: 5, value: 1240, lastActive: '2h' },
      { name: 'Visitante 8398', items: 2, value: 298, lastActive: '4h' }
    ];
    $('repAbandonedList').innerHTML = sample.map(function (s) {
      return '<div style="background:white;border:1px solid #E5E8EF;border-radius:9px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px">'
        + '<div><div style="font-weight:600">' + s.name + '</div><div style="color:#9EA6B4;font-size:11.5px">' + s.items + ' itens · há ' + s.lastActive + '</div></div>'
        + '<div style="font-weight:700;color:#131F35">' + fmt(s.value) + '</div></div>';
    }).join('') + '<p style="font-size:11.5px;color:#9EA6B4;margin-top:4px">Dados estimados. Para acompanhamento real, ative analytics no site.</p>';
  }

  /* Render quando tab é trocada */
  function renderForTab(name) {
    if (name === 'orders') renderOrders();
    else if (name === 'customers') renderCustomers();
    else if (name === 'rep-sales') renderRepSales();
    else if (name === 'rep-bestsellers') renderRepBestsellers();
    else if (name === 'rep-avg-ticket') renderRepTicket();
    else if (name === 'rep-pending') renderRepPending();
    else if (name === 'rep-financial') renderRepFinancial();
    else if (name === 'rep-abandoned') renderRepAbandoned();
  }

  /* Render inicial pra todos (alguns ficam hidden mas dados ficam prontos) */
  renderOrders();
  renderCustomers();
  renderRepSales();
  renderRepBestsellers();
  renderRepTicket();
  renderRepPending();
  renderRepFinancial();
  renderRepAbandoned();

  /* Badge de leads na topbar */
  if (window.__championAdminLeadsCount !== undefined) {
    var badge = $('topbarLeadsBadge');
    if (badge && window.__championAdminLeadsCount > 0) {
      badge.textContent = window.__championAdminLeadsCount;
      badge.hidden = false;
    }
  }
})();
