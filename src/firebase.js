import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyArVKU-uujw20JAQnt50xN_ODWXyilbEO0",
  authDomain: "personal-dairy-98.firebaseapp.com",
  projectId: "personal-dairy-98",
  storageBucket: "personal-dairy-98.firebasestorage.app",
  messagingSenderId: "84934535662",
  appId: "1:84934535662:web:f69051fc5e4da321d406ff",
  measurementId: "G-SDXSG2PM3J"
};

const app = initializeApp(firebaseConfig);

// Offline-first Firestore: data is cached in IndexedDB (shared across tabs)
// and auto-syncs whenever the network is available.
// Analytics is intentionally NOT used (it can throw when offline / ad-blocked).
let firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch (err) {
  // Fallback (e.g. IndexedDB blocked in private mode): memory cache only.
  console.warn("Persistent cache unavailable, using memory cache:", err);
  firestore = getFirestore(app);
}

export const db = firestore;
export { app };
