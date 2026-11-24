// Regras de ocupação de um slot (turno do PT). Funções puras, sem dependências.
//
// - A janela do slot (ex: 15:00 - 19:00) é só o intervalo em que o PT está disponível.
// - A capacidade é o nº máximo de alunos AO MESMO TEMPO, não o nº de marcações no slot.
// - Um aluno com sessão privada bloqueia qualquer outro aluno que se sobreponha ao seu horário.

export function toMinutes(time) {
  const [h, m] = String(time).split(':').map(Number);
  return h * 60 + m;
}

const overlaps = (b, start, end) =>
  toMinutes(b.start_time) < end && toMinutes(b.end_time) > start;

/**
 * Nº máximo de alunos em simultâneo dentro de [start, end), em minutos.
 * A contagem só pode subir no início da janela ou no início de uma marcação,
 * por isso basta avaliar esses instantes.
 */
export function peakConcurrency(bookings, start, end) {
  const instants = [
    start,
    ...bookings.map(b => toMinutes(b.start_time)).filter(t => t > start && t < end),
  ];
  let peak = 0;
  for (const t of instants) {
    const count = bookings.filter(
      b => toMinutes(b.start_time) <= t && toMinutes(b.end_time) > t
    ).length;
    if (count > peak) peak = count;
  }
  return peak;
}

/**
 * Verifica se um aluno cabe em [start, end), em minutos.
 * `bookings` são as marcações do slot (com `clients.private_sessions` carregado).
 * Devolve { ok: true } ou { ok: false, reason } com reason em
 * 'private-block' | 'private-needs-empty' | 'full'.
 */
export function checkFit({ bookings, start, end, capacity, isPrivate }) {
  const overlapping = bookings.filter(b => overlaps(b, start, end));

  if (overlapping.some(b => b.clients?.private_sessions)) {
    return { ok: false, reason: 'private-block' };
  }
  if (isPrivate && overlapping.length > 0) {
    return { ok: false, reason: 'private-needs-empty' };
  }
  if (peakConcurrency(bookings, start, end) + 1 > capacity) {
    return { ok: false, reason: 'full' };
  }
  return { ok: true };
}

export const FIT_REASON_TEXT = {
  'private-block': 'Bloqueado: há um aluno com sessão privada neste horário.',
  'private-needs-empty': 'Este aluno tem sessão privada e já há outros alunos neste horário.',
  full: 'Capacidade máxima de alunos em simultâneo atingida neste horário.',
};
