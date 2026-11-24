-- ============================================================
-- PLANOS PRIVADOS DO PT + CATÁLOGO DE EXERCÍCIOS PROTEGIDO
-- Executa no Supabase SQL Editor. Pode ser executado mais de uma vez.
-- ============================================================
--
-- Garante, depois de executado:
--   1. Os planos de treino (e os exercícios dentro deles) só são acessíveis ao PT que os criou
--      e ao admin. Um aluno só lê os planos que lhe foram atribuídos. Um PT já não consegue
--      atribuir o plano de outro PT a um aluno seu.
--   2. O catálogo de exercícios continua partilhado: todos os PTs o veem e juntam exercícios
--      seus. Só o dono (ou o admin) edita um exercício, e só o admin mexe nos exercícios do
--      sistema. SÓ O ADMIN APAGA exercícios do catálogo: nenhum PT apaga, nem os que ele criou.
--      Alunos deixam de poder escrever no catálogo.
--
-- Como não é possível ver as regras que existem hoje na tua base de dados (parte foi criada
-- à mão no painel), este script APAGA TODAS as regras destas 5 tabelas e volta a criar o
-- conjunto completo e conhecido. Corre tudo numa transação: se algo falhar, nada muda.
--
-- ANTES de correr (opcional, para teres um registo do que existia), corre isto à parte:
--   SELECT json_agg(json_build_object('tabela', tablename, 'regra', policyname, 'comando', cmd,
--          'roles', roles, 'using', qual, 'check', with_check) ORDER BY tablename, cmd, policyname)
--   FROM pg_policies WHERE schemaname = 'public' AND tablename IN
--   ('exercises','workout_plans','workout_plan_exercises','client_plans','plan_assignments');

BEGIN;

-- ------------------------------------------------------------
-- Funções auxiliares
-- ------------------------------------------------------------
-- SECURITY DEFINER para as regras não consultarem outras tabelas com RLS
-- ("infinite recursion detected in policy"), tal como já acontece com is_admin().
CREATE OR REPLACE FUNCTION public.owns_plan(p_plan_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.workout_plans WHERE id = p_plan_id AND pt_id = auth.uid());
$$;

-- O plano foi atribuído ao aluno que está autenticado?
CREATE OR REPLACE FUNCTION public.plan_assigned_to_me(p_plan_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.client_plans cp
    JOIN public.users u ON u.linked_client_id = cp.client_id
    WHERE cp.plan_id = p_plan_id AND u.id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_pt_or_admin()
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role IN ('pt', 'admin'));
$$;

REVOKE ALL ON FUNCTION public.owns_plan(uuid)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plan_assigned_to_me(uuid)  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_pt_or_admin()           FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_plan(uuid)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.plan_assigned_to_me(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_pt_or_admin()          TO authenticated;

-- ------------------------------------------------------------
-- Repor as regras: apagar todas as existentes nestas tabelas
-- ------------------------------------------------------------
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('exercises', 'workout_plans', 'workout_plan_exercises', 'client_plans', 'plan_assignments')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;

ALTER TABLE public.exercises              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_plans           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_assignments       ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- workout_plans: o plano é do PT que o criou
-- ------------------------------------------------------------
-- Ver: o dono, o admin e o aluno a quem o plano foi atribuído.
CREATE POLICY "workout_plans_select" ON public.workout_plans
  FOR SELECT TO authenticated
  USING (pt_id = auth.uid() OR public.is_admin() OR public.plan_assigned_to_me(id));

CREATE POLICY "workout_plans_insert" ON public.workout_plans
  FOR INSERT TO authenticated
  WITH CHECK (pt_id = auth.uid());

CREATE POLICY "workout_plans_update" ON public.workout_plans
  FOR UPDATE TO authenticated
  USING (pt_id = auth.uid() OR public.is_admin())
  WITH CHECK (pt_id = auth.uid() OR public.is_admin());

CREATE POLICY "workout_plans_delete" ON public.workout_plans
  FOR DELETE TO authenticated
  USING (pt_id = auth.uid() OR public.is_admin());

-- ------------------------------------------------------------
-- workout_plan_exercises: acompanha o plano
-- ------------------------------------------------------------
CREATE POLICY "workout_plan_exercises_owner" ON public.workout_plan_exercises
  FOR ALL TO authenticated
  USING (public.is_admin() OR public.owns_plan(plan_id))
  WITH CHECK (public.owns_plan(plan_id));

-- O aluno só lê os exercícios dos planos que lhe foram atribuídos.
CREATE POLICY "workout_plan_exercises_client_read" ON public.workout_plan_exercises
  FOR SELECT TO authenticated
  USING (public.plan_assigned_to_me(plan_id));

-- ------------------------------------------------------------
-- client_plans / plan_assignments: o plano atribuído tem de ser do próprio PT
-- ------------------------------------------------------------
-- Antes só se verificava que o ALUNO era do PT. Quem soubesse o id de um plano de outro PT
-- conseguia atribuí-lo a um aluno seu, e esse aluno passava a poder lê-lo.
CREATE POLICY "pt_manage_client_plans" ON public.client_plans
  FOR ALL TO authenticated
  USING (client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid()))
  WITH CHECK (
    client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid())
    AND public.owns_plan(plan_id)
  );

CREATE POLICY "client_view_own_plans" ON public.client_plans
  FOR SELECT TO authenticated
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

CREATE POLICY "admin_view_client_plans" ON public.client_plans
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "pt_manage_plan_assignments" ON public.plan_assignments
  FOR ALL TO authenticated
  USING (client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid()))
  WITH CHECK (
    client_id IN (SELECT id FROM public.clients WHERE user_id = auth.uid())
    AND public.owns_plan(plan_id)
  );

CREATE POLICY "client_view_plan_assignments" ON public.plan_assignments
  FOR SELECT TO authenticated
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

CREATE POLICY "admin_view_plan_assignments" ON public.plan_assignments
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------
-- exercises: catálogo comum, com dono
-- ------------------------------------------------------------
-- Ler: qualquer utilizador autenticado (os alunos precisam dos nomes nos planos deles).
CREATE POLICY "exercises_select" ON public.exercises
  FOR SELECT TO authenticated
  USING (true);

-- Criar: um PT cria exercícios em seu nome. Só o admin cria exercícios do sistema (created_by vazio).
CREATE POLICY "exercises_insert" ON public.exercises
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (created_by = auth.uid() AND public.is_pt_or_admin())
  );

-- Editar: o dono ou o admin. O dono não pode passar o exercício para outro nem torná-lo "do sistema".
CREATE POLICY "exercises_update" ON public.exercises
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR public.is_admin())
  WITH CHECK (created_by = auth.uid() OR public.is_admin());

-- Apagar: SÓ o admin. Nenhum PT apaga exercícios do catálogo, nem os que ele próprio criou.
-- (Um exercício que já está num plano também não se apaga, nem pelo admin: a chave estrangeira impede.)
CREATE POLICY "exercises_delete" ON public.exercises
  FOR DELETE TO authenticated
  USING (public.is_admin());

COMMIT;

-- Verificação: as regras que ficaram em vigor
SELECT json_agg(
         json_build_object('tabela', tablename, 'regra', policyname, 'comando', cmd, 'roles', roles, 'using', qual, 'check', with_check)
         ORDER BY tablename, cmd, policyname
       ) AS regras_em_vigor
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('exercises', 'workout_plans', 'workout_plan_exercises', 'client_plans', 'plan_assignments');
