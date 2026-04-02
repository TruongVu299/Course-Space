import { FIREBASE_CONFIG, OWNER_UID } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {
  getAuth, signInWithPopup, signOut,
  GoogleAuthProvider, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const app  = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db   = getFirestore(app);
const provider = new GoogleAuthProvider();

// Đăng nhập Google
async function signInWithGoogle() {
  const result = await signInWithPopup(auth, provider);
  console.log('UID:', result.user.uid); // Copy UID này vào firebase-config.js
  return result.user;
}

// Đăng xuất
async function logout() {
  await signOut(auth);
  window.location.href = 'index.html';
}

// Guard: chỉ cho owner vào
function requireAuth(callback) {
  onAuthStateChanged(auth, user => {
    if (!user || user.uid !== OWNER_UID) {
      window.location.href = 'index.html';
      return;
    }
    callback(user);
  });
}

// Lấy user hiện tại
function getCurrentUser() {
  return auth.currentUser;
}

export { auth, db, signInWithGoogle, logout, requireAuth, getCurrentUser };
