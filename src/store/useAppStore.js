import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { getUnreadCount, subscribeToNotifications } from '../lib/notifications';
import { syncPushSubscription, unregisterThisDevice } from '../lib/push';

export const useAppStore = create((set, get) => ({
  user: null,
  session: null,
  userProfile: null,
  unreadNotifications: 0,
  notificationUnsubscribe: null,
  notificationUserId: null,

  setSession: async (session) => {
    if (session?.user) {
      const { data } = await supabase
        .from('users')
        .select('*')
        .eq('id', session.user.id)
        .single();
      set({ session, user: session.user, userProfile: data || null });

      // Esta função corre também em cada renovação do token. Só subscreve uma vez por utilizador,
      // senão ficavam canais duplicados abertos. (Sem await entre a verificação e o set.)
      if (get().notificationUserId !== session.user.id) {
        get().notificationUnsubscribe?.();
        const unsubscribe = subscribeToNotifications(session.user.id, () => {
          get().loadUnreadCount();
        });
        set({ notificationUnsubscribe: unsubscribe, notificationUserId: session.user.id });
        get().loadUnreadCount();
        syncPushSubscription(); // se este dispositivo já tem push, passa para este utilizador
      }
    } else {
      // Limpar subscrição ao fazer logout
      const { notificationUnsubscribe } = get();
      if (notificationUnsubscribe) {
        notificationUnsubscribe();
      }
      set({ 
        session: null, 
        user: null, 
        userProfile: null, 
        unreadNotifications: 0,
        notificationUnsubscribe: null,
        notificationUserId: null,
      });
    }
  },

  loadUnreadCount: async () => {
    const { user } = get();
    if (!user) return;
    const count = await getUnreadCount(user.id);
    set({ unreadNotifications: count });
  },

  updateProfile: (fields) =>
    set((state) => ({
      userProfile: state.userProfile
        ? { ...state.userProfile, ...fields }
        : state.userProfile,
    })),

  signOut: async () => {
    await unregisterThisDevice(); // ainda com sessão: tira este telemóvel da conta que sai
    const { notificationUnsubscribe } = get();
    if (notificationUnsubscribe) {
      notificationUnsubscribe();
    }
    await supabase.auth.signOut();
    set({ 
      user: null, 
      session: null, 
      userProfile: null, 
      unreadNotifications: 0,
      notificationUnsubscribe: null,
      notificationUserId: null,
    });
  },
}));
