// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyArVKU-uujw20JAQnt50xN_ODWXyilbEO0",
  authDomain: "personal-dairy-98.firebaseapp.com",
  projectId: "personal-dairy-98",
  storageBucket: "personal-dairy-98.firebasestorage.app",
  messagingSenderId: "84934535662",
  appId: "1:84934535662:web:f69051fc5e4da321d406ff",
  measurementId: "G-SDXSG2PM3J"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);