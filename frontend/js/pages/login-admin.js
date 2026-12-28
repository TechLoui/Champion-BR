
(function () {
  var form = document.querySelector('form');
  var errorBox = document.getElementById('loginError');
  var btn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errorBox.style.display = 'none';
    btn.disabled = true;
    btn.innerHTML = 'Entrando...';

    var email = form.querySelector('#email').value.trim().toLowerCase();
    var password = form.querySelector('#password').value.trim();

    try {
      await window.ChampionAdminAuth.login(email, password);
      window.location.replace('admin.html');
    } catch (err) {
      errorBox.textContent = err.message || 'Erro ao entrar.';
      errorBox.style.display = 'block';
      btn.disabled = false;
      btn.innerHTML = 'Entrar';
    }
  });
})();
