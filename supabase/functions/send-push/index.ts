// Edge Function "send-push"
//
// Chamada por um Database Webhook sempre que é criada uma linha em public.notifications.
// Envia um Web Push (RFC 8030 / 8291 / 8292) para os dispositivos do utilizador.
//
// Sem dependências externas: usa só WebCrypto e fetch, disponíveis em qualquer runtime.
//
// Segredos (Edge Functions > Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY   par gerado com: npx web-push generate-vapid-keys
//   PUSH_WEBHOOK_SECRET                   texto aleatório; o webhook envia-o no cabeçalho x-webhook-secret
//   VAPID_SUBJECT                         opcional, ex: mailto:peakon.app@gmail.com
// SUPABASE_URL e a chave de serviço (SUPABASE_SECRET_KEYS ou, nas antigas, SUPABASE_SERVICE_ROLE_KEY)
// já existem por defeito nas Edge Functions.

const enc = new TextEncoder();

// ── base64url e bytes ───────────────────────────────────────
export function b64uDecode(input: string): Uint8Array {
  const s = input.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s.padEnd(Math.ceil(s.length / 4) * 4, '='));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function b64uEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

// ── chaves EC P-256 ─────────────────────────────────────────
// publicRaw: ponto não comprimido de 65 bytes (0x04 || X || Y). privateD: 32 bytes.
function ecJwk(publicRaw: Uint8Array, privateD?: Uint8Array): JsonWebKey {
  if (publicRaw.length !== 65 || publicRaw[0] !== 4) throw new Error('chave pública P-256 inválida');
  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: b64uEncode(publicRaw.slice(1, 33)),
    y: b64uEncode(publicRaw.slice(33, 65)),
    ext: true,
  };
  if (privateD) {
    if (privateD.length !== 32) throw new Error('chave privada P-256 inválida');
    jwk.d = b64uEncode(privateD);
  }
  return jwk;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

// ── Cifra da mensagem (RFC 8291, content-coding aes128gcm) ──
// `overrides` existe só para o teste com o vetor da RFC; em produção são gerados aleatoriamente.
export interface EncryptOverrides {
  senderPrivate?: Uint8Array;
  senderPublic?: Uint8Array;
  salt?: Uint8Array;
}

export async function encryptPayload(
  plaintext: Uint8Array,
  uaPublicB64u: string,
  authB64u: string,
  overrides: EncryptOverrides = {},
): Promise<Uint8Array> {
  const uaPublic = b64uDecode(uaPublicB64u);
  const authSecret = b64uDecode(authB64u);
  if (authSecret.length !== 16) throw new Error('segredo auth inválido');
  if (plaintext.length > 3993) throw new Error('mensagem demasiado grande para um push');

  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const;
  const uaKey = await crypto.subtle.importKey('jwk', ecJwk(uaPublic), ecdh, false, []);

  let asPrivate: CryptoKey;
  let asPublic: Uint8Array;
  if (overrides.senderPrivate && overrides.senderPublic) {
    asPrivate = await crypto.subtle.importKey('jwk', ecJwk(overrides.senderPublic, overrides.senderPrivate), ecdh, false, ['deriveBits']);
    asPublic = overrides.senderPublic;
  } else {
    const pair = (await crypto.subtle.generateKey(ecdh, true, ['deriveBits'])) as CryptoKeyPair;
    asPrivate = pair.privateKey;
    asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  }

  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivate, 256));
  const salt = overrides.salt ?? crypto.getRandomValues(new Uint8Array(16));

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['encrypt']);
  const record = concat(plaintext, new Uint8Array([2])); // 0x02 = delimitador do último registo
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, aesKey, record as BufferSource),
  );

  // Cabeçalho: salt (16) | tamanho do registo (4) | tamanho do keyid (1) | keyid = chave pública do servidor (65)
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  return concat(header, ciphertext);
}

// ── Autenticação VAPID (RFC 8292) ───────────────────────────
export async function vapidAuthorization(
  endpoint: string,
  subject: string,
  publicKeyB64u: string,
  privateKeyB64u: string,
  nowMs: number = Date.now(),
): Promise<string> {
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64uEncode(
    enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: subject })),
  );
  const unsigned = `${header}.${claims}`;
  const key = await crypto.subtle.importKey(
    'jwk',
    ecJwk(b64uDecode(publicKeyB64u), b64uDecode(privateKeyB64u)),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  // WebCrypto devolve a assinatura no formato R||S (64 bytes), que é o que o JWS ES256 exige.
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned)));
  return `vapid t=${unsigned}.${b64uEncode(signature)}, k=${publicKeyB64u}`;
}

// ── Configuração e pedidos à base de dados ──────────────────
interface Config {
  supabaseUrl: string;
  serviceKey: string;
  vapidPublic: string;
  vapidPrivate: string;
  subject: string;
  webhookSecret: string;
}

// A Supabase está a trocar a chave "service_role" (JWT) pela "secret" (sb_secret_...). Aceita as duas.
function readServiceKey(): string {
  const raw = (Deno.env.get('SUPABASE_SECRET_KEYS') ?? '').trim();
  if (raw) {
    try {
      const dict = JSON.parse(raw) as Record<string, unknown>;
      const key = dict.default ?? Object.values(dict)[0];
      if (typeof key === 'string' && key.trim()) return key.trim();
    } catch {
      // formato inesperado: tenta a chave antiga
    }
  }
  return (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '').trim();
}

function readConfig(): Config | null {
  const get = (name: string) => (Deno.env.get(name) ?? '').trim();
  const cfg: Config = {
    supabaseUrl: get('SUPABASE_URL').replace(/\/+$/, ''),
    serviceKey: readServiceKey(),
    vapidPublic: get('VAPID_PUBLIC_KEY'),
    vapidPrivate: get('VAPID_PRIVATE_KEY'),
    subject: get('VAPID_SUBJECT') || 'mailto:peakon.app@gmail.com',
    webhookSecret: get('PUSH_WEBHOOK_SECRET'),
  };

  const problems: string[] = [];
  if (!cfg.supabaseUrl) problems.push('SUPABASE_URL em falta');
  if (!cfg.serviceKey) problems.push('chave de serviço em falta (SUPABASE_SECRET_KEYS ou SUPABASE_SERVICE_ROLE_KEY)');
  if (!cfg.webhookSecret) problems.push('PUSH_WEBHOOK_SECRET em falta');
  if (!/^(mailto:|https:\/\/)/.test(cfg.subject)) problems.push('VAPID_SUBJECT tem de começar por mailto: ou https://');
  try {
    if (b64uDecode(cfg.vapidPublic).length !== 65) problems.push('VAPID_PUBLIC_KEY inválida (esperados 65 bytes)');
  } catch {
    problems.push('VAPID_PUBLIC_KEY em falta ou inválida');
  }
  try {
    if (b64uDecode(cfg.vapidPrivate).length !== 32) problems.push('VAPID_PRIVATE_KEY inválida (esperados 32 bytes)');
  } catch {
    problems.push('VAPID_PRIVATE_KEY em falta ou inválida');
  }

  if (problems.length) {
    console.error('send-push: configuração incompleta: ' + problems.join('; '));
    return null;
  }
  return cfg;
}

function rest(cfg: Config, path: string, init: RequestInit = {}): Promise<Response> {
  // Chave antiga (JWT, 3 partes): vai em apikey e em Authorization.
  // Chave nova (sb_secret_...): não é JWT, vai só em apikey.
  const isJwt = cfg.serviceKey.split('.').length === 3;
  return fetch(`${cfg.supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: cfg.serviceKey,
      ...(isJwt ? { Authorization: `Bearer ${cfg.serviceKey}` } : {}),
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(8000),
  });
}

interface Subscription {
  endpoint: string;
  p256dh: string;
  auth_key: string;
}

async function listSubscriptions(cfg: Config, userId: string): Promise<Subscription[]> {
  const res = await rest(cfg, `push_subscriptions?select=endpoint,p256dh,auth_key&user_id=eq.${userId}`);
  if (!res.ok) throw new Error(`leitura das subscrições falhou (HTTP ${res.status})`);
  return (await res.json()) as Subscription[];
}

async function removeSubscription(cfg: Config, endpoint: string): Promise<void> {
  const res = await rest(cfg, `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  await res.body?.cancel();
}

// ── Envio ───────────────────────────────────────────────────
type Outcome = 'sent' | 'gone' | 'failed';

async function sendOne(cfg: Config, sub: Subscription, message: Uint8Array): Promise<Outcome> {
  let host = 'desconhecido';
  try {
    const url = new URL(sub.endpoint);
    host = url.host;
    if (url.protocol !== 'https:') throw new Error('endpoint sem https');

    const body = await encryptPayload(message, sub.p256dh, sub.auth_key);
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidAuthorization(sub.endpoint, cfg.subject, cfg.vapidPublic, cfg.vapidPrivate),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'high',
      },
      body: body as BodyInit,
      signal: AbortSignal.timeout(8000),
    });
    await res.body?.cancel();

    if (res.status >= 200 && res.status < 300) return 'sent';
    // 404/410: o dispositivo já não existe (app desinstalada, permissão retirada, subscrição expirada).
    if (res.status === 404 || res.status === 410) return 'gone';
    console.error(`send-push: ${host} respondeu HTTP ${res.status}`);
    return 'failed';
  } catch (e) {
    console.error(`send-push: falha ao enviar para ${host}: ${(e as Error).message}`);
    return 'failed';
  }
}

// ── Pedido recebido do webhook ──────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: Json, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
type Json = Record<string, unknown>;

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

async function sameSecret(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all(
    [a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))),
  );
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

export async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'método não permitido' }, 405);

  const cfg = readConfig();
  if (!cfg) return json({ error: 'função mal configurada' }, 500);

  if (!(await sameSecret(req.headers.get('x-webhook-secret') ?? '', cfg.webhookSecret))) {
    return json({ error: 'não autorizado' }, 401);
  }

  let payload: Json;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }

  const record = payload.record as Json | undefined;
  if (payload.type !== 'INSERT' || payload.table !== 'notifications' || !record) {
    return json({ skipped: true });
  }
  if (typeof record.user_id !== 'string' || !UUID.test(record.user_id)) {
    return json({ error: 'registo inválido' }, 400);
  }

  const data = (record.data ?? {}) as Json;
  const url = typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//') ? data.url : '/';
  const message = enc.encode(
    JSON.stringify({
      title: clip(record.title, 100) || 'PeakON',
      body: clip(record.message, 300),
      url,
      tag: `peakon-${clip(record.id, 40)}`,
    }),
  );

  let subs: Subscription[];
  try {
    subs = await listSubscriptions(cfg, record.user_id);
  } catch (e) {
    console.error('send-push: ' + (e as Error).message);
    return json({ error: 'falha ao ler subscrições' }, 502);
  }

  const outcomes = await Promise.all(subs.map((s) => sendOne(cfg, s, message)));
  const gone = subs.filter((_, i) => outcomes[i] === 'gone');
  await Promise.allSettled(gone.map((s) => removeSubscription(cfg, s.endpoint)));

  return json({
    devices: subs.length,
    sent: outcomes.filter((o) => o === 'sent').length,
    removed: gone.length,
    failed: outcomes.filter((o) => o === 'failed').length,
  });
}

// SEND_PUSH_NO_SERVE só é usado nos testes, para importar o módulo sem abrir um servidor.
if (Deno.env.get('SEND_PUSH_NO_SERVE') !== '1') {
  Deno.serve(handler);
}
