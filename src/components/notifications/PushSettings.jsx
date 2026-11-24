import React, { useEffect, useState } from 'react';
import { getPushState, enablePush, disablePush } from '../../lib/push';
import { sendTestNotification } from '../../lib/notifications';

/**
 * Cartão para ligar/desligar as notificações no telemóvel (push) neste dispositivo.
 * Não aparece se a chave VAPID não estiver configurada.
 */
export default function PushSettings() {
  const [state, setState] = useState(null); // null enquanto verifica
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [testSent, setTestSent] = useState(false);

  const refresh = async () => {
    try {
      setState(await getPushState());
    } catch {
      setState('unsupported');
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'Algo correu mal. Tenta novamente.');
    } finally {
      await refresh();
      setBusy(false);
    }
  };

  if (state === null || state === 'unconfigured') return null;

  const box = 'rounded-2xl p-4 border border-outline-variant/20 bg-surface-container-low';

  if (state === 'ios-install') {
    return (
      <div className={box}>
        <p className="font-bold text-primary text-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">phone_iphone</span>
          Notificações no iPhone
        </p>
        <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
          Para receber avisos no iPhone, adiciona a PeakON ao ecrã principal (botão Partilhar, depois
          "Adicionar ao ecrã principal") e abre a app a partir desse ícone. Depois volta aqui para as ativar.
        </p>
      </div>
    );
  }

  if (state === 'unsupported') {
    return (
      <div className={box}>
        <p className="text-xs text-on-surface-variant">Este browser não suporta notificações no telemóvel.</p>
      </div>
    );
  }

  if (state === 'denied') {
    return (
      <div className={box}>
        <p className="font-bold text-error text-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">notifications_off</span>
          Notificações bloqueadas
        </p>
        <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
          Bloqueaste as notificações para este site. Para as receber, ativa-as nas definições do browser
          ou do telemóvel e volta a esta página.
        </p>
      </div>
    );
  }

  if (state === 'enabled') {
    return (
      <div className={box}>
        <p className="font-bold text-[#1a7f64] text-sm flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">notifications_active</span>
          Notificações ativas neste dispositivo
        </p>
        <div className="flex gap-2 mt-3">
          <button
            disabled={busy || testSent}
            onClick={() => run(async () => { await sendTestNotification(); setTestSent(true); setTimeout(() => setTestSent(false), 8000); })}
            className="flex-1 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-black uppercase tracking-wider active:scale-95 transition-transform disabled:opacity-50"
          >
            {testSent ? 'Teste enviado' : 'Enviar teste'}
          </button>
          <button
            disabled={busy}
            onClick={() => run(disablePush)}
            className="flex-1 py-2.5 rounded-xl bg-surface-container text-on-surface-variant text-xs font-black uppercase tracking-wider active:scale-95 transition-transform disabled:opacity-50"
          >
            Desativar
          </button>
        </div>
        {error && <p className="text-error text-xs font-bold mt-2">{error}</p>}
      </div>
    );
  }

  // state === 'prompt'
  return (
    <div className={box}>
      <p className="font-bold text-primary text-sm flex items-center gap-2">
        <span className="material-symbols-outlined text-lg">notifications</span>
        Receber avisos no telemóvel
      </p>
      <p className="text-xs text-on-surface-variant mt-1">
        Recebe uma notificação mesmo com a app fechada.
      </p>
      <button
        disabled={busy}
        onClick={() => run(enablePush)}
        className="w-full mt-3 py-3 rounded-xl bg-primary text-on-primary text-xs font-black uppercase tracking-wider active:scale-95 transition-transform disabled:opacity-50"
      >
        {busy ? 'A ativar...' : 'Ativar neste dispositivo'}
      </button>
      {error && <p className="text-error text-xs font-bold mt-2">{error}</p>}
    </div>
  );
}
