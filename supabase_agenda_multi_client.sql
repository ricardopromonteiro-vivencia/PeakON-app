-- ============================================================
-- AGENDA: ALUNOS EM SIMULTÂNEO + SESSÕES PRIVADAS
-- Executa no Supabase SQL Editor.
-- ============================================================
--
-- Já existe e é usado pela app (não é alterado aqui):
--   pt_availability.max_clients            -> capacidade do slot (alunos em simultâneo)
--   client_session_config.session_duration_minutes -> duração da sessão por aluno
--
-- Novo: uma opção por aluno. Se true, nenhum outro aluno pode ter sessão
-- ao mesmo tempo que este aluno. Se false, partilha o turno até à capacidade.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS private_sessions boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.clients.private_sessions IS
  'true = sessões privadas: bloqueia outros alunos no mesmo horário';

-- ------------------------------------------------------------
-- Limpeza da versão anterior deste ficheiro
-- ------------------------------------------------------------
-- Estas duas funções eram novas, não são chamadas pela app e usavam a coluna
-- max_capacity em vez de max_clients. Se nunca correste a versão anterior,
-- este passo não faz nada.
DROP FUNCTION IF EXISTS public.check_slot_capacity(uuid, date, time, time, uuid);
DROP FUNCTION IF EXISTS public.get_pt_slots_with_occupancy(uuid, date, date);

-- Se correste a versão anterior, ficaram também duas colunas sem uso.
-- Só tinham o valor por defeito. Descomenta para as remover:
-- ALTER TABLE public.clients         DROP COLUMN IF EXISTS session_duration;
-- ALTER TABLE public.pt_availability DROP COLUMN IF EXISTS max_capacity;

-- Verificação
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'clients'
  AND column_name = 'private_sessions';
