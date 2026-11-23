-- ============================================
-- EVOLUÇÃO AVANÇADA - Novas Métricas
-- ============================================

-- Adicionar novas colunas à tabela body_metrics
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS neck NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS shoulder NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS abdomen NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS hip NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS thigh NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS calf NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS forearm NUMERIC(5,2);
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS body_fat NUMERIC(5,2); -- % gordura corporal
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS height NUMERIC(5,2); -- altura em cm
ALTER TABLE public.body_metrics ADD COLUMN IF NOT EXISTS notes TEXT;

-- Nova tabela para métricas avançadas (composição corporal)
CREATE TABLE IF NOT EXISTS public.body_composition (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  
  -- Composição Corporal
  water_percentage NUMERIC(5,2),        -- % água corporal
  visceral_fat NUMERIC(5,2),            -- Gordura visceral (nível ou %)
  body_fat_mass NUMERIC(6,2),           -- Massa gorda (kg)
  lean_mass NUMERIC(6,2),               -- Massa magra (kg)
  muscle_mass NUMERIC(6,2),             -- Massa muscular (kg)
  bone_mass NUMERIC(5,2),               -- Massa óssea (kg)
  metabolic_age INTEGER,                -- Idade metabólica (anos)
  
  -- Medições de Pinça (Dobras Cutâneas - mm)
  skinfold_chest NUMERIC(5,2),          -- Pinça peitoral
  skinfold_abdominal NUMERIC(5,2),      -- Pinça abdominal
  skinfold_thigh NUMERIC(5,2),          -- Pinça coxa
  skinfold_triceps NUMERIC(5,2),        -- Pinça tríceps
  skinfold_subscapular NUMERIC(5,2),    -- Pinça subescapular
  skinfold_suprailiac NUMERIC(5,2),     -- Pinça supra-ilíaca
  skinfold_midaxillary NUMERIC(5,2),    -- Pinça axilar média
  
  -- Calorias e Metabolismo
  bmr NUMERIC(6,0),                     -- Taxa Metabólica Basal (kcal/dia)
  tdee NUMERIC(6,0),                    -- Total Daily Energy Expenditure (kcal/dia)
  target_calories NUMERIC(6,0),         -- Meta calórica diária (kcal/dia)
  
  -- Outros
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índice para performance
CREATE INDEX IF NOT EXISTS idx_body_composition_client ON public.body_composition(client_id);
CREATE INDEX IF NOT EXISTS idx_body_composition_created_at ON public.body_composition(created_at DESC);

-- RLS Policies
ALTER TABLE public.body_composition ENABLE ROW LEVEL SECURITY;

-- PT gere composição corporal dos seus alunos
CREATE POLICY "pt_manage_body_composition" ON public.body_composition
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.clients 
      WHERE id = body_composition.client_id 
      AND user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.clients 
      WHERE id = body_composition.client_id 
      AND user_id = auth.uid()
    )
  );

-- Alunos vêem a sua própria composição corporal
CREATE POLICY "client_view_body_composition" ON public.body_composition
  FOR SELECT
  USING (
    client_id IN (
      SELECT linked_client_id FROM public.users WHERE id = auth.uid()
    )
  );

-- Admin vê tudo
CREATE POLICY "admin_view_body_composition" ON public.body_composition
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- ============================================
-- FUNCTION: Obter última composição corporal
-- ============================================
CREATE OR REPLACE FUNCTION get_latest_body_composition(p_client_id UUID)
RETURNS TABLE (
  id UUID,
  water_percentage NUMERIC,
  visceral_fat NUMERIC,
  body_fat_mass NUMERIC,
  lean_mass NUMERIC,
  muscle_mass NUMERIC,
  bone_mass NUMERIC,
  metabolic_age INTEGER,
  bmr NUMERIC,
  tdee NUMERIC,
  target_calories NUMERIC,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    bc.id,
    bc.water_percentage,
    bc.visceral_fat,
    bc.body_fat_mass,
    bc.lean_mass,
    bc.muscle_mass,
    bc.bone_mass,
    bc.metabolic_age,
    bc.bmr,
    bc.tdee,
    bc.target_calories,
    bc.created_at
  FROM public.body_composition bc
  WHERE bc.client_id = p_client_id
  ORDER BY bc.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Comparar com medição anterior
-- ============================================
CREATE OR REPLACE FUNCTION compare_body_composition(p_client_id UUID, p_field TEXT)
RETURNS TABLE (
  current_value NUMERIC,
  previous_value NUMERIC,
  difference NUMERIC,
  improvement BOOLEAN
) AS $$
DECLARE
  v_current NUMERIC;
  v_previous NUMERIC;
  v_diff NUMERIC;
  v_improved BOOLEAN;
BEGIN
  -- Obter valor atual
  EXECUTE format('SELECT %I FROM public.body_composition WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1', p_field)
  INTO v_current
  USING p_client_id;
  
  -- Obter valor anterior
  EXECUTE format('SELECT %I FROM public.body_composition WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1 OFFSET 1', p_field)
  INTO v_previous
  USING p_client_id;
  
  IF v_current IS NULL OR v_previous IS NULL THEN
    RETURN;
  END IF;
  
  v_diff := v_current - v_previous;
  
  -- Determinar se melhorou (depende do campo)
  -- Campos onde MENOS é melhor: body_fat_mass, visceral_fat, metabolic_age
  -- Campos onde MAIS é melhor: lean_mass, muscle_mass, water_percentage
  v_improved := CASE p_field
    WHEN 'body_fat_mass' THEN v_diff < 0
    WHEN 'visceral_fat' THEN v_diff < 0
    WHEN 'metabolic_age' THEN v_diff < 0
    WHEN 'lean_mass' THEN v_diff > 0
    WHEN 'muscle_mass' THEN v_diff > 0
    WHEN 'water_percentage' THEN v_diff > 0
    ELSE NULL
  END;
  
  RETURN QUERY SELECT v_current, v_previous, v_diff, v_improved;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- COMENTÁRIOS
-- ============================================
COMMENT ON TABLE public.body_composition IS 'Métricas avançadas de composição corporal e calorias';
COMMENT ON COLUMN public.body_composition.water_percentage IS '% de água corporal';
COMMENT ON COLUMN public.body_composition.visceral_fat IS 'Gordura visceral (nível ou %)';
COMMENT ON COLUMN public.body_composition.body_fat_mass IS 'Massa gorda em kg';
COMMENT ON COLUMN public.body_composition.lean_mass IS 'Massa magra em kg';
COMMENT ON COLUMN public.body_composition.muscle_mass IS 'Massa muscular em kg';
COMMENT ON COLUMN public.body_composition.metabolic_age IS 'Idade metabólica em anos';
COMMENT ON COLUMN public.body_composition.bmr IS 'Taxa Metabólica Basal (kcal/dia)';
COMMENT ON COLUMN public.body_composition.tdee IS 'Total Daily Energy Expenditure (kcal/dia)';
COMMENT ON COLUMN public.body_composition.target_calories IS 'Meta calórica diária (kcal/dia)';
COMMENT ON FUNCTION get_latest_body_composition(UUID) IS 'Obtém a última medição de composição corporal do cliente';
COMMENT ON FUNCTION compare_body_composition(UUID, TEXT) IS 'Compara valor atual com anterior e determina se melhorou';
