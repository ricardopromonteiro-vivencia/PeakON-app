import { supabase } from './supabase';

export const MAX_GROUP_NAME = 40;

function friendly(error) {
  if (error?.code === '23505') return new Error('Já existe um grupo com esse nome.');
  if (error?.code === '23514') return new Error(`O nome do grupo tem de ter entre 1 e ${MAX_GROUP_NAME} caracteres.`);
  return error;
}

export async function getGroups(ptId) {
  const { data, error } = await supabase
    .from('client_groups')
    .select('id, name')
    .eq('pt_id', ptId)
    .order('name', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createGroup(ptId, name) {
  const { data, error } = await supabase
    .from('client_groups')
    .insert([{ pt_id: ptId, name: name.trim() }])
    .select('id, name')
    .single();
  if (error) throw friendly(error);
  return data;
}

export async function renameGroup(id, name) {
  const { data, error } = await supabase
    .from('client_groups')
    .update({ name: name.trim() })
    .eq('id', id)
    .select('id, name')
    .single();
  if (error) throw friendly(error);
  return data;
}

export async function deleteGroup(id) {
  const { error } = await supabase.from('client_groups').delete().eq('id', id);
  if (error) throw error;
}

export async function setClientGroup(clientId, groupId) {
  const { error } = await supabase.from('clients').update({ group_id: groupId || null }).eq('id', clientId);
  if (error) throw error;
}
