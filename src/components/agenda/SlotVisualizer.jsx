import React from 'react';
import { toMinutes } from '../../lib/slotCapacity';

// Tons escuros para o texto branco ter contraste suficiente.
const BAR_COLORS = ['#0369a1', '#047857', '#6d28d9', '#b45309', '#be123c'];

const fmt = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * SlotVisualizer — uma barra por aluno, posicionada dentro da janela horária do slot.
 * Só mostra; as ações (aprovar/remover) ficam nos cartões da lista.
 *
 * Props:
 *   bookings  — marcações do slot (com clients.name e clients.private_sessions)
 *   slotStart — "HH:MM" ou "HH:MM:SS"
 *   slotEnd   — "HH:MM" ou "HH:MM:SS"
 */
export default function SlotVisualizer({ bookings = [], slotStart, slotEnd }) {
  const start = toMinutes(slotStart);
  const end   = toMinutes(slotEnd);
  const total = end - start;

  if (bookings.length === 0 || !(total > 0)) return null;

  const pct = (min) => ((min - start) / total) * 100;

  // Uma marca por hora cheia dentro da janela
  const ticks = [];
  for (let t = Math.ceil(start / 60) * 60; t < end; t += 60) ticks.push(t);

  const hasPrivate = bookings.some(b => b.clients?.private_sessions);

  return (
    <div className="bg-surface-container-low rounded-[1.5rem] p-4 border border-outline-variant/10">
      {/* Área da linha temporal: grelha, horas e barras partilham as mesmas coordenadas */}
      <div className="relative">
        {/* Horas */}
        <div className="relative h-4 mb-1">
          {ticks.map(t => (
            <span key={t}
              className="absolute text-[10px] font-bold text-on-surface-variant/70 -translate-x-1/2"
              style={{ left: `${pct(t)}%` }}>
              {fmt(t)}
            </span>
          ))}
        </div>

        <div className="relative space-y-1.5">
          {/* Linhas da grelha */}
          {ticks.map(t => (
            <div key={t}
              className="absolute top-0 bottom-0 border-l border-outline-variant/20 pointer-events-none"
              style={{ left: `${pct(t)}%` }}
            />
          ))}

          {/* Barras */}
          {bookings.map((b, i) => {
            const bs = Math.max(toMinutes(b.start_time), start);
            const be = Math.min(toMinutes(b.end_time), end);
            const isPrivate = !!b.clients?.private_sessions;
            const isPending = b.status === 'pending';
            const name = b.clients?.name || 'Aluno';

            return (
              <div key={b.id} className="relative h-8">
                <div
                  title={`${name} · ${fmt(bs)} — ${fmt(be)}${isPrivate ? ' · sessão privada' : ''}${isPending ? ' · pedido' : ''}`}
                  className={`absolute top-0 h-full rounded-lg px-2 flex items-center gap-1 text-white text-[11px] font-black overflow-hidden ${
                    isPending ? 'opacity-60 border-2 border-dashed border-white/80' : 'shadow-sm'
                  }`}
                  style={{
                    left: `${pct(bs)}%`,
                    width: `${Math.max(pct(be) - pct(bs), 3)}%`,
                    backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                  }}
                >
                  {isPrivate && (
                    <span className="material-symbols-outlined text-[14px] flex-shrink-0">lock</span>
                  )}
                  <span className="truncate">{name}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {(hasPrivate || bookings.some(b => b.status === 'pending')) && (
        <div className="mt-3 pt-2 border-t border-outline-variant/20 flex flex-wrap gap-x-4 gap-y-1">
          {hasPrivate && (
            <p className="text-[10px] font-bold text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">lock</span>
              Sessão privada: bloqueia o horário a outros alunos
            </p>
          )}
          {bookings.some(b => b.status === 'pending') && (
            <p className="text-[10px] font-bold text-on-surface-variant">
              Contorno tracejado: pedido por aprovar
            </p>
          )}
        </div>
      )}
    </div>
  );
}
