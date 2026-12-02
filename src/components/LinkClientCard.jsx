import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import { normalizeInviteCode } from '../lib/inviteCode';

const MESSAGES = {
  invalid: 'Código inválido ou já utilizado. Confirma o código com o teu PT.',
  rate_limited: 'Demasiadas tentativas falhadas. Tenta novamente dentro de 1 hora ou fala com o teu PT.',
  not_client: 'Esta conta não é de aluno.',
  not_authenticated: 'A sessão expirou. Entra de novo.',
};

/** Ecrã para um aluno sem ficha associada inserir o código de convite do PT. */
export default function LinkClientCard({ onLinked }) {
  const { reloadProfile, signOut } = useAppStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { data, error: rpcErr } = await supabase.rpc('claim_invite_code', { p_code: code });
      if (rpcErr) throw rpcErr;

      if (data === 'ok' || data === 'already_linked') {
        await reloadProfile();
        onLinked();
        return;
      }
      setError(MESSAGES[data] || 'Não foi possível associar a conta. Tenta novamente.');
    } catch {
      setError('Não foi possível associar a conta. Verifica a ligação e tenta novamente.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface-container-low rounded-[2rem] p-6 border border-outline-variant/10 space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <span className="material-symbols-outlined text-primary text-2xl">key</span>
        </div>
        <div>
          <h3 className="text-primary font-headline font-black text-xl tracking-tighter leading-tight">
            Associa a tua conta
          </h3>
          <p className="text-on-surface-variant text-sm mt-1 leading-relaxed">
            A tua conta ainda não está ligada à ficha de aluno. Insere o código de convite que o teu PT te enviou.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          value={code}
          onChange={(e) => { setCode(normalizeInviteCode(e.target.value)); setError(''); }}
          placeholder="Ex: PK-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="w-full bg-surface-container border border-outline-variant/30 rounded-2xl px-5 py-4 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all font-black uppercase tracking-widest text-center text-lg"
        />

        {error && (
          <div className="bg-error/10 text-error text-sm font-bold px-4 py-3 rounded-2xl border border-error/20 flex items-start gap-2">
            <span className="material-symbols-outlined text-lg flex-shrink-0 mt-0.5">error</span>
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="w-full bg-primary text-on-primary rounded-full font-black text-sm uppercase tracking-widest py-4 shadow-lg shadow-primary/20 active:scale-95 transition-transform disabled:opacity-50"
        >
          {busy ? 'A associar...' : 'Associar conta'}
        </button>
      </form>

      <button
        onClick={signOut}
        className="w-full text-on-surface-variant text-xs font-bold underline underline-offset-2"
      >
        Sair da conta
      </button>
    </div>
  );
}
