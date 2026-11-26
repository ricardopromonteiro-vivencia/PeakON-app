import { supabase } from './supabase';
import { photoToDataUrl } from './photos';
import { getClientPack, getPackTransactions, RENEWAL_LABELS, TRANSACTION_LABELS } from './packs';

// Etiquetas das medidas (iguais às do registo de evolução)
const METRIC_LABELS = {
  height: ['Altura', 'cm'], neck: ['Pescoço', 'cm'], shoulder: ['Ombros', 'cm'], chest: ['Peito', 'cm'],
  waist: ['Cintura', 'cm'], abdomen: ['Abdómen', 'cm'], hip: ['Anca', 'cm'], arm: ['Braço', 'cm'],
  forearm: ['Antebraço', 'cm'], thigh: ['Coxa', 'cm'], calf: ['Gémeo', 'cm'], leg: ['Perna', 'cm'],
  body_fat: ['Gordura corporal', '%'],
};

const COMPOSITION_LABELS = {
  water_percentage: ['% Água corporal', '%'], visceral_fat: ['Gordura visceral', ''],
  body_fat_mass: ['Massa gorda', 'kg'], lean_mass: ['Massa magra', 'kg'],
  muscle_mass: ['Massa muscular', 'kg'], bone_mass: ['Massa óssea', 'kg'],
  metabolic_age: ['Idade metabólica', 'anos'],
  skinfold_chest: ['Pinça peitoral', 'mm'], skinfold_abdominal: ['Pinça abdominal', 'mm'],
  skinfold_thigh: ['Pinça coxa', 'mm'], skinfold_triceps: ['Pinça tríceps', 'mm'],
  skinfold_subscapular: ['Pinça subescapular', 'mm'], skinfold_suprailiac: ['Pinça supra-ilíaca', 'mm'],
  skinfold_midaxillary: ['Pinça axilar média', 'mm'],
  bmr: ['TMB', 'kcal/dia'], tdee: ['TDEE', 'kcal/dia'], target_calories: ['Meta calórica', 'kcal/dia'],
};

const DATES_PER_TABLE = 4;
const BRAND = [0, 103, 127];

const fmtDate = (iso) => new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtDateTime = (iso) => new Date(iso).toLocaleString('pt-PT', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

// O mesmo nome serve para o ficheiro: sem acentos nem caracteres inválidos
function safeFileName(name) {
  return String(name || 'aluno')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'aluno';
}

async function loadData(clientId, includePhotos) {
  const q = (table, order = 'created_at') =>
    supabase.from(table).select('*').eq('client_id', clientId).order(order, { ascending: true });

  const [client, weights, metrics, composition, pack, transactions, plans, achieved, photos] = await Promise.all([
    supabase.from('clients').select('*').eq('id', clientId).maybeSingle(),
    q('progress_logs'),
    q('body_metrics'),
    q('body_composition'),
    getClientPack(clientId).catch(() => null),
    getPackTransactions(clientId, 1000).catch(() => []),
    supabase.from('client_plans').select('*, workout_plans(id, name, description)').eq('client_id', clientId).order('sort_order'),
    supabase.from('client_exercise_weights').select('*').eq('client_id', clientId),
    includePhotos ? q('photos') : Promise.resolve({ data: [] }),
  ]);

  // Exercícios de cada plano atribuído
  const planList = plans.data || [];
  const planIds = [...new Set(planList.map((p) => p.workout_plans?.id).filter(Boolean))];
  let exercises = [];
  if (planIds.length > 0) {
    const { data } = await supabase
      .from('workout_plan_exercises')
      .select('*, exercises(name, category)')
      .in('plan_id', planIds)
      .order('sort_order');
    exercises = data || [];
  }

  const achievedByExercise = {};
  (achieved.data || []).forEach((w) => { achievedByExercise[w.plan_exercise_id] = w; });

  return {
    client: client.data,
    weights: weights.data || [],
    metrics: metrics.data || [],
    composition: composition.data || [],
    photos: photos.data || [],
    pack,
    transactions,
    plans: planList,
    exercises,
    achievedByExercise,
  };
}

// Linhas = medidas com algum valor; colunas = datas (em blocos, para caber na página)
function pivotBlocks(entries, labels) {
  const keys = Object.keys(labels).filter((k) => entries.some((e) => e[k] != null));
  if (keys.length === 0) return [];
  const blocks = [];
  for (let i = 0; i < entries.length; i += DATES_PER_TABLE) {
    const chunk = entries.slice(i, i + DATES_PER_TABLE);
    blocks.push({
      head: ['Medida', ...chunk.map((e) => fmtDate(e.created_at))],
      body: keys.map((k) => {
        const [label, unit] = labels[k];
        return [
          unit ? `${label} (${unit})` : label,
          ...chunk.map((e) => (e[k] != null ? String(e[k]) : '-')),
        ];
      }),
    });
  }
  return blocks;
}

/**
 * Gera e descarrega o PDF com os dados do aluno, evolução, pack e planos.
 * jsPDF só é carregado quando o utilizador pede a exportação.
 */
export async function exportClientPdf(clientId, fallbackName = '', { includePhotos = false } = {}) {
  const [{ jsPDF }, { default: autoTable }, data] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    loadData(clientId, includePhotos),
  ]);

  const name = data.client?.name || fallbackName || 'Aluno';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  let y = 0;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 50) { doc.addPage(); y = margin; }
  };

  const heading = (text) => {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...BRAND);
    doc.text(text, margin, y);
    doc.setDrawColor(...BRAND);
    doc.line(margin, y + 5, pageW - margin, y + 5);
    y += 20;
  };

  const subheading = (text) => {
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(60);
    doc.text(text, margin, y);
    y += 8;
  };

  const note = (text) => {
    ensureSpace(24);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(text, margin, y + 4);
    y += 22;
  };

  const table = (head, body, extra = {}) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: BRAND },
      ...extra,
    });
    y = doc.lastAutoTable.finalY + 16;
  };

  // ── Cabeçalho ──
  doc.setFillColor(...BRAND);
  doc.rect(0, 0, pageW, 70, 'F');
  doc.setTextColor(255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('PeakON', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Relatório do aluno', margin, 50);
  doc.text(`Gerado em ${fmtDateTime(new Date().toISOString())}`, pageW - margin, 50, { align: 'right' });
  y = 100;

  // ── Dados do aluno ──
  heading('Dados do aluno');
  const info = [
    ['Nome', name],
    ['Objetivo', data.client?.goal || '-'],
    ['Registado desde', data.client?.created_at ? fmtDate(data.client.created_at) : '-'],
  ];
  table(['Campo', 'Valor'], info, { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 130 } } });

  // ── Evolução ──
  heading('Histórico de evolução');

  subheading('Peso');
  if (data.weights.length === 0) {
    note('Sem registos de peso.');
  } else {
    const rows = data.weights.map((w, i) => {
      const prev = data.weights[i - 1];
      const diff = prev ? Number(w.weight) - Number(prev.weight) : null;
      return [
        fmtDate(w.created_at),
        `${w.weight} kg`,
        diff == null ? '-' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)} kg`,
        w.notes || '',
      ];
    });
    table(['Data', 'Peso', 'Variação', 'Notas'], rows, { columnStyles: { 3: { cellWidth: 200 } } });
  }

  subheading('Medidas corporais');
  const metricBlocks = pivotBlocks(data.metrics, METRIC_LABELS);
  if (metricBlocks.length === 0) note('Sem medidas registadas.');
  metricBlocks.forEach((b) => table(b.head, b.body, { columnStyles: { 0: { fontStyle: 'bold' } } }));

  subheading('Composição corporal');
  const compBlocks = pivotBlocks(data.composition, COMPOSITION_LABELS);
  if (compBlocks.length === 0) note('Sem composição corporal registada.');
  compBlocks.forEach((b) => table(b.head, b.body, { columnStyles: { 0: { fontStyle: 'bold' } } }));

  // ── Fotos (antes e depois) ──
  if (includePhotos && data.photos.length > 0) {
    const first = data.photos[0];
    const last = data.photos[data.photos.length - 1];
    const picked = data.photos.length > 1
      ? [{ label: 'Antes', photo: first }, { label: 'Depois', photo: last }]
      : [{ label: 'Foto', photo: first }];
    const images = await Promise.all(picked.map((p) => photoToDataUrl(p.photo)));
    const ready = picked.map((p, i) => ({ ...p, img: images[i] })).filter((p) => p.img);

    if (ready.length > 0) {
      subheading('Fotos de evolução');
      const gap = 12;
      const colW = (pageW - margin * 2 - gap) / 2;
      const maxH = 300;
      const sized = ready.map((p) => {
        const ratio = p.img.height / p.img.width;
        const w = Math.min(colW, maxH / ratio);
        return { ...p, w, h: w * ratio };
      });
      const rowH = Math.max(...sized.map((s) => s.h)) + 30;
      ensureSpace(rowH);
      sized.forEach((s, i) => {
        const x = margin + i * (colW + gap);
        doc.addImage(s.img.dataUrl, 'JPEG', x, y, s.w, s.h);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(90);
        doc.text(`${s.label} - ${fmtDate(s.photo.created_at)}`, x, y + s.h + 14);
      });
      y += rowH + 6;
    }
  }

  // ── Pack ──
  heading('Histórico de pack');
  if (data.pack) {
    table(['Pack ativo', 'Valor'], [
      ['Aulas restantes', `${data.pack.sessions_remaining} de ${data.pack.total_sessions}`],
      ['Renovação', RENEWAL_LABELS[data.pack.renewal_type] || data.pack.renewal_type || '-'],
      ['Próxima renovação', data.pack.next_renewal_at ? fmtDate(data.pack.next_renewal_at) : '-'],
    ], { columnStyles: { 0: { fontStyle: 'bold', cellWidth: 130 } } });
  } else {
    note('Sem pack ativo.');
  }
  if (data.transactions.length === 0) {
    note('Sem movimentos de pack.');
  } else {
    table(
      ['Data', 'Movimento', 'Aulas', 'Saldo', 'Notas'],
      data.transactions.map((t) => [
        fmtDateTime(t.created_at),
        TRANSACTION_LABELS[t.type] || t.type,
        `${t.type === 'deduct' ? '-' : '+'}${t.amount}`,
        String(t.balance_after),
        t.notes || '',
      ]),
      { columnStyles: { 4: { cellWidth: 150 } } },
    );
  }

  // ── Planos ──
  heading('Planos de treino');
  if (data.plans.length === 0) {
    note('Sem planos atribuídos.');
  }
  data.plans.forEach((entry) => {
    const plan = entry.workout_plans;
    if (!plan) return;
    subheading(`${entry.label ? `${entry.label} - ` : ''}${plan.name}`);
    if (plan.description) note(plan.description);
    const exs = data.exercises.filter((e) => e.plan_id === plan.id);
    if (exs.length === 0) {
      note('Plano sem exercícios.');
      return;
    }
    table(
      ['#', 'Exercício', 'Séries', 'Execução', 'Ref. (kg)', 'Atingido (kg)'],
      exs.map((e, i) => {
        const done = data.achievedByExercise[e.id];
        return [
          String(i + 1),
          e.exercises?.name || '-',
          String(e.sets ?? '-'),
          e.execution_type === 'time' ? (e.duration || '-') : (e.reps ? `${e.reps} reps` : '-'),
          e.reference_weight != null ? String(e.reference_weight) : '-',
          done ? String(done.achieved_weight) : '-',
        ];
      }),
      { columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 170 } } },
    );
  });

  // ── Rodapé com paginação ──
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(`PeakON - ${name}`, margin, pageH - 22);
    doc.text(`Página ${i} de ${pages}`, pageW - margin, pageH - 22, { align: 'right' });
  }

  doc.save(`PeakON_${safeFileName(name)}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
