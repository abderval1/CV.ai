export const MAX_PROOF_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_RAW_IMAGE_INPUT_BYTES = 10 * 1024 * 1024;
// Target size keeps bank receipts crisp & readable while fitting easily inside a single Firestore chunk (~160 KB)
const TARGET_COMPRESSED_IMAGE_BYTES = 160 * 1024;

export const ALLOWED_PROOF_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp'
]);

export interface PreparedProofFile {
  name: string;
  mimeType: string;
  base64Data: string;
  size: number;
  originalSize: number;
  compressed: boolean;
}

function resolveMimeFromFile(file: File): string {
  const rawMime = String(file.type || '').toLowerCase().trim().split(';')[0];
  if (rawMime === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_PROOF_MIMES.has(rawMime)) return rawMime;

  const lowerName = String(file.name || '').toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

function replaceExtension(fileName: string, mimeType: string, fallbackPrefix = 'comprovativo'): string {
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/webp'
      ? 'webp'
      : mimeType === 'image/png'
      ? 'png'
      : 'jpg';
  const base = String(fileName || fallbackPrefix)
    .trim()
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[^\w.\-() ]+/g, '_')
    .trim()
    .slice(0, 120);
  return `${base || fallbackPrefix}.${ext}`;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const raw = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const cleaned = raw.replace(/\s+/g, '');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Falha ao ler ficheiro.'));
    reader.onerror = () => reject(new Error('Falha ao ler ficheiro.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível processar a imagem do comprovativo.'));
    img.src = src;
  });
}

function encodeCanvasCandidate(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): { dataUrl: string; mimeType: string; size: number } | null {
  try {
    const dataUrl = canvas.toDataURL(mimeType, quality);
    if (!dataUrl.startsWith(`data:${mimeType};base64,`)) {
      return null;
    }
    const size = estimateDataUrlBytes(dataUrl);
    if (size < 32) return null;
    return { dataUrl, mimeType, size };
  } catch {
    return null;
  }
}

async function compressProofImage(
  file: File,
  originalDataUrl: string,
  originalMime: string
): Promise<{ dataUrl: string; mimeType: string; size: number; compressed: boolean }> {
  const originalBytes = estimateDataUrlBytes(originalDataUrl) || file.size;

  // Browser environment guard (safe fallback for non-DOM tests)
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return {
      dataUrl: originalDataUrl,
      mimeType: originalMime,
      size: originalBytes,
      compressed: false
    };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(originalDataUrl);
  } catch {
    return {
      dataUrl: originalDataUrl,
      mimeType: originalMime,
      size: originalBytes,
      compressed: false
    };
  }

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    return {
      dataUrl: originalDataUrl,
      mimeType: originalMime,
      size: originalBytes,
      compressed: false
    };
  }

  const dimensionSteps = [1400, 1200, 1000, 820];
  const qualitySteps = [0.68, 0.54, 0.42, 0.32, 0.25];
  let best: { dataUrl: string; mimeType: string; size: number } | null = null;

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;

    // White background prevents dark artifacts on transparent PNG screenshots
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of qualitySteps) {
      const webp = encodeCanvasCandidate(canvas, 'image/webp', quality);
      const jpeg = encodeCanvasCandidate(canvas, 'image/jpeg', quality);
      const candidate =
        webp && jpeg
          ? webp.size <= jpeg.size
            ? webp
            : jpeg
          : webp || jpeg;

      if (!candidate) continue;
      if (!best || candidate.size < best.size) {
        best = candidate;
      }
      if (candidate.size <= TARGET_COMPRESSED_IMAGE_BYTES) {
        // Keep the smaller result only if it beats the original file
        if (candidate.size < originalBytes) {
          return { ...candidate, compressed: true };
        }
        return {
          dataUrl: originalDataUrl,
          mimeType: originalMime,
          size: originalBytes,
          compressed: false
        };
      }
    }
  }

  if (best && best.size < originalBytes) {
    return { ...best, compressed: true };
  }
  return {
    dataUrl: originalDataUrl,
    mimeType: originalMime,
    size: originalBytes,
    compressed: false
  };
}

export async function prepareCompressedProofFile(
  file: File,
  fallbackPrefix = 'comprovativo'
): Promise<PreparedProofFile> {
  const resolvedMime = resolveMimeFromFile(file);
  if (!resolvedMime) {
    throw new Error('Formato inválido. Envie apenas PDF ou foto (PNG, JPG, WebP).');
  }
  if (!file.size || file.size <= 0) {
    throw new Error('O ficheiro selecionado está vazio.');
  }

  const isPdf = resolvedMime === 'application/pdf';
  if (isPdf && file.size >= MAX_PROOF_UPLOAD_BYTES) {
    throw new Error('O PDF deve ter menos de 2 MB. Exporte mais leve ou envie uma foto/captura de ecrã.');
  }
  if (!isPdf && file.size > MAX_RAW_IMAGE_INPUT_BYTES) {
    throw new Error('A imagem deve ter no máximo 10 MB antes da compressão.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (isPdf) {
    const actualBytes = estimateDataUrlBytes(rawDataUrl) || file.size;
    if (actualBytes >= MAX_PROOF_UPLOAD_BYTES) {
      throw new Error('O PDF deve ter menos de 2 MB.');
    }
    return {
      name: replaceExtension(file.name, 'application/pdf', fallbackPrefix),
      mimeType: 'application/pdf',
      base64Data: rawDataUrl,
      size: actualBytes,
      originalSize: file.size,
      compressed: false
    };
  }

  const optimized = await compressProofImage(file, rawDataUrl, resolvedMime);
  if (optimized.size >= MAX_PROOF_UPLOAD_BYTES) {
    throw new Error('Mesmo após compressão, o comprovativo ficou acima de 2 MB. Envie uma captura mais recortada.');
  }

  return {
    name: replaceExtension(file.name, optimized.mimeType, fallbackPrefix),
    mimeType: optimized.mimeType,
    base64Data: optimized.dataUrl,
    size: optimized.size,
    originalSize: file.size,
    compressed: optimized.compressed
  };
}
