import { api } from './store.js';

export const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const current = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

/** 'aan', 'uit', 'geweigerd', 'homescreen' (eerst installeren) of 'kan niet' */
export async function pushState() {
  if (isIos && !isInstalled()) return 'homescreen';
  if (!supported) return 'kan niet';
  if (Notification.permission === 'denied') return 'geweigerd';
  return Notification.permission === 'granted' && await current() ? 'aan' : 'uit';
}

export async function turnOn(key) {
  if (await Notification.requestPermission() !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api('POST', '/push', sub.toJSON());
}

export async function turnOff() {
  const sub = supported && await current();
  if (!sub) return;
  await api('DELETE', '/push', { endpoint: sub.endpoint });
  await sub.unsubscribe();
}

/** Meldt dit apparaat bij elke start opnieuw aan, voor als de server het kwijt is. */
export async function refresh() {
  if (supported && Notification.permission === 'granted') {
    const sub = await current();
    if (sub) await api('POST', '/push', sub.toJSON());
  }
}
