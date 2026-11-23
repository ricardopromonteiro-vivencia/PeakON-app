# Suporte para Exercícios com Tempo ⏱️ - PeakON

## 📋 Visão Geral

Sistema que permite aos PTs configurar exercícios com **repetições** ou **tempo**, ideal para treinos HIIT, Tabata, AMRAP e circuitos funcionais.

## ✨ Funcionalidade

### **Antes** (Apenas Repetições)
```
Agachamento: 3 séries x 12 reps
```

### **Depois** (Repetições OU Tempo) ⭐ NOVO
```
Agachamento: 3 séries x 12 reps          (modo clássico)
Burpees: 4 séries x 30s (máximo possível) (modo tempo)
Prancha: 3 séries x 1min                  (modo isométrico)
```

## 🎯 Casos de Uso

### 1. **HIIT / Tabata**
```
Exercício: Burpees
Séries: 8
Tipo: Tempo
Duração: 30s
Instrução: "Fazer o máximo de repetições possível em 30 segundos"
Descanso: 15s entre séries
```

### 2. **AMRAP (As Many Reps As Possible)**
```
Exercício: Flexões
Séries: 3
Tipo: Tempo
Duração: 45s
Instrução: "Máximo de repetições em 45 segundos"
```

### 3. **Exercícios Isométricos**
```
Exercício: Prancha
Séries: 3
Tipo: Tempo
Duração: 1min
Instrução: "Manter a posição durante 1 minuto"
```

### 4. **Circuitos Funcionais**
```
Exercício: Mountain Climbers
Séries: 4
Tipo: Tempo
Duração: 20s
Instrução: "Máxima velocidade durante 20 segundos"
```

### 5. **Treino Clássico (Repetições)**
```
Exercício: Supino Reto
Séries: 4
Tipo: Repetições
Reps: 8-10
Carga: 60kg
```

## 🗄️ Estrutura de Base de Dados

### Novas Colunas

#### Tabela: `workout_plan_exercises`
```sql
execution_type TEXT DEFAULT 'reps' CHECK (execution_type IN ('reps', 'time'))
duration TEXT  -- Ex: "30s", "1min", "45s"
```

#### Tabela: `workout_exercises`
```sql
execution_type TEXT DEFAULT 'reps' CHECK (execution_type IN ('reps', 'time'))
duration_completed TEXT  -- Tempo completado pelo aluno
```

### Exemplos de Dados

#### Exercício com Repetições:
```json
{
  "execution_type": "reps",
  "sets": 4,
  "reps": "10-12",
  "duration": null
}
```

#### Exercício com Tempo:
```json
{
  "execution_type": "time",
  "sets": 4,
  "reps": "máximo possível",
  "duration": "30s"
}
```

## 📱 Interface de Utilizador

### Criar Plano de Treino (`WorkoutManager.jsx`)

#### Toggle Reps/Tempo
```
┌─────────────────────────────────┐
│ Séries: [3]                     │
│                                 │
│ ┌──────────┬──────────┐        │
│ │  🔁 Reps │ ⏱️ Tempo │        │
│ └──────────┴──────────┘        │
└─────────────────────────────────┘
```

#### Modo: Repetições
```
┌─────────────────────────────────┐
│ Repetições Alvo                 │
│ ┌─────────────────────────────┐ │
│ │ 10-12                       │ │
│ └─────────────────────────────┘ │
└─────────────────────────────────┘
```

#### Modo: Tempo ⭐ NOVO
```
┌─────────────────────────────────┐
│ ⏱️ Duração (máximo possível)   │
│ ┌───────────────────────────┐   │
│ │ 30s                       │   │
│ └───────────────────────────┘   │
│ [20s] [30s] [45s] [1min]        │
│                                 │
│ 💡 O aluno fará o máximo de     │
│    repetições possível dentro   │
│    deste tempo                  │
└─────────────────────────────────┘
```

### Visualização no Plano

#### Card do Exercício - Modo Reps:
```
┌───────────────────────────────────┐
│ 1 · PEITO                         │
│ Supino Reto                       │
│ [4x] [10-12 reps]                 │
└───────────────────────────────────┘
```

#### Card do Exercício - Modo Tempo: ⭐ NOVO
```
┌───────────────────────────────────┐
│ 2 · CARDIO                        │
│ Burpees                           │
│ [4x] [⏱️ 30s] [máximo possível]   │
└───────────────────────────────────┘
```

### Vista do Cliente (`ClientPlan.jsx`)

#### Exercício com Repetições:
```
┌──────────────────────────────────┐
│ 1 · PERNA                        │
│ Agachamento Livre                │
│ [3 séries] [12 reps]             │
│ 🏁 Ref: 50 kg                    │
└──────────────────────────────────┘
```

#### Exercício com Tempo: ⭐ NOVO
```
┌──────────────────────────────────┐
│ 2 · FUNCIONAL                    │
│ Burpees                          │
│ [4 séries] [⏱️ 30s]              │
│ [máximo possível]                │
│                                  │
│ 💡 Fazer o máximo de repetições  │
│    em 30 segundos                │
└──────────────────────────────────┘
```

## 🎨 Design

### Badges Visuais

#### Repetições (Padrão):
```css
bg-primary/10 text-primary
"10-12 reps"
```

#### Tempo (Novo):
```css
bg-[#00677f]/15 text-[#00677f]
"⏱️ 30s"
```

#### Instrução (Tempo):
```css
bg-[#00677f]/10 text-[#00677f]/70 italic
"máximo possível"
```

### Ícones
- **Repetições**: `repeat` (🔁)
- **Tempo**: `timer` (⏱️)

## 🔧 Implementação Técnica

### 1. Schema SQL
```sql
-- Executar no Supabase SQL Editor
-- Ver: supabase_exercise_time_support.sql
```

### 2. Frontend - Criar Exercício
```javascript
// WorkoutManager.jsx
const [executionType, setExecutionType] = useState('reps'); // 'reps' | 'time'
const [exReps, setExReps] = useState('10-12');
const [exDuration, setExDuration] = useState('30s');

// Ao guardar:
{
  execution_type: executionType,
  reps: executionType === 'reps' ? exReps : 'máximo possível',
  duration: executionType === 'time' ? exDuration : null,
}
```

### 3. Frontend - Visualizar
```javascript
// ClientPlan.jsx
{pex.execution_type === 'time' ? (
  <>
    <span>⏱️ {pex.duration}</span>
    <span className="italic">{pex.reps}</span>
  </>
) : (
  <span>{pex.reps} reps</span>
)}
```

## 🚀 Instalação

### 1. Executar SQL
```bash
# Abrir Supabase Dashboard → SQL Editor
# Executar: supabase_exercise_time_support.sql
```

### 2. Verificar Tabelas
```sql
-- Verificar novas colunas
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'workout_plan_exercises'
  AND column_name IN ('execution_type', 'duration');
```

### 3. Testar Interface
1. Criar novo plano de treino
2. Adicionar exercício
3. Ver toggle **Reps / Tempo**
4. Escolher **Tempo**
5. Definir duração (ex: 30s)
6. Guardar
7. Ver preview com ícone ⏱️

## 📊 Exemplos de Planos

### Plano HIIT Completo
```
1. Burpees          4x ⏱️ 30s (máximo possível)
2. Mountain Climbers 4x ⏱️ 30s (máximo possível)
3. Jump Squats      4x ⏱️ 30s (máximo possível)
4. Push-ups         4x ⏱️ 30s (máximo possível)

Descanso: 15s entre exercícios
Circuito: 4 rondas completas
```

### Plano Misto (Força + Cardio)
```
Bloco A - Força:
1. Supino Reto      4x 8-10 reps (60kg)
2. Remada Curvada   4x 10-12 reps (50kg)

Bloco B - Cardio:
3. Burpees          3x ⏱️ 45s (máximo possível)
4. Battle Ropes     3x ⏱️ 30s (máximo possível)
```

### Plano Funcional
```
1. Prancha Frontal  3x ⏱️ 1min
2. Prancha Lateral  3x ⏱️ 45s (cada lado)
3. Russian Twists   3x ⏱️ 30s (máximo possível)
4. Hollow Hold      3x ⏱️ 30s
```

## 🎯 Casos de Uso por Modalidade

### **CrossFit / Funcional**
- AMRAP (As Many Reps As Possible)
- EMOM (Every Minute On the Minute)
- Tabata (20s on / 10s off)

### **HIIT (High Intensity Interval Training)**
- Burpees, Mountain Climbers, Jump Squats
- Sprint em Passadeira / Remo
- Battle Ropes, Box Jumps

### **Treino Isométrico**
- Prancha (frontal, lateral)
- Wall Sit
- Hollow Hold

### **Treino Clássico (Mantém Reps)**
- Musculação tradicional
- Hipertrofia
- Força

## 📝 Notas Importantes

### Defaults Inteligentes:
- **Novo exercício**: Padrão = `reps`
- **Exercícios existentes**: Automaticamente `reps`
- **Modo tempo sem reps**: Auto-preenche "máximo possível"

### Flexibilidade:
- PT pode misturar reps e tempo no mesmo plano
- Aluno vê claramente a diferença visual
- Sistema adapta-se a qualquer metodologia

### Compatibilidade:
- ✅ Exercícios antigos continuam a funcionar
- ✅ Sem quebra de funcionalidades existentes
- ✅ Migração automática (todos ficam como `reps`)

## 🐛 Resolução de Problemas

### "execution_type não existe"
```sql
-- Verificar se a coluna foi criada
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'workout_plan_exercises';

-- Se não existir, executar supabase_exercise_time_support.sql
```

### "Exercícios não mostram tempo"
- Verificar se `execution_type` = 'time'
- Verificar se `duration` está preenchido
- Refresca a página

### "Toggle não aparece"
- Limpar cache do browser
- Verificar console para erros
- Confirmar que WorkoutManager.jsx foi atualizado

## 📚 Referências

- **HIIT**: High-Intensity Interval Training
- **Tabata**: 20s trabalho / 10s descanso (8 rondas)
- **AMRAP**: As Many Reps/Rounds As Possible
- **EMOM**: Every Minute On the Minute

---

**Desenvolvido para PeakON** 🏋️‍♂️  
Flexibilidade total para qualquer metodologia de treino.
