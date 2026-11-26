import { supabase } from './supabase';

const BUCKET = 'Photos';
const SIGNED_URL_SECONDS = 60 * 60;

// Fotos novas guardam só o caminho (<client_id>/<ficheiro>) em image_url.
// Fotos antigas guardam o link público completo; daí tira-se o caminho.
export function photoPath(photo) {
  const value = photo?.image_url;
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) return value;
  const marker = `/${BUCKET}/`;
  const i = value.indexOf(marker);
  if (i === -1) return null;
  try {
    return decodeURIComponent(value.slice(i + marker.length).split('?')[0]);
  } catch {
    return value.slice(i + marker.length).split('?')[0];
  }
}

/** Devolve as fotos com `signed_url` (link temporário). Fotos sem acesso ficam com signed_url = null. */
export async function withSignedUrls(photos) {
  const list = photos || [];
  const paths = [...new Set(list.map(photoPath).filter(Boolean))];
  if (paths.length === 0) return list.map((p) => ({ ...p, signed_url: null }));

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) {
    console.warn('Não foi possível gerar links das fotos:', error.message);
    return list.map((p) => ({ ...p, signed_url: null }));
  }
  const byPath = {};
  (data || []).forEach((d) => { if (d.signedUrl) byPath[d.path] = d.signedUrl; });
  return list.map((p) => ({ ...p, signed_url: byPath[photoPath(p)] || null }));
}

/** Descarrega uma foto e devolve-a em JPEG (data URL) com tamanho reduzido, para o PDF. */
export async function photoToDataUrl(photo, maxSize = 900) {
  const path = photoPath(photo);
  if (!path) return null;
  const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !blob) return null;

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.8), width, height };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
