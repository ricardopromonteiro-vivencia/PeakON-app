import { supabase } from './supabase';

/**
 * Obter todas as notificações do utilizador
 */
export async function getNotifications(userId) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Erro ao obter notificações:', error);
    return [];
  }

  return data || [];
}

/**
 * Contar notificações não lidas
 */
export async function getUnreadCount(userId) {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) {
    console.error('Erro ao contar notificações não lidas:', error);
    return 0;
  }

  return count || 0;
}

/**
 * Marcar notificação como lida
 */
export async function markAsRead(notificationId) {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId);

  if (error) {
    console.error('Erro ao marcar notificação como lida:', error);
    throw error;
  }
}

/**
 * Marcar todas as notificações como lidas
 */
export async function markAllAsRead(userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) {
    console.error('Erro ao marcar todas como lidas:', error);
    throw error;
  }
}

/**
 * Subscrever a mudanças em tempo real nas notificações.
 * Cada chamada usa um canal próprio: o supabase-js devolve o mesmo canal para o mesmo nome,
 * e remover o canal numa página cortava a subscrição das outras (ex: a bolinha do menu).
 */
let channelSeq = 0;
export function subscribeToNotifications(userId, callback) {
  const channel = supabase
    .channel(`notifications:${userId}:${++channelSeq}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        callback(payload);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Apagar uma notificação
 */
export async function deleteNotification(notificationId) {
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId);

  if (error) {
    console.error('Erro ao apagar notificação:', error);
    throw error;
  }
}

/**
 * Cria uma notificação de teste para o próprio utilizador (ver send_test_notification no SQL).
 * As notificações reais são criadas por triggers na base de dados; o browser não pode inserir.
 */
export async function sendTestNotification() {
  const { error } = await supabase.rpc('send_test_notification');
  if (error) throw new Error(error.message || 'Não foi possível enviar o teste.');
}
