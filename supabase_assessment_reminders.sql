-- ============================================================
-- LEMBRETES DE AVALIAÇÃO FÍSICA - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- O PT programa, para cada aluno, de quanto em quanto tempo é a avaliação física
-- (ex.: de 2 em 2 semanas, mensal) e a data da próxima. A app mostra o estado ao PT
-- e ao aluno, e um aviso diário (notificação + push) é criado no dia da avaliação
-- e fica pendente enquanto esta estiver em atraso.
--
--   PT    : cria, edita, marca como realizada e remove os lembretes dos seus alunos.
--   aluno : só vê o lembrete da sua ficha.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.assessment_reminders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         uuid NOT NULL UNIQUE REFERENCES public.clients(id) ON DELETE CASCADE,
  pt_id             uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  interval_value    integer NOT NULL CHECK (interval_value BETWEEN 1 AND 52),
  interval_unit     text    NOT NULL CHECK (interval_unit IN ('weeks', 'months')),
  next_due_date     date    NOT NULL,           -- data da próxima avaliação
  last_done_at      date,                       -- última vez que foi marcada como realizada
  notes             text,                       -- indicações do PT (o aluno vê-las)
  last_notified_for date,                       -- data de avaliação para a qual já se avisou (evita repetir)
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessment_interval_months_max CHECK (interval_unit <> 'months' OR interval_value <= 12)
);

CREATE INDEX IF NOT EXISTS idx_assessment_reminders_pt_due
  ON public.assessment_reminders (pt_id, next_due_date);

ALTER TABLE public.assessment_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assessment_pt_all" ON public.assessment_reminders;
CREATE POLICY "assessment_pt_all" ON public.assessment_reminders
  FOR ALL
  USING (
    pt_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id = assessment_reminders.client_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    pt_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id = assessment_reminders.client_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "assessment_client_select" ON public.assessment_reminders;
CREATE POLICY "assessment_client_select" ON public.assessment_reminders
  FOR SELECT
  USING (client_id IN (SELECT linked_client_id FROM public.users WHERE id = auth.uid()));

CREATE OR REPLACE FUNCTION public.touch_assessment_reminder()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_assessment_reminder ON public.assessment_reminders;
CREATE TRIGGER trg_touch_assessment_reminder
  BEFORE UPDATE ON public.assessment_reminders
  FOR EACH ROW EXECUTE FUNCTION public.touch_assessment_reminder();

-- ─── Preferências de notificação: novo tipo "assessment_due" ──
-- (mesma função de supabase_notification_prefs.sql, com o tipo novo)
CREATE OR REPLACE FUNCTION public.notification_pref_key(p_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_type
    WHEN 'booking_request'   THEN 'booking_request'
    WHEN 'client_workout'    THEN 'client_workout'
    WHEN 'client_weight'     THEN 'client_weight'
    WHEN 'client_photo'      THEN 'client_photo'
    WHEN 'new_plan'          THEN 'new_plan'
    WHEN 'booking_confirmed' THEN 'booking_decision'
    WHEN 'booking_rejected'  THEN 'booking_decision'
    WHEN 'assessment_due'    THEN 'assessment_due'
    ELSE NULL
  END;
$$;

-- ─── Aviso no dia da avaliação (e enquanto estiver em atraso) ──
-- Cria um aviso para o PT e outro para o aluno, uma única vez por data de avaliação.
-- Corre todos os dias (ver agendamento abaixo). Usa a hora de Lisboa.
CREATE OR REPLACE FUNCTION public.notify_due_assessments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r       record;
  v_today date := (now() AT TIME ZONE 'Europe/Lisbon')::date;
  v_user  uuid;
  v_count integer := 0;
  v_when  text;
BEGIN
  FOR r IN
    SELECT ar.id, ar.client_id, ar.pt_id, ar.next_due_date, c.name AS client_name
    FROM public.assessment_reminders ar
    JOIN public.clients c ON c.id = ar.client_id
    WHERE ar.next_due_date <= v_today
      AND ar.last_notified_for IS DISTINCT FROM ar.next_due_date
  LOOP
    BEGIN
      v_when := CASE WHEN r.next_due_date = v_today THEN 'hoje'
                     ELSE 'em atraso (era dia ' || to_char(r.next_due_date, 'DD/MM') || ')' END;

      -- PT
      INSERT INTO public.notifications (user_id, type, title, message, data)
      VALUES (
        r.pt_id, 'assessment_due', 'Avaliação física',
        coalesce(r.client_name, 'Um aluno') || ' tem a avaliação física ' || v_when || '.',
        jsonb_build_object('client_id', r.client_id, 'url', '/client/' || r.client_id::text)
      );

      -- Aluno (pode haver mais do que uma conta ligada à ficha)
      FOR v_user IN SELECT id FROM public.users WHERE linked_client_id = r.client_id LOOP
        INSERT INTO public.notifications (user_id, type, title, message, data)
        VALUES (
          v_user, 'assessment_due', 'Avaliação física',
          'A tua avaliação física é ' || v_when || '. Combina com o teu PT.',
          jsonb_build_object('url', '/')
        );
      END LOOP;

      UPDATE public.assessment_reminders SET last_notified_for = r.next_due_date WHERE id = r.id;
      v_count := v_count + 1;
    EXCEPTION WHEN others THEN
      -- Um lembrete que falha não pode impedir os restantes.
      RAISE WARNING 'notify_due_assessments falhou para %: %', r.id, SQLERRM;
    END;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Só a base de dados (agendamento) e o SQL Editor chamam isto; nenhum utilizador da app.
REVOKE ALL ON FUNCTION public.notify_due_assessments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_due_assessments() TO service_role;

-- ─── Agendamento diário (pg_cron) ────────────────────────────
-- Todos os dias às 08:00 UTC (08:00 no inverno e 09:00 no verão, em Lisboa).
-- Se a extensão não puder ser ativada por aqui, ativa-a em Database → Extensions → pg_cron
-- e corre outra vez este script. Sem agendamento, os avisos não são criados, mas o estado
-- continua visível na app (Dashboard do PT e Timeline do aluno).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule(
    'peakon-assessment-reminders',
    '0 8 * * *',
    'SELECT public.notify_due_assessments();'
  );
EXCEPTION WHEN others THEN
  RAISE NOTICE 'pg_cron não foi configurado (%). Ativa a extensão pg_cron e corre este script de novo.', SQLERRM;
END $$;
