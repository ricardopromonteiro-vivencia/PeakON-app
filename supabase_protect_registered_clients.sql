-- ============================================================
-- PROTEGER FICHAS DE ALUNOS COM CONTA - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- Problema: quando o PT apagava a ficha de um aluno que já tinha criado conta, o
-- users.linked_client_id do aluno ficava vazio (on delete set null) e ele ficava a ver
-- "A tua conta de aluno ainda não foi associada", sem treinos nem agenda.
--
-- Regra nova: quem usa a app (PT, aluno, admin) não pode apagar uma ficha que tenha conta
-- ligada. Quem corre SQL no painel (sem utilizador da app) continua a poder, para limpar
-- dados de teste.
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_delete_registered_client()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER            -- o PT não consegue ler as linhas de users dos alunos (RLS)
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.users WHERE linked_client_id = OLD.id) THEN
    RAISE EXCEPTION 'Este aluno já tem conta na app. Apagar a ficha deixava-o sem acesso.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_delete_registered_client ON public.clients;
CREATE TRIGGER trg_prevent_delete_registered_client
  BEFORE DELETE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.prevent_delete_registered_client();
