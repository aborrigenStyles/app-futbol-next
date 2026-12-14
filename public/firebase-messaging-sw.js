/* Service worker de notificaciones push (Firebase Cloud Messaging). */
importScripts("https://www.gstatic.com/firebasejs/13.5.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyABucoWhhXafTSsobbuBvPv_vXRvFh21kY",
  authDomain: "soccer-00.firebaseapp.com",
  projectId: "soccer-00",
  storageBucket: "soccer-00.firebasestorage.app",
  messagingSenderId: "133502656656",
  appId: "1:133502656656:web:52e9011f8de4b7f618f815",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const { title = "Liga", body = "" } = payload.notification || {};
  self.registration.showNotification(title, {
    body,
    icon: "/icon.svg",
    data: { url: (payload.data && payload.data.url) || "/" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(clients.openWindow(url));
});
