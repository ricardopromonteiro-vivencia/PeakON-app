import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { getClients } from '../lib/api';
import { getGroups, setClientGroup } from '../lib/groups';
import UpcomingAssessments from '../components/UpcomingAssessments';
import GroupManager from '../components/GroupManager';
import { ClientAvatar } from '../components/Avatar';

// Preferências de vista guardadas neste dispositivo
const LS_DENSITY = 'peakon.clients.density';   // 'comfortable' | 'compact'
const LS_FILTER  = 'peakon.clients.group';     // 'all' | 'none' | <id do grupo>

const readPref = (key, fallback) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};
const writePref = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* modo privado: a preferência só dura esta sessão */ }
};

// Pesquisa sem distinguir maiúsculas nem acentos ("joao" encontra "João")
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3.5 py-2 rounded-full text-xs font-black whitespace-nowrap border transition-all active:scale-95 ${
        active ? 'bg-primary text-on-primary border-primary shadow-sm' : 'bg-surface-container text-on-surface-variant border-outline-variant/20'
      }`}
    >
      {children}
    </button>
  );
}

function IconButton({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`w-11 h-11 flex-shrink-0 rounded-2xl flex items-center justify-center border transition-all active:scale-95 ${
        active ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container text-primary border-outline-variant/20'
      }`}
    >
      <span className="material-symbols-outlined text-xl">{icon}</span>
    </button>
  );
}

export default function Dashboard() {
  const { user } = useAppStore();
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [density, setDensity] = useState(() => readPref(LS_DENSITY, 'comfortable'));
  const [filter, setFilter] = useState(() => readPref(LS_FILTER, 'all'));
  const [organizing, setOrganizing] = useState(false);
  const [showGroups, setShowGroups] = useState(false);
  const [moveError, setMoveError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [list, groupList] = await Promise.all([
          getClients(user.id),
          getGroups(user.id).catch(() => []), // sem a tabela de grupos a lista continua a funcionar
        ]);
        setClients(list);
        setGroups(groupList);
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    };

    if (user) load();
  }, [user]);

  const compact = density === 'compact';
  const groupName = useMemo(() => Object.fromEntries(groups.map((g) => [g.id, g.name])), [groups]);

  const counts = useMemo(() => {
    const c = { none: 0 };
    clients.forEach((cl) => {
      if (cl.group_id && groupName[cl.group_id]) c[cl.group_id] = (c[cl.group_id] || 0) + 1;
      else c.none += 1;
    });
    return c;
  }, [clients, groupName]);

  // Um filtro guardado de um grupo que já não existe volta a "Todos"
  const activeFilter = filter === 'all' || filter === 'none' || groupName[filter] ? filter : 'all';

  const visible = useMemo(() => {
    const q = norm(search.trim());
    return clients.filter((c) => {
      const inGroup = c.group_id && groupName[c.group_id] ? c.group_id : null;
      if (activeFilter === 'none' && inGroup) return false;
      if (activeFilter !== 'all' && activeFilter !== 'none' && inGroup !== activeFilter) return false;
      return !q || norm(c.name).includes(q) || norm(c.goal).includes(q);
    });
  }, [clients, groupName, activeFilter, search]);

  const chooseFilter = (value) => { setFilter(value); writePref(LS_FILTER, value); };
  const toggleDensity = () => {
    const next = compact ? 'comfortable' : 'compact';
    setDensity(next);
    writePref(LS_DENSITY, next);
  };

  const handleGroupsChange = (nextGroups, { deletedId } = {}) => {
    setGroups(nextGroups);
    if (deletedId) {
      setClients((prev) => prev.map((c) => (c.group_id === deletedId ? { ...c, group_id: null } : c)));
      if (filter === deletedId) chooseFilter('all');
    }
  };

  // Modo "Organizar": mudar o grupo de um aluno sem sair da lista
  const moveClient = async (clientId, groupId) => {
    const previous = clients;
    setMoveError('');
    setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, group_id: groupId || null } : c)));
    try {
      await setClientGroup(clientId, groupId);
    } catch (e) {
      setClients(previous);
      setMoveError('Não foi possível mudar o grupo: ' + e.message);
    }
  };

  const filterActive = activeFilter !== 'all' || search.trim() !== '';

  return (
    <div className="space-y-6">
      <section>
        <p className="text-on-surface-variant font-label text-sm font-black uppercase tracking-widest mb-1 opacity-70">Visão Geral</p>
        <h2 className="text-primary font-headline font-black text-4xl tracking-tighter">Os Meus Alunos</h2>
      </section>

      <UpcomingAssessments ptId={user?.id} />

      {loading ? (
        <div className="flex justify-center py-10">
          <span className="material-symbols-outlined animate-spin text-primary text-4xl">sync</span>
        </div>
      ) : clients.length === 0 ? (
        <div onClick={() => navigate('/client/add')} className="p-8 bg-surface-container border border-outline-variant/10 rounded-[2rem] text-center shadow-sm cursor-pointer active:scale-95 transition-transform">
          <div className="w-16 h-16 bg-secondary-container rounded-full mx-auto flex items-center justify-center mb-4 text-on-secondary-container">
             <span className="material-symbols-outlined text-3xl">person_add</span>
          </div>
          <h3 className="text-xl font-bold text-primary">Ainda não há clientes</h3>
          <p className="text-on-surface-variant font-medium mt-2 text-sm">Clica aqui para adicionar o teu primeiro aluno.</p>
        </div>
      ) : (
        <div className="space-y-4 pb-8">
          {/* Barra de ferramentas */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-xl">search</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar aluno..."
                className="w-full bg-surface-container border border-outline-variant/20 rounded-2xl pl-11 pr-3 py-3 font-bold text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <IconButton
              active={compact}
              onClick={toggleDensity}
              icon={compact ? 'view_agenda' : 'format_list_bulleted'}
              label={compact ? 'Vista confortável' : 'Vista compacta (ver mais alunos)'}
            />
            {groups.length > 0 && (
              <IconButton
                active={organizing}
                onClick={() => { setOrganizing((v) => !v); setMoveError(''); }}
                icon="drive_file_move"
                label="Organizar alunos por grupo"
              />
            )}
            <IconButton active={false} onClick={() => setShowGroups(true)} icon="folder_managed" label="Gerir grupos" />
          </div>

          {/* Grupos */}
          {groups.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              <Chip active={activeFilter === 'all'} onClick={() => chooseFilter('all')}>Todos ({clients.length})</Chip>
              {groups.map((g) => (
                <Chip key={g.id} active={activeFilter === g.id} onClick={() => chooseFilter(g.id)}>
                  {g.name} ({counts[g.id] || 0})
                </Chip>
              ))}
              {counts.none > 0 && (
                <Chip active={activeFilter === 'none'} onClick={() => chooseFilter('none')}>Sem grupo ({counts.none})</Chip>
              )}
            </div>
          )}

          {organizing && (
            <div className="bg-primary/5 border border-primary/10 rounded-2xl px-4 py-3 flex items-start gap-2">
              <span className="material-symbols-outlined text-primary text-lg mt-0.5">info</span>
              <p className="text-on-surface-variant text-xs leading-relaxed">
                Modo organizar: escolhe o grupo de cada aluno. As alterações guardam-se logo. Volta a tocar em organizar para sair.
              </p>
            </div>
          )}
          {moveError && (
            <div className="bg-error/10 text-error text-xs font-bold px-4 py-3 rounded-2xl border border-error/20">{moveError}</div>
          )}

          <p className="text-on-surface-variant text-xs font-bold pl-1">
            {filterActive ? `${visible.length} de ${clients.length} alunos` : `${clients.length} aluno${clients.length !== 1 ? 's' : ''}`}
          </p>

          {visible.length === 0 ? (
            <div className="bg-surface-container-low p-6 rounded-[2rem] text-center border border-dashed border-outline-variant/30">
              <span className="material-symbols-outlined text-4xl text-outline mb-2 block">person_search</span>
              <p className="text-primary font-bold">Nenhum aluno encontrado</p>
              <button
                onClick={() => { setSearch(''); chooseFilter('all'); }}
                className="mt-2 text-primary text-xs font-black uppercase tracking-widest underline underline-offset-2"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className={compact ? 'space-y-2' : 'space-y-4'}>
              {visible.map((client) => {
                const gName = client.group_id ? groupName[client.group_id] : null;
                return (
                  <div
                    key={client.id}
                    onClick={() => { if (!organizing) navigate(`/client/${client.id}`); }}
                    className={`bg-surface-container-low flex items-center justify-between gap-3 transition-all shadow-[0_2px_12px_rgba(0,19,89,0.03)] border border-outline-variant/10 ${
                      compact ? 'p-3 rounded-2xl' : 'p-5 rounded-[1.5rem]'
                    } ${organizing ? '' : 'cursor-pointer active:scale-[0.98]'}`}
                  >
                    <div className={`flex items-center min-w-0 ${compact ? 'gap-3' : 'gap-4'}`}>
                      <ClientAvatar clientId={client.id} name={client.name} size={compact ? 'sm' : 'lg'} />
                      <div className="min-w-0">
                        <h4 className={`font-headline font-bold text-primary leading-tight truncate ${compact ? 'text-base' : 'text-xl'}`}>
                          {client.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {client.goal && !compact && (
                            <span className="inline-block bg-[#b7eaff] text-[#005266] text-[10px] font-black px-2 py-[2px] rounded-full uppercase tracking-wider">
                              {client.goal}
                            </span>
                          )}
                          {gName && !organizing && (
                            <span className="inline-flex items-center gap-1 bg-surface-container text-on-surface-variant text-[10px] font-black px-2 py-[2px] rounded-full">
                              <span className="material-symbols-outlined text-[12px]">folder</span>
                              {gName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {organizing ? (
                      <select
                        value={client.group_id && groupName[client.group_id] ? client.group_id : ''}
                        onChange={(e) => moveClient(client.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Grupo de ${client.name}`}
                        className="max-w-[9.5rem] bg-surface-container border border-outline-variant/30 rounded-xl px-3 py-2 text-xs font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Sem grupo</option>
                        {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                      </select>
                    ) : (
                      <span className="material-symbols-outlined text-outline flex-shrink-0">chevron_right</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showGroups && (
        <GroupManager
          ptId={user.id}
          groups={groups}
          counts={counts}
          onClose={() => setShowGroups(false)}
          onChange={handleGroupsChange}
        />
      )}

      {/* Persistent FAB */}
      <button
        onClick={() => navigate('/client/add')}
        aria-label="Adicionar aluno"
        className="fixed bottom-28 right-6 w-16 h-16 bg-primary text-on-primary rounded-[1.3rem] shadow-[0_8px_32px_rgba(0,19,89,0.3)] flex items-center justify-center active:scale-90 transition-transform md:right-[calc(50%-13rem+1.5rem)] z-50">
        <span className="material-symbols-outlined font-black text-3xl">add</span>
      </button>
    </div>
  );
}
