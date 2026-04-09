import { initAuth, getCurrentUser, getUserProfile, authReady } from './auth.js';
import { registerRoute, navigate, initRouter } from './router.js';
import { renderLoginPage } from './pages/login.js';
import { renderDashboard } from './pages/dashboard.js';
import { seedDemoData } from './seed.js';

// Expose seed function for easy console access: window.seed()
window.seed = seedDemoData;

/**
 * ClassPing — Main Application Entry
 * June Bug Center Communication & Scheduling Platform
 */

// Wait for auth before routing
initAuth((user, profile) => {
  const hash = window.location.hash.slice(1) || '/';

  if (user && profile) {
    // Logged in — go to dashboard if on login/root
    if (hash === '/' || hash === '/login') {
      navigate('/dashboard');
    }
  } else {
    // Not logged in — redirect to login
    if (hash !== '/login' && hash !== '/') {
      navigate('/login');
    }
  }
});

// Register routes
registerRoute('/', () => {
  const user = getCurrentUser();
  if (user) {
    navigate('/dashboard');
  } else {
    hideLoading();
    renderLoginPage();
  }
});

registerRoute('/login', () => {
  hideLoading();
  renderLoginPage();
});

registerRoute('/dashboard', async () => {
  await authReady;
  const user = getCurrentUser();
  if (!user) { navigate('/login'); return; }
  hideLoading();
  renderDashboard();
});

// Start app after auth is ready
authReady.then(() => {
  initRouter();
});

function hideLoading() {
  const el = document.getElementById('loading-screen');
  if (el) {
    el.classList.add('hidden');
    setTimeout(() => el.remove(), 600);
  }
}
