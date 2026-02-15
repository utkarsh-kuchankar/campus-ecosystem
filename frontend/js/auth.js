(function() {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginSection = document.getElementById('login-form');
  const registerSection = document.getElementById('register-form');
  const showRegister = document.getElementById('showRegister');
  const showLogin = document.getElementById('showLogin');
  const authMessage = document.getElementById('authMessage');

  if (getToken()) {
    window.location.href = 'app.html';
    return;
  }

  function showMsg(msg) {
    authMessage.textContent = msg;
    authMessage.classList.remove('hidden');
  }
  function hideMsg() {
    authMessage.classList.add('hidden');
  }

  showRegister.addEventListener('click', function(e) {
    e.preventDefault();
    loginSection.classList.add('hidden');
    registerSection.classList.remove('hidden');
    hideMsg();
  });
  showLogin.addEventListener('click', function(e) {
    e.preventDefault();
    registerSection.classList.add('hidden');
    loginSection.classList.remove('hidden');
    hideMsg();
  });

  loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    hideMsg();
    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('loginEmail').value,
          password: document.getElementById('loginPassword').value
        })
      });
      setToken(res.token);
      window.location.href = 'app.html';
    } catch (err) {
      showMsg(err.message || 'Login failed');
    }
  });

  registerForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    hideMsg();
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('regName').value,
          email: document.getElementById('regEmail').value,
          password: document.getElementById('regPassword').value,
          role: document.getElementById('regRole').value,
          department: document.getElementById('regDept').value || undefined
        })
      });
      setToken(res.token);
      window.location.href = 'app.html';
    } catch (err) {
      showMsg(err.message || 'Registration failed');
    }
  });
})();
