import type {
  HubMatchFixture,
  HubSeasonStatsData,
  LineupPlayer,
  SeasonPlayerStatRow,
  TeamLineupData,
} from './fantacalcioClient';
import {
  resolvePlayerPhotoUrl,
  type PlayerPhotosIndex,
} from './playerPhotos';

export type ExportDatasetCategory = 'probabili' | 'calendario' | 'statistiche';
export type StatsExportScope = 'top60' | 'role_P' | 'role_D' | 'role_C' | 'role_A' | 'all';

export interface GeneratedExportImage {
  id: string;
  filename: string;
  title: string;
  subtitle: string;
  category: ExportDatasetCategory;
  day?: number;
  width: number;
  height: number;
  blob: Blob;
  bytes: Uint8Array;
  dataUrl: string;
}

const TIKTOK_WIDTH = 1080;
const TIKTOK_HEIGHT = 1920;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const FICUP_CANVAS_LOGO_PATH = '/pwa-192x192.png';

const COLOR_NAVY = '#0B1F4D';
const COLOR_GOLD = '#C69214';
const COLOR_GOLD_DARK = '#A8790B';
const COLOR_GOLD_BRIGHT = '#D4AF37';
const COLOR_GOLD_BORDER = '#E5C97B';
const COLOR_GOLD_LIGHT = '#FDE68A';
const COLOR_SLATE_200 = '#E2E8F0';
const COLOR_SLATE_100 = '#F1F5F9';

// ---------- Zero-Dependency CRC-32 & Store ZIP Archive Builder ----------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date = new Date()): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

export function buildZipArchive(files: Array<{ name: string; data: Uint8Array }>): Blob {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = getDosDateTime();

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.data;
    const crc = computeCrc32(data);

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: ArrayBuffer[] = [...localParts, ...centralParts, eocd].map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy.buffer;
  });

  return new Blob(blobParts, { type: 'application/zip' });
}

// ---------- Helpers (CORS-Safe & Drawing) ----------

function slugifyFilePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'item';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  ctx.font = font;
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function loadImageCorsSafe(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 2200);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawCrestOrMonogram(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  teamName: string,
  cx: number,
  cy: number,
  size: number
): void {
  const radius = size / 2;
  ctx.save();
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    try {
      ctx.drawImage(img, cx - radius, cy - radius, size, size);
      ctx.restore();
      return;
    } catch {
      // Fallback to monogram if draw fails
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = COLOR_NAVY;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = COLOR_GOLD;
  ctx.stroke();

  const abbr = (teamName || 'FC')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'FC';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.round(size * 0.36)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(abbr, cx, cy + 1);
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function canvasToGeneratedImage(
  canvas: HTMLCanvasElement,
  meta: Omit<GeneratedExportImage, 'width' | 'height' | 'blob' | 'bytes' | 'dataUrl'>
): Promise<GeneratedExportImage> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Impossibile generare immagine PNG.'));
      },
      'image/png',
      1
    );
  });
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const dataUrl = canvas.toDataURL('image/png');
  return {
    ...meta,
    width: canvas.width,
    height: canvas.height,
    blob,
    bytes,
    dataUrl,
  };
}

function formatDateHeading(dateDay: string): string {
  if (!dateDay) return 'Data da definire';
  const parsed = Date.parse(`${dateDay}T12:00:00Z`);
  if (Number.isNaN(parsed)) return dateDay;
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(parsed));
}

function parseSchemaCounts(schema: string, totalPlayers: number): number[] {
  const digits = schema
    .split(/[^0-9]+/)
    .map((n) => Number.parseInt(n, 10))
    .filter((n) => Number.isInteger(n) && n > 0);
  const outfieldCount = Math.max(0, totalPlayers - 1);
  const sum = digits.reduce((acc, v) => acc + v, 0);

  if (digits.length > 0 && sum === outfieldCount) {
    return [1, ...digits];
  }
  if (totalPlayers === 11) {
    return [1, 4, 3, 3];
  }
  if (totalPlayers <= 1) {
    return totalPlayers === 1 ? [1] : [];
  }
  return [1, outfieldCount];
}

interface ExportPositionedPlayer {
  player: LineupPlayer;
  xPct: number;
  yPct: number;
}

function computePitchExportCoordinates(
  players: LineupPlayer[],
  schema: string
): ExportPositionedPlayer[] {
  if (players.length === 0) return [];
  const lines = parseSchemaCounts(schema, players.length);
  const result: ExportPositionedPlayer[] = [];
  let cursor = 0;

  const lineCount = lines.length;
  for (let lineIdx = 0; lineIdx < lineCount; lineIdx += 1) {
    const count = lines[lineIdx];
    const linePlayers = players.slice(cursor, cursor + count);
    cursor += count;

    let yPct = 86;
    if (lineIdx > 0) {
      const outfieldTotal = Math.max(1, lineCount - 1);
      const outfieldStep = lineIdx - 1;
      yPct = outfieldTotal === 1 ? 44 : 68 - (outfieldStep / (outfieldTotal - 1)) * 50;
    }

    const t = yPct / 100;
    const edgeInset = 13 - t * 8;
    const safePadding = 7.5;
    let minX = edgeInset + safePadding;
    let maxX = 100 - edgeInset - safePadding;

    // Center two forwards closer together toward the middle
    const isTwoStrikersLine =
      lineCount >= 3 && lineIdx === lineCount - 1 && linePlayers.length === 2;
    if (isTwoStrikersLine) {
      minX = 36;
      maxX = 64;
    }

    for (let colIdx = 0; colIdx < linePlayers.length; colIdx += 1) {
      const frac = linePlayers.length === 1 ? 0.5 : colIdx / (linePlayers.length - 1);
      const xPct = minX + frac * (maxX - minX);
      result.push({
        player: linePlayers[colIdx],
        xPct,
        yPct,
      });
    }
  }

  return result;
}

// ---------- 1. SHARED WHITE SOCIAL BACKDROP & TACTICAL SOCCER PITCH ----------

function drawSocialLightBackdrop(
  ctx: CanvasRenderingContext2D,
  centerTint: 'emerald' | 'gold' | 'sky' = 'emerald'
): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, TIKTOK_HEIGHT);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.55, '#FFFFFF');
  bgGrad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, TIKTOK_HEIGHT);

  // Subtle athletic diagonal poster ribbons on white canvas
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(640, 0);
  ctx.lineTo(1080, 0);
  ctx.lineTo(1080, 420);
  ctx.lineTo(420, 420);
  ctx.closePath();
  const topRibbonGrad = ctx.createLinearGradient(520, 0, 1080, 420);
  topRibbonGrad.addColorStop(0, 'rgba(11, 31, 77, 0.015)');
  topRibbonGrad.addColorStop(1, 'rgba(212, 175, 55, 0.045)');
  ctx.fillStyle = topRibbonGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 1520);
  ctx.lineTo(540, 1520);
  ctx.lineTo(300, 1920);
  ctx.lineTo(0, 1920);
  ctx.closePath();
  ctx.fillStyle = 'rgba(11, 31, 77, 0.02)';
  ctx.fill();

  // Subtle editorial dot-matrix accent (top-right & bottom-left)
  ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      ctx.beginPath();
      ctx.arc(964 + col * 14, 114 + row * 14, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle airy top wash
  const topHalo = ctx.createRadialGradient(540, 120, 40, 540, 120, 680);
  topHalo.addColorStop(0, 'rgba(2, 132, 199, 0.05)');
  topHalo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topHalo;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, 760);

  // Subtle center ambient tint
  const centerHalo = ctx.createRadialGradient(540, 960, 40, 540, 960, 650);
  if (centerTint === 'emerald') {
    centerHalo.addColorStop(0, 'rgba(22, 163, 74, 0.045)');
  } else if (centerTint === 'gold') {
    centerHalo.addColorStop(0, 'rgba(198, 146, 20, 0.045)');
  } else {
    centerHalo.addColorStop(0, 'rgba(2, 132, 199, 0.045)');
  }
  centerHalo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = centerHalo;
  ctx.fillRect(0, 320, TIKTOK_WIDTH, 1280);

  // Clean top navy & gold signature bar
  const barGrad = ctx.createLinearGradient(0, 0, TIKTOK_WIDTH, 0);
  barGrad.addColorStop(0, COLOR_NAVY);
  barGrad.addColorStop(0.5, COLOR_GOLD_BRIGHT);
  barGrad.addColorStop(1, COLOR_NAVY);
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, 5);
}

function getRoleBadgeColor(roleCode: string): string {
  const code = (roleCode || '').trim().toUpperCase();
  if (code === 'P') return '#F59E0B';
  if (code === 'D') return '#16A34A';
  if (code === 'C') return '#0284C7';
  if (code === 'A') return '#E11D48';
  return '#64748B';
}

function drawRoleCircleBadge(
  ctx: CanvasRenderingContext2D,
  roleCode: string,
  cx: number,
  cy: number,
  radius: number,
  whiteBorder = true
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = getRoleBadgeColor(roleCode);
  ctx.fill();
  if (whiteBorder) {
    ctx.lineWidth = Math.max(2, radius * 0.22);
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${Math.round(radius * 1.12)}px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((roleCode || '•').slice(0, 1).toUpperCase(), cx, cy + 1);
  ctx.restore();
}

function drawStylishPillBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  alignRight = false
): void {
  const clamped = Math.max(0.08, Math.min(1, ratio));
  const r = h / 2;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();

  const fillW = Math.max(h, Math.round(w * clamped));
  const fillX = alignRight ? x + w - fillW : x;

  const grad = ctx.createLinearGradient(fillX, y, fillX + fillW, y);
  grad.addColorStop(0, '#4ADE80');
  grad.addColorStop(1, '#22C55E');

  drawRoundedRect(ctx, fillX, y, fillW, h, r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

function drawFicupChicMasthead(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  rightStampText: string
): void {
  const marginX = 40;
  const centerY = 54;
  const logoSize = 48;
  const logoR = logoSize / 2;
  const logoCx = marginX + logoR;

  // 1. Gold-rimmed FICUP emblem medallion on left
  ctx.save();
  ctx.shadowColor = 'rgba(11, 31, 77, 0.14)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(logoCx, centerY, logoR, 0, Math.PI * 2);
  ctx.fillStyle = COLOR_NAVY;
  ctx.fill();
  ctx.restore();

  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCx, centerY, logoR - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, logoCx - logoR, centerY - logoR, logoSize, logoSize);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = COLOR_GOLD_LIGHT;
    ctx.font = `900 18px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIC', logoCx, centerY + 1);
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, centerY, logoR, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLOR_GOLD_BRIGHT;
  ctx.stroke();
  ctx.restore();

  // 2. Luxury Brand Signature Lockup ("FANTA ITALIA CUP" + "THE FOOTBALL UNIVERSE ◆ FICUP")
  const brandX = marginX + logoSize + 14;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.font = `900 22px ${FONT_DISPLAY}`;
  ctx.fillStyle = COLOR_NAVY;
  const titleStr = 'FANTA ITALIA CUP';
  ctx.fillText(titleStr, brandX, centerY - 10);
  const titleW = ctx.measureText(titleStr).width;

  ctx.font = `800 11.5px ${FONT_BODY}`;
  ctx.fillStyle = COLOR_GOLD_DARK;
  const subStr = 'THE FOOTBALL UNIVERSE  ◆  FICUP';
  ctx.fillText(subStr, brandX, centerY + 12);
  const subW = ctx.measureText(subStr).width;
  ctx.restore();

  const lockupEndX = brandX + Math.max(titleW, subW) + 18;

  // 3. Right Champagne-Gold Framed Editorial Stamp Pill
  ctx.save();
  ctx.font = `800 13.5px ${FONT_BODY}`;
  const maxPillW = 470;
  const maxStampTextW = maxPillW - 44;
  let stampStr = (rightStampText || 'SERIE A').toUpperCase();
  if (ctx.measureText(stampStr).width > maxStampTextW) {
    while (stampStr.length > 3 && ctx.measureText(`${stampStr}…`).width > maxStampTextW) {
      stampStr = stampStr.slice(0, -1);
    }
    stampStr = `${stampStr}…`;
  }
  const stampTextW = ctx.measureText(stampStr).width;
  const pillW = Math.min(maxPillW, stampTextW + 44);
  const pillH = 34;
  const pillX = TIKTOK_WIDTH - marginX - pillW;
  const pillY = centerY - pillH / 2;

  ctx.shadowColor = 'rgba(11, 31, 77, 0.06)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = COLOR_GOLD_BORDER;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `800 11px ${FONT_BODY}`;
  ctx.fillText('◆', pillX + 14, centerY + 0.5);

  ctx.fillStyle = COLOR_NAVY;
  ctx.font = `800 13.5px ${FONT_BODY}`;
  ctx.fillText(stampStr, pillX + 30, centerY + 0.5);
  ctx.restore();

  // 4. Subtle Gold Connecting Hairline (when space permits)
  const ruleStart = lockupEndX;
  const ruleEnd = pillX - 16;
  if (ruleEnd - ruleStart > 28) {
    ctx.save();
    const ruleGrad = ctx.createLinearGradient(ruleStart, centerY, ruleEnd, centerY);
    ruleGrad.addColorStop(0, 'rgba(212, 175, 55, 0.12)');
    ruleGrad.addColorStop(0.5, 'rgba(212, 175, 55, 0.55)');
    ruleGrad.addColorStop(1, 'rgba(212, 175, 55, 0.12)');
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(ruleStart, centerY - 0.5, ruleEnd - ruleStart, 1);
    ctx.restore();
  }

  // 5. Architectural Bottom Hairline & Center Gold Ornament (y = 92)
  const bottomRuleY = 92;
  ctx.save();
  ctx.fillStyle = COLOR_SLATE_200;
  ctx.fillRect(marginX, bottomRuleY, TIKTOK_WIDTH - marginX * 2, 1);

  ctx.fillStyle = COLOR_GOLD_BRIGHT;
  ctx.fillRect(TIKTOK_WIDTH / 2 - 58, bottomRuleY - 1, 116, 2.5);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(TIKTOK_WIDTH / 2 - 10, bottomRuleY - 4, 20, 8);
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `800 12px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◆', TIKTOK_WIDTH / 2, bottomRuleY + 0.5);
  ctx.restore();
}

function drawChicFooterRule(
  ctx: CanvasRenderingContext2D,
  y: number,
  primaryText: string,
  secondaryText?: string
): void {
  const marginX = 48;
  ctx.save();
  ctx.fillStyle = COLOR_SLATE_200;
  ctx.fillRect(marginX, y, TIKTOK_WIDTH - marginX * 2, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(TIKTOK_WIDTH / 2 - 14, y - 4, 28, 8);
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `800 12px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◆', TIKTOK_WIDTH / 2, y + 0.5);

  ctx.fillStyle = COLOR_NAVY;
  ctx.font = `800 20px ${FONT_DISPLAY}`;
  ctx.fillText(primaryText, TIKTOK_WIDTH / 2, y + 28);

  if (secondaryText) {
    ctx.fillStyle = '#64748B';
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillText(secondaryText, TIKTOK_WIDTH / 2, y + 54);
  }
  ctx.restore();
}

function drawTopWeightedCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number
): void {
  const diameter = radius * 2;
  // Replicate CSS: object-cover object-top scale-110
  const coverScale =
    Math.max(diameter / img.naturalWidth, diameter / img.naturalHeight) * 1.1;
  const drawW = img.naturalWidth * coverScale;
  const drawH = img.naturalHeight * coverScale;
  const drawX = cx - drawW / 2;
  const drawY = Math.min(cy - radius, cy - radius - (drawH - diameter) * 0.06);
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawTacticalPitch(
  ctx: CanvasRenderingContext2D,
  pitchX: number,
  pitchY: number,
  pitchW: number,
  pitchH: number,
  team: TeamLineupData,
  sideLabel: 'CASA' | 'TRASFERTA',
  playerPhotosMap: Map<string, HTMLImageElement | null>
): void {
  // Exact scale of SVG viewBox="0 0 400 450"
  const sX = pitchW / 400;
  const sY = pitchH / 450;
  const px = (x: number) => pitchX + x * sX;
  const py = (y: number) => pitchY + y * sY;

  const traceTrapezoid = () => {
    ctx.beginPath();
    ctx.moveTo(px(48), py(14));
    ctx.lineTo(px(352), py(14));
    ctx.lineTo(px(388), py(434));
    ctx.lineTo(px(12), py(434));
    ctx.closePath();
  };

  // Bottom 3D lip: points="12,434 388,434 384,444 16,444"
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px(12), py(434));
  ctx.lineTo(px(388), py(434));
  ctx.lineTo(px(384), py(444));
  ctx.lineTo(px(16), py(444));
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 54, 28, 0.6)';
  ctx.fill();
  ctx.restore();

  // Main turf trapezoid with crisp daylight depth shadow over white background
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  traceTrapezoid();
  const turfGrad = ctx.createLinearGradient(0, py(14), 0, py(434));
  turfGrad.addColorStop(0, '#14532D');
  turfGrad.addColorStop(0.5, '#166534');
  turfGrad.addColorStop(1, '#15803D');
  ctx.fillStyle = turfGrad;
  ctx.fill();
  ctx.restore();

  // Clipped mow stripes (opacity 0.14 at y = 14, 104, 194, 284, 374 height 45)
  ctx.save();
  traceTrapezoid();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (const stripeY of [14, 104, 194, 284, 374]) {
    ctx.fillRect(px(0), py(stripeY), 400 * sX, 45 * sY);
  }
  ctx.restore();

  // Crisp outer trapezoid stroke (#FFFFFF opacity 0.85 width 2.5)
  ctx.save();
  traceTrapezoid();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5 * sX;
  ctx.stroke();
  ctx.restore();

  // Exact SVG field markings (#FFFFFF opacity 0.65 width 1.75)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.75 * sX;

  traceTrapezoid();
  ctx.stroke();

  // Top penalty area: 125,14 275,14 282,78 118,78
  ctx.beginPath();
  ctx.moveTo(px(125), py(14));
  ctx.lineTo(px(275), py(14));
  ctx.lineTo(px(282), py(78));
  ctx.lineTo(px(118), py(78));
  ctx.closePath();
  ctx.stroke();

  // Top 6-yard box: 164,14 236,14 238,38 162,38
  ctx.beginPath();
  ctx.moveTo(px(164), py(14));
  ctx.lineTo(px(236), py(14));
  ctx.lineTo(px(238), py(38));
  ctx.lineTo(px(162), py(38));
  ctx.closePath();
  ctx.stroke();

  // Halfway line: (30,218) -> (370,218)
  ctx.beginPath();
  ctx.moveTo(px(30), py(218));
  ctx.lineTo(px(370), py(218));
  ctx.stroke();

  // Center circle ellipse: cx=200 cy=218 rx=52 ry=38
  ctx.beginPath();
  ctx.ellipse(px(200), py(218), 52 * sX, 38 * sY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Center dot: cx=200 cy=218 r=2.5
  ctx.beginPath();
  ctx.arc(px(200), py(218), 2.5 * sX, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  // Bottom penalty area: 104,360 296,360 304,434 96,434
  ctx.beginPath();
  ctx.moveTo(px(104), py(360));
  ctx.lineTo(px(296), py(360));
  ctx.lineTo(px(304), py(434));
  ctx.lineTo(px(96), py(434));
  ctx.closePath();
  ctx.stroke();

  // Bottom 6-yard box: 154,402 246,402 248,434 152,434
  ctx.beginPath();
  ctx.moveTo(px(154), py(402));
  ctx.lineTo(px(246), py(402));
  ctx.lineTo(px(248), py(434));
  ctx.lineTo(px(152), py(434));
  ctx.closePath();
  ctx.stroke();

  // Bottom penalty arc: M 155 360 Q 200 334 245 360
  ctx.beginPath();
  ctx.moveTo(px(155), py(360));
  ctx.quadraticCurveTo(px(200), py(334), px(245), py(360));
  ctx.stroke();

  ctx.restore();

  // Draw 11 Starting Players at exact CSS coordinates (left: xPct%, top: yPct%)
  // Mobile proportional sizing: 52px on ~390px viewport -> 136px diameter (radius = 68px) on 1080px
  const positioned = computePitchExportCoordinates(team.players, team.formationSchema);
  const ringColor = sideLabel === 'CASA' ? '#D4AF37' : '#38BDF8';
  const pillNumberBg = sideLabel === 'CASA' ? '#0B1F4D' : '#0284C7';
  const radius = 68;

  for (const pos of positioned) {
    const cx = pitchX + (pos.xPct / 100) * pitchW;
    const cy = pitchY + (pos.yPct / 100) * pitchH;

    const photoImg = playerPhotosMap.get(pos.player.name) ?? null;
    const jerseyNum = pos.player.number || String(pos.player.formationPlace);
    const hasPhoto = Boolean(photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0);

    // Circle shadow + portrait or number fallback
    ctx.save();
    ctx.shadowColor = 'rgba(2, 6, 23, 0.55)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;

    if (hasPhoto && photoImg) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      drawTopWeightedCoverImage(ctx, photoImg, cx, cy, radius);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sideLabel === 'CASA' ? '#0B1F4D' : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = sideLabel === 'CASA' ? '#FFFFFF' : '#0B1F4D';
      ctx.font = `800 34px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jerseyNum, cx, cy + 1);
      ctx.restore();
    }

    // Mini jersey badge at bottom-right when photo is displayed
    if (hasPhoto && jerseyNum) {
      const badgeX = cx + radius * 0.72;
      const badgeY = cy + radius * 0.72;
      ctx.save();
      ctx.shadowColor = 'rgba(2, 6, 23, 0.45)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 22, 0, Math.PI * 2);
      ctx.fillStyle = pillNumberBg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = sideLabel === 'CASA' ? '#FDE68A' : '#FFFFFF';
      ctx.font = `800 20px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jerseyNum, badgeX, badgeY + 1);
      ctx.restore();
    }

    // High-contrast social sports nameplate (uppercase display look)
    ctx.save();
    let displayName = (pos.player.name || '').toUpperCase();
    ctx.font = `800 21px ${FONT_DISPLAY}`;
    const maxNameW = 202;
    if (ctx.measureText(displayName).width > maxNameW) {
      while (displayName.length > 3 && ctx.measureText(`${displayName}…`).width > maxNameW) {
        displayName = displayName.slice(0, -1);
      }
      displayName = `${displayName}…`;
    }
    const textW = ctx.measureText(displayName).width;
    const pillW = Math.max(98, textW + 30);
    const pillH = 38;
    const pillX = cx - pillW / 2;
    const pillY = cy + radius + 10;

    ctx.shadowColor = 'rgba(11, 31, 77, 0.48)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
    const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
    pillGrad.addColorStop(0, 'rgba(11, 31, 77, 0.97)');
    pillGrad.addColorStop(1, 'rgba(15, 23, 42, 0.97)');
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle =
      sideLabel === 'CASA' ? 'rgba(212, 175, 55, 0.58)' : 'rgba(56, 189, 248, 0.58)';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = `800 21px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, cx, pillY + pillH / 2 + 1);
    ctx.restore();
  }
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
): number {
  let str = text || '';
  if (maxWidth > 0 && ctx.measureText(str).width > maxWidth) {
    while (str.length > 1 && ctx.measureText(`${str}…`).width > maxWidth) {
      str = str.slice(0, -1);
    }
    str = `${str}…`;
  }
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  return ctx.measureText(str).width;
}

function drawMiniPlayerThumb(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  playerName: string,
  shirtNumber: string | null | undefined,
  cx: number,
  cy: number,
  size: number,
  darkTheme = true
): void {
  const r = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = darkTheme ? 'rgba(255, 255, 255, 0.12)' : COLOR_SLATE_100;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = darkTheme ? 'rgba(255, 255, 255, 0.25)' : COLOR_SLATE_200;
  ctx.stroke();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    ctx.clip();
    drawTopWeightedCoverImage(ctx, img, cx, cy, r);
    ctx.restore();
    return;
  }
  ctx.restore();

  const initials = (playerName || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  ctx.save();
  ctx.fillStyle = darkTheme ? '#FDE68A' : COLOR_NAVY;
  ctx.font = `700 ${Math.round(size * 0.36)}px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shirtNumber || initials || '•', cx, cy + 1);
  ctx.restore();
}

// ---------- 2. PROBABILI TEAM SLIDE (1080×1920 Social Story + Exact Identical Pitch) ----------

async function renderProbabiliTeamSlide(
  match: HubMatchFixture,
  team: TeamLineupData,
  sideLabel: 'CASA' | 'TRASFERTA',
  opponentName: string,
  _opponentCrestUrl: string | null,
  day: number,
  _seasonLabel: string,
  slideNum: number,
  totalSlides: number,
  photosIndex?: PlayerPhotosIndex | null
): Promise<GeneratedExportImage> {
  const canvas = document.createElement('canvas');
  canvas.width = TIKTOK_WIDTH;
  canvas.height = TIKTOK_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D non supportato.');

  // Preload FICUP emblem + home & away crests + starters, bench (first 12), and top 2 runoffs photos
  const [ficupLogoImg, homeCrest, awayCrest] = await Promise.all([
    loadImageCorsSafe(FICUP_CANVAS_LOGO_PATH),
    loadImageCorsSafe(match.homeTeam.crestUrl),
    loadImageCorsSafe(match.awayTeam.crestUrl),
  ]);
  const teamCrest = sideLabel === 'CASA' ? homeCrest : awayCrest;

  const photoNamesToLoad = new Map<string, string>();
  const registerPhoto = (playerName: string, shirtNumber?: string | null) => {
    if (!playerName || photoNamesToLoad.has(playerName)) return;
    const url = resolvePlayerPhotoUrl(photosIndex || null, {
      teamName: team.teamName,
      playerName,
      shirtNumber,
    });
    if (url) photoNamesToLoad.set(playerName, url);
  };

  for (const p of team.players) registerPhoto(p.name, p.number);
  for (const b of team.benched.slice(0, 12)) registerPhoto(b.name, b.number);
  for (const r of team.runoffs.slice(0, 2)) {
    registerPhoto(r.leftPlayer);
    if (r.rightPlayer) registerPhoto(r.rightPlayer);
  }

  const playerPhotosMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    Array.from(photoNamesToLoad.entries()).map(async ([name, url]) => {
      playerPhotosMap.set(name, await loadImageCorsSafe(url));
    })
  );

  // 1. Crisp White Social Canvas Backdrop
  drawSocialLightBackdrop(ctx, 'emerald');

  // 2. Chic FICUP Top Signature Masthead (y = 22..92)
  const dateText = formatDateHeading(match.dateDay);
  const stampLabel = match.timeLabel
    ? `${day}ª GIORNATA · ${dateText} · ${match.timeLabel}`
    : `${day}ª GIORNATA · ${dateText}`;
  drawFicupChicMasthead(ctx, ficupLogoImg, stampLabel);

  // 3. Pro Social Matchday Poster Header (y = 94..334) — box-free editorial sports poster
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 94, TIKTOK_WIDTH, 240);
  ctx.clip();

  // Giant subtle team crest watermark + giant schema watermark on white backdrop
  if (teamCrest && teamCrest.naturalWidth > 0 && teamCrest.naturalHeight > 0) {
    ctx.save();
    ctx.globalAlpha = 0.065;
    ctx.drawImage(teamCrest, 660, 74, 300, 300);
    ctx.restore();
  }
  if (team.formationSchema) {
    ctx.save();
    ctx.fillStyle = COLOR_NAVY;
    ctx.globalAlpha = 0.032;
    ctx.font = `900 144px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.formationSchema, TIKTOK_WIDTH - 32, 232);
    ctx.restore();
  }
  ctx.restore();

  // Floating sleek Matchup Pill Ticker (y = 104..150, centered)
  const tkW = 740;
  const tkH = 44;
  const tkX = (TIKTOK_WIDTH - tkW) / 2;
  const tkY = 104;
  const tkMidY = tkY + tkH / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(11, 31, 77, 0.055)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 2;
  drawRoundedRect(ctx, tkX, tkY, tkW, tkH, tkH / 2);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = COLOR_SLATE_200;
  ctx.stroke();
  ctx.restore();

  drawCrestOrMonogram(ctx, homeCrest, match.homeTeam.name, tkX + 32, tkMidY, 32);
  drawCrestOrMonogram(ctx, awayCrest, match.awayTeam.name, tkX + tkW - 32, tkMidY, 32);

  const hasScore =
    match.status !== 'PREMATCH' &&
    match.homeTeam.score !== null &&
    match.awayTeam.score !== null;
  const centerLabel = hasScore ? `${match.homeTeam.score} - ${match.awayTeam.score}` : 'VS';

  drawRoundedRect(ctx, TIKTOK_WIDTH / 2 - 44, tkMidY - 15, 88, 30, 15);
  ctx.fillStyle = hasScore ? COLOR_NAVY : '#FFFBEB';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = hasScore ? COLOR_GOLD_BRIGHT : COLOR_GOLD_BORDER;
  ctx.stroke();

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = hasScore ? '#FFFFFF' : '#92400E';
  ctx.font = `900 18px ${FONT_MONO}`;
  ctx.fillText(centerLabel, TIKTOK_WIDTH / 2, tkMidY + 1);

  ctx.font = `800 20px ${FONT_DISPLAY}`;
  ctx.fillStyle = sideLabel === 'CASA' ? COLOR_NAVY : '#64748B';
  drawTruncatedText(ctx, match.homeTeam.name.toUpperCase(), tkX + 58, tkMidY + 1, 240, 'left');

  ctx.fillStyle = sideLabel === 'TRASFERTA' ? COLOR_NAVY : '#64748B';
  drawTruncatedText(ctx, match.awayTeam.name.toUpperCase(), tkX + tkW - 58, tkMidY + 1, 240, 'right');
  ctx.restore();

  // Open Hero Team Lockup (y = 162..326) — Giant Poster Typography, ZERO heavy outer PC card
  const accentFill = sideLabel === 'CASA' ? COLOR_NAVY : '#0284C7';
  const accentRim = sideLabel === 'CASA' ? COLOR_GOLD_BRIGHT : '#38BDF8';
  const crestCx = 104;
  const crestCy = 242;

  ctx.save();
  ctx.shadowColor = 'rgba(11, 31, 77, 0.14)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(crestCx, crestCy, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = sideLabel === 'CASA' ? COLOR_GOLD_BORDER : '#BAE6FD';
  ctx.stroke();
  ctx.restore();
  drawCrestOrMonogram(ctx, teamCrest, team.teamName, crestCx, crestCy, 86);

  // Starting XI pill + Giant Uppercase Team Title + Coach/Opponent subtitle
  const heroX = 182;
  const tagText = `◆  STARTING XI  ·  ${sideLabel}`;
  ctx.save();
  ctx.font = `800 15px ${FONT_BODY}`;
  const tagW = ctx.measureText(tagText).width + 30;
  drawRoundedRect(ctx, heroX, 174, tagW, 28, 14);
  ctx.fillStyle = accentFill;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = accentRim;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = sideLabel === 'CASA' ? COLOR_GOLD_LIGHT : '#FFFFFF';
  ctx.fillText(tagText, heroX + 15, 189);

  // Giant bold social team title
  ctx.fillStyle = COLOR_NAVY;
  ctx.font = `900 50px ${FONT_DISPLAY}`;
  drawTruncatedText(ctx, team.teamName.toUpperCase(), heroX, 238, 588, 'left');

  // Coach + Opponent subtitle
  ctx.fillStyle = '#475569';
  ctx.font = `700 20px ${FONT_BODY}`;
  drawTruncatedText(
    ctx,
    `All. ${team.coach || 'Da definire'}  ◆  vs ${opponentName}`,
    heroX,
    292,
    588,
    'left'
  );
  ctx.restore();

  // Right Athletic Chamfered MODULO Shield (x = 796..1040, y = 184..298)
  const modW = 240;
  const modH = 112;
  const modX = TIKTOK_WIDTH - 40 - modW;
  const modY = 184;
  const chamfer = 18;

  const traceChamferedShield = (pad = 0) => {
    const x1 = modX + pad;
    const y1 = modY + pad;
    const x2 = modX + modW - pad;
    const y2 = modY + modH - pad;
    const c = Math.max(8, chamfer - pad);
    ctx.beginPath();
    ctx.moveTo(x1 + c, y1);
    ctx.lineTo(x2, y1);
    ctx.lineTo(x2, y2 - c);
    ctx.lineTo(x2 - c, y2);
    ctx.lineTo(x1, y2);
    ctx.lineTo(x1, y1 + c);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(11, 31, 77, 0.2)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  traceChamferedShield(0);
  const modGrad = ctx.createLinearGradient(modX, modY, modX + modW, modY + modH);
  modGrad.addColorStop(0, COLOR_NAVY);
  modGrad.addColorStop(1, '#16347A');
  ctx.fillStyle = modGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceChamferedShield(4.5);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLOR_GOLD_BRIGHT;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLOR_GOLD_LIGHT;
  ctx.font = `800 14px ${FONT_BODY}`;
  ctx.fillText('◆  MODULO TATTICO', modX + modW / 2, modY + 30);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 44px ${FONT_MONO}`;
  ctx.fillText(team.formationSchema || 'N.D.', modX + modW / 2, modY + 74);
  ctx.restore();

  // 5. Full-Width 3D Perspective Pitch (y = 338..1553, 1080×1215 = exact 400:450 Hub pitch match)
  const pitchY = 338;
  const pitchH = 1215;
  drawTacticalPitch(ctx, 0, pitchY, TIKTOK_WIDTH, pitchH, team, sideLabel, playerPhotosMap);

  // 6. Box-Free Editorial Panchina & Ballottaggi Band (y = 1562..1858)
  // Top gold ornament divider rule directly below pitch
  ctx.save();
  ctx.fillStyle = COLOR_SLATE_200;
  ctx.fillRect(40, 1564, TIKTOK_WIDTH - 80, 1);
  ctx.fillStyle = COLOR_GOLD_BRIGHT;
  ctx.fillRect(TIKTOK_WIDTH / 2 - 58, 1563, 116, 2.5);
  ctx.restore();

  const bandX = 40;
  const bandW = TIKTOK_WIDTH - 80;

  // Panchina (3 clean open columns, up to 12 players)
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD_DARK;
  ctx.font = `900 16px ${FONT_BODY}`;
  ctx.fillText(`◆  A DISPOSIZIONE · PANCHINA (${team.benched.length})`, bandX, 1576);

  const benchItems = team.benched.slice(0, 12);
  if (benchItems.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 18px ${FONT_BODY}`;
    ctx.fillText('Nessun panchinaro indicato', bandX, 1606);
  } else {
    const colCount = 3;
    const colGap = 20;
    const colW = (bandW - colGap * (colCount - 1)) / colCount;
    const rowH = 31;
    const startBenchY = 1604;

    for (let i = 0; i < benchItems.length; i += 1) {
      const b = benchItems[i];
      const col = i % colCount;
      const row = Math.floor(i / colCount);
      const bx = bandX + col * (colW + colGap);
      const by = startBenchY + row * rowH;

      const photo = playerPhotosMap.get(b.name) ?? null;
      drawMiniPlayerThumb(ctx, photo, b.name, b.number, bx + 13, by + 13, 26, false);

      let curX = bx + 33;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      if (b.number) {
        ctx.font = `800 17px ${FONT_MONO}`;
        ctx.fillStyle = COLOR_NAVY;
        ctx.fillText(b.number, curX, by + 13);
        curX += ctx.measureText(b.number).width + 7;
      }

      ctx.font = `700 18px ${FONT_BODY}`;
      ctx.fillStyle = '#1E293B';
      const maxTextW = Math.max(55, bx + colW - curX);
      drawTruncatedText(ctx, b.name, curX, by + 13, maxTextW, 'left');
    }
  }
  ctx.restore();

  // Crisp subtle divider between Panchina & Ballottaggi
  ctx.fillStyle = COLOR_SLATE_200;
  ctx.fillRect(bandX, 1734, bandW, 1);

  // Ballottaggi strip with clean open duel pills + vibrant lime-green bars & %
  const balY = 1744;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD_DARK;
  ctx.font = `900 16px ${FONT_BODY}`;
  ctx.fillText(`◆  BALLOTTAGGI CHIAVE (${team.runoffs.length})`, bandX, balY);

  if (team.runoffs.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 18px ${FONT_BODY}`;
    ctx.fillText('Nessun ballottaggio segnalato', bandX, balY + 28);
  } else {
    const visibleRunoffs = team.runoffs.slice(0, 2);
    const cardGap = 16;
    const cardW = visibleRunoffs.length === 1 ? bandW : (bandW - cardGap) / 2;
    const cardY = balY + 26;
    const cardH = 66;

    for (let i = 0; i < visibleRunoffs.length; i += 1) {
      const r = visibleRunoffs[i];
      const cxCard = bandX + i * (cardW + cardGap);

      drawRoundedRect(ctx, cxCard, cardY, cardW, cardH, 33);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = COLOR_SLATE_200;
      ctx.stroke();

      if (r.leftPct !== null && r.rightPct !== null && r.rightPlayer) {
        const leftPhoto = playerPhotosMap.get(r.leftPlayer) ?? null;
        const rightPhoto = playerPhotosMap.get(r.rightPlayer) ?? null;

        drawMiniPlayerThumb(
          ctx,
          leftPhoto,
          r.leftPlayer,
          null,
          cxCard + 33,
          cardY + cardH / 2,
          40,
          false
        );
        drawMiniPlayerThumb(
          ctx,
          rightPhoto,
          r.rightPlayer,
          null,
          cxCard + cardW - 33,
          cardY + cardH / 2,
          40,
          false
        );

        const innerLeftX = cxCard + 62;
        const innerRightX = cxCard + cardW - 62;
        const halfTextW = Math.max(60, (cardW - 136) / 2);

        // Player names above bars
        ctx.textBaseline = 'middle';
        ctx.font = `800 18px ${FONT_BODY}`;
        ctx.fillStyle = COLOR_NAVY;
        drawTruncatedText(ctx, r.leftPlayer, innerLeftX, cardY + 22, halfTextW, 'left');
        drawTruncatedText(ctx, r.rightPlayer, innerRightX, cardY + 22, halfTextW, 'right');

        // Symmetrical vibrant lime-green pill bars + bold green percentages matching reference
        const barW = Math.min(110, Math.max(64, halfTextW - 52));
        const barH = 11;
        const barY = cardY + 40;

        drawStylishPillBar(ctx, innerLeftX, barY, barW, barH, r.leftPct / 100, false);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#16A34A';
        ctx.font = `800 17px ${FONT_MONO}`;
        ctx.fillText(`${r.leftPct}%`, innerLeftX + barW + 8, barY + barH / 2 + 1);

        drawStylishPillBar(
          ctx,
          innerRightX - barW,
          barY,
          barW,
          barH,
          r.rightPct / 100,
          true
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = '#16A34A';
        ctx.fillText(`${r.rightPct}%`, innerRightX - barW - 8, barY + barH / 2 + 1);
      } else {
        const leftPhoto = playerPhotosMap.get(r.leftPlayer) ?? null;
        drawMiniPlayerThumb(
          ctx,
          leftPhoto,
          r.leftPlayer,
          null,
          cxCard + 32,
          cardY + cardH / 2,
          36,
          false
        );
        ctx.textBaseline = 'middle';
        ctx.font = `700 18px ${FONT_BODY}`;
        ctx.fillStyle = COLOR_NAVY;
        drawTruncatedText(ctx, r.raw, cxCard + 60, cardY + cardH / 2, cardW - 84, 'left');
      }
    }
  }
  ctx.restore();

  // Subtle chic bottom signature inside TikTok safe bounds (y = 1880)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748B';
  ctx.font = `700 15px ${FONT_BODY}`;
  const venueSuffix = match.venue
    ? `  ◆  ${match.venue}${match.city ? ` (${match.city})` : ''}`
    : '  ◆  HUB FANTACALCIO SERIE A';
  drawTruncatedText(ctx, `FANTA ITALIA CUP${venueSuffix}`, TIKTOK_WIDTH / 2, 1880, 940, 'center');
  ctx.restore();

  const filename = `g${String(day).padStart(2, '0')}_probabili_${String(slideNum).padStart(
    2,
    '0'
  )}_${slugifyFilePart(team.teamName)}_${sideLabel.toLowerCase()}.png`;

  return canvasToGeneratedImage(canvas, {
    id: `probabili-${day}-${match.matchId}-${sideLabel.toLowerCase()}`,
    filename,
    title: `${team.teamName} (${sideLabel === 'CASA' ? 'Casa' : 'Trasferta'}) • Probabile Formazione`,
    subtitle: `vs ${opponentName} • ${day}ª Giornata (Slide ${slideNum}/${totalSlides})`,
    category: 'probabili',
    day,
  });
}

export async function renderProbabiliMatchPng(
  match: HubMatchFixture,
  day: number,
  seasonLabel: string,
  _indexInDay: number,
  photosIndex?: PlayerPhotosIndex | null
): Promise<GeneratedExportImage[]> {
  if (!match.lineup) return [];

  const slides: GeneratedExportImage[] = [];

  // Slide 1: Casa
  if (match.lineup.homeTeam) {
    slides.push(
      await renderProbabiliTeamSlide(
        match,
        match.lineup.homeTeam,
        'CASA',
        match.awayTeam.name,
        match.awayTeam.crestUrl,
        day,
        seasonLabel,
        1,
        2,
        photosIndex
      )
    );
  }

  // Slide 2: Trasferta
  if (match.lineup.awayTeam) {
    slides.push(
      await renderProbabiliTeamSlide(
        match,
        match.lineup.awayTeam,
        'TRASFERTA',
        match.homeTeam.name,
        match.homeTeam.crestUrl,
        day,
        seasonLabel,
        2,
        2,
        photosIndex
      )
    );
  }

  return slides;
}

// ---------- 3. CALENDARIO E RISULTATI PNG (1080×1920 Social Broadcast 9:16) ----------

export async function renderCalendarDayPng(
  day: number,
  seasonLabel: string,
  fixtures: HubMatchFixture[]
): Promise<GeneratedExportImage | null> {
  if (fixtures.length === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = TIKTOK_WIDTH;
  canvas.height = TIKTOK_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D non supportato.');

  // Preload FICUP emblem + unique crests
  const crestMap = new Map<string, HTMLImageElement | null>();
  const uniqueUrls = new Set<string>();
  for (const m of fixtures) {
    if (m.homeTeam.crestUrl) uniqueUrls.add(m.homeTeam.crestUrl);
    if (m.awayTeam.crestUrl) uniqueUrls.add(m.awayTeam.crestUrl);
  }
  const [ficupLogoImg] = await Promise.all([
    loadImageCorsSafe(FICUP_CANVAS_LOGO_PATH),
    ...Array.from(uniqueUrls).map(async (url) => {
      crestMap.set(url, await loadImageCorsSafe(url));
    }),
  ]);

  // Crisp White Editorial Backdrop
  drawSocialLightBackdrop(ctx, 'gold');

  // Chic FICUP Top Signature Masthead (y = 22..92)
  drawFicupChicMasthead(ctx, ficupLogoImg, `SERIE A · STAGIONE ${seasonLabel}`);

  // Editorial Headline Row (y = 108..194)
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_NAVY;
  ctx.font = `900 40px ${FONT_DISPLAY}`;
  drawTruncatedText(ctx, `${day}ª Giornata · Calendario & Risultati`, 48, 110, 770, 'left');

  ctx.fillStyle = '#64748B';
  ctx.font = `600 19px ${FONT_BODY}`;
  ctx.fillText('Programma ufficiale delle sfide di Serie A', 48, 160);

  // Right Navy-Gold Count Plaque
  const badgeW = 176;
  const badgeH = 54;
  const badgeX = TIKTOK_WIDTH - 48 - badgeW;
  const badgeY = 116;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 16);
  ctx.fillStyle = COLOR_NAVY;
  ctx.fill();
  drawRoundedRect(ctx, badgeX + 3.5, badgeY + 3.5, badgeW - 7, badgeH - 7, 13);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLOR_GOLD_LIGHT;
  ctx.font = `800 19px ${FONT_MONO}`;
  ctx.fillText(`${fixtures.length} PARTITE`, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // Match cards container (y = 204..1772, 10 matches × 146px + 12px gap)
  const displayMatches = fixtures.slice(0, 10);
  const cardH = 146;
  const cardGap = 12;
  let cardY = 204;

  for (const m of displayMatches) {
    const hasScore =
      m.status !== 'PREMATCH' && m.homeTeam.score !== null && m.awayTeam.score !== null;
    const isFinal = m.status === 'FULL' || m.status === 'FINISHED' || m.status === 'PLAYED';
    const isLive = m.status === 'LIVE' || m.status === 'IN_PLAY';

    ctx.save();
    ctx.shadowColor = 'rgba(11, 31, 77, 0.055)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 2;
    drawRoundedRect(ctx, 44, cardY, TIKTOK_WIDTH - 88, cardH, 20);
    ctx.fillStyle = isLive ? '#FFF5F6' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isLive
      ? '#FECDD3'
      : isFinal
        ? '#CBD5E1'
        : COLOR_SLATE_200;
    ctx.stroke();
    ctx.restore();

    // Subtle left architectural status bar
    ctx.save();
    drawRoundedRect(ctx, 44, cardY + 22, 4.5, cardH - 44, 2);
    ctx.fillStyle = isLive ? '#E11D48' : isFinal ? '#16A34A' : COLOR_GOLD_BRIGHT;
    ctx.fill();
    ctx.restore();

    const mainRowY = cardY + 54;

    // Time & Status on left
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR_NAVY;
    ctx.font = `800 21px ${FONT_MONO}`;
    ctx.fillText(m.timeLabel || '--:--', 68, mainRowY - 12);

    const statusText = isFinal ? 'FINALE' : isLive ? 'LIVE' : 'PROSSIMA';
    ctx.fillStyle = isFinal ? '#16A34A' : isLive ? '#E11D48' : COLOR_GOLD_DARK;
    ctx.font = `800 15px ${FONT_BODY}`;
    ctx.fillText(statusText, 68, mainRowY + 14);
    ctx.restore();

    // Center Matchup Row
    const matchupCenterX = 595;
    const homeImg = m.homeTeam.crestUrl ? crestMap.get(m.homeTeam.crestUrl) ?? null : null;
    const awayImg = m.awayTeam.crestUrl ? crestMap.get(m.awayTeam.crestUrl) ?? null : null;

    // Home crest + name
    drawCrestOrMonogram(ctx, homeImg, m.homeTeam.name, matchupCenterX - 88, mainRowY, 48);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR_NAVY;
    ctx.font = `800 24px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, m.homeTeam.name, matchupCenterX - 122, mainRowY, 275, 'right');

    // Score or VS capsule (with gold hairline border)
    drawRoundedRect(ctx, matchupCenterX - 50, mainRowY - 22, 100, 44, 12);
    ctx.fillStyle = hasScore ? COLOR_NAVY : '#FFFBEB';
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = hasScore ? COLOR_GOLD_BRIGHT : COLOR_GOLD_BORDER;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = hasScore ? '#FFFFFF' : '#92400E';
    ctx.font = `900 26px ${FONT_MONO}`;
    ctx.fillText(
      hasScore ? `${m.homeTeam.score} - ${m.awayTeam.score}` : 'VS',
      matchupCenterX,
      mainRowY + 1
    );

    // Away crest + name
    drawCrestOrMonogram(ctx, awayImg, m.awayTeam.name, matchupCenterX + 88, mainRowY, 48);
    ctx.fillStyle = COLOR_NAVY;
    ctx.font = `800 24px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, m.awayTeam.name, matchupCenterX + 122, mainRowY, 275, 'left');
    ctx.restore();

    // Subtle hairline inside card
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(68, cardY + cardH - 46, TIKTOK_WIDTH - 136, 1.5);

    // Bottom detail line: Goal scorers or Venue/Date
    const goalParts: string[] = [];
    if (hasScore && (m.homeTeam.goals.length > 0 || m.awayTeam.goals.length > 0)) {
      const hStr = m.homeTeam.goals
        .map((g) => `${g.formatName || g.playerName}${g.minute ? ` ${g.minute}'` : ''}`)
        .join(', ');
      const aStr = m.awayTeam.goals
        .map((g) => `${g.formatName || g.playerName}${g.minute ? ` ${g.minute}'` : ''}`)
        .join(', ');
      if (hStr) goalParts.push(`${m.homeTeam.shortName}: ${hStr}`);
      if (aStr) goalParts.push(`${m.awayTeam.shortName}: ${aStr}`);
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (goalParts.length > 0) {
      ctx.fillStyle = '#334155';
      ctx.font = `600 17px ${FONT_BODY}`;
      drawTruncatedText(
        ctx,
        `Marcatori: ${goalParts.join('  ·  ')}`,
        matchupCenterX,
        cardY + cardH - 23,
        840,
        'center'
      );
    } else {
      const dateStr = formatDateHeading(m.dateDay);
      const subDetail = m.venue ? `${dateStr}  ·  ${m.venue}` : dateStr;
      ctx.fillStyle = '#64748B';
      ctx.font = `500 17px ${FONT_BODY}`;
      drawTruncatedText(ctx, subDetail, matchupCenterX, cardY + cardH - 23, 840, 'center');
    }
    ctx.restore();

    cardY += cardH + cardGap;
  }

  // Chic Architectural Footer (y = 1796..1860)
  drawChicFooterRule(
    ctx,
    1798,
    'FANTA ITALIA CUP  ◆  HUB FANTACALCIO SERIE A',
    `Calendario Ufficiale ${day}ª Giornata`
  );

  const filename = `g${String(day).padStart(2, '0')}_calendario_risultati_tiktok.png`;

  return canvasToGeneratedImage(canvas, {
    id: `calendario-${day}`,
    filename,
    title: `Calendario ${day}ª Giornata Serie A`,
    subtitle: `${fixtures.length} partite • ${seasonLabel}`,
    category: 'calendario',
    day,
  });
}

// ---------- 4. STATISTICHE STAGIONALI PNGs (1080×1920 Social Top Performers Leaderboard) ----------

function formatDecimalStat(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '-';
  return val.toFixed(2);
}

function getScopePlayers(stats: HubSeasonStatsData, scope: StatsExportScope): {
  players: SeasonPlayerStatRow[];
  scopeLabel: string;
} {
  if (scope === 'top60') {
    return {
      players: stats.players.slice(0, 60),
      scopeLabel: 'Top 60 Magic Punti',
    };
  }
  if (scope === 'role_P') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'P'),
      scopeLabel: 'Classifica Portieri',
    };
  }
  if (scope === 'role_D') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'D'),
      scopeLabel: 'Classifica Difensori',
    };
  }
  if (scope === 'role_C') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'C'),
      scopeLabel: 'Classifica Centrocampisti',
    };
  }
  if (scope === 'role_A') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'A'),
      scopeLabel: 'Classifica Attaccanti',
    };
  }
  return {
    players: stats.players,
    scopeLabel: 'Tutti i Calciatori',
  };
}

export async function renderSeasonStatsPngs(
  stats: HubSeasonStatsData,
  scope: StatsExportScope = 'top60',
  photosIndex?: PlayerPhotosIndex | null
): Promise<GeneratedExportImage[]> {
  const { players, scopeLabel } = getScopePlayers(stats, scope);
  if (players.length === 0) return [];

  const ficupLogoImg = await loadImageCorsSafe(FICUP_CANVAS_LOGO_PATH);

  // Mobile-first social leaderboard: 10 player cards per 9:16 slide for large smartphone legibility
  const chunkSize = 10;
  const totalPages = Math.ceil(players.length / chunkSize);
  const images: GeneratedExportImage[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const slice = players.slice(pageIdx * chunkSize, (pageIdx + 1) * chunkSize);
    const startRank = pageIdx * chunkSize + 1;

    // Preload player portraits for this slide
    const slidePhotosMap = new Map<string, HTMLImageElement | null>();
    await Promise.all(
      slice.map(async (p) => {
        const displayName = p.fullName || p.cognome;
        const url = resolvePlayerPhotoUrl(photosIndex || null, {
          teamName: p.teamName,
          playerName: displayName,
          shirtNumber: p.shirtNumber,
        });
        if (url) {
          slidePhotosMap.set(p.playerId, await loadImageCorsSafe(url));
        }
      })
    );

    const canvas = document.createElement('canvas');
    canvas.width = TIKTOK_WIDTH;
    canvas.height = TIKTOK_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D non supportato.');

    // Crisp White Social Backdrop
    drawSocialLightBackdrop(ctx, 'sky');

    // Chic FICUP Top Signature Masthead (y = 22..92)
    const mastheadStamp = stats.round
      ? `STATISTICHE SERIE A · ${stats.round}ª GIORN.`
      : 'TOP STATISTICHE SERIE A';
    drawFicupChicMasthead(ctx, ficupLogoImg, mastheadStamp);

    // Editorial Ranking Headline Block (y = 108..202)
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLOR_NAVY;
    ctx.font = `900 40px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, scopeLabel, 48, 108, 760, 'left');

    ctx.fillStyle = '#64748B';
    ctx.font = `600 19px ${FONT_BODY}`;
    const roundLabel = stats.round ? `  ·  Agg. ${stats.round}ª giornata` : '';
    ctx.fillText(
      `Posizioni #${startRank}–#${startRank + slice.length - 1} di ${players.length}${roundLabel}`,
      48,
      158
    );

    // Right Luxury Navy & Gold-Framed Slide Indicator Plaque
    const slideW = 166;
    const slideH = 54;
    const slideX = TIKTOK_WIDTH - 48 - slideW;
    const slideY = 114;
    drawRoundedRect(ctx, slideX, slideY, slideW, slideH, 16);
    ctx.fillStyle = COLOR_NAVY;
    ctx.fill();
    drawRoundedRect(ctx, slideX + 3.5, slideY + 3.5, slideW - 7, slideH - 7, 13);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOR_GOLD_LIGHT;
    ctx.font = `800 20px ${FONT_MONO}`;
    ctx.fillText(`SLIDE ${pageIdx + 1}/${totalPages}`, slideX + slideW / 2, slideY + slideH / 2 + 1);
    ctx.restore();

    const maxMpInSlice = Math.max(
      1,
      ...players.map((row) => row.magicPunti ?? 0)
    );

    // 10 Clean White Social Leaderboard Cards (y = 216..1764)
    const cardX = 44;
    const cardW = TIKTOK_WIDTH - 88;
    const cardH = 142;
    const cardGap = 12;

    for (let i = 0; i < slice.length; i += 1) {
      const p = slice[i];
      const rank = startRank + i;
      const ry = 216 + i * (cardH + cardGap);
      const midY = ry + cardH / 2;

      const isGold = rank === 1;
      const isSilver = rank === 2;
      const isBronze = rank === 3;

      ctx.save();
      ctx.shadowColor = 'rgba(11, 31, 77, 0.05)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;
      drawRoundedRect(ctx, cardX, ry, cardW, cardH, 20);
      ctx.fillStyle = isGold ? '#FFFDF5' : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = isGold || isSilver || isBronze ? 2 : 1.5;
      ctx.strokeStyle = isGold
        ? '#D4AF37'
        : isSilver
          ? '#94A3B8'
          : isBronze
            ? '#D97706'
            : COLOR_SLATE_200;
      ctx.stroke();
      ctx.restore();

      // Rank Circle (cx = cardX + 46)
      const rankCx = cardX + 46;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rankCx, midY, 26, 0, Math.PI * 2);
      ctx.fillStyle = isGold
        ? '#F59E0B'
        : isSilver
          ? '#94A3B8'
          : isBronze
            ? '#D97706'
            : '#F1F5F9';
      ctx.fill();
      ctx.fillStyle = isGold || isSilver || isBronze ? '#FFFFFF' : COLOR_NAVY;
      ctx.font = `900 ${rank >= 100 ? 18 : 22}px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), rankCx, midY + 1);
      ctx.restore();

      // Player Portrait Circle + Vivid Role Letter Badge (matching reference screenshot)
      const photoCx = cardX + 126;
      const photoR = 40;
      const photoImg = slidePhotosMap.get(p.playerId) ?? null;
      const hasPhoto = Boolean(photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0);

      ctx.save();
      ctx.beginPath();
      ctx.arc(photoCx, midY, photoR, 0, Math.PI * 2);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      if (hasPhoto && photoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(photoCx, midY, photoR, 0, Math.PI * 2);
        ctx.clip();
        drawTopWeightedCoverImage(ctx, photoImg, photoCx, midY, photoR);
        ctx.restore();
      } else {
        ctx.fillStyle = COLOR_NAVY;
        ctx.font = `800 22px ${FONT_BODY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const initials = (p.fullName || p.cognome)
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('');
        ctx.fillText(initials || p.roleCode, photoCx, midY + 1);
      }
      ctx.beginPath();
      ctx.arc(photoCx, midY, photoR, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isGold ? '#D4AF37' : '#CBD5E1';
      ctx.stroke();
      ctx.restore();

      // Vivid Role Letter Circle (P / D / C / A) at bottom-right of portrait
      drawRoleCircleBadge(ctx, p.roleCode, photoCx + 29, midY + 29, 15, true);

      // Middle Player Details (x = cardX + 186)
      const infoX = cardX + 186;
      const infoMaxW = 390;
      const nameStr = p.fullName || p.cognome;

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLOR_NAVY;
      ctx.font = `800 28px ${FONT_DISPLAY}`;
      drawTruncatedText(ctx, nameStr, infoX, ry + 34, infoMaxW, 'left');

      ctx.fillStyle = '#475569';
      ctx.font = `600 18px ${FONT_BODY}`;
      const cardsLabel =
        p.ammonizioni > 0 || p.espulsioni > 0
          ? ` · ${p.ammonizioni}G/${p.espulsioni}R`
          : '';
      drawTruncatedText(
        ctx,
        `${p.teamName} · ${p.presenze} pres · MV ${formatDecimalStat(p.mediaVoto)} · MMV ${formatDecimalStat(p.mediaMagicVoto)}${cardsLabel}`,
        infoX,
        ry + 70,
        infoMaxW,
        'left'
      );

      // Stylish vibrant green pill bar + emerald percentage/index right underneath (inspired by reference)
      const mpPct = Math.round(Math.max(10, Math.min(100, ((p.magicPunti ?? 0) / maxMpInSlice) * 100)));
      const barW = 240;
      const barH = 12;
      drawStylishPillBar(ctx, infoX, ry + 102, barW, barH, mpPct / 100, false);

      ctx.fillStyle = '#16A34A';
      ctx.font = `800 17px ${FONT_MONO}`;
      ctx.fillText(`IND. ${mpPct}%`, infoX + barW + 12, ry + 109);
      ctx.restore();

      // Right 3 Crisp Light Stat Tiles (GOL, ASS, MAGIC PT)
      const tileW = 114;
      const tileH = 96;
      const tileGap = 10;
      const tilesStartX = cardX + cardW - (tileW * 3 + tileGap * 2) - 18;
      const tileY = ry + (cardH - tileH) / 2;

      const drawStatTile = (
        tx: number,
        label: string,
        val: string,
        highlightGold = false,
        valColor = COLOR_NAVY
      ) => {
        drawRoundedRect(ctx, tx, tileY, tileW, tileH, 16);
        ctx.fillStyle = highlightGold ? '#FEFCE8' : '#F8FAFC';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = highlightGold ? COLOR_GOLD_BORDER : COLOR_SLATE_200;
        ctx.stroke();

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = highlightGold ? '#92400E' : '#64748B';
        ctx.font = `800 14px ${FONT_BODY}`;
        ctx.fillText(label, tx + tileW / 2, tileY + 26);

        ctx.fillStyle = valColor;
        ctx.font = `900 30px ${FONT_MONO}`;
        ctx.fillText(val, tx + tileW / 2, tileY + 64);
        ctx.restore();
      };

      drawStatTile(tilesStartX, 'GOL', String(p.gol), false, COLOR_NAVY);
      drawStatTile(tilesStartX + tileW + tileGap, 'ASS', String(p.assist), false, '#0284C7');
      drawStatTile(
        tilesStartX + (tileW + tileGap) * 2,
        'MAGIC PT',
        formatDecimalStat(p.magicPunti),
        true,
        COLOR_NAVY
      );
    }

    // Chic Architectural Footer (y = 1784..1850)
    drawChicFooterRule(
      ctx,
      1786,
      'FANTA ITALIA CUP  ◆  HUB FANTACALCIO SERIE A',
      `Carosello Statistiche 9:16  ·  Slide ${pageIdx + 1} di ${totalPages}`
    );

    const filename = `statistiche_${slugifyFilePart(scope)}_pag_${String(pageIdx + 1).padStart(
      2,
      '0'
    )}_tiktok.png`;

    images.push(
      await canvasToGeneratedImage(canvas, {
        id: `stats-${scope}-${pageIdx + 1}`,
        filename,
        title: `Statistiche ${scopeLabel} (${pageIdx + 1}/${totalPages})`,
        subtitle: `Posizioni #${startRank}–#${startRank + slice.length - 1} • 1080×1920`,
        category: 'statistiche',
      })
    );
  }

  return images;
}

// ---------- 5. BROWSER DOWNLOAD & MULTI-FILE BATCH SHARE HELPERS ----------

export const SHARE_BATCH_SIZE = 6;

export function splitImagesIntoShareBatches(
  images: GeneratedExportImage[],
  batchSize = SHARE_BATCH_SIZE
): GeneratedExportImage[][] {
  if (images.length === 0) return [];
  const size = Math.max(1, batchSize);
  const batches: GeneratedExportImage[][] = [];
  for (let i = 0; i < images.length; i += size) {
    batches.push(images.slice(i, i + size));
  }
  return batches;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function checkNativeMultiFileShareSupport(images: GeneratedExportImage[]): {
  canShareFiles: boolean;
  isEmbeddedIframe: boolean;
  requiresBatching: boolean;
  reason?: string;
} {
  const isEmbeddedIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return {
      canShareFiles: false,
      isEmbeddedIframe,
      requiresBatching: false,
      reason:
        'Il browser attuale non espone la condivisione nativa di sistema. Usa Scarica ZIP o scarica i PNG singoli.',
    };
  }
  if (images.length === 0) {
    return {
      canShareFiles: false,
      isEmbeddedIframe,
      requiresBatching: false,
      reason: 'Genera prima almeno una immagine PNG.',
    };
  }
  try {
    const firstBatch = images
      .slice(0, SHARE_BATCH_SIZE)
      .map((img) => new File([img.blob], img.filename, { type: 'image/png' }));
    const allFiles =
      images.length <= SHARE_BATCH_SIZE
        ? firstBatch
        : images.map((img) => new File([img.blob], img.filename, { type: 'image/png' }));

    const canShareAll =
      typeof navigator.canShare === 'function' ? navigator.canShare({ files: allFiles }) : true;
    const canShareBatch =
      typeof navigator.canShare === 'function' ? navigator.canShare({ files: firstBatch }) : true;

    if (!canShareBatch) {
      return {
        canShareFiles: false,
        isEmbeddedIframe,
        requiresBatching: false,
        reason:
          'Questo dispositivo o browser non consente l’invio diretto di file immagine. Scarica lo ZIP o i singoli PNG qui sotto per inviarli su WhatsApp.',
      };
    }

    return {
      canShareFiles: true,
      isEmbeddedIframe,
      requiresBatching: images.length > SHARE_BATCH_SIZE || !canShareAll,
    };
  } catch {
    return {
      canShareFiles: false,
      isEmbeddedIframe,
      requiresBatching: false,
      reason:
        'La condivisione multi-file non è consentita in questo ambiente. Usa Scarica ZIP o i singoli PNG.',
    };
  }
}
