import { ToolItem } from '../types/cv';
import { resolveToolCatalogEntry } from './cvIconRegistry';

export interface PngAsset {
  data: Uint8Array;
  type: 'png';
}

const SCALE = 3;

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length !== 2) return null;
    const binary = atob(parts[1]);
    const arr = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      arr[i] = binary.charCodeAt(i);
    }
    return arr;
  } catch {
    return null;
  }
}

function renderCanvasPng(
  widthPx: number,
  heightPx: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): PngAsset | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(widthPx * SCALE));
    canvas.height = Math.max(1, Math.round(heightPx * SCALE));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(SCALE, SCALE);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    draw(ctx, widthPx, heightPx);
    const dataUrl = canvas.toDataURL('image/png');
    const data = dataUrlToUint8Array(dataUrl);
    return data ? { data, type: 'png' } : null;
  } catch {
    return null;
  }
}

function hexCss(hex: string, fallback = '0F172A'): string {
  const clean = (hex || fallback).replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  return `#${/^[0-9a-fA-F]{6}$/.test(full) ? full : fallback}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function renderCirclePortraitPng(
  photo: { data: Uint8Array; type: 'png' | 'jpg' } | null,
  sizePx = 112,
  borderHex = 'CBD5E1'
): Promise<PngAsset | null> {
  if (!photo || typeof document === 'undefined' || typeof Image === 'undefined') return null;
  try {
    const mime = photo.type === 'png' ? 'image/png' : 'image/jpeg';
    const copy = new Uint8Array(photo.data.byteLength);
    copy.set(photo.data);
    const blob = new Blob([copy.buffer], { type: mime });
    const url = URL.createObjectURL(blob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load portrait image'));
        image.src = url;
      });

      return renderCanvasPng(sizePx, sizePx, (ctx, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) / 2 - 2;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);

        const iw = img.naturalWidth || w;
        const ih = img.naturalHeight || h;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (w - dw) / 2;
        const dy = Math.min(0, (h - dh) * 0.15); // top-biased portrait framing
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = hexCss(borderHex, 'CBD5E1');
        ctx.lineWidth = 2.6;
        ctx.stroke();
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export function renderContactBadgePng(
  kind: 'email' | 'phone' | 'location' | 'linkedin' | 'website',
  bgHex: string
): PngAsset | null {
  return renderCanvasPng(18, 18, (ctx) => {
    drawRoundedRect(ctx, 0.5, 0.5, 17, 17, 3);
    ctx.fillStyle = hexCss(bgHex, '111827');
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;

    if (kind === 'email') {
      drawRoundedRect(ctx, 3.8, 5.2, 10.4, 7.6, 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.2, 5.8);
      ctx.lineTo(9, 9.6);
      ctx.lineTo(13.8, 5.8);
      ctx.stroke();
    } else if (kind === 'phone') {
      ctx.beginPath();
      ctx.moveTo(5.6, 4.4);
      ctx.lineTo(7.4, 4.4);
      ctx.lineTo(8.1, 6.7);
      ctx.lineTo(6.9, 7.7);
      ctx.quadraticCurveTo(7.9, 10.1, 10.3, 11.1);
      ctx.lineTo(11.3, 9.9);
      ctx.lineTo(13.6, 10.6);
      ctx.lineTo(13.6, 12.4);
      ctx.quadraticCurveTo(13.6, 13.6, 12.2, 13.6);
      ctx.quadraticCurveTo(5.2, 12.9, 4.4, 5.8);
      ctx.quadraticCurveTo(4.4, 4.4, 5.6, 4.4);
      ctx.stroke();
    } else if (kind === 'location') {
      ctx.beginPath();
      ctx.arc(9, 7.4, 3.1, Math.PI, 0, false);
      ctx.quadraticCurveTo(12.1, 10.2, 9, 13.9);
      ctx.quadraticCurveTo(5.9, 10.2, 5.9, 7.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 7.4, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'linkedin') {
      ctx.font = 'bold 9.5px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('in', 9, 9.6);
    } else {
      ctx.beginPath();
      ctx.arc(9, 9, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(9, 9, 2.1, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.5, 9);
      ctx.lineTo(13.5, 9);
      ctx.stroke();
    }
  });
}

function drawGlyphVector(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  cx: number,
  cy: number,
  r: number,
  color: string,
  lineWidth = 1.5
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;

  switch (glyph) {
    case 'user': {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.34, r * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.72, r * 0.62, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      break;
    }
    case 'target': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'briefcase': {
      drawRoundedRect(ctx, cx - r * 0.8, cy - r * 0.35, r * 1.6, r * 1.05, 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy - r * 0.35);
      ctx.lineTo(cx - r * 0.35, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.35, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.35, cy - r * 0.35);
      ctx.stroke();
      break;
    }
    case 'graduation': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.18);
      ctx.lineTo(cx, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.9, cy - r * 0.18);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.52, cy + r * 0.05);
      ctx.lineTo(cx - r * 0.52, cy + r * 0.55);
      ctx.quadraticCurveTo(cx, cy + r * 0.82, cx + r * 0.52, cy + r * 0.55);
      ctx.lineTo(cx + r * 0.52, cy + r * 0.05);
      ctx.stroke();
      break;
    }
    case 'trophy': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.38, cy + r * 0.1);
      ctx.quadraticCurveTo(cx, cy + r * 0.42, cx - r * 0.38, cy + r * 0.1);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.25);
      ctx.lineTo(cx, cy + r * 0.68);
      ctx.moveTo(cx - r * 0.42, cy + r * 0.7);
      ctx.lineTo(cx + r * 0.42, cy + r * 0.7);
      ctx.stroke();
      break;
    }
    case 'globe': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.36, r * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.78, cy);
      ctx.lineTo(cx + r * 0.78, cy);
      ctx.stroke();
      break;
    }
    case 'message': {
      drawRoundedRect(ctx, cx - r * 0.75, cy - r * 0.62, r * 1.5, r * 1.05, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy + r * 0.42);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.75);
      ctx.lineTo(cx + r * 0.02, cy + r * 0.42);
      ctx.stroke();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.72);
      ctx.bezierCurveTo(cx - r * 0.95, cy + r * 0.1, cx - r * 0.85, cy - r * 0.75, cx, cy - r * 0.22);
      ctx.bezierCurveTo(cx + r * 0.85, cy - r * 0.75, cx + r * 0.95, cy + r * 0.1, cx, cy + r * 0.72);
      ctx.stroke();
      break;
    }
    case 'settings': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r * 0.52, cy + Math.sin(ang) * r * 0.52);
        ctx.lineTo(cx + Math.cos(ang) * r * 0.8, cy + Math.sin(ang) * r * 0.8);
        ctx.stroke();
      }
      break;
    }
    case 'barchart': {
      ctx.fillRect(cx - r * 0.68, cy + r * 0.05, r * 0.32, r * 0.65);
      ctx.fillRect(cx - r * 0.16, cy - r * 0.38, r * 0.32, r * 1.08);
      ctx.fillRect(cx + r * 0.36, cy - r * 0.72, r * 0.32, r * 1.42);
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.35);
      ctx.lineTo(cx, cy + r * 0.82);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.35);
      ctx.lineTo(cx - r * 0.68, cy - r * 0.45);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'cart': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.82, cy - r * 0.62);
      ctx.lineTo(cx - r * 0.48, cy - r * 0.62);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.35);
      ctx.lineTo(cx + r * 0.68, cy + r * 0.35);
      ctx.lineTo(cx + r * 0.84, cy - r * 0.3);
      ctx.lineTo(cx - r * 0.38, cy - r * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - r * 0.15, cy + r * 0.68, r * 0.16, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.55, cy + r * 0.68, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mobile': {
      drawRoundedRect(ctx, cx - r * 0.46, cy - r * 0.82, r * 0.92, r * 1.64, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.52, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'megaphone': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.65, cy - r * 0.25);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.55);
      ctx.lineTo(cx - r * 0.65, cy + r * 0.15);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35, cy + r * 0.22);
      ctx.lineTo(cx - r * 0.22, cy + r * 0.72);
      ctx.stroke();
      break;
    }
    case 'award': {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.2, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.28, cy + r * 0.28);
      ctx.lineTo(cx - r * 0.38, cy + r * 0.82);
      ctx.lineTo(cx, cy + r * 0.62);
      ctx.lineTo(cx + r * 0.38, cy + r * 0.82);
      ctx.lineTo(cx + r * 0.28, cy + r * 0.28);
      ctx.stroke();
      break;
    }
    case 'code': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.25, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.72, cy);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.45);
      ctx.moveTo(cx + r * 0.25, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.72, cy);
      ctx.lineTo(cx + r * 0.25, cy + r * 0.45);
      ctx.stroke();
      break;
    }
    default: {
      drawRoundedRect(ctx, cx - r * 0.65, cy - r * 0.65, r * 1.3, r * 1.3, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function renderSectionBadgePng(
  kind:
    | 'user'
    | 'target'
    | 'briefcase'
    | 'graduation'
    | 'trophy'
    | 'globe'
    | 'message'
    | 'heart'
    | 'settings'
    | 'barchart'
    | 'shield',
  bgHex: string,
  fgHex: string
): PngAsset | null {
  return renderCanvasPng(22, 22, (ctx) => {
    ctx.beginPath();
    ctx.arc(11, 11, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = hexCss(bgHex, '111827');
    ctx.fill();
    drawGlyphVector(ctx, kind, 11, 11, 6.2, hexCss(fgHex, 'FFFFFF'), 1.45);
  });
}

export function renderDotMeterPng(
  filledDots: number,
  totalDots: number,
  activeHex: string
): PngAsset | null {
  const r = 3.4;
  const gap = 3;
  const w = totalDots * (r * 2) + Math.max(0, totalDots - 1) * gap + 2;
  const h = r * 2 + 2;
  return renderCanvasPng(w, h, (ctx) => {
    const cy = h / 2;
    for (let i = 0; i < totalDots; i++) {
      const cx = 1 + r + i * (r * 2 + gap);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = i < filledDots ? hexCss(activeHex, '111827') : '#D1D5DB';
      ctx.fill();
    }
  });
}

export function renderTimelineMarkerPng(
  isTargetRing: boolean,
  accentHex: string
): PngAsset | null {
  return renderCanvasPng(14, 14, (ctx) => {
    const color = isTargetRing ? hexCss(accentHex, '111827') : '#475569';
    ctx.beginPath();
    ctx.arc(7, 7, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    ctx.stroke();

    if (isTargetRing) {
      ctx.beginPath();
      ctx.arc(7, 7, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  });
}

export function renderToolBadgePng(tool: ToolItem, sizePx = 26): PngAsset | null {
  const entry = resolveToolCatalogEntry(tool.iconKey || tool.name);
  const key = entry?.key || (tool.iconKey || tool.name).toLowerCase();

  return renderCanvasPng(sizePx, sizePx, (ctx, w, h) => {
    if (key === 'google_ads') {
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.78);
      ctx.lineTo(w * 0.5, h * 0.18);
      ctx.lineTo(w * 0.82, h * 0.78);
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = '#4285F4';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.78);
      ctx.lineTo(w * 0.5, h * 0.18);
      ctx.strokeStyle = '#FBBC04';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.22, h * 0.78, w * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#34A853';
      ctx.fill();
      return;
    }

    if (key === 'meta_ads') {
      ctx.strokeStyle = '#0668E1';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(w * 0.32, h * 0.5, w * 0.2, h * 0.22, 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(w * 0.68, h * 0.5, w * 0.2, h * 0.22, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    if (key === 'analytics') {
      ctx.fillStyle = '#F9AB00';
      drawRoundedRect(ctx, w * 0.16, h * 0.58, w * 0.17, h * 0.26, 2);
      ctx.fill();
      ctx.fillStyle = '#E37400';
      drawRoundedRect(ctx, w * 0.42, h * 0.38, w * 0.17, h * 0.46, 2);
      ctx.fill();
      drawRoundedRect(ctx, w * 0.68, h * 0.16, w * 0.17, h * 0.68, 2);
      ctx.fill();
      return;
    }

    if (key === 'semrush') {
      ctx.fillStyle = '#FF642D';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.52, w * 0.34, Math.PI * 0.8, Math.PI * 2.15);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FF642D';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.48, h * 0.52, w * 0.13, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (key === 'trello') {
      drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 5);
      ctx.fillStyle = '#0079BF';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, w * 0.22, h * 0.22, w * 0.23, h * 0.52, 1.5);
      ctx.fill();
      drawRoundedRect(ctx, w * 0.55, h * 0.22, w * 0.23, h * 0.34, 1.5);
      ctx.fill();
      return;
    }

    if (key === 'notion') {
      drawRoundedRect(ctx, 1.5, 1.5, w - 3, h - 3, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#111827';
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.font = `900 ${Math.round(w * 0.54)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', w / 2, h / 2 + 0.5);
      return;
    }

    if (key === 'canva') {
      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, '#00C4CC');
      grad.addColorStop(1, '#7D2AE8');
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `italic bold ${Math.round(w * 0.32)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Canva', w / 2, h / 2 + 0.5);
      return;
    }

    if (key === 'mailchimp') {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE01B';
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawGlyphVector(ctx, 'message', w / 2, h / 2, w * 0.28, '#241C15', 1.5);
      return;
    }

    if (key === 'hootsuite') {
      drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 5);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      drawGlyphVector(ctx, 'globe', w / 2, h / 2, w * 0.34, '#FFFFFF', 1.4);
      return;
    }

    if (entry?.shortTag) {
      drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 5);
      ctx.fillStyle = hexCss(entry.bg, '111827');
      ctx.fill();
      ctx.fillStyle = hexCss(entry.fg, 'FFFFFF');
      const fontSize =
        entry.shortTag.length >= 4
          ? Math.round(w * 0.29)
          : entry.shortTag.length === 3
          ? Math.round(w * 0.34)
          : Math.round(w * 0.44);
      ctx.font = `800 ${fontSize}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.shortTag, w / 2, h / 2 + 0.6);
      return;
    }

    drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 5);
    ctx.fillStyle = hexCss(entry?.bg || '1E293B', '1E293B');
    ctx.fill();
    drawGlyphVector(
      ctx,
      entry?.pack === 'finance' ? 'barchart' : 'code',
      w / 2,
      h / 2,
      w * 0.32,
      hexCss(entry?.fg || 'FFFFFF', 'FFFFFF'),
      1.5
    );
  });
}

export function renderProjectBadgePng(
  iconKey: string,
  isGold: boolean,
  accentHex: string
): PngAsset | null {
  const norm = (iconKey || '').toLowerCase();
  const glyphMap: Record<string, string> = {
    cart: 'cart',
    analytics: 'barchart',
    mobile: 'mobile',
    megaphone: 'megaphone',
    award: 'award',
    code: 'code',
    graduation: 'graduation',
    shield: 'shield',
    globe: 'globe',
    heart: 'heart'
  };
  const glyph = glyphMap[norm] || 'briefcase';

  return renderCanvasPng(36, 36, (ctx, w, h) => {
    if (isGold) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
      ctx.fillStyle = '#09090B';
      ctx.fill();
      drawGlyphVector(ctx, glyph, w / 2, h / 2, 9.5, hexCss(accentHex, 'B8862D'), 1.7);
    } else {
      drawRoundedRect(ctx, 1, 1, w - 2, h - 2, 8);
      ctx.fillStyle = hexCss(accentHex, '111827');
      ctx.fill();
      drawGlyphVector(ctx, glyph, w / 2, h / 2, 10, '#FFFFFF', 1.7);
    }
  });
}

export function renderCalendarMiniPng(colorHex = '64748B'): PngAsset | null {
  return renderCanvasPng(12, 12, (ctx) => {
    ctx.strokeStyle = hexCss(colorHex, '64748B');
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, 1.5, 2.5, 9, 8, 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 1);
    ctx.lineTo(4, 3);
    ctx.moveTo(8, 1);
    ctx.lineTo(8, 3);
    ctx.moveTo(1.5, 5.2);
    ctx.lineTo(10.5, 5.2);
    ctx.stroke();
  });
}

export function renderInterestIconPng(iconKey: string, colorHex = '0F172A'): PngAsset | null {
  const k = (iconKey || '').toLowerCase();
  return renderCanvasPng(20, 20, (ctx) => {
    const stroke = hexCss(colorHex, '0F172A');
    ctx.strokeStyle = stroke;
    ctx.fillStyle = stroke;
    ctx.lineWidth = 1.5;

    if (k.includes('tec') || k.includes('laptop') || k.includes('code') || k.includes('pc')) {
      drawRoundedRect(ctx, 3.5, 4, 13, 8.5, 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, 15);
      ctx.lineTo(18, 15);
      ctx.stroke();
    } else if (k.includes('leit') || k.includes('book') || k.includes('read') || k.includes('livr')) {
      ctx.beginPath();
      ctx.moveTo(10, 5.5);
      ctx.quadraticCurveTo(6.5, 4, 3, 5.5);
      ctx.lineTo(3, 15.5);
      ctx.quadraticCurveTo(6.5, 14, 10, 15.5);
      ctx.moveTo(10, 5.5);
      ctx.quadraticCurveTo(13.5, 4, 17, 5.5);
      ctx.lineTo(17, 15.5);
      ctx.quadraticCurveTo(13.5, 14, 10, 15.5);
      ctx.moveTo(10, 5.5);
      ctx.lineTo(10, 15.5);
      ctx.stroke();
    } else if (k.includes('aviao') || k.includes('plane') || k.includes('voo')) {
      ctx.beginPath();
      ctx.moveTo(17, 3);
      ctx.lineTo(11, 9);
      ctx.lineTo(3, 7);
      ctx.lineTo(1.8, 8.4);
      ctx.lineTo(8.5, 11.5);
      ctx.lineTo(6.5, 15.2);
      ctx.lineTo(4, 15);
      ctx.lineTo(3.2, 16.3);
      ctx.lineTo(7, 17);
      ctx.lineTo(7.7, 13.5);
      ctx.lineTo(11.5, 11.5);
      ctx.lineTo(14.5, 18.2);
      ctx.lineTo(16, 17);
      ctx.lineTo(14, 9);
      ctx.stroke();
    } else if (k.includes('viag') || k.includes('travel') || k.includes('mala')) {
      drawRoundedRect(ctx, 4.5, 6, 11, 10.5, 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.5, 6);
      ctx.lineTo(7.5, 3.8);
      ctx.lineTo(12.5, 3.8);
      ctx.lineTo(12.5, 6);
      ctx.moveTo(7.5, 6);
      ctx.lineTo(7.5, 16.5);
      ctx.moveTo(12.5, 6);
      ctx.lineTo(12.5, 16.5);
      ctx.stroke();
    } else if (k.includes('foto') || k.includes('photo') || k.includes('cam')) {
      drawRoundedRect(ctx, 2.5, 6, 15, 10, 1.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6.5, 6);
      ctx.lineTo(7.8, 4);
      ctx.lineTo(12.2, 4);
      ctx.lineTo(13.5, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, 11, 2.8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (k.includes('desp') || k.includes('sport') || k.includes('fut') || k.includes('run')) {
      ctx.beginPath();
      ctx.arc(10, 10, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, 6.5);
      ctx.lineTo(13, 8.7);
      ctx.lineTo(11.8, 12.2);
      ctx.lineTo(8.2, 12.2);
      ctx.lineTo(7, 8.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, 2.5);
      ctx.lineTo(10, 6.5);
      ctx.moveTo(17, 7.5);
      ctx.lineTo(13, 8.7);
      ctx.moveTo(14.5, 16);
      ctx.lineTo(11.8, 12.2);
      ctx.moveTo(5.5, 16);
      ctx.lineTo(8.2, 12.2);
      ctx.moveTo(3, 7.5);
      ctx.lineTo(7, 8.7);
      ctx.stroke();
    } else if (k.includes('mus') || k.includes('head') || k.includes('som')) {
      ctx.beginPath();
      ctx.arc(10, 11, 6, Math.PI, 0, false);
      ctx.stroke();
      drawRoundedRect(ctx, 3, 11, 3, 5, 1.2);
      ctx.stroke();
      drawRoundedRect(ctx, 14, 11, 3, 5, 1.2);
      ctx.stroke();
    } else if (k.includes('vol') || k.includes('soc') || k.includes('heart')) {
      drawGlyphVector(ctx, 'heart', 10, 10, 8, stroke, 1.5);
    } else {
      ctx.beginPath();
      ctx.arc(10, 10, 7.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12.8, 7.2);
      ctx.lineTo(10.8, 10.8);
      ctx.lineTo(7.2, 12.8);
      ctx.lineTo(9.2, 9.2);
      ctx.closePath();
      ctx.stroke();
    }
  });
}
