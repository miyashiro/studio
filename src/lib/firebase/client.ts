
import { initializeApp, getApps, getApp } from 'firebase/app';

// This is a placeholder for the Firebase config.
// In a real application, you would replace this with your actual
// Firebase project configuration.
const firebaseConfig = {
  "projectId": "keiba-ace-te01j",
  "appId": "1:106274438736:web:9cc8bee833965301311b55",
  "storageBucket": "keiba-ace-te01j.firebasestorage.app",
  "apiKey": "AIzaSyDBdU1uzOUkbJ_nIHvbwxtxPif0_9IWZtA",
  "authDomain": "keiba-ace-te01j.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "106274438736"
};


// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export { app };
