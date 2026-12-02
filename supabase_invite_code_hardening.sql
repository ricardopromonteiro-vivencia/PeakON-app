-- ============================================================
-- CÓDIGO DE CONVITE: MAIS ROBUSTO - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- 1) O código passa a ser comparado sem distinguir maiúsculas, espaços ou hífens
--    ("pk-urjm", "PK URJM" e "PKURJM" são o mesmo código).
-- 2) Criar conta de aluno com um código inválido ou já usado passa a ser recusado
--    (antes a conta era criada sem ficha).
-- 3) Um aluno que ficou sem ficha consegue associar-se sozinho com claim_invite_code(),
--    com limite de 5 tentativas falhadas por hora.
-- 4) Uma ficha só pode ter uma conta (índice único).
-- 5) CORREÇÃO DE SEGURANÇA: o registo só aceita as funções 'pt' e 'client'. Antes,
--    quem enviasse role = 'admin' no registo criava uma conta de administrador.
--
-- Atualiza também o trigger de proteção de users (supabase_protect_user_roles.sql)
-- para a função claim_invite_code poder associar a ficha.
-- ============================================================

-- ─── 1) Normalização do código ───────────────────────────────
CREATE OR REPLACE FUNCTION public.normalize_invite_code(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- ─── 2) Registo: valida função e códigos ─────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  cli_id      UUID := NULL;
  v_role      TEXT := COALESCE(new.raw_user_meta_data->>'role', 'pt');
  v_pt_code   TEXT := new.raw_user_meta_data->>'pt_access_code';
  v_inv_code  TEXT := new.raw_user_meta_data->>'invite_code';
  code_row    RECORD;
BEGIN
  -- Só se pode criar conta de PT ou de aluno. 'admin' nunca vem de um registo.
  IF v_role NOT IN ('pt', 'client') THEN
    RAISE EXCEPTION 'Tipo de conta inválido.';
  END IF;

  -- PT: código de acesso válido
  IF v_role = 'pt' THEN
    IF v_pt_code IS NULL OR v_pt_code = '' THEN
      RAISE EXCEPTION 'Código de acesso de PT obrigatório.';
    END IF;
    SELECT * INTO code_row
    FROM public.pt_access_codes
    WHERE code = v_pt_code
      AND used_at IS NULL
      AND (expires_at IS NULL OR expires_at > now())
    LIMIT 1
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Código de acesso inválido ou já utilizado.';
    END IF;
  END IF;

  -- Aluno: código de convite válido e ainda sem conta
  IF v_role = 'client' THEN
    IF public.normalize_invite_code(v_inv_code) = '' THEN
      RAISE EXCEPTION 'Código de convite obrigatório.';
    END IF;
    SELECT c.id INTO cli_id
    FROM public.clients c
    WHERE public.normalize_invite_code(c.invite_code) = public.normalize_invite_code(v_inv_code)
      AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.linked_client_id = c.id)
    ORDER BY c.created_at
    LIMIT 1
    FOR UPDATE OF c;
    IF cli_id IS NULL THEN
      RAISE EXCEPTION 'Código de convite inválido ou já utilizado.';
    END IF;
    UPDATE public.clients SET is_registered = true WHERE id = cli_id;
  END IF;

  INSERT INTO public.users (id, email, role, linked_client_id)
  VALUES (new.id, new.email, v_role, cli_id);

  IF v_role = 'pt' THEN
    UPDATE public.pt_access_codes
    SET used_by = new.id, used_at = now()
    WHERE id = code_row.id;
  END IF;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ─── 3) Associar-se sozinho a uma ficha ──────────────────────
CREATE TABLE IF NOT EXISTS public.invite_claim_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invite_claim_attempts_user
  ON public.invite_claim_attempts (user_id, created_at DESC);
-- Sem políticas: ninguém lê nem escreve diretamente; só a função abaixo.
ALTER TABLE public.invite_claim_attempts ENABLE ROW LEVEL SECURITY;

-- Devolve: 'ok' | 'invalid' | 'rate_limited' | 'already_linked' | 'not_client' | 'not_authenticated'
-- (devolve um texto em vez de falhar, para as tentativas falhadas ficarem registadas)
CREATE OR REPLACE FUNCTION public.claim_invite_code(p_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_role   text;
  v_linked uuid;
  v_norm   text := public.normalize_invite_code(p_code);
  v_fails  integer;
  v_client uuid;
BEGIN
  IF v_uid IS NULL THEN RETURN 'not_authenticated'; END IF;

  SELECT role, linked_client_id INTO v_role, v_linked FROM public.users WHERE id = v_uid;
  IF NOT FOUND OR v_role <> 'client' THEN RETURN 'not_client'; END IF;
  IF v_linked IS NOT NULL THEN RETURN 'already_linked'; END IF;

  DELETE FROM public.invite_claim_attempts WHERE created_at < now() - interval '1 day';
  SELECT count(*) INTO v_fails
  FROM public.invite_claim_attempts
  WHERE user_id = v_uid AND created_at > now() - interval '1 hour';
  IF v_fails >= 5 THEN RETURN 'rate_limited'; END IF;

  IF v_norm = '' THEN RETURN 'invalid'; END IF;

  SELECT c.id INTO v_client
  FROM public.clients c
  WHERE public.normalize_invite_code(c.invite_code) = v_norm
    AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.linked_client_id = c.id)
  ORDER BY c.created_at
  LIMIT 1
  FOR UPDATE OF c;

  IF v_client IS NULL THEN
    INSERT INTO public.invite_claim_attempts (user_id) VALUES (v_uid);
    RETURN 'invalid';
  END IF;

  -- Autoriza esta alteração no trigger de proteção (só vale dentro desta transação)
  PERFORM set_config('peakon.allow_link', 'on', true);
  UPDATE public.users SET linked_client_id = v_client WHERE id = v_uid;
  PERFORM set_config('peakon.allow_link', 'off', true);

  UPDATE public.clients SET is_registered = true WHERE id = v_client;
  RETURN 'ok';
EXCEPTION WHEN unique_violation THEN
  -- Outra conta ficou com a ficha ao mesmo tempo
  RETURN 'invalid';
END;
$$;

REVOKE ALL ON FUNCTION public.claim_invite_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_invite_code(text) TO authenticated;

-- ─── Trigger de proteção de users (versão que aceita claim_invite_code) ──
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

  -- Único caso permitido a um utilizador normal: claim_invite_code a ligar uma conta
  -- de aluno ainda sem ficha. A função marca a transação; o utilizador não o consegue fazer.
  IF coalesce(current_setting('peakon.allow_link', true), 'off') = 'on'
     AND OLD.linked_client_id IS NULL
     AND NEW.role   IS NOT DISTINCT FROM OLD.role
     AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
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

-- ─── 4) Uma ficha, uma conta ─────────────────────────────────
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.users
    WHERE linked_client_id IS NOT NULL
    GROUP BY linked_client_id HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'Existem fichas com mais do que uma conta; o índice único NÃO foi criado. Vê-as com: SELECT linked_client_id, array_agg(email) FROM public.users WHERE linked_client_id IS NOT NULL GROUP BY 1 HAVING count(*) > 1;';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS ux_users_linked_client
      ON public.users (linked_client_id) WHERE linked_client_id IS NOT NULL;
  END IF;
END $$;
