"use strict";

const {
  cert,
  deleteApp,
  getApps,
  initializeApp
} = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");
const environment = require("./environment");

const FIREBASE_APP_NAME = "wapsicar-backend";

const isFirebaseConfigured = () => Boolean(
  environment.firebase.projectId &&
  environment.firebase.clientEmail &&
  environment.firebase.privateKey
);

const getFirebaseApp = () => {
  if (!isFirebaseConfigured()) {
    return null;
  }

  const existing = getApps().find((app) => app.name === FIREBASE_APP_NAME);

  if (existing) {
    return existing;
  }

  return initializeApp({
    credential: cert({
      projectId: environment.firebase.projectId,
      clientEmail: environment.firebase.clientEmail,
      privateKey: environment.firebase.privateKey
    }),
    projectId: environment.firebase.projectId
  }, FIREBASE_APP_NAME);
};

const getFirebaseMessaging = () => {
  const app = getFirebaseApp();
  return app ? getMessaging(app) : null;
};

const closeFirebaseApp = async () => {
  const app = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME);

  if (app) {
    await deleteApp(app);
  }
};

module.exports = {
  FIREBASE_APP_NAME,
  isFirebaseConfigured,
  getFirebaseApp,
  getFirebaseMessaging,
  closeFirebaseApp
};
