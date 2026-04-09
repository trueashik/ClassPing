import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDbD_pMXbPLnmcwSnOP7hcet2Q-6e2UYxU",
  authDomain: "classping-hack.firebaseapp.com",
  projectId: "classping-hack",
  storageBucket: "classping-hack.firebasestorage.app",
  messagingSenderId: "731362946411",
  appId: "1:731362946411:web:1aceefe62f1f52d271302e",
  measurementId: "G-J7ZE9V6MNE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
export default app;
