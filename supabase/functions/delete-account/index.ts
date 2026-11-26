// Edge Function "delete-account"
//
// O utilizador autenticado elimina a SUA conta: dados na base, fotos e conta de autenticação.
// Só apaga a conta a quem pertence o token do pedido. Nunca aceita um id vindo do cliente.
//
// Passos:
//   1. valida o token e confirma a frase ELIMINAR;
//   2. chama public.delete_user_account_data (transação única; recusa admin e PT com alunos com conta);
//   3. apaga as fotos do bucket "Photos" das fichas removidas;
//   4. apaga a conta de autenticação.
//
// Deploy:  supabase functions deploy delete-account --no-verify-jwt
// (o token é validado aqui dentro, em /auth/v1/user). Usa só fetch, sem dependências.
// SUPABASE_URL e a chave de serviço já existem por defeito nas Edge Functions.

const BUCKET = 'Photos';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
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

const SUPABASE_URL = (Deno.env.get('SUPABASE_URL') ?? '').trim().replace(/\/+$/, '');
const SERVICE_KEY = readServiceKey();

function serviceFetch(path: string, init: RequestInit = {}): Promise<Response> {
  // Chave antiga (JWT, 3 partes): vai em apikey e em Authorization.
  // Chave nova (sb_secret_...): não é JWT, vai só em apikey.
  const isJwt = SERVICE_KEY.split('.').length === 3;
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      ...(isJwt ? { Authorization: `Bearer ${SERVICE_KEY}` } : {}),
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15000),
  });
}

/** Devolve o id do utilizador dono do token, ou null se o token for inválido. */
async function userIdFromToken(token: string): Promise<string | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const user = await res.json();
  return typeof user?.id === 'string' ? user.id : null;
}

/** Apaga todos os ficheiros das pastas <client_id>/ do bucket. Falhas não bloqueiam a eliminação da conta. */
async function removePhotos(clientIds: string[]): Promise<number> {
  let failed = 0;
  for (const clientId of clientIds) {
    try {
      const listRes = await serviceFetch(`/storage/v1/object/list/${BUCKET}`, {
        method: 'POST',
        body: JSON.stringify({ prefix: clientId, limit: 1000, offset: 0 }),
      });
      if (!listRes.ok) { failed++; continue; }
      const files = (await listRes.json()) as Array<{ name?: string }>;
      const paths = files.filter((f) => f.name).map((f) => `${clientId}/${f.name}`);
      if (paths.length === 0) continue;

      const delRes = await serviceFetch(`/storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        body: JSON.stringify({ prefixes: paths }),
      });
      if (!delRes.ok) failed++;
    } catch (e) {
      console.error('delete-account: falha a apagar fotos de', clientId, e);
      failed++;
    }
  }
  return failed;
}

async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Método não permitido.' });

  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('delete-account: SUPABASE_URL ou chave de serviço em falta');
    return json(500, { error: 'Serviço mal configurado.' });
  }

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(401, { error: 'Sessão em falta.' });

  const userId = await userIdFromToken(token);
  if (!userId) return json(401, { error: 'Sessão inválida. Entra de novo e tenta outra vez.' });

  let body: { confirm?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    // corpo vazio: falha na confirmação abaixo
  }
  if (typeof body.confirm !== 'string' || body.confirm.trim().toUpperCase() !== 'ELIMINAR') {
    return json(400, { error: 'Confirmação em falta.' });
  }

  // 1) Dados na base (transação única)
  const rpc = await serviceFetch('/rest/v1/rpc/delete_user_account_data', {
    method: 'POST',
    body: JSON.stringify({ p_user_id: userId }),
  });
  if (!rpc.ok) {
    const text = await rpc.text();
    if (text.includes('ADMIN_NOT_ALLOWED')) {
      return json(403, { code: 'ADMIN_NOT_ALLOWED', error: 'A conta de administrador não pode ser eliminada.' });
    }
    if (text.includes('PT_HAS_REGISTERED_CLIENTS')) {
      return json(409, {
        code: 'PT_HAS_REGISTERED_CLIENTS',
        error: 'Tens alunos com conta na app. Contacta o suporte (peakon.app@gmail.com) para eliminar a tua conta com segurança.',
      });
    }
    console.error('delete-account: RPC falhou', rpc.status, text);
    return json(500, { error: 'Não foi possível eliminar os dados. Nada foi apagado. Tenta de novo ou contacta o suporte.' });
  }
  const clientIds = ((await rpc.json()) as string[] | null) ?? [];

  // 2) Fotos
  const photoFailures = await removePhotos(clientIds);
  if (photoFailures > 0) console.error(`delete-account: ${photoFailures} pasta(s) de fotos por limpar para o utilizador ${userId}`);

  // 3) Conta de autenticação
  const del = await serviceFetch(`/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
  if (!del.ok && del.status !== 404) {
    console.error('delete-account: falha a apagar auth user', del.status, await del.text());
    return json(500, { error: 'Os dados foram apagados mas a conta de acesso não. Contacta o suporte (peakon.app@gmail.com).' });
  }

  return json(200, { ok: true });
}

Deno.serve(handler);
