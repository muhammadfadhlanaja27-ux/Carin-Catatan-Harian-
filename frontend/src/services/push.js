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
  const normalized = String(base64String).trim();
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  const base64 = (normalized + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  if (outputArray.length !== 65 || outputArray[0] !== 4) {
    throw new Error('Kunci VAPID publik dari server tidak valid. Hubungi admin untuk mengatur ulang VAPID.');
  }

  return outputArray;
}

function subscriptionMatchesKey(subscription, keyBytes) {
  const currentKey = subscription.options?.applicationServerKey;
  if (!currentKey) return true;

  const current = new Uint8Array(currentKey);
  return (
    current.length === keyBytes.length &&
    current.every((value, index) => value === keyBytes[index])
  );
}

function friendlyPushError(error) {
  if (error?.name === 'NotAllowedError') {
    return 'Izin notifikasi ditolak. Aktifkan izin notifikasi untuk Carin di pengaturan browser.';
  }

  if (typeof navigator !== 'undefined' && navigator.brave) {
    return 'Brave memblokir layanan push. Aktifkan "Use Google services for push messaging" di brave://settings/privacy, lalu muat ulang halaman.';
  }

  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'Web Push membutuhkan HTTPS atau localhost. Akses lewat HTTP/IP LAN tidak didukung.';
  }

  return 'Layanan push browser gagal didaftarkan. Periksa koneksi internet dan gunakan Chrome, Edge, atau Firefox terbaru dengan izin notifikasi aktif.';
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

  const applicationServerKey = urlBase64ToUint8Array(publicKey);
  let subscription = await registration.pushManager.getSubscription();

  if (subscription && !subscriptionMatchesKey(subscription, applicationServerKey)) {
    await subscription.unsubscribe().catch(() => {});
    subscription = null;
  }

  if (!subscription) {
    const subscribe = () =>
      registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });

    try {
      subscription = await subscribe();
    } catch (error) {
      const retryable = error?.name === 'InvalidStateError' || error?.name === 'AbortError';
      if (!retryable) throw new Error(friendlyPushError(error));

      try {
        const stale = await registration.pushManager.getSubscription();
        if (stale) await stale.unsubscribe();
        subscription = await subscribe();
      } catch (retryError) {
        throw new Error(friendlyPushError(retryError));
      }
    }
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
