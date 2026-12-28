
(async function () {
  /* Auth guard */
  if (!window.ChampionCustomers || !window.ChampionCustomers.isLogged()) {
    location.replace('cliente-conta.html?redirect=minha-conta.html');
    return;
  }

  var customer = window.ChampionCustomers.currentSession();

  /* Header */
  document.getElementById('avatar').textContent = (customer.name || customer.email || 'A')[0].toUpperCase();
  document.getElementById('userName').textContent = 'Olá, ' + (customer.name || customer.email).split(' ')[0] + '!';
  document.getElementById('userEmail').textContent = customer.email + (customer.profile ? ' · ' + customer.profile : '');

  /* Logout */
  document.getElementById('logoutBtn').addEventListener('click', async function () {
    await window.ChampionCustomers.logout();
    location.replace('index.html');
  });

  /* Tab switching */
  document.querySelectorAll('.nav-card button').forEach(function (b) {
    b.addEventListener('click', function () {
      var tab = b.getAttribute('data-tab');
      document.querySelectorAll('.nav-card button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== tab; });
    });
  });

  /* ── Orders ── */
  function fmt(v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); }
  function statusPill(s) {
    var map = {
      paid: ['blue', 'Pago'],
      separating: ['amber', 'Em separação'],
      shipped: ['purple', 'Em trânsito'],
      delivered: ['green', 'Entregue'],
      cancelled: ['', 'Cancelado']
    };
    var v = map[s] || ['', s];
    return '<span class="pill ' + v[0] + '">' + v[1] + '</span>';
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  /* Refresh full profile from store (Firebase or local) — session cache may be stale */
  (async function () {
    try {
      var full = await window.ChampionCustomers.findById(customer.id);
      if (full) {
        customer = full;
        /* Re-fill profile/address forms with up-to-date data */
        document.getElementById('pName').value = full.name || '';
        document.getElementById('pPhone').value = full.phone || '';
        document.getElementById('pDoc').value = full.cpfCnpj || '';
        document.getElementById('pProfile').value = full.profile || 'pessoa-fisica';
        var a = full.address || {};
        document.getElementById('aCep').value = a.cep || '';
        document.getElementById('aUf').value = a.uf || '';
        document.getElementById('aCity').value = a.city || '';
        document.getElementById('aStreet').value = a.street || '';
        document.getElementById('aNumber').value = a.number || '';
        document.getElementById('aCompl').value = a.compl || '';
        document.getElementById('aNeigh').value = a.neigh || '';
      }
    } catch (e) {}
  })();

  var orders = await window.ChampionOrders.listByCustomer(customer.id);
  var ordersHtml = '';
  if (orders.length === 0) {
    ordersHtml = '<div class="empty"><strong>Nenhum pedido por aqui ainda</strong>Que tal começar pelos nossos produtos?<div style="margin-top:16px"><a class="btn btn-primary" href="/produtos">Ver produtos</a></div></div>';
  } else {
    ordersHtml = orders.map(function (o) {
      return '<div class="order">'
        + '<div class="order-head">'
        + '<div><h3>Pedido #' + o.number + '</h3><div class="meta">Realizado em ' + fmtDate(o.createdAt) + '</div></div>'
        + statusPill(o.status)
        + '</div>'
        + '<div class="order-items">'
        + o.items.map(function (i) {
            return '<div class="order-item">'
              + (i.image ? '<img src="' + i.image + '" alt="" />' : '')
              + '<div class="order-item-info"><div>' + i.name + '</div><p>' + i.qty + '× · ' + fmt(i.price) + '</p></div>'
              + '<div class="order-item-price">' + fmt(i.price * i.qty) + '</div>'
              + '</div>';
          }).join('')
        + '</div>'
        + '<div class="order-foot">'
        + '<span style="color:#9EA6B4">' + (o.paymentMethod || 'pix').toUpperCase() + ' · entrega para ' + (o.address && o.address.city ? o.address.city + '/' + o.address.uf : 'endereço cadastrado') + '</span>'
        + '<strong>' + fmt(o.total) + '</strong>'
        + '</div>'
        + '</div>';
    }).join('');
  }
  document.getElementById('ordersList').innerHTML = ordersHtml;

  /* ── Profile ── */
  document.getElementById('pName').value = customer.name || '';
  document.getElementById('pPhone').value = customer.phone || '';
  document.getElementById('pEmail').value = customer.email || '';
  document.getElementById('pDoc').value = customer.cpfCnpj || '';
  document.getElementById('pProfile').value = customer.profile || 'pessoa-fisica';
  document.getElementById('saveProfile').addEventListener('click', async function () {
    try {
      await window.ChampionCustomers.updateProfile(customer.id, {
        name: document.getElementById('pName').value.trim(),
        phone: document.getElementById('pPhone').value.trim(),
        cpfCnpj: document.getElementById('pDoc').value.trim(),
        profile: document.getElementById('pProfile').value
      });
      alert('Dados salvos!');
    } catch (err) { alert('Erro: ' + err.message); }
  });

  /* ── Address ── */
  var addr = customer.address || {};
  document.getElementById('aCep').value = addr.cep || '';
  document.getElementById('aUf').value = addr.uf || '';
  document.getElementById('aCity').value = addr.city || '';
  document.getElementById('aStreet').value = addr.street || '';
  document.getElementById('aNumber').value = addr.number || '';
  document.getElementById('aCompl').value = addr.compl || '';
  document.getElementById('aNeigh').value = addr.neigh || '';
  document.getElementById('saveAddress').addEventListener('click', async function () {
    try {
      await window.ChampionCustomers.updateProfile(customer.id, {
        address: {
          cep: document.getElementById('aCep').value.trim(),
          uf: document.getElementById('aUf').value.trim().toUpperCase(),
          city: document.getElementById('aCity').value.trim(),
          street: document.getElementById('aStreet').value.trim(),
          number: document.getElementById('aNumber').value.trim(),
          compl: document.getElementById('aCompl').value.trim(),
          neigh: document.getElementById('aNeigh').value.trim()
        }
      });
      alert('Endereço salvo!');
    } catch (err) { alert('Erro: ' + err.message); }
  });

  /* ── Security ── */
  document.getElementById('lastLogin').textContent = fmtDate(customer.lastLoginAt || customer.createdAt);
  document.getElementById('resetPwdBtn').addEventListener('click', async function () {
    var fb = document.getElementById('securityFeedback');
    var btn = this;
    fb.style.color = '#687080';
    fb.textContent = 'Enviando…';
    btn.disabled = true;
    try {
      await window.ChampionCustomers.resetPassword(customer.email);
      fb.style.color = '#1A7A48';
      fb.textContent = 'Link enviado para ' + customer.email + '. Confira sua caixa de entrada e o spam.';
    } catch (err) {
      fb.style.color = '#12315F';
      fb.textContent = err.message || 'Não foi possível enviar agora. Tente novamente.';
    } finally {
      btn.disabled = false;
    }
  });
})();
