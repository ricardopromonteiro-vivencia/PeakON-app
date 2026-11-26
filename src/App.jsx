import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { useAppStore } from './store/useAppStore';

import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AddClient from './pages/AddClient';
import ClientProfile from './pages/ClientProfile';
import LogWorkout from './pages/LogWorkout';
import LogProgress from './pages/LogProgress';
import LogPhoto from './pages/LogPhoto';
import ProgressHistory from './pages/ProgressHistory';

import AdminDashboard from './pages/AdminDashboard';
import AdminExercises from './pages/AdminExercises';
import WorkoutManager from './pages/WorkoutManager';
import Agenda from './pages/Agenda';
import ClientDashboard from './pages/ClientDashboard';
import Profile from './pages/Profile';
import AdminPTView from './pages/AdminPTView';
import AdminClientView from './pages/AdminClientView';
import Terms from './pages/Terms';
import Help from './pages/Help';
import Notifications from './pages/Notifications';
import TermsGate from './components/TermsGate';
import Questionnaire from './pages/Questionnaire';
import { TERMS_VERSION } from './lib/terms';

// Termos fora da app (ecrã de login e de aceitação, onde não há menu nem barra inferior)
function StandaloneTerms() {
  return (
    <div className="bg-surface min-h-screen max-w-md mx-auto px-6 pt-8 pb-8">
      <Terms />
    </div>
  );
}

// Sessão válida mas sem perfil: em vez de ficar eternamente a carregar, explica e dá saída.
function ProfileUnavailable({ status, onRetry, onSignOut }) {
  const [retrying, setRetrying] = useState(false);
  const missing = status === 'missing';

  const retry = async () => {
    setRetrying(true);
    try { await onRetry(); } finally { setRetrying(false); }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface-container-low px-6 max-w-md mx-auto text-center">
      <div className="w-20 h-20 bg-error/10 rounded-[2rem] flex items-center justify-center mb-6">
        <span className="material-symbols-outlined text-error text-4xl">{missing ? 'person_off' : 'wifi_off'}</span>
      </div>
      <h2 className="text-2xl font-black text-primary font-headline tracking-tighter mb-3">
        {missing ? 'Perfil não encontrado' : 'Não foi possível carregar o perfil'}
      </h2>
      <p className="text-on-surface-variant text-sm leading-relaxed mb-8">
        {missing
          ? <>A tua conta existe, mas o perfil não está associado a ela. Sai e tenta entrar de novo. Se continuar assim, escreve para{' '}
              <a href="mailto:peakon.app@gmail.com" className="text-primary font-bold">peakon.app@gmail.com</a>.</>
          : 'Verifica a ligação à internet e tenta de novo.'}
      </p>
      <button
        onClick={retry}
        disabled={retrying}
        className="w-full bg-primary text-on-primary rounded-full font-bold py-4 mb-3 active:scale-95 transition-transform disabled:opacity-60"
      >
        {retrying ? 'A tentar...' : 'Tentar de novo'}
      </button>
      <button
        onClick={onSignOut}
        className="w-full bg-surface-container text-primary rounded-full font-bold py-4 active:scale-95 transition-transform"
      >
        Sair
      </button>
    </div>
  );
}

export default function App() {
  const { session, userProfile, profileStatus, setSession, reloadProfile } = useAppStore();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);

  if (session && !userProfile) {
    // O perfil é lido antes de a sessão ficar no estado, por isso aqui a leitura já terminou e falhou.
    return (
      <ProfileUnavailable
        status={profileStatus}
        onRetry={reloadProfile}
        onSignOut={() => useAppStore.getState().signOut()}
      />
    );
  }

  // Conta suspensa — mostra ecrã de bloqueio e faz logout
  if (session && userProfile?.status === 'suspended') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-container-low px-6 max-w-md mx-auto text-center">
        <div className="w-20 h-20 bg-error/10 rounded-[2rem] flex items-center justify-center mb-6">
          <span className="material-symbols-outlined text-error text-4xl">block</span>
        </div>
        <h2 className="text-2xl font-black text-primary font-headline tracking-tighter mb-3">
          Conta Suspensa
        </h2>
        <p className="text-on-surface-variant text-sm leading-relaxed mb-8">
          A tua conta foi suspensa. Para mais informações contacta o administrador em{' '}
          <a href="mailto:peakon.app@gmail.com" className="text-primary font-bold">peakon.app@gmail.com</a>.
        </p>
        <button
          onClick={() => useAppStore.getState().signOut()}
          className="w-full bg-primary text-on-primary rounded-full font-bold py-4 active:scale-95 transition-transform"
        >
          Sair
        </button>
      </div>
    );
  }

  const role = userProfile?.role || 'client';
  // Quem ainda não aceitou a versão atual dos Termos vê primeiro o ecrã de aceitação (admin fica de fora)
  const needsTerms = !!session && role !== 'admin' && userProfile?.terms_version !== TERMS_VERSION;
  // Aluno com ficha associada que ainda não viu o questionário de saúde (aparece uma vez, é opcional)
  const needsQuestionnaire = !needsTerms && !!session && role === 'client' && !!userProfile?.linked_client_id && !userProfile?.questionnaire_prompted_at;

  return (
    <BrowserRouter>
      <Routes>
        {session && needsTerms ? (
          <>
            <Route path="/terms" element={<StandaloneTerms />} />
            <Route path="*" element={<TermsGate />} />
          </>
        ) : session && needsQuestionnaire ? (
          <>
            <Route path="/terms" element={<StandaloneTerms />} />
            <Route path="*" element={<Questionnaire onboarding />} />
          </>
        ) : session ? (
          <Route element={<Layout />}>
            {role === 'admin' && (
              <>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/exercises" element={<AdminExercises />} />
                <Route path="/admin/pt/:ptId" element={<AdminPTView />} />
                <Route path="/admin/pt/:ptId/client/:clientId" element={<AdminClientView />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/help" element={<Help />} />
              </>
            )}
            
            {role === 'pt' && (
              <>
                <Route path="/" element={<Dashboard />} />
                <Route path="/client/add" element={<AddClient />} />
                <Route path="/client/:id" element={<ClientProfile />} />
                <Route path="/client/:id/workout" element={<LogWorkout />} />
                <Route path="/client/:id/progress" element={<LogProgress />} />
                <Route path="/client/:id/progress/history" element={<ProgressHistory />} />
                <Route path="/client/:id/photo" element={<LogPhoto />} />
                <Route path="/workouts" element={<WorkoutManager />} />
                <Route path="/agenda" element={<Agenda />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/help" element={<Help />} />
              </>
            )}

            {role === 'client' && (
              <>
                <Route path="/" element={<ClientDashboard key="timeline" view="timeline" />} />
                <Route path="/pack" element={<ClientDashboard key="pack" view="pack" />} />
                <Route path="/me/workout" element={<LogWorkout />} />
                <Route path="/me/progress" element={<LogProgress />} />
                <Route path="/me/progress/history" element={<ProgressHistory />} />
                <Route path="/me/photo" element={<LogPhoto />} />
                <Route path="/me/questionnaire" element={<Questionnaire />} />
                <Route path="/agenda" element={<Agenda />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/help" element={<Help />} />
              </>
            )}

            <Route path="*" element={<Navigate to={role === 'admin' ? '/admin' : role === 'pt' ? '/' : '/'} replace />} />
          </Route>
        ) : (
          <>
            <Route path="/login" element={<Login />} />
            <Route path="/terms" element={<StandaloneTerms />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  );
}
