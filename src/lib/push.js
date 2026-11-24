import { supabase } from './supabase';

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Chave pública VAPID (a privada fica só nos segredos da Edge Function).
// Só conta se for uma chave P-256 válida (65 bytes): o texto de exemplo do .env.template não conta.
function readVapidKey() {
  const raw = (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  try {
    return urlBase64ToUint8Array(raw).length === 65 ? raw : '';
  } catch {
    return '';
  }
}
const VAPID_PUBLIC_KEY = readVapidKey();

function isIOS() {
  const ua = navigator.userAgent || '';
  // iPadOS 13+ identifica-se como Mac, mas tem ecrã tátil.
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true
  );
}

/**
 * Estado do push neste dispositivo:
 *  'unconfigured' falta VITE_VAPID_PUBLIC_KEY (funcionalidade desligada)
 *  'ios-install'  iPhone/iPad: só funciona depois de adicionar a app ao ecrã principal
 *  'unsupported'  o browser não suporta push
 *  'denied'       o utilizador bloqueou as notificações
 *  'prompt'       pode ser ativado
 *  'enabled'      ativo e registado
 */
export async function getPushState() {
  if (!VAPID_PUBLIC_KEY) return 'unconfigured';
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'prompt';

  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return sub ? 'enabled' : 'prompt';
}

async function saveSubscription(sub) {
  const json = sub.toJSON();
  const { error } = await supabase.rpc('register_push_subscription', {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
    p_user_agent: (navigator.userAgent || '').slice(0, 300),
  });
  if (error) throw error;
}

function sameKey(sub, key) {
  const current = sub.options && sub.options.applicationServerKey;
  if (!current) return false;
  const a = new Uint8Array(current);
  if (a.length !== key.length) return false;
  return a.every((v, i) => v === key[i]);
}

/** Pede permissão, subscreve este dispositivo e regista-o para o utilizador atual. Tem de ser chamado num clique. */
export async function enablePush() {
  const state = await getPushState();
  if (state === 'denied') throw new Error('As notificações estão bloqueadas para este site. Ativa-as nas definições do browser.');
  if (state !== 'prompt' && state !== 'enabled') throw new Error('Este dispositivo não suporta notificações push.');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Não deste permissão para receber notificações.');

  const reg = (await navigator.serviceWorker.getRegistration('/')) || (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
  await navigator.serviceWorker.ready;

  const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  let sub = await reg.pushManager.getSubscription();
  // Se a chave VAPID mudou, a subscrição antiga deixou de servir.
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  await saveSubscription(sub);
}

/** Desativa as notificações push neste dispositivo. */
export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) return;
  await supabase.rpc('unregister_push_subscription', { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}

/**
 * Depois do login: se este dispositivo já tem uma subscrição, passa-a para o utilizador atual
 * (o mesmo telemóvel pode ter sido usado por outra conta). Não cria subscrições novas.
 */
export async function syncPushSubscription() {
  try {
    if (!VAPID_PUBLIC_KEY || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) await saveSubscription(sub);
  } catch (e) {
    console.warn('Push: não foi possível sincronizar este dispositivo:', e);
  }
}

/**
 * Antes do logout: tira este dispositivo da conta que vai sair, para o próximo utilizador
 * não receber avisos do anterior. Nunca falha nem demora mais de 3 segundos.
 */
export async function unregisterThisDevice() {
  const work = (async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) await supabase.rpc('unregister_push_subscription', { p_endpoint: sub.endpoint });
  })().catch((e) => console.warn('Push: não foi possível remover este dispositivo:', e));

  await Promise.race([work, new Promise((resolve) => setTimeout(resolve, 3000))]);
}
