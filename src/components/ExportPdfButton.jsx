import React, { useState } from 'react';

/** Botão que gera o PDF com evolução, pack e planos de um aluno (fotos opcionais). */
export default function ExportPdfButton({ clientId, clientName }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [includePhotos, setIncludePhotos] = useState(false);

  const handleExport = async () => {
    setBusy(true);
    setError('');
    try {
      const { exportClientPdf } = await import('../lib/exportClientPdf');
      await exportClientPdf(clientId, clientName, { includePhotos });
    } catch (e) {
      console.error(e);
      setError('Não foi possível gerar o PDF. Tenta novamente.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleExport}
        disabled={busy || !clientId}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-xs uppercase tracking-widest bg-surface-container text-primary border border-outline-variant/20 active:scale-95 transition-all disabled:opacity-60"
      >
        <span className={`material-symbols-outlined text-xl ${busy ? 'animate-spin' : ''}`}>
          {busy ? 'sync' : 'picture_as_pdf'}
        </span>
        {busy ? 'A gerar PDF...' : 'Exportar PDF'}
      </button>
      <label className="flex items-center justify-center gap-2 text-on-surface-variant text-xs font-bold cursor-pointer select-none">
        <input
          type="checkbox"
          checked={includePhotos}
          onChange={(e) => setIncludePhotos(e.target.checked)}
          disabled={busy}
          className="w-4 h-4 accent-[#00677f]"
        />
        Incluir fotos (antes e depois)
      </label>
      {error && <p className="text-error text-xs font-bold text-center">{error}</p>}
    </div>
  );
}
