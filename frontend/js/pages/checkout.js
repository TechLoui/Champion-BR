
(async function () {
  var CART_KEY = 'champion-cart';

  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { cart = []; }

  /* If cart empty, send back to index */
  if (!cart.length) {
    document.getElementById('checkoutWrap').innerHTML = '<div class="card" style="margin:auto;max-width:520px;text-align:center"><h2>Carrinho vazio</h2><p style="margin:12px 0 18px;color:#687080">Adicione produtos antes de finalizar a compra.</p><a class="btn btn-primary" href="/produtos">Ver produtos</a></div>';
    return;
  }

  /* A sessão existente pré-preenche o e-mail. A identificação da compra é
     concluída pelo cliente no checkout hospedado da Shopify. */
  if (window.ChampionCustomers) {
    try { await window.ChampionCustomers.ready; } catch (e) {}
  }

  function fmt(v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); }

  /* Checkout hospedado, disponível com shopify-config.js configurado. */
  function renderShopifyCheckout(items, shopify) {
    var current = window.ChampionCustomers && window.ChampionCustomers.currentSession();
    var email = current && current.email ? current.email : '';
    var subtotal = items.reduce(function (s, i) { return s + (Number(i.price) || 0) * (Number(i.qty) || 1); }, 0);

    document.getElementById('summaryItems').innerHTML = items.map(function (i) {
      return '<li class="summary-item">'
        + (i.image ? '<img src="' + i.image + '" alt="" />' : '<div class="summary-item-img" style="width:44px;height:44px;background:#F4F5F8;border-radius:7px;display:flex;align-items:center;justify-content:center;font-weight:700;color:#9EA6B4">' + (i.name || '?').charAt(0) + '</div>')
        + '<div class="summary-item-info"><h4>' + (i.name || 'Produto') + '</h4><p>' + (i.qty || 1) + '× · ' + fmt(i.price) + '</p></div>'
        + '<div class="summary-item-price">' + fmt((i.price || 0) * (i.qty || 1)) + '</div></li>';
    }).join('');
    document.getElementById('totals').innerHTML =
      '<div class="totals-row"><span>Subtotal</span><span>' + fmt(subtotal) + '</span></div>'
      + '<div class="totals-row total"><span>Total</span><span>' + fmt(subtotal) + '</span></div>'
      + '<div class="totals-row" style="margin-top:8px;color:#9EA6B4;font-size:12px">Frete e pagamento são calculados na próxima etapa, no ambiente seguro.</div>';

    var lock = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    var idText = email
      ? 'Conectado como <strong>' + email + '</strong>'
      : 'Você informa e-mail e endereço na próxima etapa.';
    var left = document.querySelector('#checkoutWrap > div');
    left.innerHTML =
      '<h1>Finalizar compra</h1>'
      + '<p class="lead">Revise seu pedido abaixo. Na próxima etapa você informa a entrega e conclui o pagamento com total segurança.</p>'
      + '<div class="card co-steps-card">'
      +   '<ol class="co-steps">'
      +     '<li><span class="co-num is-done"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span><div class="co-step-txt"><strong>Pedido montado</strong><span>Seus itens estão no resumo.</span></div></li>'
      +     '<li><span class="co-num">2</span><div class="co-step-txt"><strong>Identificação e entrega</strong><span>' + idText + '</span></div></li>'
      +     '<li><span class="co-num">3</span><div class="co-step-txt"><strong>Pagamento seguro</strong><span>Pix, cartão ou boleto em ambiente protegido.</span></div></li>'
      +   '</ol>'
      + '</div>'
      + '<div class="feedback" id="feedback"></div>'
      + '<button class="btn btn-primary co-pay-btn" id="goPay" type="button">' + lock + ' Ir para o pagamento seguro →</button>'
      + '<p class="co-secure-note">' + lock + ' Ambiente criptografado — seus dados de pagamento não passam pelo nosso site.</p>';

    var fb = document.getElementById('feedback');
    var btn = document.getElementById('goPay');
    btn.addEventListener('click', async function () {
      fb.className = 'feedback'; fb.textContent = '';
      btn.disabled = true; btn.textContent = 'Redirecionando…';
      try {
        var lines = items.map(function (i) { return { variantId: i.variantId, qty: i.qty, id: i.id }; });
        /* Blindagem contra carrinhos antigos (itens salvos antes do variantId):
           resolve o GID pelo Shopify a partir do id do item (handle|variante). */
        if (lines.some(function (l) { return !l.variantId; })) {
          var prods = await shopify.getShopifyProducts();
          var byHandle = {};
          prods.forEach(function (p) { byHandle[p.id] = p; });
          lines.forEach(function (l) {
            if (l.variantId) return;
            var parts = String(l.id || '').split('|');
            var p = byHandle[parts[0]];
            if (!p) return;
            if (parts[1]) {
              var v = (p.variants || []).find(function (x) { return x.id === parts[1]; });
              if (v) l.variantId = v.variantId;
            } else {
              l.variantId = p.variantId;
            }
          });
        }
        var payload = lines.map(function (l) { return { variantId: l.variantId, qty: l.qty }; });
        var url = await shopify.createShopifyCheckout(payload, email);
        /* InitiateCheckout: último evento que este site consegue observar — daqui
           o cliente sai para o domínio da Shopify. O Purchase é disparado lá, pelo
           canal Facebook e Instagram, e não pode ser repetido aqui. */
        if (window.ChampionPixel) {
          window.ChampionPixel.track('InitiateCheckout', {
            currency: 'BRL',
            num_items: payload.reduce(function (s, i) { return s + (Number(i.qty) || 1); }, 0)
          });
        }
        /* Mesmo momento, lado do Google. O id do item vai sem o sufixo de
           variante ("handle|variante" -> "handle") porque é o handle que existe
           no feed do Merchant Center; com a chave composta o remarketing
           dinâmico não encontraria o produto. */
        if (window.ChampionTracking) {
          window.ChampionTracking.beginCheckout({
            total: items.reduce(function (s, i) {
              return s + (Number(i.price) || 0) * (Number(i.qty) || 1);
            }, 0),
            items: items.map(function (i) {
              return {
                id: String(i.id || '').split('|')[0],
                name: i.name,
                price: Number(i.price) || 0,
                qty: Number(i.qty) || 1
              };
            })
          });
        }
        try { localStorage.removeItem(CART_KEY); } catch (e) {}
        /* Saída pelo linker do Google, não por location.href direto: o salto
           para lojachampion.com.br precisa levar o _gl, senão o gclid do
           anúncio morre aqui e a compra na Shopify vira venda sem origem.
           Se o tracking não tiver carregado, cai no comportamento antigo. */
        if (window.ChampionTracking && window.ChampionTracking.irPara) {
          window.ChampionTracking.irPara(url);
        } else {
          window.location.href = url;
        }
      } catch (err) {
        fb.className = 'feedback error';
        fb.textContent = (err && err.message) || 'Não foi possível iniciar o checkout.';
        btn.disabled = false; btn.textContent = 'Ir para o pagamento seguro →';
      }
    });
  }

  try {
    var shopifyMod = await import('../shopify-client.js?v=20260902-3');
    if (shopifyMod.isShopifyEnabled()) {
      renderShopifyCheckout(cart, shopifyMod);
      return;
    }
  } catch (e) { /* A mensagem abaixo cobre módulo ou configuração indisponível. */ }

  /* Estado exibido quando o checkout Shopify está indisponível. */
  document.getElementById('checkoutWrap').innerHTML =
    '<div class="card" style="margin:auto;max-width:520px;text-align:center">'
    + '<h2>Checkout indisponivel no momento</h2>'
    + '<p style="margin:12px 0 18px;color:#687080">Nao foi possivel iniciar o pagamento. Tente novamente em instantes.</p>'
    + '<a class="btn btn-primary" href="/produtos">Voltar a loja</a></div>';

})();
