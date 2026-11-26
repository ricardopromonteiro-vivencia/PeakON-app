-- ============================================================
-- PROTEGER ROLE, ESTADO E LIGAÇÃO AO ALUNO - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- A política users_update deixa cada utilizador alterar a sua própria linha.
-- Sem este trigger, alguém podia mudar o seu próprio "role" para admin, reativar
-- uma conta suspensa ou trocar o "linked_client_id" para ver os dados de outro aluno.
--
-- Só um admin pode alterar estes três campos. Pedidos sem utilizador (SQL Editor,
-- service role/Edge Functions) continuam permitidos.
-- ============================================================

CREATE OR REPLACE FUNCTION public.protect_user_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.linked_client_id IS DISTINCT FROM OLD.linked_client_id THEN
    RAISE EXCEPTION 'Não tens permissão para alterar a função, o estado ou o aluno associado desta conta.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_privileged_columns ON public.users;
CREATE TRIGGER trg_protect_user_privileged_columns
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.protect_user_privileged_columns();
