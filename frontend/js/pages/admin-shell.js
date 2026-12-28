
(function () {
  var SESSION_KEY = 'champion-admin-session';

  var appEl = document.querySelector('[data-admin-app]');

  /* Auth guard: sem sessão, manda pra tela de login dedicada */
  var session = null;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) {}
  if (!session || !session.loggedAt) {
    window.location.replace('login-admin.html?expired=1');
    return;
  }

  /* Mostra o app */
  if (appEl) appEl.removeAttribute('hidden');
  var userEl = document.getElementById('adminUser');
  var modeEl = document.getElementById('adminMode');
  if (userEl) userEl.textContent = session.user || 'admin@champion.com.br';
  if (modeEl) modeEl.textContent = session.mode === 'firebase' ? 'Firebase' : 'Local';
  var avatar = document.querySelector('.ap-avatar');
  if (avatar) avatar.textContent = (session.user || 'A')[0].toUpperCase();

  /* Logout */
  var logoutBtn = document.getElementById('adminLogout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async function () {
      if (window.ChampionAdminAuth) await window.ChampionAdminAuth.logout();
      else try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
      window.location.replace('login-admin.html?logout=1');
    });
  }

  /* Quick-access tab buttons on dashboard */
  document.querySelectorAll('[data-admin-tab]').forEach(function(btn) {
    if (!btn.closest('.admin-nav') && !btn.closest('.ap-nav')) {
      btn.addEventListener('click', function() {
        var tab = btn.getAttribute('data-admin-tab');
        document.querySelectorAll('.ap-nav button[data-admin-tab]').forEach(function(n) {
          n.classList.toggle('is-active', n.getAttribute('data-admin-tab') === tab);
        });
        document.querySelectorAll('[data-admin-panel]').forEach(function(p) {
          p.hidden = p.getAttribute('data-admin-panel') !== tab;
        });
      });
    }
  });

  /* ── Mobile sidebar toggle ──────────────────────────── */
  var apSidebar = document.getElementById('apSidebar');
  var apBackdrop = document.getElementById('apSidebarBackdrop');
  var apToggle = document.getElementById('apMobileToggle');

  function openMobileSidebar() {
    if (apSidebar) apSidebar.classList.add('is-mobile-open');
    if (apBackdrop) apBackdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function closeMobileSidebar() {
    if (apSidebar) apSidebar.classList.remove('is-mobile-open');
    if (apBackdrop) apBackdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  if (apToggle) apToggle.addEventListener('click', function () {
    if (apSidebar && apSidebar.classList.contains('is-mobile-open')) closeMobileSidebar();
    else openMobileSidebar();
  });
  if (apBackdrop) apBackdrop.addEventListener('click', closeMobileSidebar);

  /* Fecha o sidebar ao clicar em qualquer item de navegação (só em mobile) */
  document.querySelectorAll('.ap-nav button[data-admin-tab], .ap-nav a, .ap-nav-submenu button').forEach(function (el) {
    el.addEventListener('click', function () {
      if (window.matchMedia('(max-width: 980px)').matches) {
        closeMobileSidebar();
      }
    });
  });

  /* Fecha com Escape */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && apSidebar && apSidebar.classList.contains('is-mobile-open')) {
      closeMobileSidebar();
    }
  });

  /* Se voltar pro desktop com o drawer aberto, fecha pra liberar o body */
  window.addEventListener('resize', function () {
    if (window.innerWidth > 980 && apSidebar && apSidebar.classList.contains('is-mobile-open')) {
      closeMobileSidebar();
    }
  });
})();
