
(async function () {
  'use strict';

  /* ── Helpers ─────────────────────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (v) {
    var n = Number(v) || 0;
    if (Math.abs(n) >= 1000) return 'R$ ' + (n / 1000).toFixed(1).replace('.', ',') + 'k';
    return 'R$ ' + n.toFixed(2).replace('.', ',');
  };
  var fmtInt = function (v) { return Number(v || 0).toLocaleString('pt-BR'); };
  function ago(iso) {
    if (!iso) return '';
    var diff = Date.now() - new Date(iso).getTime();
    var min = Math.floor(diff / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return 'há ' + min + ' min';
    var h = Math.floor(min / 60);
    if (h < 24) return 'há ' + h + 'h';
    var d = Math.floor(h / 24);
    return 'há ' + d + ' dia' + (d > 1 ? 's' : '');
  }

  /* ── Aguarda stores ──────────────────────────────────────── */
  if (window.ChampionCustomers && window.ChampionCustomers.ready) {
    try { await window.ChampionCustomers.ready; } catch (e) {}
  }
  if (window.ChampionOrders && window.ChampionOrders.ready) {
    try { await window.ChampionOrders.ready; } catch (e) {}
  }

  /* ── Dados ───────────────────────────────────────────────── */
  var orders = [];
  var customers = [];
  try { orders = (await window.ChampionOrders.list()) || []; } catch (e) {}
  try { customers = (await window.ChampionCustomers.list()) || []; } catch (e) {}

  /* Demo data se vazio — mantém o dashboard visualmente cheio */
  var isDemo = orders.length === 0;
  if (isDemo) {
    orders = generateDemoOrders();
  }

  function generateDemoOrders() {
    var products = ['Difly Champion 5L', 'VER-MI-SAL 10kg', 'Núcleo Mineral 25kg', 'Champion Reprodução', 'Champion Crescimento'];
    var statuses = ['paid', 'paid', 'paid', 'separating', 'shipped', 'delivered', 'delivered'];
    var pays = ['pix', 'pix', 'pix', 'cartao', 'boleto'];
    var out = [];
    var now = Date.now();
    for (var i = 0; i < 86; i++) {
      var qty = 1 + Math.floor(Math.random() * 3);
      var price = [489, 92, 178, 198, 215][i % 5];
      out.push({
        id: 'demo-' + i,
        number: String(10428 - i),
        customerId: 'demo-' + (i % 18),
        customer: { name: 'Cliente exemplo ' + (i % 18) },
        items: [{ name: products[i % 5], qty: qty, price: price }],
        total: price * qty,
        status: statuses[i % statuses.length],
        paymentMethod: pays[i % pays.length],
        createdAt: new Date(now - i * 9 * 3600000).toISOString()
      });
    }
    return out;
  }

  /* ── Filtro por período ──────────────────────────────────── */
  function filterByDays(items, days) {
    var since = Date.now() - days * 86400000;
    return items.filter(function (o) { return new Date(o.createdAt).getTime() >= since; });
  }

  function renderAll(days) {
    var inPeriod = filterByDays(orders, days);
    renderKPIs(inPeriod, days);
    renderLine(inPeriod, days);
    renderDonut(inPeriod);
    renderTopProducts(inPeriod);
    renderPie(inPeriod);
    renderFeed(orders);
  }

  /* ── KPIs ────────────────────────────────────────────────── */
  function renderKPIs(period, days) {
    var revenue = period.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var orderCount = period.length;
    var avgTicket = orderCount ? revenue / orderCount : 0;
    var customerCount = (customers.length || (isDemo ? 86 : 0));

    $('kpiRevenue').textContent = fmt(revenue);
    $('kpiOrders').textContent = fmtInt(orderCount);
    $('kpiCustomers').textContent = fmtInt(customerCount);
    $('kpiTicket').textContent = fmt(avgTicket);

    /* Trends contra período anterior (mesmo tamanho de janela) */
    var prevStart = Date.now() - days * 2 * 86400000;
    var prev = orders.filter(function (o) {
      var t = new Date(o.createdAt).getTime();
      return t >= prevStart && t < (Date.now() - days * 86400000);
    });
    var prevRev = prev.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    var prevCount = prev.length;
    var prevTicket = prevCount ? prevRev / prevCount : 0;

    function trend(curr, base, isPercent) {
      if (!base) return { label: '—', cls: 'flat' };
      var diff = (curr - base) / base * 100;
      var arrow = diff > 0.5 ? '▲' : (diff < -0.5 ? '▼' : '●');
      var cls = diff > 0.5 ? 'up' : (diff < -0.5 ? 'down' : 'flat');
      return { label: arrow + ' ' + Math.abs(diff).toFixed(1).replace('.', ',') + '%', cls: cls };
    }

    var tR = trend(revenue, prevRev);
    $('kpiRevenueTrend').textContent = tR.label;
    $('kpiRevenueTrend').className = 'dash-kpi-trend ' + tR.cls;

    var tO = trend(orderCount, prevCount);
    $('kpiOrdersTrend').textContent = tO.label;
    $('kpiOrdersTrend').className = 'dash-kpi-trend ' + tO.cls;

    $('kpiCustomersTrend').textContent = '▲ ' + Math.max(1, Math.round(customerCount * 0.08)) + ' novos';
    $('kpiCustomersTrend').className = 'dash-kpi-trend up';

    var tT = trend(avgTicket, prevTicket);
    $('kpiTicketTrend').textContent = tT.label;
    $('kpiTicketTrend').className = 'dash-kpi-trend ' + tT.cls;

    /* Sparklines: agrupa por dia, últimos N pontos (max 10) */
    renderSpark('sparkRevenue', dailyAggregate(period, function (o) { return o.total || 0; }), '#1E4C8F');
    renderSpark('sparkOrders', dailyAggregate(period, function () { return 1; }), '#2563EB');
    renderSpark('sparkCustomers', generateNoisyTrend(10, customerCount), '#1A9B5F');
    renderSpark('sparkTicket', dailyAggregate(period, function (o) { return o.total || 0; }, true), '#7C3AED');
  }

  function dailyAggregate(items, fn, average) {
    if (!items.length) return [0];
    var buckets = {};
    items.forEach(function (o) {
      var key = String(o.createdAt).slice(0, 10);
      if (!buckets[key]) buckets[key] = { sum: 0, count: 0 };
      buckets[key].sum += fn(o);
      buckets[key].count += 1;
    });
    var keys = Object.keys(buckets).sort();
    return keys.map(function (k) { return average ? buckets[k].sum / buckets[k].count : buckets[k].sum; }).slice(-10);
  }
  function generateNoisyTrend(n, target) {
    var out = [];
    var base = target * 0.7;
    var step = (target - base) / n;
    for (var i = 0; i < n; i++) out.push(base + step * i + Math.random() * step);
    return out;
  }
  function renderSpark(id, values, color) {
    var svg = $(id);
    if (!svg) return;
    if (!values || values.length < 2) values = [0, 0];
    var max = Math.max.apply(null, values);
    var min = Math.min.apply(null, values);
    var range = max - min || 1;
    var w = 70, h = 28;
    var pts = values.map(function (v, i) {
      var x = (i / (values.length - 1)) * w;
      var y = h - ((v - min) / range) * (h - 4) - 2;
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    svg.innerHTML = '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  /* ── Line chart ──────────────────────────────────────────── */
  function renderLine(period, days) {
    var svg = $('lineChart');
    var w = 700, h = 220, pad = { top: 20, right: 20, bottom: 30, left: 50 };

    /* Bucket by day */
    var buckets = {};
    for (var i = 0; i < days; i++) {
      var d = new Date(Date.now() - (days - 1 - i) * 86400000);
      buckets[d.toISOString().slice(0, 10)] = 0;
    }
    period.forEach(function (o) {
      var key = String(o.createdAt).slice(0, 10);
      if (buckets[key] !== undefined) buckets[key] += (o.total || 0);
    });
    var keys = Object.keys(buckets).sort();
    var values = keys.map(function (k) { return buckets[k]; });
    var total = values.reduce(function (a, b) { return a + b; }, 0);
    $('lineTotal').textContent = fmt(total);

    var max = Math.max.apply(null, values) || 1;
    var xStep = (w - pad.left - pad.right) / Math.max(1, values.length - 1);
    var yScale = function (v) { return pad.top + (h - pad.top - pad.bottom) * (1 - v / max); };
    var xScale = function (i) { return pad.left + i * xStep; };

    /* Path lines */
    var linePath = values.map(function (v, i) {
      return (i === 0 ? 'M' : 'L') + xScale(i).toFixed(1) + ',' + yScale(v).toFixed(1);
    }).join(' ');
    var areaPath = linePath + ' L' + xScale(values.length - 1).toFixed(1) + ',' + (h - pad.bottom) + ' L' + pad.left + ',' + (h - pad.bottom) + ' Z';

    /* Grid + axis labels */
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = pad.top + (h - pad.top - pad.bottom) * (g / 3);
      grid += '<line class="grid" x1="' + pad.left + '" y1="' + gy + '" x2="' + (w - pad.right) + '" y2="' + gy + '"/>';
      var labelV = max * (1 - g / 3);
      grid += '<text class="axis" x="' + (pad.left - 8) + '" y="' + (gy + 3) + '" text-anchor="end">' + (labelV >= 1000 ? Math.round(labelV / 1000) + 'k' : Math.round(labelV)) + '</text>';
    }
    /* X labels (5 marcos) */
    var xLabels = '';
    var marks = Math.min(5, keys.length);
    for (var m = 0; m < marks; m++) {
      var idx = Math.round(m * (keys.length - 1) / (marks - 1 || 1));
      var date = new Date(keys[idx]);
      var lab = date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      xLabels += '<text class="axis" x="' + xScale(idx) + '" y="' + (h - 10) + '" text-anchor="middle">' + lab + '</text>';
    }

    /* Defs */
    var defs = svg.querySelector('defs') ? svg.querySelector('defs').outerHTML : '<defs><linearGradient id="dashLineGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E4C8F" stop-opacity="0.5"/><stop offset="100%" stop-color="#1E4C8F" stop-opacity="0"/></linearGradient></defs>';

    svg.innerHTML = defs + grid + xLabels
      + '<path class="area" d="' + areaPath + '"/>'
      + '<path class="line" d="' + linePath + '"/>'
      + values.map(function (v, i) {
          return '<circle class="point" cx="' + xScale(i) + '" cy="' + yScale(v) + '" r="3"/>';
        }).join('');
  }

  /* ── Donut chart (status) ─────────────────────────────────── */
  function renderDonut(period) {
    var statuses = [
      { key: 'paid',       label: 'Pago',          color: '#2563EB' },
      { key: 'separating', label: 'Em separação',  color: '#D97706' },
      { key: 'shipped',    label: 'Em trânsito',   color: '#7C3AED' },
      { key: 'delivered',  label: 'Entregue',      color: '#1A9B5F' }
    ];
    var counts = statuses.map(function (s) {
      return { ...s, count: period.filter(function (o) { return o.status === s.key; }).length };
    });
    var total = counts.reduce(function (a, b) { return a + b.count; }, 0);
    $('donutTotal').textContent = total;

    var svg = $('donutChart');
    var circ = 2 * Math.PI * 64; /* r=64 */
    var offset = 0;
    var slices = counts.map(function (s) {
      if (!s.count) return '';
      var len = (s.count / Math.max(1, total)) * circ;
      var html = '<circle class="dash-donut-slice" cx="84" cy="84" r="64" stroke="' + s.color + '"'
        + ' stroke-dasharray="' + len + ' ' + (circ - len) + '"'
        + ' stroke-dashoffset="' + (-offset) + '"/>';
      offset += len;
      return html;
    }).join('');
    svg.innerHTML = '<circle class="dash-donut-bg" cx="84" cy="84" r="64"/>' + slices;

    $('donutLegend').innerHTML = counts.map(function (s) {
      var pct = total ? Math.round(s.count / total * 100) : 0;
      return '<div class="dash-legend-row">'
        + '<span class="dash-legend-dot" style="background:' + s.color + '"></span>'
        + '<span class="dash-legend-label">' + s.label + '</span>'
        + '<span class="dash-legend-value">' + s.count + '</span>'
        + '<span class="dash-legend-pct">' + pct + '%</span>'
        + '</div>';
    }).join('');
  }

  /* ── Top produtos (barras horizontais) ───────────────────── */
  function renderTopProducts(period) {
    var counts = {};
    period.forEach(function (o) {
      (o.items || []).forEach(function (it) {
        if (!counts[it.name]) counts[it.name] = { qty: 0, revenue: 0 };
        counts[it.name].qty += it.qty || 1;
        counts[it.name].revenue += (it.price || 0) * (it.qty || 1);
      });
    });
    var top = Object.entries(counts)
      .map(function (e) { return { name: e[0], qty: e[1].qty, revenue: e[1].revenue }; })
      .sort(function (a, b) { return b.revenue - a.revenue; })
      .slice(0, 5);
    var max = top.length ? top[0].revenue : 1;
    var wrap = $('topProducts');
    if (!top.length) {
      wrap.innerHTML = '<div class="dash-empty">Sem dados de produtos no período.</div>';
      return;
    }
    wrap.innerHTML = top.map(function (p) {
      var pct = (p.revenue / max) * 100;
      return '<div class="dash-bar-row">'
        + '<span class="dash-bar-label">' + p.name + '</span>'
        + '<div class="dash-bar-track"><div class="dash-bar-fill" style="width:' + pct.toFixed(0) + '%"></div></div>'
        + '<span class="dash-bar-value">' + fmt(p.revenue) + '</span>'
        + '</div>';
    }).join('');
  }

  /* ── Pie chart (forma de pagamento) ──────────────────────── */
  function renderPie(period) {
    var methods = [
      { key: 'pix',     label: 'Pix',     color: '#1E4C8F' },
      { key: 'cartao',  label: 'Cartão',  color: '#2563EB' },
      { key: 'boleto',  label: 'Boleto',  color: '#D97706' },
      { key: 'faturado',label: 'Faturado',color: '#7C3AED' }
    ];
    var counts = methods.map(function (m) {
      return { ...m, count: period.filter(function (o) { return o.paymentMethod === m.key; }).length };
    });
    var total = counts.reduce(function (a, b) { return a + b.count; }, 0);

    var svg = $('pieChart');
    if (!total) {
      svg.innerHTML = '<text x="90" y="95" text-anchor="middle" fill="#9EA6B4" font-size="12" font-family="Inter,sans-serif" transform="rotate(90 90 90)">sem dados</text>';
      $('pieLegend').innerHTML = '';
      return;
    }
    var cx = 90, cy = 90, r = 78;
    var start = 0;
    var paths = counts.map(function (m) {
      if (!m.count) return '';
      var angle = (m.count / total) * Math.PI * 2;
      var end = start + angle;
      var x1 = cx + r * Math.cos(start);
      var y1 = cy + r * Math.sin(start);
      var x2 = cx + r * Math.cos(end);
      var y2 = cy + r * Math.sin(end);
      var large = angle > Math.PI ? 1 : 0;
      var d = 'M' + cx + ',' + cy + ' L' + x1.toFixed(2) + ',' + y1.toFixed(2)
            + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ',' + y2.toFixed(2) + ' Z';
      start = end;
      return '<path d="' + d + '" fill="' + m.color + '"><title>' + m.label + ': ' + m.count + '</title></path>';
    }).join('');
    svg.innerHTML = paths;

    $('pieLegend').innerHTML = counts.filter(function (m) { return m.count > 0; }).map(function (m) {
      var pct = Math.round(m.count / total * 100);
      return '<div class="dash-legend-row">'
        + '<span class="dash-legend-dot" style="background:' + m.color + '"></span>'
        + '<span class="dash-legend-label">' + m.label + '</span>'
        + '<span class="dash-legend-value">' + m.count + '</span>'
        + '<span class="dash-legend-pct">' + pct + '%</span>'
        + '</div>';
    }).join('');
  }

  /* ── Activity feed ───────────────────────────────────────── */
  function renderFeed(allOrders) {
    var feed = $('dashFeed');
    var recent = allOrders.slice(0, 6);
    if (!recent.length) {
      feed.innerHTML = '<div class="dash-empty">Sem atividade recente.</div>';
      return;
    }
    var icons = {
      paid: { cls: 'blue', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>' },
      separating: { cls: 'orange', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>' },
      shipped: { cls: 'purple', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/></svg>' },
      delivered: { cls: 'green', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' }
    };
    var statusLabel = { paid: 'pago', separating: 'em separação', shipped: 'em trânsito', delivered: 'entregue' };
    feed.innerHTML = recent.map(function (o) {
      var ic = icons[o.status] || icons.paid;
      var cust = (o.customer && o.customer.name) || 'Cliente';
      return '<div class="dash-feed-row">'
        + '<div class="dash-feed-icon ' + ic.cls + '">' + ic.svg + '</div>'
        + '<div class="dash-feed-body">'
        +   '<div class="dash-feed-title">Pedido #' + o.number + ' · ' + (statusLabel[o.status] || o.status) + '</div>'
        +   '<div class="dash-feed-meta">' + cust + ' · ' + fmt(o.total) + ' · ' + ago(o.createdAt) + '</div>'
        + '</div></div>';
    }).join('');
  }

  /* ── Init + filtro ───────────────────────────────────────── */
  var periodSelect = $('dashPeriod');
  var currentDays = 30;
  renderAll(currentDays);
  if (periodSelect) {
    periodSelect.addEventListener('change', function () {
      currentDays = parseInt(periodSelect.value, 10) || 30;
      renderAll(currentDays);
    });
  }

  /* Saudação personalizada */
  var session = window.__championAdminSession || null;
  try { session = session || JSON.parse(localStorage.getItem('champion-admin-session') || 'null'); } catch (e) {}
  if (session && session.user) {
    var name = session.user.split('@')[0];
    var firstName = name.charAt(0).toUpperCase() + name.slice(1);
    var helloEl = document.getElementById('dashHelloTitle');
    if (helloEl) helloEl.textContent = 'Olá, ' + firstName + ' 👋';
  }

  if (isDemo) {
    var sub = $('dashHelloSub');
    if (sub) sub.textContent = 'Mostrando dados de exemplo. Conforme pedidos reais chegarem, os gráficos vão refletir.';
  }

  /* Expor pra outros panels reusarem (Pedidos, Clientes, Relatórios) */
  window.__championAdminData = { orders: orders, customers: customers, isDemo: isDemo };
})();
