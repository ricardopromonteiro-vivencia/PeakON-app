-- ============================================================
-- FOTOS PRIVADAS, AVISOS AO PT, TREINOS COM EXERCÍCIOS, ACEITAÇÃO DOS TERMOS
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- ATENÇÃO À ORDEM: o passo 1 torna o bucket "Photos" privado. As fotos antigas
-- deixam de abrir com o link público, por isso publica a nova versão da app
-- logo a seguir (a nova versão gera links temporários).
-- ============================================================

-- ─── 1) Fotos privadas ───────────────────────────────────────
-- A pasta de cada ficheiro é o id do aluno: <client_id>/<ficheiro>.
-- Só vê/envia quem é o PT desse aluno, o próprio aluno (ou, para ver, o admin).
UPDATE storage.buckets SET public = false WHERE id = 'Photos';

DROP POLICY IF EXISTS "Public photos are visible to everyone"     ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload photos"     ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update photos"     ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete photos"     ON storage.objects;
DROP POLICY IF EXISTS "photos_read_own_or_pt"                     ON storage.objects;
DROP POLICY IF EXISTS "photos_insert_own_or_pt"                   ON storage.objects;
DROP POLICY IF EXISTS "photos_delete_pt"                          ON storage.objects;

CREATE POLICY "photos_read_own_or_pt" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'Photos'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] IN (SELECT c.id::text FROM public.clients c WHERE c.user_id = auth.uid())
      OR (storage.foldername(name))[1] IN (SELECT u.linked_client_id::text FROM public.users u WHERE u.id = auth.uid())
    )
  );

CREATE POLICY "photos_insert_own_or_pt" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'Photos'
    AND (
      (storage.foldername(name))[1] IN (SELECT c.id::text FROM public.clients c WHERE c.user_id = auth.uid())
      OR (storage.foldername(name))[1] IN (SELECT u.linked_client_id::text FROM public.users u WHERE u.id = auth.uid())
    )
  );

CREATE POLICY "photos_delete_pt" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'Photos'
    AND (storage.foldername(name))[1] IN (SELECT c.id::text FROM public.clients c WHERE c.user_id = auth.uid())
  );

-- ─── 2) Treinos registados pelo aluno: o PT vê os exercícios ──
-- (o aluno já escreve/lê os seus, pois é dono do treino)
DROP POLICY IF EXISTS "pt_select_clients_workout_exercises" ON public.workout_exercises;
CREATE POLICY "pt_select_clients_workout_exercises" ON public.workout_exercises
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workouts w
      JOIN public.clients c ON c.id = w.client_id
      WHERE w.id = workout_exercises.workout_id AND c.user_id = auth.uid()
    )
  );

-- ─── 3) Aviso ao PT quando o aluno regista treino, peso ou foto ─
-- Só avisa quando quem regista NÃO é o próprio PT (auth.uid() = dono do aluno).
CREATE OR REPLACE FUNCTION public.notify_pt_client_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pt    uuid;
  v_name  text;
  v_type  text;
  v_title text;
  v_msg   text;
BEGIN
  BEGIN
    SELECT user_id, name INTO v_pt, v_name FROM public.clients WHERE id = NEW.client_id;

    IF v_pt IS NULL OR auth.uid() IS NULL OR auth.uid() = v_pt THEN
      RETURN NEW;
    END IF;

    v_name := coalesce(v_name, 'Um aluno');

    IF TG_TABLE_NAME = 'workouts' THEN
      v_type  := 'client_workout';
      v_title := 'Novo treino registado';
      v_msg   := v_name || ' registou o treino "' || NEW.title || '".';
    ELSIF TG_TABLE_NAME = 'progress_logs' THEN
      v_type  := 'client_weight';
      v_title := 'Novo peso registado';
      v_msg   := v_name || ' registou o peso' ||
                 CASE WHEN NEW.weight IS NOT NULL THEN ': ' || NEW.weight::text || ' kg.' ELSE '.' END;
    ELSE
      v_type  := 'client_photo';
      v_title := 'Nova foto de evolução';
      v_msg   := v_name || ' adicionou uma foto de evolução.';
    END IF;

    INSERT INTO public.notifications (user_id, type, title, message, data)
    VALUES (
      v_pt, v_type, v_title, v_msg,
      jsonb_build_object('client_id', NEW.client_id, 'url', '/client/' || NEW.client_id::text)
    );
  EXCEPTION WHEN others THEN
    -- Um aviso que falha nunca pode impedir o aluno de guardar o registo.
    RAISE WARNING 'notify_pt_client_activity falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_pt_workout ON public.workouts;
CREATE TRIGGER trigger_notify_pt_workout
  AFTER INSERT ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.notify_pt_client_activity();

DROP TRIGGER IF EXISTS trigger_notify_pt_weight ON public.progress_logs;
CREATE TRIGGER trigger_notify_pt_weight
  AFTER INSERT ON public.progress_logs
  FOR EACH ROW EXECUTE FUNCTION public.notify_pt_client_activity();

DROP TRIGGER IF EXISTS trigger_notify_pt_photo ON public.photos;
CREATE TRIGGER trigger_notify_pt_photo
  AFTER INSERT ON public.photos
  FOR EACH ROW EXECUTE FUNCTION public.notify_pt_client_activity();

-- ─── 4) Aceitação dos Termos e Privacidade ───────────────────
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version     text;

-- No registo, a app envia terms_version nos metadados da conta. Este trigger
-- copia-o para a linha do utilizador com a hora do servidor (sem mexer em handle_new_user).
CREATE OR REPLACE FUNCTION public.set_terms_on_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_version text;
BEGIN
  BEGIN
    SELECT raw_user_meta_data->>'terms_version' INTO v_version FROM auth.users WHERE id = NEW.id;
    IF v_version IS NOT NULL AND v_version <> '' THEN
      NEW.terms_version     := v_version;
      NEW.terms_accepted_at := now();
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'set_terms_on_new_user falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_terms ON public.users;
CREATE TRIGGER trg_users_terms
  BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_terms_on_new_user();
