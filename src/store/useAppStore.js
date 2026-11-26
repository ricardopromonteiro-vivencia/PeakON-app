import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { getUnreadCount, subscribeToNotifications } from '../lib/notifications';
import { syncPushSubscription, unregisterThisDevice } from '../lib/push';

// Número (ou ponto) no ícone da app instalada. Só existe em PWA instalada (Android/Chrome e iPhone 16.4+).
function syncAppBadge(count) {
  try {
    if (typeof navigator === 'undefined') return;
    if (count > 0 && navigator.setAppBadge) navigator.setAppBadge(count).catch(() => {});
    else if (count === 0 && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  } catch { /* o badge é um extra, nunca pode partir a app */ }
}

export const useAppStore = create((set, get) => ({
  user: null,
  session: null,
  userProfile: null,
  profileStatus: null,
  unreadNotifications: 0,
  notificationUnsubscribe: null,
  notificationUserId: null,

  // Tenta ler outra vez o perfil da sessão atual (botão "Tentar de novo")
  reloadProfile: async () => {
    const { session } = get();
    if (session) await get().setSession(session);
  },

  setSession: async (session) => {
    if (session?.user) {
      // maybeSingle: se a linha não existir devolve null em vez de um erro 406 na consola.
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      // Num erro passageiro (rede, renovação do token) mantém o perfil que já tinha em vez de largar a app.
      const previous = get().userProfile;
      const profile = data || (error && previous?.id === session.user.id ? previous : null);
      set({
        session,
        user: session.user,
        userProfile: profile,
        // 'missing' = a conta existe mas não tem linha em public.users; 'error' = a leitura falhou
        profileStatus: profile ? 'ok' : error ? 'error' : 'missing',
      });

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
      syncAppBadge(0);
      const { notificationUnsubscribe } = get();
      if (notificationUnsubscribe) {
        notificationUnsubscribe();
      }
      set({ 
        session: null, 
        user: null, 
        userProfile: null, 
        profileStatus: null,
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
    syncAppBadge(count);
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
      profileStatus: null,
      unreadNotifications: 0,
      notificationUnsubscribe: null,
      notificationUserId: null,
    });
  },
}));
