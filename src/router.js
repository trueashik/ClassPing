/**
 * Simple hash-based router for ClassPing SPA
 */
const routes = {};
let currentRoute = null;

export function registerRoute(path, handler) {
  routes[path] = handler;
}

export function navigate(path) {
  window.location.hash = path;
}

export function getCurrentRoute() {
  return currentRoute;
}

export function initRouter() {
  const handleRoute = () => {
    const hash = window.location.hash.slice(1) || '/';
    currentRoute = hash;
    const handler = routes[hash] || routes['/'];
    if (handler) handler();
  };

  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}
