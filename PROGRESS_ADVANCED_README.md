# Sistema Avançado de Evolução - PeakON 🏋️‍♂️

## 📊 Visão Geral

Sistema completo e avançado de tracking de evolução física com métricas profissionais, comparações automáticas e indicadores visuais de progresso.

## ✨ Funcionalidades Implementadas

### 1. **Métricas Básicas** (já existentes, expandidas)
- ✅ Peso corporal
- ✅ Altura
- ✅ % Gordura corporal
- ✅ Medidas corporais completas:
  - Pescoço, Ombros, Peito
  - Cintura, Abdómen, Anca
  - Braço (contraído), Antebraço
  - Coxa, Gémeo (perna)

### 2. **Composição Corporal Avançada** ⭐ NOVO
- ✅ **% Água Corporal** - Níveis de hidratação
- ✅ **Gordura Visceral** - Gordura interna (nível de risco)
- ✅ **Massa Gorda** (kg) - Peso total de gordura
- ✅ **Massa Magra** (kg) - Peso sem gordura
- ✅ **Massa Muscular** (kg) - Peso muscular
- ✅ **Massa Óssea** (kg) - Densidade óssea
- ✅ **Idade Metabólica** (anos) - Idade biológica vs cronológica

### 3. **Medições de Pinça (Adipómetro)** ⭐ NOVO
Dobras cutâneas em mm para cálculo preciso de % gordura:
- ✅ Pinça Peitoral
- ✅ Pinça Abdominal
- ✅ Pinça Coxa
- ✅ Pinça Tríceps
- ✅ Pinça Subescapular
- ✅ Pinça Supra-ilíaca
- ✅ Pinça Axilar Média

### 4. **Calorias e Metabolismo** ⭐ NOVO
- ✅ **TMB** (Taxa Metabólica Basal) - Calorias em repouso
- ✅ **TDEE** (Total Daily Energy Expenditure) - Gasto total diário
- ✅ **Meta Calórica Diária** - Objetivo calórico personalizado

### 5. **Sistema de Comparação Visual** ⭐ NOVO
- ✅ Comparação automática com medição anterior
- ✅ **Indicadores de cor**:
  - 🟢 **Verde**: Melhorou (ex: aumentou massa magra)
  - 🔴 **Vermelho**: Piorou (ex: aumentou gordura)
  - ⚪ **Cinzento**: Neutro (sem contexto de melhoria)
- ✅ Setas de tendência (↑ ↓)
- ✅ Diferença numérica exata

### 6. **Página de Histórico Completo** ⭐ NOVO
- ✅ Timeline organizada por data
- ✅ 3 tabs: Peso, Medidas, Composição
- ✅ Visualização lado-a-lado de métricas
- ✅ Notas de cada medição
- ✅ Scroll infinito (últimas 20 medições)

## 🗄️ Estrutura de Base de Dados

### Nova Tabela: `body_composition`
```sql
CREATE TABLE body_composition (
  id UUID PRIMARY KEY,
  client_id UUID REFERENCES clients(id),
  
  -- Composição Corporal
  water_percentage NUMERIC(5,2),
  visceral_fat NUMERIC(5,2),
  body_fat_mass NUMERIC(6,2),
  lean_mass NUMERIC(6,2),
  muscle_mass NUMERIC(6,2),
  bone_mass NUMERIC(5,2),
  metabolic_age INTEGER,
  
  -- Medições de Pinça (mm)
  skinfold_chest NUMERIC(5,2),
  skinfold_abdominal NUMERIC(5,2),
  skinfold_thigh NUMERIC(5,2),
  skinfold_triceps NUMERIC(5,2),
  skinfold_subscapular NUMERIC(5,2),
  skinfold_suprailiac NUMERIC(5,2),
  skinfold_midaxillary NUMERIC(5,2),
  
  -- Calorias
  bmr NUMERIC(6,0),
  tdee NUMERIC(6,0),
  target_calories NUMERIC(6,0),
  
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Tabela `body_metrics` Expandida
Novas colunas adicionadas:
- `neck`, `shoulder`, `abdomen`, `hip`
- `thigh`, `calf`, `forearm`
- `body_fat`, `height`, `notes`

## 📱 Interface de Utilizador

### Página: **Registar Evolução** (`/client/:id/progress`)

#### Tab 1: Peso
- Input grande e destacado para peso
- Campo de notas opcional
- Link para adicionar medidas

#### Tab 2: Medidas
- Grupos organizados por região corporal
- Todos os campos opcionais
- Contador de campos preenchidos

#### Tab 3: Avançado ⭐ NOVO
- Composição corporal (balança bioimpedância)
- Medições de pinça (adipómetro)
- Calorias e metabolismo
- Info box explicativa
- Contador de métricas preenchidas

### Página: **Histórico de Evolução** (`/client/:id/progress/history`) ⭐ NOVO

#### Tab: Peso
- Cards com peso destacado
- Badge de diferença com cor (verde/vermelho)
- Data e hora da medição
- Notas (se existirem)

#### Tab: Medidas
- Grid 2 colunas
- Métricas com ícones
- Badges compactos de diferença
- Destaque para melhoria/piora

#### Tab: Composição
- Grid 2 colunas
- Métricas avançadas
- Lógica de melhoria contextual:
  - **Melhor se AUMENTAR**: Massa magra, Massa muscular, % Água
  - **Melhor se DIMINUIR**: Massa gorda, Gordura visceral, Idade metabólica
- Badges coloridos automáticos

## 🎨 Sistema de Cores

### Badges de Comparação

```javascript
// Verde (Melhorou)
backgroundColor: '#1a7f6415' (verde transparente)
color: '#1a7f64' (verde sólido)

// Vermelho (Piorou)
backgroundColor: '#c6282815' (vermelho transparente)
color: '#c62828' (vermelho sólido)

// Cinzento (Neutro)
backgroundColor: '#75757515' (cinzento transparente)
color: '#757575' (cinzento sólido)
```

## 🧪 Lógica de Melhoria

### Campos onde MENOS é melhor:
- Massa gorda (`body_fat_mass`)
- Gordura visceral (`visceral_fat`)
- Idade metabólica (`metabolic_age`)
- Todas as pinças (dobras cutâneas)
- Cintura, Abdómen (medidas)

### Campos onde MAIS é melhor:
- Massa magra (`lean_mass`)
- Massa muscular (`muscle_mass`)
- % Água corporal (`water_percentage`)
- Massa óssea (`bone_mass`)
- Peito, Braço, Coxa (medidas musculares)

### Campos neutros (sem contexto):
- TMB, TDEE (dependem de objetivos)
- Altura (não muda)
- Meta calórica (configurável)

## 🚀 Instalação

### 1. Executar SQL no Supabase
```bash
# Abrir Supabase Dashboard → SQL Editor
# Executar o ficheiro:
supabase_progress_advanced.sql
```

### 2. Verificar Tabelas
```sql
-- Verificar se a tabela foi criada
SELECT * FROM body_composition LIMIT 1;

-- Verificar novas colunas em body_metrics
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'body_metrics';

-- Verificar políticas RLS
SELECT * FROM pg_policies 
WHERE tablename = 'body_composition';
```

### 3. Testar Interface
1. Ir ao perfil de um cliente
2. Clicar em "Adicionar" (evolução)
3. Testar 3 tabs: Peso, Medidas, Avançado
4. Preencher alguns campos
5. Guardar
6. Repetir processo (criar 2ª medição)
7. Ir a "Ver Histórico Completo"
8. Verificar badges de comparação coloridos

## 📊 Exemplo de Uso

### Fluxo Típico de um PT:

1. **Primeira Avaliação** (Baseline)
   ```
   - Peso: 85 kg
   - % Gordura: 20%
   - Massa magra: 68 kg
   - Gordura visceral: 10
   - Idade metabólica: 35 anos
   - TMB: 1800 kcal/dia
   ```

2. **Após 4 Semanas**
   ```
   - Peso: 83 kg → 🟢 -2 kg
   - % Gordura: 18% → 🟢 -2%
   - Massa magra: 68.5 kg → 🟢 +0.5 kg (manteve/ganhou músculo!)
   - Gordura visceral: 8 → 🟢 -2
   - Idade metabólica: 32 anos → 🟢 -3 anos
   - TMB: 1820 kcal/dia → ⚪ +20 kcal
   ```

3. **Visualização Automática**
   - App mostra tudo em verde (progresso positivo)
   - Cliente vê claramente as melhorias
   - PT pode celebrar resultados com dados concretos

## 🎯 Casos de Uso

### Para PTs:
- ✅ Tracking profissional de clientes
- ✅ Relatórios visuais de progresso
- ✅ Ajuste de planos baseado em dados
- ✅ Motivação de clientes com evidências

### Para Clientes:
- ✅ Visualização clara do progresso
- ✅ Motivação através de badges verdes
- ✅ Histórico completo sempre acessível
- ✅ Transparência nas evoluções

### Para Avaliações Profissionais:
- ✅ Suporte para balanças de bioimpedância
- ✅ Medições de pinça (adipómetro)
- ✅ Cálculo de calorias personalizado
- ✅ Idade metabólica como métrica

## 🔧 Personalizações Futuras

### Possíveis Expansões:
- [ ] Gráficos de evolução (linha temporal)
- [ ] Exportação de relatórios PDF
- [ ] Comparação entre períodos (mensal, trimestral)
- [ ] Fotos lado-a-lado com medições
- [ ] Alertas de objetivos atingidos
- [ ] Integração com balanças Bluetooth
- [ ] Cálculo automático de % gordura via pinças
- [ ] Recomendações baseadas em IA

## 📝 Notas Importantes

### Precisão das Medições:
- **Bioimpedância**: Medições em jejum, sem exercício recente, bexiga vazia
- **Pinças**: Mesmo avaliador, mesma hora do dia, 3 medições por ponto
- **Peso**: Sempre nas mesmas condições (ex: manhã, em jejum)

### Interpretação de Resultados:
- Pequenas variações diárias são normais (água, comida, etc.)
- Foco em tendências de médio/longo prazo
- Consultar profissionais para interpretação correta

### Privacidade:
- Dados sensíveis protegidos por RLS
- Apenas PT e cliente veem os dados
- Admin tem acesso apenas se role = 'admin'

## 🐛 Resolução de Problemas

### "Tabela body_composition não existe"
```sql
-- Verificar se a tabela foi criada
SELECT tablename FROM pg_tables WHERE tablename = 'body_composition';

-- Se não existir, executar supabase_progress_advanced.sql
```

### "Não vejo badges de comparação"
- Certifica-te que tens pelo menos 2 medições
- Verifica se os campos são os mesmos em ambas as medições
- Refresca a página

### "Cores não aparecem"
- Verifica se o campo tem lógica de `better` definida
- Alguns campos são neutros (não mostram cor)
- Apenas campos com diferença ≠ 0 mostram badges

## 📚 Referências

- Composição Corporal: Baseado em balanças Tanita, InBody, Omron
- Pinças: Protocolo Jackson-Pollock (3, 4 ou 7 pontos)
- Calorias: Fórmulas Harris-Benedict, Mifflin-St Jeor
- Design: Material You 3.0 + Tailwind CSS

---

**Desenvolvido para PeakON** 🏋️‍♂️  
Sistema profissional de tracking de evolução física.
