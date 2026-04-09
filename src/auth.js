import { auth, db, googleProvider } from './firebase.js';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

// === State ===
let currentUser = null;
let userProfile = null;
let authReadyResolve;
export const authReady = new Promise((resolve) => { authReadyResolve = resolve; });

// Flag to prevent onAuthStateChanged from creating profiles during registration
let isRegistering = false;

// Admin email domain — only @classping.com emails can be admin
const ADMIN_DOMAIN = 'classping.com';

/**
 * Check if an email belongs to the admin domain
 */
export function isAdminEmail(email) {
  return email?.toLowerCase().endsWith(`@${ADMIN_DOMAIN}`);
}

/**
 * Get or create user profile in Firestore
 * @param {Object} user - Firebase Auth user
 * @param {string|null} role - Explicit role to assign (null = auto-detect from email)
 */
async function ensureUserProfile(user, role = null) {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    userProfile = { id: snap.id, ...snap.data() };
  } else {
    // Determine role: explicit > auto-detect from email domain
    let assignedRole = role;
    if (!assignedRole) {
      assignedRole = isAdminEmail(user.email) ? 'admin' : 'parent';
    }

    const profile = {
      email: user.email,
      displayName: user.displayName || user.email.split('@')[0],
      role: assignedRole,
      createdAt: serverTimestamp(),
    };
    await setDoc(userRef, profile);
    userProfile = { id: user.uid, ...profile };
  }
  return userProfile;
}

/**
 * Sign in with email/password
 */
export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserProfile(cred.user);
  return cred.user;
}

/**
 * Register with email/password
 * Admin role is ONLY allowed for @classping.com emails
 */
export async function registerWithEmail(email, password, displayName, role = 'parent') {
  // Enforce: admin role requires @classping.com email
  if (role === 'admin' && !isAdminEmail(email)) {
    throw { code: 'auth/admin-domain-required' };
  }

  // Prevent onAuthStateChanged from creating the profile before we do
  isRegistering = true;

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    // NOW create the profile with the correct role
    await ensureUserProfile(cred.user, role);
    return cred.user;
  } finally {
    isRegistering = false;
  }
}

/**
 * Sign in with Google
 * Auto-detects role: @classping.com → admin, otherwise → parent
 */
export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  // Role is auto-detected from email domain in ensureUserProfile
  await ensureUserProfile(result.user);
  return result.user;
}

/**
 * Sign out
 */
export async function logout() {
  await signOut(auth);
  currentUser = null;
  userProfile = null;
}

/**
 * Get current user
 */
export function getCurrentUser() {
  return currentUser;
}

/**
 * Get current user profile from Firestore
 */
export function getUserProfile() {
  return userProfile;
}

/**
 * Listen to auth state changes
 */
export function initAuth(callback) {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (user && !isRegistering) {
      // Only load/create profile if NOT in the middle of registration
      // (registration handles profile creation itself with the correct role)
      await ensureUserProfile(user);
    } else if (!user) {
      userProfile = null;
    }
    authReadyResolve();
    if (callback) callback(user, userProfile);
  });
}
