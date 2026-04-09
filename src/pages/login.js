import { loginWithEmail, registerWithEmail, loginWithGoogle, isAdminEmail } from '../auth.js';
import { icons } from '../icons.js';
import { navigate } from '../router.js';
import { showToast } from '../toast.js';

export function renderLoginPage() {
  const app = document.getElementById('app');
  let isLogin = true;

  function render() {
    app.innerHTML = `
      <div class="login-page">
        <div class="login-bg"></div>
        <div class="login-container">
          <div class="login-card">
            <div class="login-brand">
              <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="30" stroke="url(#lg)" stroke-width="2.5" fill="rgba(129,140,248,0.08)"/>
                <circle cx="32" cy="32" r="12" fill="url(#lg)"/>
                <circle cx="32" cy="8" r="3.5" fill="#818cf8"/>
                <circle cx="32" cy="56" r="3.5" fill="#f59e0b"/>
                <circle cx="8" cy="32" r="3.5" fill="#34d399"/>
                <circle cx="56" cy="32" r="3.5" fill="#f43f5e"/>
                <defs>
                  <linearGradient id="lg" x1="0" y1="0" x2="64" y2="64">
                    <stop offset="0%" stop-color="#818cf8"/>
                    <stop offset="100%" stop-color="#f59e0b"/>
                  </linearGradient>
                </defs>
              </svg>
              <h1>ClassPing</h1>
              <p>June Bug Center Communication Hub</p>
            </div>

            <div class="login-tabs">
              <button class="login-tab ${isLogin ? 'active' : ''}" id="tab-login">Sign In</button>
              <button class="login-tab ${!isLogin ? 'active' : ''}" id="tab-register">Register</button>
            </div>

            <div class="form-error" id="auth-error"></div>

            <form id="auth-form">
              ${!isLogin ? `
                <div class="form-group">
                  <label class="form-label" for="displayName">Full Name</label>
                  <input class="form-input" type="text" id="displayName" placeholder="Enter your full name" required />
                </div>
              ` : ''}

              <div class="form-group">
                <label class="form-label" for="email">Email Address</label>
                <input class="form-input" type="email" id="email" placeholder="you@example.com" required />
              </div>

              <div class="form-group">
                <label class="form-label" for="password">Password</label>
                <input class="form-input" type="password" id="password" placeholder="${isLogin ? 'Enter your password' : 'Create a password (min 6 chars)'}" required minlength="6" />
              </div>

              ${!isLogin ? `
                <div class="form-group">
                  <label class="form-label" for="role">I am a...</label>
                  <select class="form-select" id="role">
                    <option value="parent">Parent / Guardian</option>
                    <option value="admin">Staff / Admin</option>
                  </select>
                  <div class="form-hint" id="role-hint"></div>
                </div>
              ` : ''}

              <button class="btn btn-primary btn-full" type="submit" id="auth-submit">
                ${isLogin ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div class="divider">or continue with</div>

            <button class="btn btn-google" id="google-btn">
              ${icons.google}
              <span>Google</span>
            </button>
            <div class="google-hint" id="google-hint">
              <span class="hint-icon">${icons.info || 'ℹ'}</span>
              Sign in with <strong>@classping.com</strong> for Staff access
            </div>

            <div class="login-footer">
              ${isLogin
                ? `Don't have an account? <a href="#" id="switch-auth">Register</a>`
                : `Already have an account? <a href="#" id="switch-auth">Sign In</a>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    // === Bind tab switching ===
    document.getElementById('tab-login').addEventListener('click', () => {
      if (!isLogin) { isLogin = true; render(); }
    });

    document.getElementById('tab-register').addEventListener('click', () => {
      if (isLogin) { isLogin = false; render(); }
    });

    document.getElementById('switch-auth')?.addEventListener('click', (e) => {
      e.preventDefault();
      isLogin = !isLogin;
      render();
    });

    // === Bind role+email validation (registration) ===
    if (!isLogin) {
      const roleSelect = document.getElementById('role');
      const emailInput = document.getElementById('email');
      const roleHint = document.getElementById('role-hint');

      function updateRoleHint() {
        const role = roleSelect.value;
        const email = emailInput.value;

        if (role === 'admin') {
          if (email && !isAdminEmail(email)) {
            roleHint.innerHTML = `<span style="color:var(--accent-danger)">⚠ Staff accounts require a <strong>@classping.com</strong> email</span>`;
          } else {
            roleHint.innerHTML = `<span style="color:var(--accent-info)">ℹ Staff accounts require a <strong>@classping.com</strong> email</span>`;
          }
          roleHint.style.display = 'block';
        } else {
          roleHint.style.display = 'none';
        }
      }

      roleSelect.addEventListener('change', updateRoleHint);
      emailInput.addEventListener('input', updateRoleHint);
      updateRoleHint();
    }

    // === Bind form submit + Google auth ===
    document.getElementById('auth-form').addEventListener('submit', handleSubmit);
    document.getElementById('google-btn').addEventListener('click', handleGoogle);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errorEl = document.getElementById('auth-error');
    const submitBtn = document.getElementById('auth-submit');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    errorEl.classList.remove('visible');
    submitBtn.disabled = true;
    submitBtn.textContent = isLogin ? 'Signing in...' : 'Creating account...';

    try {
      if (isLogin) {
        await loginWithEmail(email, password);
      } else {
        const displayName = document.getElementById('displayName').value.trim();
        const role = document.getElementById('role').value;

        // Client-side validation: admin requires @classping.com
        if (role === 'admin' && !isAdminEmail(email)) {
          throw { code: 'auth/admin-domain-required' };
        }

        await registerWithEmail(email, password, displayName, role);
      }
      showToast('Welcome to ClassPing!', 'success');
      navigate('/dashboard');
    } catch (err) {
      errorEl.textContent = friendlyError(err.code);
      errorEl.classList.add('visible');
      submitBtn.disabled = false;
      submitBtn.textContent = isLogin ? 'Sign In' : 'Create Account';
    }
  }

  async function handleGoogle() {
    try {
      await loginWithGoogle();
      showToast('Welcome to ClassPing!', 'success');
      navigate('/dashboard');
    } catch (err) {
      const errorEl = document.getElementById('auth-error');
      errorEl.textContent = friendlyError(err.code);
      errorEl.classList.add('visible');
    }
  }

  render();
}

function friendlyError(code) {
  const messages = {
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/popup-closed-by-user': 'Sign-in popup was closed.',
    'auth/admin-domain-required': 'Staff/Admin accounts require a @classping.com email address.',
  };
  return messages[code] || 'Something went wrong. Please try again.';
}
