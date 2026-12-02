import React, { useState } from 'react';
import { MAX_GROUP_NAME, createGroup, renameGroup, deleteGroup } from '../lib/groups';

/** Janela para criar, renomear e apagar os grupos de alunos do PT. */
export default function GroupManager({ ptId, groups, counts, onClose, onChange }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'Algo correu mal. Tenta novamente.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    run(async () => {
      const group = await createGroup(ptId, newName);
      onChange([...groups, group].sort((a, b) => a.name.localeCompare(b.name, 'pt')));
      setNewName('');
    });
  };

  const handleRename = (id) => {
    if (!editName.trim()) return;
    run(async () => {
      const updated = await renameGroup(id, editName);
      onChange(groups.map((g) => (g.id === id ? updated : g)).sort((a, b) => a.name.localeCompare(b.name, 'pt')));
      setEditingId(null);
    });
  };

  const handleDelete = (group) => {
    const n = counts[group.id] || 0;
    const msg = n > 0
      ? `Apagar o grupo "${group.name}"? Os ${n} aluno${n !== 1 ? 's' : ''} não são apagados, ficam sem grupo.`
      : `Apagar o grupo "${group.name}"?`;
    if (!window.confirm(msg)) return;
    run(async () => {
      await deleteGroup(group.id);
      onChange(groups.filter((g) => g.id !== group.id), { deletedId: group.id });
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-primary/20 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-sm max-h-[85vh] overflow-y-auto bg-surface rounded-[2.5rem] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xl font-black text-primary font-headline tracking-tighter">Grupos de alunos</h3>
          <button onClick={onClose} aria-label="Fechar" className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <p className="text-on-surface-variant text-xs leading-relaxed mb-4">
          Cria grupos (por exemplo "Manhã", "Online" ou "Equipa") para encontrares os alunos mais depressa.
          Cada aluno está num grupo. Para mudar alunos de grupo, usa o botão <strong className="text-primary">Organizar</strong> na lista.
        </p>

        <form onSubmit={handleCreate} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newName}
            maxLength={MAX_GROUP_NAME}
            onChange={(e) => { setNewName(e.target.value); setError(''); }}
            placeholder="Nome do novo grupo"
            className="flex-1 min-w-0 bg-surface-container border border-outline-variant/20 rounded-2xl px-4 py-3 font-bold text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim()}
            aria-label="Criar grupo"
            className="w-12 h-12 flex-shrink-0 bg-primary text-on-primary rounded-2xl flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
          >
            <span className="material-symbols-outlined">add</span>
          </button>
        </form>

        {error && (
          <div className="bg-error/10 text-error text-xs font-bold px-4 py-3 rounded-2xl border border-error/20 mb-4">{error}</div>
        )}

        {groups.length === 0 ? (
          <p className="text-center text-on-surface-variant text-sm py-6">Ainda não tens grupos.</p>
        ) : (
          <ul className="space-y-2">
            {groups.map((g) => (
              <li key={g.id} className="bg-surface-container-low rounded-2xl border border-outline-variant/10 p-3">
                {editingId === g.id ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editName}
                      maxLength={MAX_GROUP_NAME}
                      autoFocus
                      onChange={(e) => { setEditName(e.target.value); setError(''); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleRename(g.id); if (e.key === 'Escape') setEditingId(null); }}
                      className="flex-1 min-w-0 bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 font-bold text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button onClick={() => handleRename(g.id)} disabled={busy || !editName.trim()} aria-label="Guardar nome"
                      className="w-10 h-10 bg-primary text-on-primary rounded-xl flex items-center justify-center disabled:opacity-50">
                      <span className="material-symbols-outlined text-lg">check</span>
                    </button>
                    <button onClick={() => setEditingId(null)} aria-label="Cancelar"
                      className="w-10 h-10 bg-surface-container text-on-surface-variant rounded-xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-primary text-lg">folder</span>
                      <span className="font-bold text-primary text-sm truncate">{g.name}</span>
                      <span className="text-on-surface-variant text-xs font-bold flex-shrink-0">({counts[g.id] || 0})</span>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button onClick={() => { setEditingId(g.id); setEditName(g.name); setError(''); }} aria-label={`Renomear ${g.name}`}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container">
                        <span className="material-symbols-outlined text-lg">edit</span>
                      </button>
                      <button onClick={() => handleDelete(g)} disabled={busy} aria-label={`Apagar ${g.name}`}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error/10 disabled:opacity-50">
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
