import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { QUESTIONS, displayAnswer } from '../lib/questionnaire';

/** Respostas do questionário de saúde de um aluno, só para leitura (vista do PT). */
export default function QuestionnaireView({ clientId }) {
  const [row, setRow] = useState(undefined); // undefined = a carregar, null = sem respostas

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('client_questionnaires')
      .select('*')
      .eq('client_id', clientId)
      .maybeSingle()
      .then(({ data }) => { if (!cancelled) setRow(data || null); });
    return () => { cancelled = true; };
  }, [clientId]);

  if (row === undefined) {
    return <div className="flex justify-center py-8"><span className="material-symbols-outlined animate-spin text-primary text-2xl">sync</span></div>;
  }

  if (row === null) {
    return (
      <div className="bg-surface-container-low rounded-[2rem] p-6 border border-outline-variant/10 text-center">
        <span className="material-symbols-outlined text-4xl text-outline mb-2 block">assignment_late</span>
        <p className="text-primary font-bold">Sem questionário</p>
        <p className="text-on-surface-variant text-sm mt-1">O aluno ainda não preencheu o questionário de saúde (é opcional).</p>
      </div>
    );
  }

  const visible = QUESTIONS.filter((q) => !q.when || row[q.when] === true);

  return (
    <div className="space-y-3">
      <div className="bg-primary/5 border border-primary/10 rounded-2xl px-4 py-3 flex items-start gap-2">
        <span className="material-symbols-outlined text-primary text-lg mt-0.5">lock</span>
        <p className="text-on-surface-variant text-xs leading-relaxed">
          Dados de saúde partilhados pelo aluno com autorização. Usa-os só para adaptar o treino.
          Atualizado em {new Date(row.updated_at).toLocaleDateString('pt-PT')}.
        </p>
      </div>

      {visible.map((q) => {
        const answer = displayAnswer(q, row[q.key]);
        return (
          <div key={q.key} className="bg-surface-container-low rounded-2xl p-4 border border-outline-variant/10">
            <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-70">{q.label}</p>
            <p className={`text-sm mt-1 leading-relaxed whitespace-pre-wrap ${answer ? 'text-primary font-medium' : 'text-on-surface-variant/50 italic'}`}>
              {answer || 'Sem resposta'}
            </p>
          </div>
        );
      })}
    </div>
  );
}
