-- ============================================================
-- ELIMINAR CONTA - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- Esta função apaga TODOS os dados de uma conta numa única transação: se alguma
-- coisa falhar, nada é apagado. Quem a chama é a Edge Function "delete-account"
-- (com a chave de serviço), que depois apaga as fotos e a conta de autenticação.
--
-- Regras:
--   admin  -> não pode eliminar a conta.
--   PT     -> se tiver alunos com conta na app, não pode (têm de deixar de depender dele).
--             Sem alunos com conta: apaga as fichas dos alunos sem conta, planos, agenda e packs.
--   aluno  -> apaga a conta, a ficha e todos os registos (peso, medidas, fotos, treinos, pack).
--             O PT recebe um aviso.
-- ============================================================

CREATE OR REPLACE FUNCTION public.delete_user_account_data(p_user_id uuid)
RETURNS uuid[]          -- ids das fichas apagadas (para a Edge Function limpar as fotos)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role       text;
  v_client_ids uuid[] := '{}';
  v_client     uuid;
  v_pt         uuid;
  v_name       text;
BEGIN
  SELECT role, linked_client_id INTO v_role, v_client FROM public.users WHERE id = p_user_id;

  -- Já não há perfil (por exemplo, uma tentativa anterior que falhou a meio): nada a apagar.
  IF NOT FOUND THEN
    RETURN v_client_ids;
  END IF;

  IF v_role = 'admin' THEN
    RAISE EXCEPTION 'ADMIN_NOT_ALLOWED';
  END IF;

  IF v_role = 'pt' THEN
    IF EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.user_id = p_user_id
        AND (c.is_registered IS TRUE
             OR EXISTS (SELECT 1 FROM public.users u WHERE u.linked_client_id = c.id))
    ) THEN
      RAISE EXCEPTION 'PT_HAS_REGISTERED_CLIENTS';
    END IF;

    SELECT coalesce(array_agg(id), '{}') INTO v_client_ids FROM public.clients WHERE user_id = p_user_id;

    DELETE FROM public.clients  WHERE user_id = p_user_id;   -- apaga em cascata registos, packs, planos atribuídos
    DELETE FROM public.workouts WHERE user_id = p_user_id;
    DELETE FROM public.bookings WHERE pt_id   = p_user_id;
    DELETE FROM public.workout_plans WHERE pt_id = p_user_id;
    UPDATE public.exercises SET created_by = NULL WHERE created_by = p_user_id;

  ELSE
    -- Aluno
    IF v_client IS NOT NULL THEN
      v_client_ids := ARRAY[v_client];

      -- Avisar o PT antes de a ficha desaparecer
      BEGIN
        SELECT user_id, name INTO v_pt, v_name FROM public.clients WHERE id = v_client;
        IF v_pt IS NOT NULL THEN
          INSERT INTO public.notifications (user_id, type, title, message, data)
          VALUES (
            v_pt, 'client_account_deleted', 'Aluno eliminou a conta',
            coalesce(v_name, 'Um aluno') || ' eliminou a conta. A ficha e todos os registos foram apagados.',
            jsonb_build_object('url', '/')
          );
        END IF;
      EXCEPTION WHEN others THEN
        RAISE WARNING 'aviso de conta eliminada falhou: %', SQLERRM;
      END;
    END IF;

    DELETE FROM public.workouts WHERE user_id = p_user_id;
  END IF;

  DELETE FROM public.users WHERE id = p_user_id;

  -- A ficha do aluno só se apaga depois de o perfil sair (há um trigger que protege fichas com conta)
  IF v_role <> 'pt' AND v_client IS NOT NULL THEN
    DELETE FROM public.clients WHERE id = v_client;
  END IF;

  RETURN v_client_ids;
END;
$$;

-- Só a chave de serviço (Edge Function) pode chamar isto. Sem esta restrição,
-- qualquer utilizador podia apagar a conta de outra pessoa.
REVOKE ALL ON FUNCTION public.delete_user_account_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account_data(uuid) TO service_role;
