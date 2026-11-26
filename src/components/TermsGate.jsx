import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import { TERMS_VERSION } from '../lib/terms';

/**
 * Ecrã mostrado a quem ainda não aceitou a versão atual dos Termos e Privacidade
 * (contas antigas, ou depois de os termos mudarem).
 */
export default function TermsGate() {
  const { user, updateProfile, signOut } = useAppStore();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    setSaving(true);
    setError('');
    const fields = { terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION };
    const { error: err } = await supabase.from('users').update(fields).eq('id', user.id);
    if (err) {
      setError('Não foi possível guardar a aceitação. Tenta novamente.');
      setSaving(false);
      return;
    }
    updateProfile(fields);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface-container-low px-6 max-w-md mx-auto text-center">
      <div className="w-20 h-20 bg-primary/10 rounded-[2rem] flex items-center justify-center mb-6">
        <span className="material-symbols-outlined text-primary text-4xl">gavel</span>
      </div>
      <h2 className="text-2xl font-black text-primary font-headline tracking-tighter mb-3">
        Termos &amp; Privacidade
      </h2>
      <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
        Para continuares a usar a PeakON, lê e aceita os Termos &amp; Privacidade. Explicam que dados guardamos
        (incluindo peso, medidas e fotos), quem os vê e como exerces os teus direitos.
      </p>

      <a
        href="/terms"
        target="_blank"
        rel="noopener noreferrer"
        className="w-full flex items-center justify-center gap-2 bg-surface-container text-primary rounded-full font-bold py-3 mb-5 active:scale-95 transition-transform"
      >
        <span className="material-symbols-outlined text-lg">open_in_new</span>
        Ler os Termos &amp; Privacidade
      </a>

      <label className="flex items-start gap-3 text-left cursor-pointer select-none mb-5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="w-5 h-5 mt-0.5 accent-primary flex-shrink-0"
        />
        <span className="text-sm text-on-surface-variant">Li e aceito os Termos &amp; Privacidade.</span>
      </label>

      {error && (
        <div className="w-full bg-error/10 text-error text-sm font-bold px-4 py-3 rounded-2xl border border-error/20 mb-4">
          {error}
        </div>
      )}

      <button
        onClick={accept}
        disabled={!checked || saving}
        className="w-full bg-primary text-on-primary rounded-full font-bold py-4 mb-3 active:scale-95 transition-transform disabled:opacity-50"
      >
        {saving ? 'A guardar...' : 'Aceitar e continuar'}
      </button>
      <button
        onClick={signOut}
        className="w-full bg-surface-container text-primary rounded-full font-bold py-4 active:scale-95 transition-transform"
      >
        Sair
      </button>
    </div>
  );
}
