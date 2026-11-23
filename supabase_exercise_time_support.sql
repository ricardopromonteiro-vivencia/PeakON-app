-- ============================================
-- SUPORTE PARA REPETIÇÕES OU TEMPO
-- ============================================

-- Adicionar tipo de execução às tabelas de exercícios

-- 1. Tabela: workout_plan_exercises (planos de treino)
ALTER TABLE public.workout_plan_exercises 
  ADD COLUMN IF NOT EXISTS execution_type TEXT DEFAULT 'reps' CHECK (execution_type IN ('reps', 'time'));

ALTER TABLE public.workout_plan_exercises 
  ADD COLUMN IF NOT EXISTS duration TEXT; -- Para quando execution_type = 'time' (ex: "30s", "1min", "45s")

-- 2. Tabela: workout_exercises (treinos realizados)
ALTER TABLE public.workout_exercises 
  ADD COLUMN IF NOT EXISTS execution_type TEXT DEFAULT 'reps' CHECK (execution_type IN ('reps', 'time'));

ALTER TABLE public.workout_exercises 
  ADD COLUMN IF NOT EXISTS duration_completed TEXT; -- Tempo completado (ex: "30s", "1min")

-- ============================================
-- COMENTÁRIOS
-- ============================================

COMMENT ON COLUMN public.workout_plan_exercises.execution_type IS 'Tipo de execução: reps (repetições) ou time (tempo)';
COMMENT ON COLUMN public.workout_plan_exercises.duration IS 'Duração quando execution_type = time (ex: "30s", "1min", "45s")';
COMMENT ON COLUMN public.workout_exercises.execution_type IS 'Tipo de execução: reps (repetições) ou time (tempo)';
COMMENT ON COLUMN public.workout_exercises.duration_completed IS 'Duração completada quando execution_type = time';

-- ============================================
-- ATUALIZAR DADOS EXISTENTES
-- ============================================

-- Todos os exercícios existentes usam repetições (padrão)
UPDATE public.workout_plan_exercises 
SET execution_type = 'reps' 
WHERE execution_type IS NULL;

UPDATE public.workout_exercises 
SET execution_type = 'reps' 
WHERE execution_type IS NULL;

-- ============================================
-- EXEMPLOS DE USO
-- ============================================

-- Exercício com repetições (padrão):
-- execution_type: 'reps'
-- reps: '10-12'
-- duration: NULL

-- Exercício com tempo:
-- execution_type: 'time'
-- reps: 'máximo possível' ou NULL
-- duration: '30s' ou '1min' ou '45s'

-- Exercício HIIT (máximo em tempo):
-- execution_type: 'time'
-- reps: 'máximo'
-- duration: '30s'
-- notes: 'Fazer o máximo de repetições em 30 segundos'

-- ============================================
-- VERIFICAÇÃO
-- ============================================

-- Ver estrutura atualizada
SELECT 
  column_name, 
  data_type, 
  column_default,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'workout_plan_exercises'
  AND column_name IN ('execution_type', 'reps', 'duration')
ORDER BY ordinal_position;

SELECT 
  column_name, 
  data_type, 
  column_default,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'workout_exercises'
  AND column_name IN ('execution_type', 'reps_completed', 'duration_completed')
ORDER BY ordinal_position;

-- Ver exercícios existentes
SELECT 
  id, 
  execution_type, 
  reps, 
  duration
FROM public.workout_plan_exercises
LIMIT 5;
