import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { getClientPack } from '../lib/packs';
import { getClientTimeline } from '../lib/api';
import { supabase } from '../lib/supabase';
import PackStatus from '../components/packs/PackStatus';
import PackTransactions from '../components/packs/PackTransactions';
import ClientPlan from '../components/plan/ClientPlan';
import TimelineItem from '../components/TimelineItem';
import ExportPdfButton from '../components/ExportPdfButton';
import AssessmentReminderCard from '../components/AssessmentReminderCard';
import LinkClientCard from '../components/LinkClientCard';

// view: 'timeline' (página inicial) ou 'pack' (Pack, Plano e Histórico de pack)
export default function ClientDashboard({ view = 'timeline' }) {
  const { user, userProfile } = useAppStore();
  const navigate = useNavigate();
  const [clientId, setClientId]       = useState(null);
  const [planEntries, setPlanEntries] = useState([]);
  const [pack, setPack]               = useState(null);
  const [timeline, setTimeline]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState('pack');
  const [error, setError]             = useState('');
  const [unlinked, setUnlinked]       = useState(false); // conta de aluno sem ficha associada
  const [reloadKey, setReloadKey]     = useState(0);

  useEffect(() => {
    async function loadClientData() {
      try {
        const { data: userRow, error: userErr } = await supabase
          .from('users')
          .select('linked_client_id')
          .eq('id', user.id)
          .maybeSingle();

        if (userErr) throw userErr;
        if (!userRow?.linked_client_id) {
          setUnlinked(true);
          setLoading(false);
          return;
        }
        setUnlinked(false);

        const cId = userRow.linked_client_id;
        setClientId(cId);

        const [packData, timelineData, { data: plansData }] = await Promise.all([
          getClientPack(cId),
          getClientTimeline(cId),
          supabase
            .from('client_plans')
            .select('*, workout_plans(id, name, description)')
            .eq('client_id', cId)
            .order('sort_order'),
        ]);

        setPack(packData);
        setTimeline(timelineData);
        setPlanEntries(plansData || []);
      } catch (e) {
        setError('Erro ao carregar dados: ' + e.message);
      } finally {
        setLoading(false);
      }
    }

    if (user) loadClientData();
  }, [user, reloadKey]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">sync</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <section>
        <p className="text-on-surface-variant font-label text-sm font-black uppercase tracking-widest mb-1 opacity-70">
          Bem-vindo
        </p>
        <h2 className="text-primary font-headline font-black text-4xl tracking-tighter">
          {userProfile?.name || user?.email?.split('@')[0] || 'Atleta'}
        </h2>
      </section>

      {unlinked && (
        <LinkClientCard onLinked={() => { setLoading(true); setReloadKey((k) => k + 1); }} />
      )}

      {error && (
        <div className="bg-error/10 text-error text-sm font-bold px-4 py-3 rounded-2xl border border-error/20">
          {error}
        </div>
      )}

      {!error && !unlinked && (
        <>
          {/* Tabs (só na vista Pack; a Timeline tem a sua própria página) */}
          {view === 'pack' && (
          <div className="flex gap-2 bg-surface-container rounded-2xl p-1.5">
            {[
              { key: 'pack',    label: 'Pack',      icon: 'confirmation_number' },
              { key: 'plano',   label: 'Plano',     icon: 'assignment' },
              { key: 'history', label: 'Histórico', icon: 'receipt_long' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest flex flex-col items-center gap-1 transition-all ${
                  activeTab === tab.key
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-on-surface-variant opacity-60'
                }`}
              >
                <span className="material-symbols-outlined text-lg">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>
          )}

          {view === 'timeline' && (
            <div className="space-y-6">
              {/* Lembrete de avaliação física (só aparece se o PT o programou) */}
              <AssessmentReminderCard clientId={clientId} readOnly />

              {/* Registar */}
              <div className="flex gap-3">
                <button onClick={() => navigate('/me/workout')} className="flex-1 py-4 bg-primary text-on-primary rounded-[1.2rem] font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-3xl">fitness_center</span>
                  Treino
                </button>
                <button onClick={() => navigate('/me/progress')} className="flex-1 py-4 bg-secondary-container text-on-secondary-container rounded-[1.2rem] font-black text-xs uppercase tracking-widest shadow-lg shadow-secondary-container/20 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-3xl">scale</span>
                  Peso
                </button>
                <button onClick={() => navigate('/me/photo')} className="flex-1 py-4 bg-surface-container-high text-primary border border-outline-variant/10 rounded-[1.2rem] font-black text-xs uppercase tracking-widest shadow-sm active:scale-95 transition-transform flex flex-col items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-3xl">add_a_photo</span>
                  Foto
                </button>
              </div>

              {/* Histórico de evolução */}
              <button
                onClick={() => navigate('/me/progress/history')}
                className="w-full bg-gradient-to-r from-[#00677f] to-[#00a9d4] text-white rounded-2xl p-5 shadow-xl active:scale-95 transition-transform flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <span className="material-symbols-outlined text-2xl">trending_up</span>
                  </div>
                  <div className="text-left">
                    <p className="font-black text-sm uppercase tracking-wider">Ver Histórico Completo</p>
                    <p className="text-xs opacity-80">Evolução detalhada e comparações</p>
                  </div>
                </div>
                <span className="material-symbols-outlined">chevron_right</span>
              </button>

              <ExportPdfButton clientId={clientId} clientName={userProfile?.name} />

              <section className="relative pt-2">
                <div className="timeline-track opacity-20"></div>
                <div className="space-y-6">
                  {timeline.length === 0 ? (
                    <div className="pl-12">
                      <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/10 shadow-sm text-center">
                        <span className="material-symbols-outlined text-4xl text-outline mb-2">history</span>
                        <p className="text-primary font-bold">Nenhum registo ainda</p>
                        <p className="text-on-surface-variant text-sm mt-1">Regista o teu primeiro treino, peso ou foto.</p>
                      </div>
                    </div>
                  ) : (
                    timeline.map((item) => (
                      <TimelineItem key={`${item.type}-${item.id}`} item={item} />
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {view === 'pack' && activeTab === 'pack' && (
            <PackStatus pack={pack} onViewHistory={() => setActiveTab('history')} />
          )}

          {activeTab === 'plano' && clientId && (
            <ClientPlan
              clientId={clientId}
              planEntries={planEntries}
              readOnly={false}
            />
          )}

          {activeTab === 'history' && clientId && (
            <PackTransactions clientId={clientId} />
          )}
        </>
      )}
    </div>
  );
}
