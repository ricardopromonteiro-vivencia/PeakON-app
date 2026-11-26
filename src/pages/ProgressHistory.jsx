import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useTargetClient } from '../lib/useTargetClient';

export default function ProgressHistory() {
  const { clientId: id } = useTargetClient();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [progressData, setProgressData] = useState({
    weights: [],
    metrics: [],
    composition: [],
  });
  const [activeTab, setActiveTab] = useState('weight');

  useEffect(() => {
    loadProgressData();
  }, [id]);

  async function loadProgressData() {
    setLoading(true);
    try {
      // Carregar peso
      const { data: weights } = await supabase
        .from('progress_logs')
        .select('*')
        .eq('client_id', id)
        .order('created_at', { ascending: false })
        .limit(20);

      // Carregar medidas corporais
      const { data: metrics } = await supabase
        .from('body_metrics')
        .select('*')
        .eq('client_id', id)
        .order('created_at', { ascending: false })
        .limit(20);

      // Carregar composição corporal
      const { data: composition } = await supabase
        .from('body_composition')
        .select('*')
        .eq('client_id', id)
        .order('created_at', { ascending: false})
        .limit(20);

      setProgressData({
        weights: weights || [],
        metrics: metrics || [],
        composition: composition || [],
      });
    } catch (error) {
      console.error('Erro ao carregar progresso:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <span className="material-symbols-outlined animate-spin text-4xl text-primary">sync</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-32">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="w-12 h-12 bg-surface-container rounded-full flex items-center justify-center text-primary active:scale-90 transition-transform"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <h2 className="text-3xl font-black text-primary font-headline tracking-tighter">
            Histórico de Evolução
          </h2>
          <p className="text-on-surface-variant text-xs font-bold uppercase tracking-widest mt-0.5">
            Comparação e progresso
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-surface-container rounded-full p-1 overflow-x-auto">
        <TabButton
          active={activeTab === 'weight'}
          onClick={() => setActiveTab('weight')}
          icon="scale"
          label="Peso"
          count={progressData.weights.length}
        />
        <TabButton
          active={activeTab === 'metrics'}
          onClick={() => setActiveTab('metrics')}
          icon="straighten"
          label="Medidas"
          count={progressData.metrics.length}
        />
        <TabButton
          active={activeTab === 'composition'}
          onClick={() => setActiveTab('composition')}
          icon="biotech"
          label="Composição"
          count={progressData.composition.length}
        />
      </div>

      {/* Conteúdo */}
      {activeTab === 'weight' && <WeightHistory data={progressData.weights} />}
      {activeTab === 'metrics' && <MetricsHistory data={progressData.metrics} />}
      {activeTab === 'composition' && <CompositionHistory data={progressData.composition} />}
    </div>
  );
}

function TabButton({ active, onClick, icon, label, count }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-3 px-4 text-xs font-bold uppercase tracking-wider rounded-full transition-colors whitespace-nowrap flex items-center justify-center gap-2 ${
        active ? 'bg-[#00677f] text-white shadow-md' : 'text-on-surface-variant'
      }`}
    >
      <span className="material-symbols-outlined text-lg">{icon}</span>
      {label}
      {count > 0 && !active && (
        <span className="bg-surface-container-high text-on-surface-variant text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
          {count}
        </span>
      )}
    </button>
  );
}

// Gráfico de linha do peso (SVG simples, sem bibliotecas). `data` vem do mais recente para o mais antigo.
function WeightChart({ data }) {
  const points = [...data]
    .reverse()
    .map((d) => ({ weight: Number(d.weight), date: new Date(d.created_at) }))
    .filter((p) => Number.isFinite(p.weight));
  if (points.length < 2) return null;

  const W = 320, H = 150, padL = 36, padR = 14, padT = 16, padB = 26;
  const min = Math.min(...points.map((p) => p.weight));
  const max = Math.max(...points.map((p) => p.weight));
  const span = max - min || 1;
  const lo = min - span * 0.15;
  const hi = max + span * 0.15;
  const x = (i) => padL + (i * (W - padL - padR)) / (points.length - 1);
  const y = (w) => padT + ((hi - w) * (H - padT - padB)) / (hi - lo);

  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.weight).toFixed(1)}`).join(' ');
  const area = `${padL},${H - padB} ${line} ${x(points.length - 1).toFixed(1)},${H - padB}`;
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.weight - first.weight;
  const short = (d) => d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });

  return (
    <div className="bg-surface-container-low rounded-2xl p-5 border border-outline-variant/10">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60">Evolução do peso</p>
          <p className="text-2xl font-black text-primary">
            {change > 0 ? '+' : ''}{change.toFixed(1)} <span className="text-sm text-on-surface-variant">kg</span>
          </p>
        </div>
        <p className="text-[10px] font-bold text-on-surface-variant text-right">
          {short(first.date)} – {short(last.date)}
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Gráfico da evolução do peso">
        <text x={padL - 6} y={y(max) + 3} textAnchor="end" fontSize="9" fill="#6b7280">{max}</text>
        <text x={padL - 6} y={y(min) + 3} textAnchor="end" fontSize="9" fill="#6b7280">{min}</text>
        <line x1={padL} x2={W - padR} y1={y(max)} y2={y(max)} stroke="#00677f" strokeOpacity="0.12" />
        <line x1={padL} x2={W - padR} y1={y(min)} y2={y(min)} stroke="#00677f" strokeOpacity="0.12" />
        <polygon points={area} fill="#00677f" fillOpacity="0.08" />
        <polyline points={line} fill="none" stroke="#00677f" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.weight)} r={i === points.length - 1 ? 4 : 2.5} fill="#00677f" />
        ))}
        <text x={x(0)} y={H - 8} textAnchor="start" fontSize="9" fill="#6b7280">{short(first.date)}</text>
        <text x={x(points.length - 1)} y={H - 8} textAnchor="end" fontSize="9" fill="#6b7280">{short(last.date)}</text>
      </svg>
    </div>
  );
}
function WeightHistory({ data }) {
  if (data.length === 0) {
    return <EmptyState message="Sem registos de peso" />;
  }

  return (
    <div className="space-y-3">
      <WeightChart data={data} />
      {data.map((entry, index) => {
        const previous = data[index + 1];
        const diff = previous ? entry.weight - previous.weight : null;

        return (
          <div
            key={entry.id}
            className="bg-surface-container-low rounded-2xl p-5 border border-outline-variant/10"
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-[#00677f] text-2xl">scale</span>
                <div>
                  <p className="text-3xl font-black text-primary">{entry.weight} <span className="text-base text-on-surface-variant">kg</span></p>
                  {diff !== null && (
                    <DiffBadge value={diff} better={diff < 0} unit="kg" />
                  )}
                </div>
              </div>
              <p className="text-xs text-on-surface-variant">
                {formatDate(entry.created_at)}
              </p>
            </div>
            {entry.notes && (
              <p className="text-sm text-on-surface-variant mt-3 italic">"{entry.notes}"</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MetricsHistory({ data }) {
  if (data.length === 0) {
    return <EmptyState message="Sem registos de medidas" />;
  }

  const fields = [
    { key: 'chest', label: 'Peito', icon: 'favorite' },
    { key: 'waist', label: 'Cintura', icon: 'straighten', better: 'less' },
    { key: 'arm', label: 'Braço', icon: 'fitness_center' },
    { key: 'leg', label: 'Perna', icon: 'fitness_center' },
    { key: 'thigh', label: 'Coxa', icon: 'fitness_center' },
    { key: 'body_fat', label: '% Gordura', icon: 'percent', better: 'less' },
  ];

  return (
    <div className="space-y-3">
      {data.map((entry, index) => {
        const previous = data[index + 1];
        const hasData = fields.some(f => entry[f.key] != null);

        if (!hasData) return null;

        return (
          <div
            key={entry.id}
            className="bg-surface-container-low rounded-2xl p-5 border border-outline-variant/10"
          >
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                {formatDate(entry.created_at)}
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              {fields.map(field => {
                if (entry[field.key] == null) return null;
                const diff = previous && previous[field.key] != null
                  ? entry[field.key] - previous[field.key]
                  : null;
                const improved = diff !== null && (
                  field.better === 'less' ? diff < 0 : diff > 0
                );

                return (
                  <div key={field.key} className="bg-surface-container rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="material-symbols-outlined text-primary/60 text-sm">{field.icon}</span>
                      <p className="text-[10px] font-bold uppercase text-on-surface-variant">{field.label}</p>
                    </div>
                    <p className="text-xl font-black text-primary">
                      {entry[field.key]}
                      <span className="text-xs text-on-surface-variant ml-1">
                        {field.key === 'body_fat' ? '%' : 'cm'}
                      </span>
                    </p>
                    {diff !== null && diff !== 0 && (
                      <DiffBadge 
                        value={diff} 
                        better={improved} 
                        unit={field.key === 'body_fat' ? '%' : 'cm'}
                        compact
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {entry.notes && (
              <p className="text-xs text-on-surface-variant mt-3 italic">"{entry.notes}"</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CompositionHistory({ data }) {
  if (data.length === 0) {
    return <EmptyState message="Sem registos de composição corporal" />;
  }

  const fields = [
    { key: 'water_percentage', label: '% Água', icon: 'water_drop', better: 'more', unit: '%' },
    { key: 'visceral_fat', label: 'Gordura Visceral', icon: 'emergency', better: 'less', unit: '' },
    { key: 'body_fat_mass', label: 'Massa Gorda', icon: 'scale', better: 'less', unit: 'kg' },
    { key: 'lean_mass', label: 'Massa Magra', icon: 'fitness_center', better: 'more', unit: 'kg' },
    { key: 'muscle_mass', label: 'Massa Muscular', icon: 'fitness_center', better: 'more', unit: 'kg' },
    { key: 'metabolic_age', label: 'Idade Metabólica', icon: 'calendar_today', better: 'less', unit: 'anos' },
    { key: 'bmr', label: 'TMB', icon: 'monitoring', unit: 'kcal' },
    { key: 'tdee', label: 'TDEE', icon: 'local_fire_department', unit: 'kcal' },
  ];

  return (
    <div className="space-y-3">
      {data.map((entry, index) => {
        const previous = data[index + 1];
        const hasData = fields.some(f => entry[f.key] != null);

        if (!hasData) return null;

        return (
          <div
            key={entry.id}
            className="bg-surface-container-low rounded-2xl p-5 border border-outline-variant/10"
          >
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                {formatDate(entry.created_at)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {fields.map(field => {
                if (entry[field.key] == null) return null;
                const diff = previous && previous[field.key] != null
                  ? entry[field.key] - previous[field.key]
                  : null;
                const improved = diff !== null && field.better && (
                  field.better === 'less' ? diff < 0 : diff > 0
                );

                return (
                  <div key={field.key} className="bg-surface-container rounded-xl p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="material-symbols-outlined text-primary/60 text-sm">{field.icon}</span>
                      <p className="text-[10px] font-bold uppercase text-on-surface-variant">{field.label}</p>
                    </div>
                    <p className="text-xl font-black text-primary">
                      {entry[field.key]}
                      {field.unit && (
                        <span className="text-xs text-on-surface-variant ml-1">{field.unit}</span>
                      )}
                    </p>
                    {diff !== null && diff !== 0 && (
                      <DiffBadge 
                        value={diff} 
                        better={improved} 
                        unit={field.unit}
                        compact
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {entry.notes && (
              <p className="text-xs text-on-surface-variant mt-3 italic">"{entry.notes}"</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DiffBadge({ value, better, unit, compact }) {
  const isPositive = value > 0;
  const color = better === true
    ? '#1a7f64' // verde (melhorou)
    : better === false
      ? '#c62828' // vermelho (piorou)
      : '#757575'; // cinzento (neutro)

  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${compact ? 'mt-1' : 'mt-2'}`}
      style={{
        backgroundColor: `${color}15`,
        color: color,
      }}
    >
      <span className="material-symbols-outlined text-xs">
        {isPositive ? 'arrow_upward' : 'arrow_downward'}
      </span>
      {Math.abs(value).toFixed(1)} {unit}
    </span>
  );
}

function EmptyState({ message }) {
  return (
    <div className="text-center py-12">
      <div className="w-20 h-20 bg-surface-container rounded-[2rem] flex items-center justify-center mx-auto mb-4">
        <span className="material-symbols-outlined text-4xl text-outline">
          inbox
        </span>
      </div>
      <p className="text-on-surface-variant text-sm">{message}</p>
    </div>
  );
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
