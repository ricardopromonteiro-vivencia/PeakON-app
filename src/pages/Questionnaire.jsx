import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import { QUESTIONS, toRow, hasAnyAnswer } from '../lib/questionnaire';

const inputCls = 'w-full bg-surface-container border border-outline-variant/10 rounded-2xl px-5 py-4 font-medium text-primary placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20';

function YesNo({ value, onChange }) {
  const btn = (selected) =>
    `flex-1 py-3 rounded-2xl font-black text-sm uppercase tracking-widest border transition-all active:scale-95 ${
      selected ? 'bg-primary text-on-primary border-primary shadow-md' : 'bg-surface-container text-on-surface-variant border-outline-variant/20'
    }`;
  return (
    <div className="flex gap-3">
      <button type="button" className={btn(value === false)} onClick={() => onChange(value === false ? null : false)}>Não</button>
      <button type="button" className={btn(value === true)} onClick={() => onChange(value === true ? null : true)}>Sim</button>
    </div>
  );
}

/**
 * Questionário de saúde do aluno (opcional).
 * onboarding = true: ecrã inteiro, mostrado uma vez a seguir ao registo, com botão "Saltar".
 * onboarding = false: página dentro da app, para ver e editar as respostas.
 */
export default function Questionnaire({ onboarding = false }) {
  const { user, userProfile, updateProfile } = useAppStore();
  const navigate = useNavigate();
  const clientId = userProfile?.linked_client_id;

  const [form, setForm] = useState({ full_name: userProfile?.name || '' });
  const [existing, setExisting] = useState(null);   // linha guardada (ou null)
  const [loading, setLoading] = useState(true);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    let cancelled = false;
    supabase
      .from('client_questionnaires')
      .select('*')
      .eq('client_id', clientId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (data) {
          setExisting(data);
          setForm({ ...data, full_name: data.full_name ?? userProfile?.name ?? '' });
        }
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [clientId, userProfile?.name]);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setSaved(false); setError(''); };

  // Marca o questionário como "já apresentado" para não voltar a aparecer sozinho
  const markPrompted = async () => {
    if (userProfile?.questionnaire_prompted_at) return;
    const at = new Date().toISOString();
    const { error: err } = await supabase.from('users').update({ questionnaire_prompted_at: at }).eq('id', user.id);
    if (err) throw err;
    updateProfile({ questionnaire_prompted_at: at });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    const row = toRow(form);
    const answered = hasAnyAnswer(row);
    const alreadyConsented = !!existing?.consent_at;

    if (answered && !alreadyConsented && !consent) {
      setError('Para guardar as respostas tens de autorizar o tratamento dos dados de saúde.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        client_id: clientId,
        ...row,
        consent_at: answered ? (existing?.consent_at || new Date().toISOString()) : null,
      };
      const { data, error: err } = await supabase
        .from('client_questionnaires')
        .upsert(payload, { onConflict: 'client_id' })
        .select()
        .single();
      if (err) throw err;
      setExisting(data);
      setSaved(true);
      await markPrompted();
      if (!onboarding) navigate('/profile', { replace: true });
    } catch (err) {
      setError('Não foi possível guardar: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    setError('');
    try {
      await markPrompted();
    } catch (err) {
      setError('Não foi possível continuar: ' + err.message);
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Apagar todas as respostas do questionário? Podes voltar a preenchê-lo mais tarde.')) return;
    setSaving(true);
    setError('');
    const { error: err } = await supabase.from('client_questionnaires').delete().eq('client_id', clientId);
    if (err) {
      setError('Não foi possível apagar: ' + err.message);
    } else {
      setExisting(null);
      setConsent(false);
      setForm({ full_name: userProfile?.name || '' });
    }
    setSaving(false);
  };

  const wrapper = onboarding
    ? 'min-h-screen bg-surface-container-low max-w-md mx-auto px-6 pt-8 pb-12'
    : 'pb-8';

  if (!clientId) {
    return (
      <div className={wrapper}>
        <p className="text-on-surface-variant text-sm text-center py-10">
          A tua conta ainda não está associada a uma ficha de aluno.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={`${wrapper} flex justify-center py-20`}>
        <span className="material-symbols-outlined animate-spin text-primary text-4xl">sync</span>
      </div>
    );
  }

  return (
    <div className={wrapper}>
      <div className="space-y-6">
        {/* Cabeçalho */}
        <div className="flex items-center gap-4">
          {!onboarding && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-12 h-12 bg-surface-container rounded-full flex items-center justify-center text-primary active:scale-90 transition-transform flex-shrink-0"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
          )}
          <div>
            <p className="text-on-surface-variant text-sm font-black uppercase tracking-widest opacity-70">
              {onboarding ? 'Bem-vindo/a' : 'O teu perfil'}
            </p>
            <h2 className="text-primary font-headline font-black text-3xl tracking-tighter leading-tight">
              Questionário de Saúde
            </h2>
          </div>
        </div>

        <div className="bg-primary/5 border border-primary/10 rounded-2xl px-4 py-3 flex items-start gap-3">
          <span className="material-symbols-outlined text-primary mt-0.5">info</span>
          <p className="text-on-surface-variant text-xs leading-relaxed">
            Ajuda o teu Personal Trainer a adaptar o treino a ti. <strong className="text-primary">É opcional</strong>:
            responde só ao que quiseres. Podes editar ou apagar as respostas a qualquer momento em Perfil.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {QUESTIONS.map((q) => {
            if (q.when && form[q.when] !== true) return null;
            const value = form[q.key];
            return (
              <div key={q.key}>
                <label className="text-on-surface-variant text-[11px] font-black uppercase tracking-widest pl-2 mb-1 block">
                  {q.label}
                </label>
                {q.hint && <p className="text-on-surface-variant/70 text-xs pl-2 mb-2">{q.hint}</p>}

                {q.type === 'yesno' && <YesNo value={value ?? null} onChange={(v) => set(q.key, v)} />}
                {q.type === 'text' && (
                  <input type="text" value={value ?? ''} onChange={(e) => set(q.key, e.target.value)} className={inputCls} />
                )}
                {q.type === 'number' && (
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={q.min}
                      max={q.max}
                      value={value ?? ''}
                      onChange={(e) => set(q.key, e.target.value)}
                      className={inputCls}
                    />
                    {q.unit && (
                      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-on-surface-variant text-xs font-bold">{q.unit}</span>
                    )}
                  </div>
                )}
                {q.type === 'long' && (
                  <textarea rows={3} value={value ?? ''} onChange={(e) => set(q.key, e.target.value)} className={inputCls} />
                )}
              </div>
            );
          })}

          {/* Consentimento (dados de saúde) */}
          <div className="bg-surface rounded-2xl border border-outline-variant/20 p-4 space-y-2">
            {existing?.consent_at ? (
              <p className="text-xs text-on-surface-variant leading-relaxed flex items-start gap-2">
                <span className="material-symbols-outlined text-[#1a7f64] text-base">check_circle</span>
                Autorizaste o tratamento destes dados em {new Date(existing.consent_at).toLocaleDateString('pt-PT')}.
                Podes apagar as respostas quando quiseres.
              </p>
            ) : (
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => { setConsent(e.target.checked); setError(''); }}
                  className="w-5 h-5 mt-0.5 accent-primary flex-shrink-0"
                />
                <span className="text-xs text-on-surface-variant leading-relaxed">
                  Autorizo o tratamento das minhas respostas, que incluem <strong>dados de saúde</strong>, para o meu
                  Personal Trainer adaptar o treino. Só eu e o meu PT as vemos, e posso retirar a autorização
                  apagando-as.{' '}
                  <Link to="/terms" target="_blank" className="text-primary font-bold underline">Termos &amp; Privacidade</Link>
                </span>
              </label>
            )}
          </div>

          {error && (
            <div className="bg-error/10 text-error text-sm font-bold px-4 py-3 rounded-2xl border border-error/20">{error}</div>
          )}
          {saved && !error && !onboarding && (
            <div className="bg-[#1a7f64]/10 text-[#1a7f64] text-sm font-bold px-4 py-3 rounded-2xl">Respostas guardadas.</div>
          )}

          <div className="space-y-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-primary text-on-primary rounded-full font-black text-sm uppercase tracking-widest py-4 shadow-lg shadow-primary/20 active:scale-95 transition-transform disabled:opacity-50"
            >
              {saving ? 'A guardar...' : onboarding ? 'Guardar e continuar' : 'Guardar respostas'}
            </button>

            {onboarding && (
              <button
                type="button"
                onClick={handleSkip}
                disabled={saving}
                className="w-full bg-surface-container text-primary rounded-full font-bold py-4 active:scale-95 transition-transform disabled:opacity-50"
              >
                Saltar por agora
              </button>
            )}

            {!onboarding && existing && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="w-full py-4 text-error font-black text-xs uppercase tracking-widest bg-error/5 rounded-2xl hover:bg-error/10 transition-all border border-error/10 disabled:opacity-50"
              >
                Apagar as minhas respostas
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
