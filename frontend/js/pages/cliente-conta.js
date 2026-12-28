
(function () {
  var feedback = document.getElementById('feedback');

  function showError(msg) {
    feedback.className = 'feedback error';
    feedback.textContent = msg;
  }
  function showSuccess(msg) {
    feedback.className = 'feedback success';
    feedback.textContent = msg;
  }
  function clearFeedback() {
    feedback.className = 'feedback';
    feedback.textContent = '';
  }

  /* If already logged in, redirect to minha-conta */
  if (window.ChampionCustomers && window.ChampionCustomers.isLogged()) {
    var redirect = new URLSearchParams(location.search).get('redirect') || 'index.html';
    location.replace(redirect);
    return;
  }

  /* Tab switching */
  var tabs = document.querySelectorAll('.tabs button');
  var panels = document.querySelectorAll('[data-panel]');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var tab = b.getAttribute('data-tab');
      tabs.forEach(function (x) { x.classList.toggle('is-active', x === b); });
      panels.forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-panel') === tab); });
      clearFeedback();
      document.getElementById('title').textContent = tab === 'signup' ? 'Criar minha conta' : 'Acessar minha conta';
      document.getElementById('subtitle').textContent = tab === 'signup'
        ? 'Crie sua conta para finalizar pedidos e acompanhar entregas.'
        : 'Acompanhe pedidos, dados de entrega e histórico de compras.';
    });
  });

  /* Login */
  document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    clearFeedback();
    var email = document.getElementById('loginEmail').value;
    var password = document.getElementById('loginPassword').value;
    try {
      await window.ChampionCustomers.login(email, password);
      var redirect = new URLSearchParams(location.search).get('redirect') || 'index.html';
      showSuccess('Bem-vindo de volta! Redirecionando…');
      setTimeout(function () { location.replace(redirect); }, 600);
    } catch (err) {
      showError(err.message || 'Não foi possível entrar.');
    }
  });

  /* Login / cadastro com Google */
  document.getElementById('googleBtn').addEventListener('click', async function () {
    clearFeedback();
    var btn = this;
    btn.disabled = true;
    try {
      await window.ChampionCustomers.loginWithGoogle();
      var redirect = new URLSearchParams(location.search).get('redirect') || 'index.html';
      showSuccess('Conectado com Google! Redirecionando…');
      setTimeout(function () { location.replace(redirect); }, 600);
    } catch (err) {
      showError(err.message || 'Não foi possível entrar com o Google.');
      btn.disabled = false;
    }
  });

  /* Esqueci minha senha — envia e-mail de redefinição (Firebase Auth) */
  document.getElementById('forgotLink').addEventListener('click', async function (e) {
    e.preventDefault();
    clearFeedback();
    var email = document.getElementById('loginEmail').value.trim();
    if (!email) {
      showError('Digite seu e-mail no campo acima e clique em "Esqueci minha senha".');
      document.getElementById('loginEmail').focus();
      return;
    }
    try {
      await window.ChampionCustomers.resetPassword(email);
      showSuccess('Se houver uma conta com esse e-mail, enviamos as instruções para redefinir a senha. Confira sua caixa de entrada e o spam.');
    } catch (err) {
      showError(err.message || 'Não foi possível enviar o e-mail de redefinição.');
    }
  });

  /* Signup */
  document.getElementById('signupForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    clearFeedback();
    var input = {
      name: document.getElementById('suName').value,
      email: document.getElementById('suEmail').value,
      phone: document.getElementById('suPhone').value,
      profile: document.getElementById('suProfile').value,
      cpfCnpj: document.getElementById('suDoc').value,
      password: document.getElementById('suPassword').value
    };
    try {
      await window.ChampionCustomers.register(input);
      var redirect = new URLSearchParams(location.search).get('redirect') || 'index.html';
      showSuccess('Conta criada! Redirecionando…');
      setTimeout(function () { location.replace(redirect); }, 600);
    } catch (err) {
      showError(err.message || 'Não foi possível criar a conta.');
    }
  });
})();
