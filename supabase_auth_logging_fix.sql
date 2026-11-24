-- ============================================================
-- AUTH LOGGING: corrige o 403 no registo de tentativas de login
-- Executa no Supabase SQL Editor. Pode ser executado mais de uma vez.
-- ============================================================
--
-- Problema: Login.jsx inseria diretamente em public.auth_attempts, mas a tabela
-- só tem a policy de SELECT para admin. O INSERT era recusado (403) e nunca
-- ficou nada registado.
--
-- Solução: a função public.log_auth_attempt() passa a ser o único caminho de
-- escrita. Valida e limita os campos e lê o IP do próprio pedido, em vez de
-- confiar no valor enviado pelo browser.
--
-- ORDEM IMPORTANTE: o passo 1 tem de vir antes do passo 2. Assim que o registo
-- passa a funcionar, as vistas auth_security_summary e auth_suspicious_activity
-- ficam com emails e IPs, e não podem estar acessíveis pela API pública.

-- ------------------------------------------------------------
-- 1) Fechar as vistas
-- ------------------------------------------------------------
-- As vistas correm com os privilégios do dono e ignoravam o RLS de auth_attempts.
-- security_invoker faz com que apliquem o RLS de quem consulta (só admin vê linhas).
-- Requer PostgreSQL 15+. Se a tua versão for mais antiga, o REVOKE abaixo já
-- fecha o acesso e este passo só emite um aviso.
DO $$
BEGIN
  ALTER VIEW public.auth_security_summary    SET (security_invoker = true);
  ALTER VIEW public.auth_suspicious_activity SET (security_invoker = true);
EXCEPTION WHEN others THEN
  RAISE NOTICE 'security_invoker não aplicado (%). O REVOKE seguinte mantém as vistas fechadas.', SQLERRM;
END $$;

REVOKE ALL ON public.auth_security_summary    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.auth_suspicious_activity FROM PUBLIC, anon, authenticated;
-- Quem precisar de as consultar usa o SQL Editor / dashboard (role postgres).

-- ------------------------------------------------------------
-- 2) Função de registo
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_auth_attempt(
  p_email   text,
  p_type    text,
  p_success boolean,
  p_error   text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_headers json;
  v_ip      text;
  v_ua      text;
  v_email   text := lower(left(btrim(coalesce(p_email, '')), 254));
BEGIN
  -- Entradas inválidas são ignoradas em silêncio: o registo nunca pode atrapalhar o login.
  IF v_email = '' OR p_type IS NULL OR p_type NOT IN ('login', 'signup', 'password_reset') THEN
    RETURN;
  END IF;

  BEGIN
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  EXCEPTION WHEN others THEN
    v_headers := NULL;
  END;

  v_ip := coalesce(
    nullif(btrim(split_part(coalesce(v_headers->>'cf-connecting-ip', v_headers->>'x-forwarded-for', ''), ',', 1)), ''),
    'unknown'
  );
  v_ua := left(v_headers->>'user-agent', 200);

  -- A função está aberta a utilizadores anónimos (o login acontece antes de haver sessão).
  -- Travão contra abuso: no máximo 30 registos por minuto por IP; acima disso ignora.
  IF (SELECT count(*) FROM public.auth_attempts
      WHERE ip_address = v_ip AND created_at > now() - interval '1 minute') >= 30 THEN
    RETURN;
  END IF;

  INSERT INTO public.auth_attempts (email, ip_address, user_agent, attempt_type, success, error_message)
  VALUES (v_email, v_ip, v_ua, p_type, coalesce(p_success, false), left(p_error, 500));
END;
$$;

REVOKE ALL ON FUNCTION public.log_auth_attempt(text, text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_auth_attempt(text, text, boolean, text) TO anon, authenticated;

COMMENT ON FUNCTION public.log_auth_attempt(text, text, boolean, text) IS
  'Regista uma tentativa de autenticação. Único caminho de escrita em auth_attempts para o browser.';

-- Verificação: deve mostrar as vistas sem privilégios para anon/authenticated
SELECT c.relname AS vista,
       has_table_privilege('anon',          c.oid, 'SELECT') AS anon_le,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated_le,
       c.reloptions
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('auth_security_summary', 'auth_suspicious_activity');
