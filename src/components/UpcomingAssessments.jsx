import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUpcomingForPt, dueStatus, dueText, formatDate, intervalLabel, STATUS_STYLES } from '../lib/assessments';

const MAX_SHOWN = 6;

/** Avaliações físicas em atraso ou nos próximos 7 dias, para o PT (Dashboard). */
export default function UpcomingAssessments({ ptId }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!ptId) return;
    let cancelled = false;
    getUpcomingForPt(ptId, 7)
      .then((rows) => { if (!cancelled) setItems(rows); })
      .catch(() => { /* sem lembretes ou tabela ainda não criada: a secção simplesmente não aparece */ });
    return () => { cancelled = true; };
  }, [ptId]);

  if (items.length === 0) return null;

  const overdue = items.filter((r) => dueStatus(r.next_due_date) === 'overdue').length;
  const shown = showAll ? items : items.slice(0, MAX_SHOWN);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-70 flex items-center gap-2">
          <span className="material-symbols-outlined text-base">event_repeat</span>
          Avaliações físicas
        </p>
        {overdue > 0 && (
          <span className="bg-error/10 text-error text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
            {overdue} em atraso
          </span>
        )}
      </div>

      <div className="space-y-2">
        {shown.map((r) => {
          const status = dueStatus(r.next_due_date);
          const style = STATUS_STYLES[status];
          return (
            <button
              key={r.id}
              onClick={() => navigate(`/client/${r.client_id}`)}
              className={`w-full rounded-2xl p-4 border flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform ${style.box}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`material-symbols-outlined ${style.text}`}>{style.icon}</span>
                <div className="min-w-0">
                  <p className="font-bold text-primary truncate">{r.clients.name}</p>
                  <p className="text-on-surface-variant text-xs truncate">
                    {formatDate(r.next_due_date)} · {intervalLabel(r.interval_value, r.interval_unit)}
                  </p>
                </div>
              </div>
              <span className={`text-xs font-black whitespace-nowrap ${style.text}`}>{dueText(r.next_due_date)}</span>
            </button>
          );
        })}
      </div>

      {items.length > MAX_SHOWN && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="text-primary text-xs font-black uppercase tracking-widest"
        >
          {showAll ? 'Ver menos' : `Ver mais ${items.length - MAX_SHOWN}`}
        </button>
      )}
    </section>
  );
}
