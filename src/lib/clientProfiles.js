import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Foto e nome da CONTA de cada aluno (o PT só vê o dos seus alunos; o admin vê todos).
// Os pedidos feitos no mesmo instante juntam-se numa só chamada, e o resultado fica em cache
// durante 5 minutos, para uma lista com 40 alunos fazer 1 pedido e não 40.
const TTL_MS = 5 * 60 * 1000;
const BATCH_MS = 20;

const cache = new Map();    // clientId -> { value, at }
const waiting = new Map();  // clientId -> [resolve, ...]
let timer = null;

async function flush() {
  timer = null;
  const batch = [...waiting.entries()];
  waiting.clear();

  let rows = null;
  try {
    const { data, error } = await supabase.rpc('get_client_profiles', { p_client_ids: batch.map(([id]) => id) });
    if (!error) rows = data || [];
  } catch {
    // sem rede ou função ainda não criada: mostra as iniciais e tenta de novo mais tarde
  }

  const byId = new Map((rows || []).map((r) => [r.client_id, r]));
  const now = Date.now();
  for (const [id, resolvers] of batch) {
    const row = byId.get(id);
    const value = row ? { name: row.user_name || '', avatarUrl: row.avatar_url || '' } : null;
    if (rows) cache.set(id, { value, at: now }); // numa falha não guarda, para voltar a tentar
    resolvers.forEach((resolve) => resolve(value));
  }
}

/** Valor em cache (pode estar um pouco desatualizado) ou undefined se ainda não foi pedido. */
export function peekClientProfile(clientId) {
  return clientId ? cache.get(clientId)?.value : undefined;
}

/** { name, avatarUrl } da conta do aluno, ou null se o aluno ainda não tem conta. */
export function getClientProfile(clientId) {
  if (!clientId) return Promise.resolve(null);
  const hit = cache.get(clientId);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.value);

  return new Promise((resolve) => {
    const list = waiting.get(clientId) || [];
    list.push(resolve);
    waiting.set(clientId, list);
    if (!timer) timer = setTimeout(flush, BATCH_MS);
  });
}

/** Descarta a cache (por exemplo, depois de associar uma conta a uma ficha). */
export function clearClientProfileCache() {
  cache.clear();
}

export function useClientProfile(clientId) {
  const [profile, setProfile] = useState(() => peekClientProfile(clientId));

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;
    getClientProfile(clientId).then((p) => { if (!cancelled) setProfile(p); });
    return () => { cancelled = true; };
  }, [clientId]);

  return profile;
}
