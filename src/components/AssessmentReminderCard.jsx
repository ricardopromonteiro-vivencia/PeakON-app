import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  INTERVAL_PRESETS, MAX_INTERVAL, STATUS_STYLES,
  intervalLabel, addInterval, todayStr, formatDate, dueStatus, dueText,
  getReminder, saveReminder, markReminderDone, deleteReminder,
} from '../lib/assessments';

const fieldCls = 'w-full bg-surface-container border border-outline-variant/20 rounded-2xl px-4 py-3 font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary';

// ─── Janela para programar / editar o lembrete (PT) ───────────
function EditorModal({ clientId, existing, onClose, onSaved, onRemoved }) {
  const { user } = useAppStore();
  const initial = existing
    ? { value: existing.interval_value, unit: existing.interval_unit }
    : { value: 2, unit: 'weeks' };

  const [value, setValue] = useState(initial.value);
  const [unit, setUnit] = useState(initial.unit);
  const [custom, setCustom] = useState(
    !!existing && !INTERVAL_PRESETS.some((p) => p.value === initial.value && p.unit === initial.unit),
  );
  const [nextDue, setNextDue] = useState(existing?.next_due_date || addInterval(todayStr(), initial.value, initial.unit));
  const [dueTouched, setDueTouched] = useState(!!existing);
  const [notes, setNotes] = useState(existing?.notes || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const max = MAX_INTERVAL[unit];
  const valid = Number.isInteger(value) && value >= 1 && value <= max && /^\d{4}-\d{2}-\d{2}$/.test(nextDue);

  // Enquanto o PT não escolhe a data à mão, a data acompanha a frequência (hoje + intervalo)
  const choose = (v, u) => {
    setValue(v);
    setUnit(u);
    if (!dueTouched && Number.isInteger(v) && v >= 1 && v <= MAX_INTERVAL[u]) setNextDue(addInterval(todayStr(), v, u));
    setError('');
  };

  const handleSave = async () => {
    if (!valid) { setError(`Indica um intervalo entre 1 e ${max} ${unit === 'weeks' ? 'semanas' : 'meses'} e a data da próxima avaliação.`); return; }
    setBusy(true);
    setError('');
    try {
      const row = await saveReminder({ ptId: user.id, clientId, existing, value, unit, nextDue, notes });
      onSaved(row);
    } catch (e) {
      setError('Não foi possível guardar: ' + e.message);
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm('Remover o lembrete de avaliação deste aluno?')) return;
    setBusy(true);
    try {
      await deleteReminder(clientId);
      onRemoved();
    } catch (e) {
      setError('Não foi possível remover: ' + e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-primary/20 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-sm max-h-[90vh] overflow-y-auto bg-surface rounded-[2.5rem] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl font-black text-primary font-headline tracking-tighter">Avaliação física</h3>
          <button onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 mb-2">Frequência</p>
        <div className="flex flex-wrap gap-2 mb-3">
          {INTERVAL_PRESETS.map((p) => {
            const selected = !custom && value === p.value && unit === p.unit;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => { setCustom(false); choose(p.value, p.unit); }}
                className={`px-3 py-2 rounded-xl text-xs font-black border transition-all active:scale-95 ${
                  selected ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container text-on-surface-variant border-outline-variant/20'
                }`}
              >
                {p.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCustom(true)}
            className={`px-3 py-2 rounded-xl text-xs font-black border transition-all active:scale-95 ${
              custom ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container text-on-surface-variant border-outline-variant/20'
            }`}
          >
            Outra
          </button>
        </div>

        {custom && (
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-bold text-on-surface-variant">A cada</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={max}
              value={Number.isNaN(value) ? '' : value}
              onChange={(e) => choose(e.target.value === '' ? NaN : parseInt(e.target.value, 10), unit)}
              className={`${fieldCls} w-20 text-center`}
            />
            <select
              value={unit}
              onChange={(e) => choose(Math.min(Number.isNaN(value) ? 1 : value, MAX_INTERVAL[e.target.value]), e.target.value)}
              className={`${fieldCls} flex-1`}
            >
              <option value="weeks">semanas</option>
              <option value="months">meses</option>
            </select>
          </div>
        )}

        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 mt-4 mb-2">Próxima avaliação</p>
        <input
          type="date"
          value={nextDue}
          onChange={(e) => { setNextDue(e.target.value); setDueTouched(true); setError(''); }}
          className={fieldCls}
        />

        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 mt-4 mb-2">Indicações para o aluno (opcional)</p>
        <textarea
          rows={2}
          maxLength={300}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex: Vir em jejum, sem treinar nas 24h anteriores."
          className={`${fieldCls} font-medium`}
        />
        <p className="text-on-surface-variant/70 text-[11px] mt-1">O aluno vê esta nota junto ao lembrete.</p>

        {error && <div className="bg-error/10 text-error text-xs font-bold px-4 py-3 rounded-2xl border border-error/20 mt-4">{error}</div>}

        <div className="flex flex-col gap-3 mt-5">
          <button
            onClick={handleSave}
            disabled={busy || !valid}
            className="w-full bg-primary text-on-primary py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {busy ? 'A guardar...' : 'Guardar lembrete'}
          </button>
          {existing && (
            <button
              onClick={handleRemove}
              disabled={busy}
              className="w-full py-3 text-error font-black text-xs uppercase tracking-widest bg-error/5 rounded-2xl hover:bg-error/10 transition-all border border-error/10 disabled:opacity-50"
            >
              Remover lembrete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Lembrete de avaliação física de um aluno.
 * PT (readOnly = false): programa, edita, marca como realizada.
 * Aluno (readOnly = true): só vê o estado, e nada aparece se não houver lembrete.
 */
export default function AssessmentReminderCard({ clientId, readOnly = false }) {
  const [reminder, setReminder] = useState(undefined); // undefined = a carregar, null = sem lembrete
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    getReminder(clientId)
      .then((r) => { if (!cancelled) setReminder(r); })
      .catch(() => { if (!cancelled) setReminder(null); });
    return () => { cancelled = true; };
  }, [clientId]);

  if (reminder === undefined) return null;

  const handleDone = async () => {
    setBusy(true);
    setError('');
    try {
      setReminder(await markReminderDone(reminder));
    } catch (e) {
      setError('Não foi possível marcar como realizada: ' + e.message);
    } finally {
      setBusy(false);
    }
  };

  // ── Sem lembrete ──
  if (!reminder) {
    if (readOnly) return null;
    return (
      <>
        <button
          onClick={() => setEditing(true)}
          className="w-full bg-surface rounded-[2rem] p-5 border-2 border-dashed border-outline-variant/30 hover:border-primary/20 transition-colors flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-primary">event_repeat</span>
            <div>
              <p className="text-[10px] font-black uppercase text-on-surface-variant tracking-widest mb-0.5">Avaliação física</p>
              <p className="font-bold text-primary leading-tight">Programar lembrete</p>
            </div>
          </div>
          <span className="material-symbols-outlined text-on-surface-variant">add</span>
        </button>
        {editing && (
          <EditorModal
            clientId={clientId}
            existing={null}
            onClose={() => setEditing(false)}
            onSaved={(row) => { setReminder(row); setEditing(false); }}
            onRemoved={() => setEditing(false)}
          />
        )}
      </>
    );
  }

  // ── Com lembrete ──
  const status = dueStatus(reminder.next_due_date);
  const style = STATUS_STYLES[status];

  return (
    <>
      <div className={`rounded-[2rem] p-5 border ${style.box}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className={`material-symbols-outlined text-2xl mt-0.5 ${style.text}`}>{style.icon}</span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase text-on-surface-variant tracking-widest mb-0.5">Avaliação física</p>
              <p className={`font-black text-lg leading-tight ${style.text}`}>{dueText(reminder.next_due_date)}</p>
              <p className="text-on-surface-variant text-xs font-bold mt-0.5">
                {formatDate(reminder.next_due_date)} · {intervalLabel(reminder.interval_value, reminder.interval_unit)}
              </p>
            </div>
          </div>
          {!readOnly && (
            <button
              onClick={() => setEditing(true)}
              aria-label="Editar lembrete de avaliação"
              className="w-10 h-10 flex-shrink-0 rounded-full bg-surface/70 flex items-center justify-center text-primary active:scale-90 transition-transform"
            >
              <span className="material-symbols-outlined text-xl">edit</span>
            </button>
          )}
        </div>

        {reminder.notes && (
          <p className="text-on-surface-variant text-sm mt-3 leading-relaxed whitespace-pre-wrap">{reminder.notes}</p>
        )}
        {reminder.last_done_at && (
          <p className="text-on-surface-variant/70 text-[11px] mt-2">Última avaliação: {formatDate(reminder.last_done_at)}</p>
        )}

        {readOnly && (
          <p className="text-on-surface-variant/70 text-xs mt-3">Combina o dia e a hora com o teu PT.</p>
        )}

        {!readOnly && (
          <button
            onClick={handleDone}
            disabled={busy}
            className="w-full mt-4 bg-primary text-on-primary py-3 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-lg">task_alt</span>
            {busy ? 'A guardar...' : 'Avaliação realizada'}
          </button>
        )}
        {error && <p className="text-error text-xs font-bold mt-2">{error}</p>}
      </div>

      {editing && !readOnly && (
        <EditorModal
          clientId={clientId}
          existing={reminder}
          onClose={() => setEditing(false)}
          onSaved={(row) => { setReminder(row); setEditing(false); }}
          onRemoved={() => { setReminder(null); setEditing(false); }}
        />
      )}
    </>
  );
}
