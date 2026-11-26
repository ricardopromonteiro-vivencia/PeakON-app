-- ============================================================
-- QUESTIONÁRIO DE SAÚDE DO ALUNO - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- Questionário opcional, preenchido pelo aluno e editável a qualquer momento.
--   aluno : lê, cria, edita e apaga as suas respostas.
--   PT    : só lê as respostas dos seus alunos.
--   admin : sem acesso (dados de saúde: só o aluno e o PT dele).
-- As respostas apagam-se com a ficha do aluno (ON DELETE CASCADE).
-- ============================================================

CREATE TABLE IF NOT EXISTS public.client_questionnaires (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id           uuid NOT NULL UNIQUE REFERENCES public.clients(id) ON DELETE CASCADE,
  full_name           text,
  age                 integer CHECK (age IS NULL OR (age BETWEEN 1 AND 120)),
  pathologies         text,          -- 1. patologia (doença grave)
  injuries            text,          -- 2. lesões ou dores articulares
  surgeries           text,          -- 3. cirurgias
  takes_medication    boolean,       -- 4. toma medicação
  medication_purpose  text,          -- 4.1. para que efeito
  smokes              boolean,       -- 5. fuma
  cigarettes_per_day  integer CHECK (cigarettes_per_day IS NULL OR cigarettes_per_day >= 0),
  healthy_sleep       boolean,       -- 6. sono saudável (7 a 9 horas)
  goals               text,          -- 7. objetivos
  improve_life        text,          -- 8. o que quer melhorar na vida
  motivation          text,          -- 9. o "porquê" dos pontos 7 e 8
  muscle_groups       text,          -- 10. grupos musculares a desenvolver
  consent_at          timestamptz,   -- quando o aluno autorizou o tratamento destes dados de saúde
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_questionnaires ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "client_questionnaire_select" ON public.client_questionnaires;
CREATE POLICY "client_questionnaire_select" ON public.client_questionnaires
  FOR SELECT
  USING (
    client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_questionnaires.client_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "client_questionnaire_insert" ON public.client_questionnaires;
CREATE POLICY "client_questionnaire_insert" ON public.client_questionnaires
  FOR INSERT
  WITH CHECK (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "client_questionnaire_update" ON public.client_questionnaires;
CREATE POLICY "client_questionnaire_update" ON public.client_questionnaires
  FOR UPDATE
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()))
  WITH CHECK (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "client_questionnaire_delete" ON public.client_questionnaires;
CREATE POLICY "client_questionnaire_delete" ON public.client_questionnaires
  FOR DELETE
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

-- Mantém updated_at certo
CREATE OR REPLACE FUNCTION public.touch_client_questionnaire()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_client_questionnaire ON public.client_questionnaires;
CREATE TRIGGER trg_touch_client_questionnaire
  BEFORE UPDATE ON public.client_questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.touch_client_questionnaire();

-- Para o questionário só aparecer sozinho uma vez (depois de preencher ou de saltar)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS questionnaire_prompted_at timestamptz;
