-- ============================================
-- FIX: Ativar RLS nas tabelas sem restrições
-- ============================================

-- Ativar Row Level Security
ALTER TABLE auth_security_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_suspicious_activity ENABLE ROW LEVEL SECURITY;

-- ============================================
-- POLICIES: auth_security_summary
-- ============================================

-- Apenas admins podem ver o resumo de segurança
CREATE POLICY "Only admins can view security summary"
  ON auth_security_summary FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem inserir dados
CREATE POLICY "Only admins can insert security summary"
  ON auth_security_summary FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem atualizar
CREATE POLICY "Only admins can update security summary"
  ON auth_security_summary FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem apagar
CREATE POLICY "Only admins can delete security summary"
  ON auth_security_summary FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- ============================================
-- POLICIES: auth_suspicious_activity
-- ============================================

-- Apenas admins podem ver atividades suspeitas
CREATE POLICY "Only admins can view suspicious activity"
  ON auth_suspicious_activity FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem inserir registos
CREATE POLICY "Only admins can insert suspicious activity"
  ON auth_suspicious_activity FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem atualizar
CREATE POLICY "Only admins can update suspicious activity"
  ON auth_suspicious_activity FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Apenas admins podem apagar
CREATE POLICY "Only admins can delete suspicious activity"
  ON auth_suspicious_activity FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- ============================================
-- VERIFICAÇÃO
-- ============================================

-- Ver se RLS está ativado
SELECT 
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE tablename IN ('auth_security_summary', 'auth_suspicious_activity');

-- Ver políticas criadas
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd
FROM pg_policies
WHERE tablename IN ('auth_security_summary', 'auth_suspicious_activity')
ORDER BY tablename, policyname;

-- ============================================
-- COMENTÁRIOS
-- ============================================

COMMENT ON TABLE auth_security_summary IS 'Resumo de segurança - apenas acessível por admins';
COMMENT ON TABLE auth_suspicious_activity IS 'Log de atividades suspeitas - apenas acessível por admins';
