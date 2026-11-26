import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabase';
import { logWorkout } from '../lib/api';
import { useTargetClient } from '../lib/useTargetClient';

const inputCls = 'w-full bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2.5 font-black text-primary text-center text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-outline/40 placeholder:font-bold';

export default function LogWorkout() {
  const { user } = useAppStore();
  const { clientId, homePath } = useTargetClient();
  const navigate = useNavigate();

  const [title, setTitle] = useState('Novo Treino');
  const [titleTouched, setTitleTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [plans, setPlans] = useState([]);          // planos atribuídos ao aluno
  const [planId, setPlanId] = useState('');        // '' = treino livre
  const [planExercises, setPlanExercises] = useState([]);
  const [loadingEx, setLoadingEx] = useState(false);
  const [values, setValues] = useState({});        // { [plan_exercise_id]: { sets, reps, weight } }

  // Planos atribuídos ao aluno
  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    supabase
      .from('client_plans')
      .select('id, label, workout_plans(id, name)')
      .eq('client_id', clientId)
      .order('sort_order')
      .then(({ data }) => { if (!cancelled) setPlans((data || []).filter((p) => p.workout_plans)); });
    return () => { cancelled = true; };
  }, [clientId]);

  const choosePlan = async (id) => {
    setPlanId(id);
    setValues({});
    setPlanExercises([]);
    if (!id) return;

    const entry = plans.find((p) => p.workout_plans.id === id);
    if (!titleTouched && entry) setTitle(entry.label || entry.workout_plans.name);

    setLoadingEx(true);
    const { data } = await supabase
      .from('workout_plan_exercises')
      .select('*, exercises(name, category)')
      .eq('plan_id', id)
      .order('sort_order');
    setPlanExercises(data || []);
    setLoadingEx(false);
  };

  const setValue = (pexId, key, val) =>
    setValues((prev) => ({ ...prev, [pexId]: { ...prev[pexId], [key]: val } }));

  const filledCount = planExercises.filter((p) => {
    const v = values[p.id] || {};
    return v.sets || v.reps || v.weight;
  }).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const exercises = planExercises
        .filter((p) => {
          const v = values[p.id] || {};
          return v.sets || v.reps || v.weight;
        })
        .map((p) => {
          const v = values[p.id];
          const isTime = p.execution_type === 'time';
          return {
            exercise_id: p.exercise_id,
            sets_completed: v.sets ? parseInt(v.sets, 10) : null,
            reps_completed: isTime ? null : (v.reps?.trim() || null),
            duration_completed: isTime ? (v.reps?.trim() || null) : null,
            execution_type: isTime ? 'time' : 'reps',
            weight_used: v.weight ? parseFloat(v.weight) : null,
          };
        });

      await logWorkout(user.id, clientId, { title: title.trim(), notes: notes.trim() || null, date: new Date().toISOString() }, exercises);
      navigate(homePath, { replace: true });
    } catch (err) {
      setError('Erro ao guardar o treino: ' + err.message);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="w-12 h-12 bg-surface-container-high rounded-full flex items-center justify-center text-primary active:scale-90 transition-transform shadow-sm">
          <span className="material-symbols-outlined">close</span>
        </button>
        <h2 className="text-3xl font-black text-primary font-headline tracking-tighter">Registar Treino</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 mt-8 pb-32">
        {/* Plano (opcional) */}
        {plans.length > 0 && (
          <div>
            <label className="text-on-surface-variant text-[11px] font-black uppercase tracking-widest pl-2 mb-2 block">Plano de treino</label>
            <select
              value={planId}
              onChange={(e) => choosePlan(e.target.value)}
              className="w-full bg-surface-container border border-outline-variant/10 rounded-2xl px-5 py-4 font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
            >
              <option value="">Treino livre (sem plano)</option>
              {plans.map((p) => (
                <option key={p.id} value={p.workout_plans.id}>
                  {p.label ? `${p.label} - ${p.workout_plans.name}` : p.workout_plans.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="bg-surface p-1 rounded-2xl">
          <label className="text-on-surface-variant text-[11px] font-black uppercase tracking-widest pl-2 mb-2 block">Título da Sessão</label>
          <input
            type="text"
            value={title}
            onChange={e => { setTitle(e.target.value); setTitleTouched(true); }}
            className="w-full bg-surface-container border border-outline-variant/10 rounded-2xl px-5 py-5 text-xl font-bold text-primary placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all"
          />
        </div>

        {/* Exercícios do plano */}
        {planId && (
          <div className="space-y-3">
            <p className="text-on-surface-variant text-[11px] font-black uppercase tracking-widest pl-2">
              Exercícios {filledCount > 0 && <span className="text-primary">({filledCount} preenchidos)</span>}
            </p>
            <p className="text-on-surface-variant text-xs pl-2 -mt-1">Preenche só o que fizeste. Os campos vazios não são guardados.</p>

            {loadingEx ? (
              <div className="flex justify-center py-6"><span className="material-symbols-outlined animate-spin text-primary text-2xl">sync</span></div>
            ) : planExercises.length === 0 ? (
              <div className="bg-surface-container-low rounded-2xl p-5 text-center text-on-surface-variant text-sm">Este plano ainda não tem exercícios.</div>
            ) : planExercises.map((p, i) => {
              const v = values[p.id] || {};
              const isTime = p.execution_type === 'time';
              return (
                <div key={p.id} className="bg-surface-container-low rounded-[1.5rem] border border-outline-variant/10 p-4">
                  <span className="text-[10px] font-black text-[#00677f] uppercase tracking-widest">{i + 1} · {p.exercises?.category}</span>
                  <p className="font-bold text-primary text-base leading-tight mt-0.5">{p.exercises?.name}</p>
                  <p className="text-on-surface-variant text-xs mt-1">
                    Plano: {p.sets} séries · {isTime ? (p.duration || '-') : (p.reps ? `${p.reps} reps` : 'máx.')}
                    {p.reference_weight != null && ` · ref. ${p.reference_weight} kg`}
                  </p>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 block text-center mb-1">Séries</label>
                      <input type="number" inputMode="numeric" min="0" value={v.sets || ''} onChange={(e) => setValue(p.id, 'sets', e.target.value)} placeholder={String(p.sets ?? '')} className={inputCls} />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 block text-center mb-1">{isTime ? 'Tempo' : 'Reps'}</label>
                      <input type="text" value={v.reps || ''} onChange={(e) => setValue(p.id, 'reps', e.target.value)} placeholder={isTime ? (p.duration || '30s') : (p.reps || '10')} className={inputCls} />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 block text-center mb-1">Carga (kg)</label>
                      <input type="number" inputMode="decimal" min="0" step="0.5" value={v.weight || ''} onChange={(e) => setValue(p.id, 'weight', e.target.value)} placeholder={p.reference_weight != null ? String(p.reference_weight) : '0'} className={inputCls} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div>
          <label className="text-on-surface-variant text-[11px] font-black uppercase tracking-widest pl-2 mb-2 block">Notas / Evolução</label>
          <textarea
            rows="4"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Ex: Aumentou carga no agachamento (+5kg). Boa ativação de glúteo."
            className="w-full bg-surface-container border border-outline-variant/10 rounded-2xl px-5 py-5 text-lg font-medium text-primary placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all"
          />
        </div>

        {error && (
          <div className="bg-error/10 text-error text-sm font-bold px-4 py-3 rounded-2xl border border-error/20">{error}</div>
        )}

        <button
          type="submit"
          disabled={loading || !title.trim()}
          className="w-full py-5 bg-primary text-on-primary rounded-full font-black text-xl uppercase tracking-wider shadow-[0_8px_32px_rgba(0,19,89,0.3)] active:scale-95 transition-transform disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? 'A Guardar...' : <><span className="material-symbols-outlined">task_alt</span>Concluir Treino</>}
        </button>
      </form>
    </div>
  );
}
