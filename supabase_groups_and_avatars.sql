-- ============================================================
-- GRUPOS DE ALUNOS + FOTO E NOME DA CONTA DO ALUNO - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- 1) client_groups: o PT cria grupos com nome (ex.: "Manhã", "Online", "Competição") e
--    põe cada aluno num grupo. Um aluno está no máximo num grupo.
-- 2) get_client_profiles(): devolve a foto e o nome da CONTA dos alunos do PT, para a
--    app mostrar a foto do aluno nas listas. Só devolve nome e foto (nunca email nem
--    outros dados) e só dos alunos do próprio PT; o admin vê todos.
-- ============================================================

-- ─── 1) Grupos ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.client_groups (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pt_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Não pode haver dois grupos com o mesmo nome (sem distinguir maiúsculas)
CREATE UNIQUE INDEX IF NOT EXISTS ux_client_groups_pt_name
  ON public.client_groups (pt_id, lower(btrim(name)));

ALTER TABLE public.client_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "client_groups_pt_all" ON public.client_groups;
CREATE POLICY "client_groups_pt_all" ON public.client_groups
  FOR ALL
  USING (pt_id = auth.uid())
  WITH CHECK (pt_id = auth.uid());

-- Apagar um grupo não apaga alunos: ficam "sem grupo"
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES public.client_groups(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_clients_group ON public.clients (group_id);

-- O grupo de um aluno tem de ser do PT dono do aluno
CREATE OR REPLACE FUNCTION public.check_client_group_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.group_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.client_groups g WHERE g.id = NEW.group_id AND g.pt_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Grupo inválido para este aluno.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_client_group_owner ON public.clients;
CREATE TRIGGER trg_check_client_group_owner
  BEFORE INSERT OR UPDATE OF group_id, user_id ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.check_client_group_owner();

-- ─── 2) Foto e nome da conta dos alunos ──────────────────────
CREATE OR REPLACE FUNCTION public.get_client_profiles(p_client_ids uuid[])
RETURNS TABLE (client_id uuid, user_name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.linked_client_id, u.name, u.avatar_url
  FROM public.users u
  JOIN public.clients c ON c.id = u.linked_client_id
  WHERE u.linked_client_id = ANY (p_client_ids)
    AND (c.user_id = auth.uid() OR public.is_admin() OR u.id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.get_client_profiles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_profiles(uuid[]) TO authenticated;
