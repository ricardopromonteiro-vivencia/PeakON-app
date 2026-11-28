import { supabase } from './supabase';

// Frequências mais usadas. Qualquer outra combinação pode ser definida em "Outra".
export const INTERVAL_PRESETS = [
  { label: 'Semanal',            value: 1, unit: 'weeks' },
  { label: 'De 2 em 2 semanas',  value: 2, unit: 'weeks' },
  { label: 'De 3 em 3 semanas',  value: 3, unit: 'weeks' },
  { label: 'Mensal',             value: 1, unit: 'months' },
  { label: 'De 2 em 2 meses',    value: 2, unit: 'months' },
  { label: 'De 3 em 3 meses',    value: 3, unit: 'months' },
];

export const MAX_INTERVAL = { weeks: 52, months: 12 };

export function intervalLabel(value, unit) {
  if (value === 1) return unit === 'weeks' ? 'Todas as semanas' : 'Todos os meses';
  return `De ${value} em ${value} ${unit === 'weeks' ? 'semanas' : 'meses'}`;
}

// ── Datas (sempre dia civil local, no formato AAAA-MM-DD) ───────
const pad = (n) => String(n).padStart(2, '0');
const format = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export const todayStr = () => format(new Date());

/** Soma semanas ou meses a uma data. Em meses, o dia 31 passa para o último dia do mês mais curto. */
export function addInterval(dateStr, value, unit) {
  const d = parse(dateStr);
  if (unit === 'weeks') {
    d.setDate(d.getDate() + 7 * value);
  } else {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + value);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  return format(d);
}

/** Dias até à data (negativo = em atraso). */
export function daysUntil(dateStr) {
  return Math.round((parse(dateStr) - parse(todayStr())) / 86400000);
}

export function formatDate(dateStr) {
  return parse(dateStr).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** 'overdue' | 'today' | 'soon' (até 7 dias) | 'later' */
export function dueStatus(dateStr) {
  const n = daysUntil(dateStr);
  if (n < 0) return 'overdue';
  if (n === 0) return 'today';
  if (n <= 7) return 'soon';
  return 'later';
}

export function dueText(dateStr) {
  const n = daysUntil(dateStr);
  if (n < 0) return n === -1 ? 'Em atraso há 1 dia' : `Em atraso há ${-n} dias`;
  if (n === 0) return 'Hoje';
  if (n === 1) return 'Amanhã';
  return `Em ${n} dias`;
}

// Estilos por estado (cores já usadas no resto da app)
export const STATUS_STYLES = {
  overdue: { box: 'bg-error/10 border-error/30',          text: 'text-error',     icon: 'event_busy' },
  today:   { box: 'bg-[#f5a623]/15 border-[#f5a623]/40',  text: 'text-[#b87516]', icon: 'event_upcoming' },
  soon:    { box: 'bg-[#f5a623]/10 border-[#f5a623]/30',  text: 'text-[#b87516]', icon: 'event_upcoming' },
  later:   { box: 'bg-surface-container-low border-outline-variant/10', text: 'text-primary', icon: 'event' },
};

/**
 * Próxima data depois de uma avaliação realizada. Mantém o ritmo (data prevista + intervalo);
 * se isso já passou (avaliação muito atrasada), conta a partir de hoje.
 */
export function nextAfterDone(dueDate, value, unit) {
  const keepRhythm = addInterval(dueDate, value, unit);
  return daysUntil(keepRhythm) > 0 ? keepRhythm : addInterval(todayStr(), value, unit);
}

// ── Acesso à base de dados ──────────────────────────────────────
export async function getReminder(clientId) {
  const { data, error } = await supabase
    .from('assessment_reminders')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveReminder({ ptId, clientId, existing, value, unit, nextDue, notes }) {
  const payload = {
    client_id: clientId,
    pt_id: ptId,
    interval_value: value,
    interval_unit: unit,
    next_due_date: nextDue,
    notes: notes?.trim() || null,
  };
  // Se a data mudou, o aviso volta a ser criado para a nova data
  if (!existing || existing.next_due_date !== nextDue) payload.last_notified_for = null;

  const { data, error } = await supabase
    .from('assessment_reminders')
    .upsert(payload, { onConflict: 'client_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markReminderDone(reminder) {
  const { data, error } = await supabase
    .from('assessment_reminders')
    .update({
      last_done_at: todayStr(),
      next_due_date: nextAfterDone(reminder.next_due_date, reminder.interval_value, reminder.interval_unit),
    })
    .eq('id', reminder.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteReminder(clientId) {
  const { error } = await supabase.from('assessment_reminders').delete().eq('client_id', clientId);
  if (error) throw error;
}

/** Avaliações do PT que já passaram ou são dentro de `withinDays` dias (alunos ativos). */
export async function getUpcomingForPt(ptId, withinDays = 7) {
  const d = parse(todayStr());
  d.setDate(d.getDate() + withinDays);

  const { data, error } = await supabase
    .from('assessment_reminders')
    .select('id, client_id, next_due_date, interval_value, interval_unit, clients(name, status)')
    .eq('pt_id', ptId)
    .lte('next_due_date', format(d))
    .order('next_due_date', { ascending: true });
  if (error) throw error;
  return (data || []).filter((r) => r.clients && r.clients.status === 'active');
}
