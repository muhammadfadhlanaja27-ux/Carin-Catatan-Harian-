import {
  fetchPushPublicKey,
  subscribePush,
  testPush,
  unsubscribePush,
} from './api';

export function isPushSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isSecurePushContext() {
  return Boolean(window.isSecureContext);
}

export function getPushPermission() {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

export async function getActiveSubscription() {
  if (!isPushSupported() || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return null;
  }
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function subscribeToPush() {
  if (!isPushSupported()) {
    throw new Error('Browser ini tidak mendukung Web Push Notification.');
  }

  if (!isSecurePushContext()) {
    throw new Error(
      'Web Push membutuhkan HTTPS atau localhost. Akses lewat IP LAN non-HTTPS tidak didukung.'
    );
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Service Worker tidak tersedia pada browser ini.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak. Aktifkan izin notifikasi pada pengaturan browser.');
  }

  const registration = await navigator.serviceWorker.ready;
  const publicKey = await fetchPushPublicKey();
  if (!publicKey) {
    throw new Error('VAPID belum dikonfigurasi di server.');
  }
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  await subscribePush({
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  });

  return subscription;
}

export async function unsubscribeFromPush() {
  if (!isPushSupported() || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return false;
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return false;

  await unsubscribePush(subscription.endpoint);
  await subscription.unsubscribe();
  return true;
}

export async function sendTestNotification() {
  return testPush();
}
