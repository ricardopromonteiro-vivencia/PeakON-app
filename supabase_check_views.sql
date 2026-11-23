-- ============================================
-- INVESTIGAR VIEWS "UNRESTRICTED"
-- ============================================

-- Ver definição das views
SELECT 
  schemaname,
  viewname,
  definition
FROM pg_views
WHERE viewname IN ('auth_security_summary', 'auth_suspicious_activity');

-- Ver se essas views são usadas em algum lado
SELECT 
  schemaname,
  viewname,
  viewowner
FROM pg_views
WHERE viewname IN ('auth_security_summary', 'auth_suspicious_activity');

-- Ver todas as views no schema public
SELECT 
  schemaname,
  viewname
FROM pg_views
WHERE schemaname = 'public'
ORDER BY viewname;
