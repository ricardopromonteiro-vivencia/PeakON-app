// Perguntas do questionário de saúde (a ordem e o texto seguem o formulário original).
// `type`: text (resposta curta), long (resposta longa), number, yesno.
// `when`: pergunta de seguimento, só aparece se a pergunta indicada tiver a resposta "Sim".
export const QUESTIONS = [
  { key: 'full_name',          label: 'Nome',                       type: 'text' },
  { key: 'age',                label: 'Idade',                      type: 'number', min: 1, max: 120, unit: 'anos' },
  { key: 'pathologies',        label: '1. Tem alguma patologia?',   hint: 'Doença grave. Ex: hipertensão, diabetes, asma', type: 'long' },
  { key: 'injuries',           label: '2. Lesões ou dores articulares?', type: 'long' },
  { key: 'surgeries',          label: '3. Já foi submetido/a a cirurgia?', type: 'long' },
  { key: 'takes_medication',   label: '4. Toma medicação?',         type: 'yesno' },
  { key: 'medication_purpose', label: '4.1. Para que efeito?',      type: 'long', when: 'takes_medication' },
  { key: 'smokes',             label: '5. Fuma?',                   type: 'yesno' },
  { key: 'cigarettes_per_day', label: '5.1. Em média, quantos cigarros por dia?', type: 'number', min: 0, max: 200, when: 'smokes' },
  { key: 'healthy_sleep',      label: '6. Considera que tem um sono saudável?', hint: 'Segundo a OMS, é aconselhado dormir entre 7 a 9 horas.', type: 'yesno' },
  { key: 'goals',              label: '7. Quais são os seus objetivos?', type: 'long' },
  { key: 'improve_life',       label: '8. O que quer melhorar na sua vida?', type: 'long' },
  { key: 'motivation',         label: '9. Porquê? (dos pontos 7 e 8)', hint: 'Gostávamos que nos dissesse o "porquê" dos pontos 7 e 8.', type: 'long' },
  { key: 'muscle_groups',      label: '10. Tem grupo(s) muscular(es) que gostasse de ver mais desenvolvido(s)?', type: 'long' },
];

export const ANSWER_KEYS = QUESTIONS.map((q) => q.key);

/** Resposta pronta a mostrar, ou null se estiver por responder. */
export function displayAnswer(question, value) {
  if (value === null || value === undefined || value === '') return null;
  if (question.type === 'yesno') return value ? 'Sim' : 'Não';
  if (question.unit) return `${value} ${question.unit}`;
  return String(value);
}

/** Converte o estado do formulário (texto) para o que se guarda na base de dados. */
export function toRow(form) {
  const row = {};
  QUESTIONS.forEach((q) => {
    const v = form[q.key];
    if (q.type === 'yesno') row[q.key] = v === true || v === false ? v : null;
    else if (q.type === 'number') row[q.key] = v === '' || v == null ? null : Math.max(q.min ?? 0, Math.min(q.max ?? 1e9, parseInt(v, 10) || 0));
    else row[q.key] = typeof v === 'string' && v.trim() ? v.trim() : null;
  });
  // Perguntas de seguimento: sem "Sim", a resposta fica vazia
  if (row.takes_medication !== true) row.medication_purpose = null;
  if (row.smokes !== true) row.cigarettes_per_day = null;
  return row;
}

/** Há alguma resposta além do nome? (o nome vem preenchido do perfil e não conta como dado de saúde) */
export function hasAnyAnswer(row) {
  return ANSWER_KEYS.some((k) => k !== 'full_name' && row[k] !== null && row[k] !== undefined && row[k] !== '');
}
