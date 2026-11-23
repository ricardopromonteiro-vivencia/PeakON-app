-- ============================================
-- CONTEXTO: Views de auditoria/segurança
-- ============================================

-- Estas views foram criadas em supabase_auth_logging.sql
-- Servem para monitorizar tentativas de login e detectar atividade suspeita
-- NÃO são usadas no frontend, mas são úteis para análise de segurança

-- ============================================
-- OPÇÃO 1: Apagar as views (NÃO RECOMENDADO)
-- ============================================

-- Apagar as views (NÃO RECOMENDADO - são úteis para análise)
-- DROP VIEW IF EXISTS auth_security_summary;
-- DROP VIEW IF EXISTS auth_suspicious_activity;

-- ============================================
-- OPÇÃO 2: Restringir acesso às views
-- ============================================

-- Remover permissões públicas
REVOKE ALL ON auth_security_summary FROM PUBLIC;
REVOKE ALL ON auth_suspicious_activity FROM PUBLIC;

REVOKE ALL ON auth_security_summary FROM anon;
REVOKE ALL ON auth_suspicious_activity FROM anon;

REVOKE ALL ON auth_security_summary FROM authenticated;
REVOKE ALL ON auth_suspicious_activity FROM authenticated;

-- Dar acesso apenas ao service_role (usado internamente pelo Supabase)
GRANT SELECT ON auth_security_summary TO service_role;
GRANT SELECT ON auth_suspicious_activity TO service_role;

-- ============================================
-- CRIAR FUNCTION para admins acederem
-- ============================================

-- Function para admins verem resumo de segurança
CREATE OR REPLACE FUNCTION get_security_summary()
RETURNS SETOF auth_security_summary
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT * FROM auth_security_summary
  WHERE EXISTS (
    SELECT 1 FROM public.users 
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
$$;

-- Function para admins verem atividades suspeitas
CREATE OR REPLACE FUNCTION get_suspicious_activities()
RETURNS SETOF auth_suspicious_activity
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT * FROM auth_suspicious_activity
  WHERE EXISTS (
    SELECT 1 FROM public.users 
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
$$;

-- Dar permissão para executar as functions
GRANT EXECUTE ON FUNCTION get_security_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION get_suspicious_activities() TO authenticated;

-- ============================================
-- VERIFICAÇÃO
-- ============================================

-- Ver permissões das views
SELECT 
  grantee,
  table_schema,
  table_name,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_name IN ('auth_security_summary', 'auth_suspicious_activity')
ORDER BY table_name, grantee;

-- Ver se as functions foram criadas
SELECT 
  routine_schema,
  routine_name,
  routine_type
FROM information_schema.routines
WHERE routine_name IN ('get_security_summary', 'get_suspicious_activities');

-- ============================================
-- COMENTÁRIOS
-- ============================================

COMMENT ON FUNCTION get_security_summary() IS 'Retorna resumo de segurança apenas para admins';
COMMENT ON FUNCTION get_suspicious_activities() IS 'Retorna atividades suspeitas apenas para admins';
