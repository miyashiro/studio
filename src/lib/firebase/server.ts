
import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const app =
  getApps().length > 0
    ? getApp()
    : initializeApp();

const db = getFirestore(app);

export { app, db };
