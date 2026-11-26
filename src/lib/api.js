import { supabase } from './supabase';
import { withSignedUrls } from './photos';

export async function getClients(userId) {
  const { data, error } = await supabase.from('clients').select('*').eq('user_id', userId).eq('status', 'active').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getClientById(id) {
  const { data, error } = await supabase.from('clients').select(`*, workout_plans(name)`).eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function addClient(userId, clientData) {
  const { data, error } = await supabase.from('clients').insert([{ user_id: userId, ...clientData }]).select().single();
  if (error) throw error;
  return data;
}

export async function getClientTimeline(clientId) {
  const [workouts, progress, photos, metrics, plans] = await Promise.all([
    supabase.from('workouts').select('*').eq('client_id', clientId),
    supabase.from('progress_logs').select('*').eq('client_id', clientId),
    supabase.from('photos').select('*').eq('client_id', clientId),
    supabase.from('body_metrics').select('*').eq('client_id', clientId),
    supabase.from('plan_assignments').select('*').eq('client_id', clientId),
  ]);

  // Exercícios de cada treino + links temporários das fotos (o bucket é privado)
  const workoutList = workouts.data || [];
  const [exerciseRows, signedPhotos] = await Promise.all([
    workoutList.length > 0
      ? supabase
          .from('workout_exercises')
          .select('*, exercises(name)')
          .in('workout_id', workoutList.map((w) => w.id))
          .order('sort_order')
          .then((r) => r.data || [])
      : Promise.resolve([]),
    withSignedUrls(photos.data),
  ]);

  const exercisesByWorkout = {};
  exerciseRows.forEach((e) => {
    (exercisesByWorkout[e.workout_id] ||= []).push(e);
  });

  const timeline = [
    ...workoutList.map(w => ({ ...w, type: 'workout', sortDate: w.date, exercises: exercisesByWorkout[w.id] || [] })),
    ...(progress.data || []).map(p => ({ ...p, type: 'progress',     sortDate: p.created_at })),
    ...signedPhotos.map(p => ({ ...p, type: 'photo',                 sortDate: p.created_at })),
    ...(metrics.data  || []).map(m => ({ ...m, type: 'metrics',      sortDate: m.created_at })),
    ...(plans.data    || []).map(a => ({ ...a, type: 'plan_assigned', sortDate: a.created_at })),
  ].sort((a, b) => new Date(b.sortDate).getTime() - new Date(a.sortDate).getTime());

  return timeline;
}

/**
 * Regista um treino. `exercises` é opcional: cada item tem
 * { exercise_id, sets_completed, reps_completed, weight_used, execution_type, duration_completed }.
 */
export async function logWorkout(userId, clientId, data, exercises = []) {
  const { data: workout, error } = await supabase
    .from('workouts')
    .insert([{ user_id: userId, client_id: clientId, ...data }])
    .select('id')
    .single();
  if (error) throw error;

  if (exercises.length > 0) {
    const rows = exercises.map((e, i) => ({ ...e, workout_id: workout.id, sort_order: i }));
    const { error: exErr } = await supabase.from('workout_exercises').insert(rows);
    if (exErr) {
      // Não deixar um treino a meio: remove-o para a pessoa poder tentar de novo
      await supabase.from('workouts').delete().eq('id', workout.id);
      throw exErr;
    }
  }
}

export async function logProgress(clientId, data) {
  const { error } = await supabase.from('progress_logs').insert([{ client_id: clientId, ...data }]);
  if (error) throw error;
}

// O bucket "Photos" é privado: guarda-se só o caminho e as fotos são mostradas com links temporários.
export async function uploadPhotoAndLog(clientId, file) {
  const ext = file.type === 'image/png' ? 'png' : 'jpg';
  const path = `${clientId}/${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('Photos')
    .upload(path, file, { contentType: file.type || 'image/jpeg' });
  if (uploadError) throw uploadError;

  const { error } = await supabase.from('photos').insert([{ client_id: clientId, image_url: path }]);
  if (error) {
    await supabase.storage.from('Photos').remove([path]); // não deixar ficheiros órfãos
    throw error;
  }
}