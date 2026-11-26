-- ============================================================
-- ALUNO: VER A TIMELINE E REGISTAR PESO, FOTO E TREINO
-- Executa este script no Supabase SQL Editor.
--
-- O aluno passa a poder:
--   - ler os seus registos (peso, fotos, medidas, treinos)
--   - registar peso, fotos e treinos
-- O aluno NÃO pode registar medidas (body_metrics) nem composição
-- avançada (body_composition): não há política de escrita para ele.
-- ============================================================

-- ─── progress_logs (peso) ────────────────────────────────────
DROP POLICY IF EXISTS "client_select_own_progress_logs" ON public.progress_logs;
CREATE POLICY "client_select_own_progress_logs" ON public.progress_logs
  FOR SELECT
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "client_insert_own_progress_logs" ON public.progress_logs;
CREATE POLICY "client_insert_own_progress_logs" ON public.progress_logs
  FOR INSERT
  WITH CHECK (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

-- ─── photos ──────────────────────────────────────────────────
DROP POLICY IF EXISTS "client_select_own_photos" ON public.photos;
CREATE POLICY "client_select_own_photos" ON public.photos
  FOR SELECT
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "client_insert_own_photos" ON public.photos;
CREATE POLICY "client_insert_own_photos" ON public.photos
  FOR INSERT
  WITH CHECK (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

-- ─── body_metrics (medidas): só leitura para o aluno ─────────
DROP POLICY IF EXISTS "client_select_own_body_metrics" ON public.body_metrics;
CREATE POLICY "client_select_own_body_metrics" ON public.body_metrics
  FOR SELECT
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

-- body_composition: o aluno já tem leitura (supabase_progress_advanced.sql).

-- ─── workouts ────────────────────────────────────────────────
-- Inserção: o registo fica em nome de quem o cria e só para um aluno
-- que seja seu (PT dono do aluno) ou o próprio aluno.
DROP POLICY IF EXISTS "workouts_insert" ON public.workouts;
CREATE POLICY "workouts_insert" ON public.workouts
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      EXISTS (SELECT 1 FROM public.clients c WHERE c.id = workouts.client_id AND c.user_id = auth.uid())
      OR workouts.client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid())
    )
  );

-- Os treinos que o aluno regista têm user_id do aluno. O PT precisa de os ver.
DROP POLICY IF EXISTS "pt_select_clients_workouts" ON public.workouts;
CREATE POLICY "pt_select_clients_workouts" ON public.workouts
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.clients c WHERE c.id = workouts.client_id AND c.user_id = auth.uid()));

-- ─── Storage (bucket Photos) ─────────────────────────────────
-- A política "Authenticated users can upload photos" já permite upload a qualquer
-- utilizador autenticado, incluindo alunos.
