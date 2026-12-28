(function () {
  'use strict';

  var PORTAL = 'https://boletos.championpainel.com/';
  var EMBED_ORIGINS = ['https://champion.ind.br', 'https://www.champion.ind.br', 'https://comercial.championpainel.com'];
  var nav = document.getElementById('primaryNav');
  if (!nav || window.__chbBoletos) return;
  window.__chbBoletos = true;

  var receiptIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 7h6M9 11h6M9 15h3"/></svg>';

  function digits(value) { return String(value || '').replace(/\D/g, ''); }

  function mask(value) {
    var number = digits(value).slice(0, 14);
    if (number.length <= 11) {
      return number.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }
    return number.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  }

  function validDocument(number) {
    if (/^(\d)\1+$/.test(number)) return false;
    if (number.length === 11) {
      for (var size = 9; size <= 10; size++) {
        var sum = 0;
        for (var index = 0; index < size; index++) sum += Number(number[index]) * (size + 1 - index);
        var check = (sum * 10) % 11;
        if (check === 10) check = 0;
        if (check !== Number(number[size])) return false;
      }
      return true;
    }
    if (number.length !== 14) return false;
    function checkDigit(size) {
      var weights = size === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      var sum = 0;
      for (var index = 0; index < size; index++) sum += Number(number[index]) * weights[index];
      var remainder = sum % 11;
      return remainder < 2 ? 0 : 11 - remainder;
    }
    return checkDigit(12) === Number(number[12]) && checkDigit(13) === Number(number[13]);
  }

  function portalLink(label) {
    var link = document.createElement('a');
    link.href = PORTAL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = label;
    return link;
  }

  function openPortal(number) {
    var url = PORTAL + (number ? '#doc=' + digits(number) : '');
    var existing = document.querySelector('.chb-dialog[open]');
    if (existing) { existing.querySelector('.chb-close').focus(); return; }

    if (EMBED_ORIGINS.indexOf(window.location.origin) === -1 || typeof HTMLDialogElement === 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    var previousFocus = document.activeElement;
    var previousOverflow = document.body.style.overflow;
    var previousRootOverflow = document.documentElement.style.overflow;
    var dialog = document.createElement('dialog');
    dialog.className = 'chb-dialog';
    dialog.setAttribute('aria-labelledby', 'chb-title');
    dialog.innerHTML = '<header class="chb-dialog-header"><h2 id="chb-title">Boletos Champion</h2><a class="chb-external" target="_blank" rel="noopener noreferrer">Abrir em nova aba</a><button class="chb-close" type="button" aria-label="Fechar central de boletos">&times;</button></header><div class="chb-dialog-content"><p class="chb-loading" role="status">Carregando central de boletos…</p><iframe title="Central de boletos Champion" allow="clipboard-write" referrerpolicy="no-referrer"></iframe></div>';
    dialog.querySelector('.chb-external').href = url;
    var frame = dialog.querySelector('iframe');
    frame.addEventListener('load', function () {
      var loading = dialog.querySelector('.chb-loading');
      if (loading) loading.remove();
    });
    frame.src = url;

    function close() {
      dialog.close();
      dialog.remove();
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      var candidates = [previousFocus, document.getElementById('menuToggle'), document.querySelector('.mobile-menu-fab'), document.querySelector('.chb-quick')];
      var focusTarget = candidates.find(function (element) {
        if (!element) return false;
        var style = getComputedStyle(element);
        var rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0 && rect.left < window.innerWidth && rect.right > 0 && rect.top < window.innerHeight && rect.bottom > 0;
      });
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }
    dialog.querySelector('.chb-close').addEventListener('click', close);
    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    });
    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return;
      var box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
    });
    document.body.appendChild(dialog);
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector('.chb-close').focus({ preventScroll: true });
  }

  // The existing menu copies this link before it renders its mobile navigation.
  var menuLink = portalLink('Boletos');
  menuLink.className = 'chb-menu-link';
  nav.appendChild(menuLink);

  var topbar = document.querySelector('.topbar');
  var inner = topbar && topbar.querySelector('.topbar-inner');
  if (inner) {
    var entry = document.createElement('div');
    entry.className = 'chb-entry';
    entry.innerHTML = '<form class="chb-form" aria-label="Consultar boletos" novalidate><label for="chb-document">Boletos</label><div class="chb-field"><input id="chb-document" name="chb-document" type="text" inputmode="numeric" autocomplete="off" maxlength="18" placeholder="CPF ou CNPJ" aria-label="CPF ou CNPJ para consultar boletos" aria-describedby="chb-error"><button type="submit">Consultar</button></div><span class="chb-error" id="chb-error" aria-live="polite"></span></form><button class="chb-quick" type="button">' + receiptIcon + '<span>Boletos</span></button>';
    var input = entry.querySelector('input');
    var error = entry.querySelector('.chb-error');
    input.addEventListener('input', function () {
      input.value = mask(input.value);
      input.removeAttribute('aria-invalid');
      error.textContent = '';
    });
    entry.querySelector('form').addEventListener('submit', function (event) {
      event.preventDefault();
      var number = digits(input.value);
      if (!validDocument(number)) {
        error.textContent = 'Informe um CPF ou CNPJ válido.';
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      openPortal(number);
    });
    entry.querySelector('.chb-quick').addEventListener('click', function () { openPortal(''); });
    inner.insertBefore(entry, inner.querySelector('.topbar-social'));

    if (document.body.classList.contains('home-page')) {
      function syncHeaderHeight() {
        var height = topbar.getBoundingClientRect().height;
        if (height > 0) document.body.style.setProperty('--home-topbar-height', height + 'px');
      }
      syncHeaderHeight();
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncHeaderHeight).observe(topbar);
      else window.addEventListener('resize', syncHeaderHeight);
    }
  }

  var footer = document.querySelector('footer ul');
  if (footer) {
    var item = document.createElement('li');
    item.appendChild(portalLink('Boletos'));
    footer.appendChild(item);
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a');
    if (!link || link.href !== PORTAL || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    var mobile = link.closest('#mobilePanel');
    if (mobile) {
      var close = mobile.querySelector('.mobile-panel-close');
      if (close) close.click();
    }
    openPortal('');
  });

  function decorateMenu() {
    document.querySelectorAll('#mobilePanel a').forEach(function (link) {
      if (link.href === PORTAL && link.querySelector('.ico')) link.querySelector('.ico').innerHTML = receiptIcon;
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorateMenu);
  else decorateMenu();
})();
