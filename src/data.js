import { db } from './firebase.js';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  where,
  Timestamp,
} from 'firebase/firestore';

// ===========================
// CLASSES
// ===========================

/**
 * Add a new class
 */
export async function addClass(classData) {
  const ref = collection(db, 'classes');
  return addDoc(ref, {
    ...classData,
    enrolled: classData.enrolled || 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Update a class
 */
export async function updateClass(classId, data) {
  const ref = doc(db, 'classes', classId);
  return updateDoc(ref, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Delete a class
 */
export async function deleteClass(classId) {
  const ref = doc(db, 'classes', classId);
  return deleteDoc(ref);
}

/**
 * Listen to classes in real-time
 */
export function subscribeClasses(callback) {
  const q = query(collection(db, 'classes'), orderBy('dateTime', 'asc'));
  return onSnapshot(q, (snap) => {
    const classes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(classes);
  });
}

/**
 * Get upcoming classes (dateTime >= now)
 */
export function subscribeUpcomingClasses(callback) {
  const now = Timestamp.now();
  const q = query(
    collection(db, 'classes'),
    where('dateTime', '>=', now),
    orderBy('dateTime', 'asc')
  );
  return onSnapshot(q, (snap) => {
    const classes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(classes);
  });
}

// ===========================
// ANNOUNCEMENTS
// ===========================

/**
 * Add a new announcement
 */
export async function addAnnouncement(data) {
  const ref = collection(db, 'announcements');
  return addDoc(ref, {
    ...data,
    createdAt: serverTimestamp(),
  });
}

/**
 * Delete an announcement
 */
export async function deleteAnnouncement(id) {
  const ref = doc(db, 'announcements', id);
  return deleteDoc(ref);
}

/**
 * Listen to announcements in real-time
 */
export function subscribeAnnouncements(callback) {
  const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback(items);
  });
}

// ===========================
// HELPERS
// ===========================

/**
 * Format a Firestore Timestamp to readable date string
 */
export function formatDateTime(ts) {
  if (!ts) return 'TBD';
  const date = ts.toDate ? ts.toDate() : new Date(ts);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Format relative time
 */
export function timeAgo(ts) {
  if (!ts) return '';
  const date = ts.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diff = now - date;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Time until future date
 */
export function timeUntil(ts) {
  if (!ts) return '';
  const date = ts.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diff = date - now;
  if (diff < 0) return 'Past';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `In ${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `In ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `In ${days}d`;
}
