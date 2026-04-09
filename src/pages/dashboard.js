import { getUserProfile, logout } from '../auth.js';
import { icons } from '../icons.js';
import { navigate } from '../router.js';
import {
  subscribeClasses,
  subscribeAnnouncements,
  addClass,
  updateClass,
  deleteClass,
  addAnnouncement,
  deleteAnnouncement,
  formatDateTime,
  timeAgo,
  timeUntil,
} from '../data.js';
import { showToast } from '../toast.js';
import { seedDemoData } from '../seed.js';
import { Timestamp } from 'firebase/firestore';

let unsubs = [];
let allClasses = [];
let allAnnouncements = [];
let currentView = 'overview';
let hasAutoCleaned = false;

export function renderDashboard() {
  const profile = getUserProfile();
  if (!profile) { navigate('/login'); return; }

  const isAdmin = profile.role === 'admin';
  const app = document.getElementById('app');

  // Build shell
  app.innerHTML = buildShell(profile, isAdmin);

  // Bind sidebar nav
  bindNav(isAdmin);

  // Subscribe to data
  cleanSubs();
  unsubs.push(subscribeClasses((classes) => {
    allClasses = classes;
    triggerAutoClean();
    if (['overview', 'classes'].includes(currentView)) renderContent();
  }));
  unsubs.push(subscribeAnnouncements((anns) => {
    allAnnouncements = anns;
    triggerAutoClean();
    if (['overview', 'announcements', 'feed'].includes(currentView)) renderContent();
  }));

  // Initial view
  currentView = 'overview';
  renderContent();
}

function cleanSubs() {
  unsubs.forEach((fn) => fn());
  unsubs = [];
}

async function triggerAutoClean() {
  if (hasAutoCleaned) return;
  const profile = getUserProfile();
  if (profile?.role !== 'admin') return;
  if (!allClasses.length && !allAnnouncements.length) return; // Wait until data loads
  hasAutoCleaned = true; // Mark as started so it runs only once per session

  const now = new Date().getTime();
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const SEVEN_DAYS = 7 * ONE_DAY;

  // Auto-delete classes that ended > 24 hours ago
  for (const c of allClasses) {
    if (!c.dateTime) continue;
    const d = c.dateTime.toDate ? c.dateTime.toDate() : new Date(c.dateTime);
    const durationMs = (c.duration || 60) * 60 * 1000;
    if (now - (d.getTime() + durationMs) > ONE_DAY) {
      deleteClass(c.id).catch(() => {});
    }
  }

  // Auto-delete announcements older than 7 days
  for (const a of allAnnouncements) {
    if (!a.createdAt) continue;
    const ca = a.createdAt.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
    if (now - ca.getTime() > SEVEN_DAYS) {
      deleteAnnouncement(a.id).catch(() => {});
    }
  }
}

// ===========================
// SHELL LAYOUT
// ===========================
function buildShell(profile, isAdmin) {
  const initials = (profile.displayName || profile.email || '?')
    .split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const navItems = isAdmin ? `
    <div class="nav-section-label">Main</div>
    <div class="nav-item active" data-view="overview">${icons.dashboard}<span>Overview</span></div>
    <div class="nav-item" data-view="classes">${icons.calendar}<span>Manage Classes</span></div>
    <div class="nav-item" data-view="announcements">${icons.megaphone}<span>Announcements</span></div>
    <div class="nav-section-label">Quick Actions</div>
    <div class="nav-item" data-action="add-class">${icons.plus}<span>Add Class</span></div>
    <div class="nav-item" data-action="send-announcement">${icons.send}<span>Send Announcement</span></div>
    <div class="nav-item" data-action="seed-data">${icons.zap}<span>Load Demo Data</span></div>
  ` : `
    <div class="nav-section-label">Main</div>
    <div class="nav-item active" data-view="overview">${icons.dashboard}<span>Dashboard</span></div>
    <div class="nav-item" data-view="classes">${icons.calendar}<span>Classes</span></div>
    <div class="nav-item" data-view="announcements">${icons.megaphone}<span>Announcements</span></div>
    <div class="nav-item" data-view="feed">${icons.zap}<span>Priority Feed</span><span class="nav-badge" id="feed-badge">0</span></div>
  `;

  return `
    <div class="app-shell">
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">
            <svg width="32" height="32" viewBox="0 0 64 64" fill="none">
              <circle cx="32" cy="32" r="30" stroke="url(#sg)" stroke-width="2.5" fill="rgba(129,140,248,0.08)"/>
              <circle cx="32" cy="32" r="12" fill="url(#sg)"/>
              <defs><linearGradient id="sg" x1="0" y1="0" x2="64" y2="64"><stop offset="0%" stop-color="#818cf8"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient></defs>
            </svg>
            <div>
              <div class="sidebar-brand">ClassPing</div>
              <div class="sidebar-subtitle">June Bug Center</div>
            </div>
          </div>
        </div>
        <nav class="sidebar-nav">
          ${navItems}
        </nav>
        <div class="sidebar-footer">
          <div class="user-profile" id="user-profile-btn">
            <div class="user-avatar">${initials}</div>
            <div class="user-info">
              <div class="user-name">${profile.displayName || profile.email}</div>
              <div class="user-role">${profile.role}</div>
            </div>
          </div>
          <div class="nav-item" data-action="logout" style="margin-top: var(--space-2);">
            ${icons.logout}<span>Sign Out</span>
          </div>
        </div>
      </aside>
      <main class="main-content">
        <header class="content-header">
          <div class="content-header-left">
            <button class="mobile-menu-btn" id="mobile-menu-btn">${icons.menu}</button>
            <h2 class="page-title" id="page-title">Overview</h2>
          </div>
          <div class="content-header-right">
            <button class="header-btn" id="refresh-btn" title="Refresh">${icons.refresh}</button>
          </div>
        </header>
        <div class="content-body" id="content-body"></div>
      </main>
    </div>
    <div class="modal-overlay" id="modal-overlay">
      <div class="modal" id="modal"></div>
    </div>
  `;
}

// ===========================
// NAVIGATION
// ===========================
function bindNav(isAdmin) {
  // Nav items
  document.querySelectorAll('.nav-item[data-view]').forEach((item) => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      currentView = item.dataset.view;
      const titles = { overview: isAdmin ? 'Overview' : 'Dashboard', classes: isAdmin ? 'Manage Classes' : 'Upcoming Classes', announcements: 'Announcements', feed: 'Priority Feed' };
      document.getElementById('page-title').textContent = titles[currentView] || 'Dashboard';
      renderContent();
      closeSidebar();
    });
  });

  // Actions
  document.querySelectorAll('.nav-item[data-action]').forEach((item) => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      if (action === 'logout') handleLogout();
      if (action === 'add-class') showClassModal();
      if (action === 'send-announcement') showAnnouncementModal();
      if (action === 'seed-data') {
        seedDemoData().then(() => showToast('Demo data loaded!', 'success')).catch(() => showToast('Failed to load demo data', 'error'));
      }
      closeSidebar();
    });
  });

  // Mobile menu
  document.getElementById('mobile-menu-btn')?.addEventListener('click', toggleSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeSidebar);

  // Refresh
  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    renderContent();
    showToast('Refreshed!', 'info');
  });
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-backdrop').classList.toggle('open');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
}

async function handleLogout() {
  await logout();
  cleanSubs();
  navigate('/login');
  showToast('Signed out', 'info');
}

// ===========================
// CONTENT RENDERER
// ===========================
function renderContent() {
  const body = document.getElementById('content-body');
  if (!body) return;
  const profile = getUserProfile();
  const isAdmin = profile?.role === 'admin';

  switch (currentView) {
    case 'overview':
      body.innerHTML = renderOverview(isAdmin);
      bindOverviewActions(isAdmin);
      break;
    case 'classes':
      body.innerHTML = renderClasses(isAdmin);
      bindClassActions(isAdmin);
      break;
    case 'announcements':
      body.innerHTML = renderAnnouncements(isAdmin);
      bindAnnouncementActions(isAdmin);
      break;
    case 'feed':
      body.innerHTML = renderFeed();
      break;
    default:
      body.innerHTML = renderOverview(isAdmin);
      bindOverviewActions(isAdmin);
  }

  // Update feed badge
  const badge = document.getElementById('feed-badge');
  if (badge) {
    const count = getFeedItems().length;
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline' : 'none';
  }
}

// ===========================
// OVERVIEW
// ===========================
function renderOverview(isAdmin) {
  const now = new Date();
  const upcoming = allClasses.filter(c => {
    const d = c.dateTime?.toDate ? c.dateTime.toDate() : new Date(c.dateTime);
    return d >= now && c.status !== 'cancelled';
  });
  const cancelled = allClasses.filter(c => c.status === 'cancelled');
  const full = allClasses.filter(c => c.status === 'full');
  const totalStudents = allClasses.reduce((sum, c) => sum + (c.enrolled || 0), 0);

  const recentAnnouncements = allAnnouncements.slice(0, 3);
  const nextClasses = upcoming.slice(0, 4);

  return `
    <div class="stats-grid animate-in">
      <div class="stat-card primary">
        <div class="stat-icon primary">${icons.calendar}</div>
        <div class="stat-value">${upcoming.length}</div>
        <div class="stat-label">Upcoming Classes</div>
      </div>
      <div class="stat-card success">
        <div class="stat-icon success">${icons.users}</div>
        <div class="stat-value">${totalStudents}</div>
        <div class="stat-label">Total Enrolled</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-icon warning">${icons.megaphone}</div>
        <div class="stat-value">${allAnnouncements.length}</div>
        <div class="stat-label">Announcements</div>
      </div>
      <div class="stat-card danger">
        <div class="stat-icon danger">${icons.alertCircle}</div>
        <div class="stat-value">${cancelled.length + full.length}</div>
        <div class="stat-label">Alerts (Full/Cancelled)</div>
      </div>
    </div>

    <div class="section animate-in stagger-2">
      <div class="section-header">
        <h3 class="section-title">Next Up</h3>
        ${isAdmin ? `<button class="btn btn-primary btn-sm" id="overview-add-class">${icons.plus} Add Class</button>` : ''}
      </div>
      ${nextClasses.length > 0 ? `
        <div class="card-grid">
          ${nextClasses.map(c => renderClassCard(c, isAdmin)).join('')}
        </div>
      ` : `
        <div class="empty-state">
          ${icons.calendar}
          <p>No upcoming classes scheduled</p>
          ${isAdmin ? `<button class="btn btn-primary btn-sm" id="overview-add-class-empty">${icons.plus} Add First Class</button>` : ''}
        </div>
      `}
    </div>

    <div class="section animate-in stagger-3">
      <div class="section-header">
        <h3 class="section-title">Recent Announcements</h3>
        ${isAdmin ? `<button class="btn btn-secondary btn-sm" id="overview-add-ann">${icons.send} New</button>` : ''}
      </div>
      ${recentAnnouncements.length > 0 ? recentAnnouncements.map(a => renderAnnouncementCard(a, isAdmin)).join('') : `
        <div class="empty-state">
          ${icons.megaphone}
          <p>No announcements yet</p>
        </div>
      `}
    </div>
  `;
}

function bindOverviewActions(isAdmin) {
  if (isAdmin) {
    document.getElementById('overview-add-class')?.addEventListener('click', showClassModal);
    document.getElementById('overview-add-class-empty')?.addEventListener('click', showClassModal);
    document.getElementById('overview-add-ann')?.addEventListener('click', showAnnouncementModal);
  }
  bindClassActions(isAdmin);
  bindAnnouncementActions(isAdmin);
}

// ===========================
// CLASSES VIEW
// ===========================
function renderClasses(isAdmin) {
  return `
    <div class="section animate-in">
      <div class="section-header">
        <h3 class="section-title">All Classes (${allClasses.length})</h3>
        ${isAdmin ? `<button class="btn btn-primary btn-sm" id="classes-add">${icons.plus} Add Class</button>` : ''}
      </div>
      ${allClasses.length > 0 ? `
        <div class="card-grid">
          ${allClasses.map(c => renderClassCard(c, isAdmin)).join('')}
        </div>
      ` : `
        <div class="empty-state">
          ${icons.calendar}
          <p>No classes found</p>
          ${isAdmin ? `<button class="btn btn-primary btn-sm" id="classes-add-empty">${icons.plus} Add First Class</button>` : ''}
        </div>
      `}
    </div>
  `;
}

function renderClassCard(c, isAdmin) {
  const pct = c.capacity > 0 ? Math.round((c.enrolled / c.capacity) * 100) : 0;
  const fillClass = pct >= 100 ? 'full' : pct >= 75 ? 'warning' : '';
  const statusBadge = `badge-${c.status || 'upcoming'}`;

  return `
    <div class="class-card" data-class-id="${c.id}">
      <div class="class-card-header">
        <div>
          <div class="class-card-title">${esc(c.name)}</div>
          <div class="class-card-instructor">with ${esc(c.instructor || 'TBD')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${statusBadge}">${c.status || 'upcoming'}</span>
          ${isAdmin ? `
            <div class="admin-class-actions">
              <button class="btn btn-icon btn-ghost edit-class-btn" data-id="${c.id}" title="Edit">${icons.edit}</button>
              <button class="btn btn-icon btn-ghost delete-class-btn" data-id="${c.id}" title="Delete">${icons.trash}</button>
            </div>
          ` : ''}
        </div>
      </div>
      <div class="class-card-meta">
        <div class="class-meta-item">${icons.clock} ${formatDateTime(c.dateTime)}</div>
        ${c.location ? `<div class="class-meta-item">${icons.mapPin} ${esc(c.location)}</div>` : ''}
        ${c.duration ? `<div class="class-meta-item">${icons.clock} ${c.duration} minutes</div>` : ''}
      </div>
      <div class="class-card-footer">
        <div class="capacity-bar">
          <div class="capacity-label">${c.enrolled || 0} / ${c.capacity || 0} enrolled</div>
          <div class="capacity-track">
            <div class="capacity-fill ${fillClass}" style="width:${Math.min(pct, 100)}%"></div>
          </div>
        </div>
        <span style="font-size:0.75rem;color:var(--text-muted)">${timeUntil(c.dateTime)}</span>
      </div>
    </div>
  `;
}

function bindClassActions(isAdmin) {
  document.getElementById('classes-add')?.addEventListener('click', showClassModal);
  document.getElementById('classes-add-empty')?.addEventListener('click', showClassModal);

  if (isAdmin) {
    document.querySelectorAll('.edit-class-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cls = allClasses.find(c => c.id === btn.dataset.id);
        if (cls) showClassModal(cls);
      });
    });

    document.querySelectorAll('.delete-class-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm('Delete this class?')) {
          try {
            await deleteClass(btn.dataset.id);
            showToast('Class deleted', 'success');
          } catch (err) {
            showToast('Failed to delete class', 'error');
          }
        }
      });
    });
  }
}

// ===========================
// ANNOUNCEMENTS VIEW
// ===========================
function renderAnnouncements(isAdmin) {
  return `
    <div class="section animate-in">
      <div class="section-header">
        <h3 class="section-title">All Announcements (${allAnnouncements.length})</h3>
        ${isAdmin ? `<button class="btn btn-primary btn-sm" id="ann-add">${icons.send} New Announcement</button>` : ''}
      </div>
      ${allAnnouncements.length > 0
        ? allAnnouncements.map(a => renderAnnouncementCard(a, isAdmin)).join('')
        : `
          <div class="empty-state">
            ${icons.megaphone}
            <p>No announcements yet</p>
          </div>
        `
      }
    </div>
  `;
}

function renderAnnouncementCard(a, isAdmin) {
  const prio = a.priority || 'low';
  return `
    <div class="announcement-card">
      <div class="announcement-icon ${prio}">${icons.megaphone}</div>
      <div class="announcement-content">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <div class="announcement-title">${esc(a.title)}</div>
          <span class="badge badge-${prio}">${prio}</span>
        </div>
        <div class="announcement-message">${esc(a.message)}</div>
        <div class="announcement-meta">
          <span>By ${esc(a.createdByName || 'Staff')}</span>
          <span>•</span>
          <span>${timeAgo(a.createdAt)}</span>
        </div>
      </div>
      ${isAdmin ? `<button class="btn btn-icon btn-ghost delete-ann-btn" data-id="${a.id}" title="Delete">${icons.trash}</button>` : ''}
    </div>
  `;
}

function bindAnnouncementActions(isAdmin) {
  document.getElementById('ann-add')?.addEventListener('click', showAnnouncementModal);

  if (isAdmin) {
    document.querySelectorAll('.delete-ann-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm('Delete this announcement?')) {
          try {
            await deleteAnnouncement(btn.dataset.id);
            showToast('Announcement deleted', 'success');
          } catch (err) {
            showToast('Failed to delete', 'error');
          }
        }
      });
    });
  }
}

// ===========================
// PRIORITY FEED
// ===========================
function getFeedItems() {
  const items = [];
  const now = new Date();

  // Upcoming classes in next 24h
  allClasses.forEach(c => {
    const d = c.dateTime?.toDate ? c.dateTime.toDate() : new Date(c.dateTime);
    const hoursUntil = (d - now) / 3600000;

    if (c.status === 'cancelled') {
      items.push({
        type: 'alert',
        icon: 'alert',
        highlight: 'danger-highlight',
        title: `${c.name} — Cancelled`,
        desc: `This class has been cancelled`,
        time: formatDateTime(c.dateTime),
        priority: 1,
      });
    } else if (c.status === 'rescheduled') {
      items.push({
        type: 'change',
        icon: 'change',
        highlight: 'warning-highlight',
        title: `${c.name} — Rescheduled`,
        desc: `Schedule updated. New time: ${formatDateTime(c.dateTime)}`,
        time: 'Updated',
        priority: 2,
      });
    } else if (c.status === 'full') {
      items.push({
        type: 'info',
        icon: 'info',
        highlight: '',
        title: `${c.name} — Class Full`,
        desc: `${c.enrolled}/${c.capacity} spots filled`,
        time: formatDateTime(c.dateTime),
        priority: 3,
      });
    } else if (hoursUntil > 0 && hoursUntil <= 24) {
      items.push({
        type: 'class',
        icon: 'class',
        highlight: 'highlight',
        title: `${c.name} — Starting Soon`,
        desc: `With ${c.instructor || 'TBD'} at ${c.location || 'TBD'}`,
        time: timeUntil(c.dateTime),
        priority: 2,
      });
    } else if (hoursUntil > 0 && hoursUntil <= 72) {
      items.push({
        type: 'class',
        icon: 'class',
        highlight: '',
        title: c.name,
        desc: `With ${c.instructor || 'TBD'}`,
        time: timeUntil(c.dateTime),
        priority: 4,
      });
    }
  });

  // High priority announcements
  allAnnouncements.slice(0, 5).forEach(a => {
    if (a.priority === 'high') {
      items.push({
        type: 'alert',
        icon: 'alert',
        highlight: 'danger-highlight',
        title: a.title,
        desc: a.message?.slice(0, 100),
        time: timeAgo(a.createdAt),
        priority: 1,
      });
    } else if (a.priority === 'medium') {
      items.push({
        type: 'change',
        icon: 'change',
        highlight: 'warning-highlight',
        title: a.title,
        desc: a.message?.slice(0, 100),
        time: timeAgo(a.createdAt),
        priority: 3,
      });
    }
  });

  items.sort((a, b) => a.priority - b.priority);
  return items;
}

function renderFeed() {
  const items = getFeedItems();

  return `
    <div class="section animate-in">
      <div class="section-header">
        <h3 class="section-title">Priority Reminders (${items.length})</h3>
      </div>
      ${items.length > 0 ? `
        <div class="feed-list">
          ${items.map(item => `
            <div class="feed-item ${item.highlight}">
              <div class="feed-icon ${item.icon}">${
                item.icon === 'class' ? icons.calendar :
                item.icon === 'change' ? icons.refresh :
                item.icon === 'alert' ? icons.alertCircle :
                icons.bell
              }</div>
              <div class="feed-content">
                <div class="feed-title">${esc(item.title)}</div>
                <div class="feed-desc">${esc(item.desc || '')}</div>
              </div>
              <div class="feed-time">${item.time}</div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="empty-state">
          ${icons.checkCircle}
          <p>All caught up! No priority reminders right now.</p>
        </div>
      `}
    </div>
  `;
}

// ===========================
// MODALS
// ===========================
function showModal(content) {
  const overlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal');
  modal.innerHTML = content;
  overlay.classList.add('active');

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  modal.querySelector('.modal-close')?.addEventListener('click', closeModal);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
}

function showClassModal(existingClass = null) {
  const isEdit = !!existingClass;
  const c = existingClass || {};

  // Convert Firestore Timestamp to datetime-local format
  let dtValue = '';
  if (c.dateTime) {
    const d = c.dateTime.toDate ? c.dateTime.toDate() : new Date(c.dateTime);
    dtValue = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${isEdit ? 'Edit Class' : 'Add New Class'}</h3>
      <button class="modal-close">${icons.close}</button>
    </div>
    <form id="class-form" class="modal-body">
      <div class="form-group">
        <label class="form-label" for="cls-name">Class Name *</label>
        <input class="form-input" type="text" id="cls-name" value="${esc(c.name || '')}" placeholder="e.g. Yoga for Kids" required />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label" for="cls-instructor">Instructor</label>
          <input class="form-input" type="text" id="cls-instructor" value="${esc(c.instructor || '')}" placeholder="Instructor name" />
        </div>
        <div class="form-group">
          <label class="form-label" for="cls-location">Location</label>
          <input class="form-input" type="text" id="cls-location" value="${esc(c.location || '')}" placeholder="Room / Area" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label" for="cls-datetime">Date & Time *</label>
          <input class="form-input" type="datetime-local" id="cls-datetime" value="${dtValue}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="cls-duration">Duration (mins)</label>
          <input class="form-input" type="number" id="cls-duration" value="${c.duration || 60}" min="15" step="15" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label" for="cls-capacity">Capacity</label>
          <input class="form-input" type="number" id="cls-capacity" value="${c.capacity || 20}" min="1" />
        </div>
        <div class="form-group">
          <label class="form-label" for="cls-enrolled">Enrolled</label>
          <input class="form-input" type="number" id="cls-enrolled" value="${c.enrolled || 0}" min="0" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="cls-status">Status</label>
        <select class="form-select" id="cls-status">
          <option value="upcoming" ${c.status === 'upcoming' || !c.status ? 'selected' : ''}>Upcoming</option>
          <option value="full" ${c.status === 'full' ? 'selected' : ''}>Full</option>
          <option value="cancelled" ${c.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
          <option value="rescheduled" ${c.status === 'rescheduled' ? 'selected' : ''}>Rescheduled</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="cls-desc">Description (optional)</label>
        <textarea class="form-textarea" id="cls-desc" placeholder="Brief description...">${esc(c.description || '')}</textarea>
      </div>
    </form>
    <div class="modal-footer">
      <button class="btn btn-secondary" id="cls-cancel">Cancel</button>
      <button class="btn btn-primary" id="cls-save">${isEdit ? 'Update Class' : 'Add Class'}</button>
    </div>
  `);

  document.getElementById('cls-cancel').addEventListener('click', closeModal);
  document.getElementById('cls-save').addEventListener('click', async () => {
    const form = document.getElementById('class-form');
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const name = document.getElementById('cls-name').value.trim();
    const dateTimeVal = document.getElementById('cls-datetime').value;
    if (!name || !dateTimeVal) return;

    const data = {
      name,
      instructor: document.getElementById('cls-instructor').value.trim(),
      location: document.getElementById('cls-location').value.trim(),
      dateTime: Timestamp.fromDate(new Date(dateTimeVal)),
      duration: parseInt(document.getElementById('cls-duration').value) || 60,
      capacity: parseInt(document.getElementById('cls-capacity').value) || 20,
      enrolled: parseInt(document.getElementById('cls-enrolled').value) || 0,
      status: document.getElementById('cls-status').value,
      description: document.getElementById('cls-desc').value.trim(),
    };

    try {
      if (isEdit) {
        await updateClass(existingClass.id, data);
        showToast('Class updated!', 'success');
      } else {
        data.createdBy = getUserProfile()?.id || '';
        await addClass(data);
        showToast('Class added!', 'success');
      }
      closeModal();
    } catch (err) {
      showToast('Error saving class: ' + err.message, 'error');
    }
  });
}

function showAnnouncementModal() {
  const profile = getUserProfile();

  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">Send Announcement</h3>
      <button class="modal-close">${icons.close}</button>
    </div>
    <form id="ann-form" class="modal-body">
      <div class="form-group">
        <label class="form-label" for="ann-title">Title *</label>
        <input class="form-input" type="text" id="ann-title" placeholder="Announcement title" required />
      </div>
      <div class="form-group">
        <label class="form-label" for="ann-message">Message *</label>
        <textarea class="form-textarea" id="ann-message" rows="4" placeholder="Write your announcement..." required></textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="ann-priority">Priority</label>
        <select class="form-select" id="ann-priority">
          <option value="low">Low — General info</option>
          <option value="medium">Medium — Important update</option>
          <option value="high">High — Urgent / Action required</option>
        </select>
      </div>
    </form>
    <div class="modal-footer">
      <button class="btn btn-secondary" id="ann-cancel">Cancel</button>
      <button class="btn btn-primary" id="ann-send">${icons.send} Send</button>
    </div>
  `);

  document.getElementById('ann-cancel').addEventListener('click', closeModal);
  document.getElementById('ann-send').addEventListener('click', async () => {
    const form = document.getElementById('ann-form');
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const title = document.getElementById('ann-title').value.trim();
    const message = document.getElementById('ann-message').value.trim();
    if (!title || !message) return;

    try {
      await addAnnouncement({
        title,
        message,
        priority: document.getElementById('ann-priority').value,
        createdBy: profile?.id || '',
        createdByName: profile?.displayName || profile?.email || 'Staff',
      });
      showToast('Announcement sent!', 'success');
      closeModal();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  });
}

// ===========================
// UTILITY
// ===========================
function esc(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
