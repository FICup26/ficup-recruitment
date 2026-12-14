import type {
  DisciplineEntry,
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

const COLOR_NAVY = '#0B1F4D';
const COLOR_DEEP_BG = '#061126';
const COLOR_GOLD = '#C69214';
const COLOR_GOLD_LIGHT = '#FDE68A';
const COLOR_SKY = '#0284C7';
const COLOR_SKY_LIGHT = '#38BDF8';
const COLOR_SLATE_700 = '#334155';
const COLOR_SLATE_500 = '#64748B';
const COLOR_SLATE_200 = '#E2E8F0';
const COLOR_SLATE_100 = '#F1F5F9';
const COLOR_SLATE_50 = '#F8FAFC';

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

function formatDisciplineGroupLabel(cat: DisciplineEntry['category']): string {
  switch (cat) {
    case 'indisponibile':
      return 'Indisponibili';
    case 'in_dubbio':
      return 'In dubbio';
    case 'squalificato':
      return 'Squalificati';
    case 'diffidato':
      return 'Diffidati';
    default:
      return 'Altri';
  }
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

// ---------- 1. TACTICAL SOCCER PITCH DRAWING (TikTok 9:16) ----------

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
  // Turf background with rounded corners
  ctx.save();
  drawRoundedRect(ctx, pitchX, pitchY, pitchW, pitchH, 18);
  ctx.clip();

  const turfGrad = ctx.createLinearGradient(pitchX, pitchY, pitchX, pitchY + pitchH);
  turfGrad.addColorStop(0, '#14532D');
  turfGrad.addColorStop(0.5, '#166534');
  turfGrad.addColorStop(1, '#15803D');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(pitchX, pitchY, pitchW, pitchH);

  // Mow stripes
  const stripeH = pitchH / 6;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let s = 0; s < 6; s += 2) {
    ctx.fillRect(pitchX, pitchY + s * stripeH, pitchW, stripeH);
  }

  // 3D Perspective Field Boundary Lines
  const topY = pitchY + 28;
  const botY = pitchY + pitchH - 28;
  const topL = pitchX + 54;
  const topR = pitchX + pitchW - 54;
  const botL = pitchX + 24;
  const botR = pitchX + pitchW - 24;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;

  // Outer boundary polygon
  ctx.beginPath();
  ctx.moveTo(topL, topY);
  ctx.lineTo(topR, topY);
  ctx.lineTo(botR, botY);
  ctx.lineTo(botL, botY);
  ctx.closePath();
  ctx.stroke();

  // Half-way line
  const midY = (topY + botY) / 2;
  const midL = (topL + botL) / 2;
  const midR = (topR + botR) / 2;
  ctx.beginPath();
  ctx.moveTo(midL, midY);
  ctx.lineTo(midR, midY);
  ctx.stroke();

  // Center circle & center spot
  const centerCx = pitchX + pitchW / 2;
  ctx.beginPath();
  ctx.ellipse(centerCx, midY, 110, 52, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerCx, midY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Top penalty area (attacking area)
  ctx.beginPath();
  ctx.moveTo(pitchX + pitchW * 0.32, topY);
  ctx.lineTo(pitchX + pitchW * 0.68, topY);
  ctx.lineTo(pitchX + pitchW * 0.69, topY + 120);
  ctx.lineTo(pitchX + pitchW * 0.31, topY + 120);
  ctx.closePath();
  ctx.stroke();

  // Top goal box
  ctx.beginPath();
  ctx.moveTo(pitchX + pitchW * 0.41, topY);
  ctx.lineTo(pitchX + pitchW * 0.59, topY);
  ctx.lineTo(pitchX + pitchW * 0.595, topY + 48);
  ctx.lineTo(pitchX + pitchW * 0.405, topY + 48);
  ctx.closePath();
  ctx.stroke();

  // Bottom penalty area (GK area)
  ctx.beginPath();
  ctx.moveTo(pitchX + pitchW * 0.29, botY - 140);
  ctx.lineTo(pitchX + pitchW * 0.71, botY - 140);
  ctx.lineTo(pitchX + pitchW * 0.73, botY);
  ctx.lineTo(pitchX + pitchW * 0.27, botY);
  ctx.closePath();
  ctx.stroke();

  // Bottom goal box
  ctx.beginPath();
  ctx.moveTo(pitchX + pitchW * 0.395, botY - 54);
  ctx.lineTo(pitchX + pitchW * 0.605, botY - 54);
  ctx.lineTo(pitchX + pitchW * 0.615, botY);
  ctx.lineTo(pitchX + pitchW * 0.385, botY);
  ctx.closePath();
  ctx.stroke();

  // Bottom penalty spot & arc
  ctx.beginPath();
  ctx.arc(centerCx, botY - 96, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(centerCx, botY - 96, 56, Math.PI * 1.25, Math.PI * 1.75);
  ctx.stroke();

  ctx.restore();

  // Draw 11 Starting Players (Uniform ~68px Circles, Real Portraits, Name Tags)
  const positioned = computePitchExportCoordinates(team.players, team.formationSchema);
  const ringColor = sideLabel === 'CASA' ? '#D4AF37' : '#38BDF8';
  const pillNumberBg = sideLabel === 'CASA' ? '#0B1F4D' : '#0284C7';
  const radius = 34; // 68px diameter

  for (const pos of positioned) {
    const t = pos.yPct / 100;
    const cy = topY + t * (botY - topY);
    const leftAtY = topL + t * (botL - topL);
    const rightAtY = topR + t * (botR - topR);
    const cx = leftAtY + (pos.xPct / 100) * (rightAtY - leftAtY);

    const photoImg = playerPhotosMap.get(pos.player.name) ?? null;
    const jerseyNum = pos.player.number || String(pos.player.formationPlace);

    ctx.save();
    // Shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;

    if (photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0) {
      // Circular clipped photo
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.clip();
      ctx.drawImage(photoImg, cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.restore();

      // Ring border
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sideLabel === 'CASA' ? '#0B1F4D' : '#0284C7';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 24px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jerseyNum, cx, cy);
    }

    // Mini number badge at bottom-right
    const badgeX = cx + radius * 0.72;
    const badgeY = cy + radius * 0.72;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 11, 0, Math.PI * 2);
    ctx.fillStyle = pillNumberBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = sideLabel === 'CASA' ? '#FDE68A' : '#FFFFFF';
    ctx.font = `800 11px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(jerseyNum, badgeX, badgeY);

    // Player name pill
    const nameStr = pos.player.name.toUpperCase();
    ctx.font = `800 14px ${FONT_BODY}`;
    const nameMetrics = ctx.measureText(nameStr);
    const pillW = Math.max(68, nameMetrics.width + 18);
    const pillH = 22;
    const pillX = cx - pillW / 2;
    const pillY = cy + radius + 5;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
    ctx.fillStyle = 'rgba(11, 31, 77, 0.94)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nameStr, cx, pillY + pillH / 2);
  }
}

// ---------- 2. PROBABILI TEAM SLIDE (1080×1920 Strict TikTok 9:16) ----------

async function renderProbabiliTeamSlide(
  match: HubMatchFixture,
  team: TeamLineupData,
  sideLabel: 'CASA' | 'TRASFERTA',
  opponentName: string,
  opponentCrestUrl: string | null,
  day: number,
  seasonLabel: string,
  slideNum: number,
  totalSlides: number,
  photosIndex?: PlayerPhotosIndex | null
): Promise<GeneratedExportImage> {
  const canvas = document.createElement('canvas');
  canvas.width = TIKTOK_WIDTH;
  canvas.height = TIKTOK_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D non supportato.');

  // Preload team crests & player starting photos
  const [teamCrest, opponentCrest] = await Promise.all([
    loadImageCorsSafe(team.crestUrl),
    loadImageCorsSafe(opponentCrestUrl),
  ]);

  const playerPhotosMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    team.players.map(async (p) => {
      const url = resolvePlayerPhotoUrl(photosIndex || null, {
        teamName: team.teamName,
        playerName: p.name,
        shirtNumber: p.number,
      });
      if (url) {
        playerPhotosMap.set(p.name, await loadImageCorsSafe(url));
      }
    })
  );

  // 1. Full Screen Deep Dark Luxury Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, TIKTOK_HEIGHT);
  bgGrad.addColorStop(0, COLOR_DEEP_BG);
  bgGrad.addColorStop(0.3, COLOR_NAVY);
  bgGrad.addColorStop(0.7, '#081736');
  bgGrad.addColorStop(1, COLOR_DEEP_BG);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, TIKTOK_HEIGHT);

  // Decorative subtle gold top accent glow
  const goldGlow = ctx.createRadialGradient(540, 0, 10, 540, 0, 480);
  goldGlow.addColorStop(0, 'rgba(198, 146, 20, 0.22)');
  goldGlow.addColorStop(1, 'rgba(198, 146, 20, 0)');
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, 480);

  // 2. Header Area (Safe Zone: y = 50..250)
  // Kicker
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `800 18px ${FONT_BODY}`;
  ctx.fillText(`FANTA ITALIA CUP • PROBABILI FORMAZIONI`, 60, 68);

  // Slide pill badge top-right
  const pillW = 100;
  drawRoundedRect(ctx, TIKTOK_WIDTH - 60 - pillW, 60, pillW, 34, 17);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLOR_GOLD;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.fillText(`SLIDE ${slideNum}/${totalSlides}`, TIKTOK_WIDTH - 60 - pillW / 2, 77);

  // Matchup title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 34px ${FONT_DISPLAY}`;
  ctx.fillText(`${match.homeTeam.name} vs ${match.awayTeam.name}`, 60, 100);

  // Subtitle / Date / Venue
  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 17px ${FONT_BODY}`;
  const dateStr = formatDateHeading(match.dateDay);
  const fixtureParts = [`${day}ª Giornata`, dateStr];
  if (match.timeLabel) fixtureParts.push(`ore ${match.timeLabel}`);
  if (match.venue) fixtureParts.push(match.venue);
  ctx.fillText(fixtureParts.join(' • '), 60, 145);

  // Active Team Card Banner (y = 175..245)
  const barY = 178;
  const barH = 68;
  drawRoundedRect(ctx, 60, barY, 960, barH, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = sideLabel === 'CASA' ? 'rgba(212, 175, 55, 0.4)' : 'rgba(56, 189, 248, 0.4)';
  ctx.stroke();

  drawCrestOrMonogram(ctx, teamCrest, team.teamName, 104, barY + barH / 2, 48);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 24px ${FONT_DISPLAY}`;
  ctx.fillText(team.teamName.toUpperCase(), 144, barY + 22);

  ctx.fillStyle = sideLabel === 'CASA' ? COLOR_GOLD_LIGHT : COLOR_SKY_LIGHT;
  ctx.font = `800 14px ${FONT_BODY}`;
  ctx.fillText(sideLabel, 144, barY + 46);

  if (team.coach) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillText(`•  All.: ${team.coach}`, 215, barY + 46);
  }

  // Modulo badge on right of bar
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillText('MODULO', 996, barY + 22);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillText(team.formationSchema || 'N.D.', 996, barY + 46);

  // 3. Tactical Pitch (y = 258..1058, h = 800, w = 960)
  drawTacticalPitch(
    ctx,
    60,
    258,
    960,
    800,
    team,
    sideLabel,
    playerPhotosMap
  );

  // 4. Tactical Info Cards Below Pitch (y = 1070..1680)
  // Panel 1: Panchina (Bench) (y = 1070..1220, h = 150)
  drawRoundedRect(ctx, 60, 1070, 960, 150, 14);
  ctx.fillStyle = 'rgba(11, 31, 77, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD_LIGHT;
  ctx.font = `800 15px ${FONT_BODY}`;
  ctx.fillText(`PANCHINA (${team.benched.length})`, 82, 1084);

  const benchNames =
    team.benched.length > 0
      ? team.benched.map((b) => (b.number ? `${b.number} ${b.name}` : b.name)).join(', ')
      : 'Nessun panchinaro indicato nei report.';
  const benchLines = wrapTextLines(ctx, benchNames, 916, `500 16px ${FONT_BODY}`);
  let benchY = 1114;
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `500 16px ${FONT_BODY}`;
  for (const line of benchLines.slice(0, 4)) {
    ctx.fillText(line, 82, benchY);
    benchY += 24;
  }

  // Panel 2: Ballottaggi (Runoffs) (y = 1232..1382, h = 150)
  drawRoundedRect(ctx, 60, 1232, 960, 150, 14);
  ctx.fillStyle = 'rgba(11, 31, 77, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD_LIGHT;
  ctx.font = `800 15px ${FONT_BODY}`;
  ctx.fillText('BALLOTTAGGI', 82, 1246);

  if (team.runoffs.length === 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 16px ${FONT_BODY}`;
    ctx.fillText('Nessun ballottaggio serrato segnalato per questo turno.', 82, 1282);
  } else {
    let rY = 1276;
    for (const r of team.runoffs.slice(0, 2)) {
      if (r.leftPct !== null && r.rightPct !== null && r.rightPlayer) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 15px ${FONT_BODY}`;
        ctx.fillText(`${r.leftPlayer} (${r.leftPct}%)`, 82, rY);

        ctx.textAlign = 'right';
        ctx.fillText(`${r.rightPlayer} (${r.rightPct}%)`, 1000, rY);
        ctx.textAlign = 'left';

        // Dual percentage split bar
        const barTotalW = 916;
        const leftW = Math.round((r.leftPct / 100) * barTotalW);
        drawRoundedRect(ctx, 82, rY + 22, barTotalW, 10, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fill();

        ctx.save();
        drawRoundedRect(ctx, 82, rY + 22, barTotalW, 10, 5);
        ctx.clip();
        ctx.fillStyle = COLOR_GOLD;
        ctx.fillRect(82, rY + 22, leftW, 10);
        ctx.fillStyle = COLOR_SKY;
        ctx.fillRect(82 + leftW, rY + 22, barTotalW - leftW, 10);
        ctx.restore();

        rY += 46;
      } else {
        ctx.fillStyle = '#E2E8F0';
        ctx.font = `600 15px ${FONT_BODY}`;
        ctx.fillText(r.raw, 82, rY);
        rY += 28;
      }
    }
  }

  // Panel 3: Indisponibili, Squalificati & Note (y = 1394..1674, h = 280)
  drawRoundedRect(ctx, 60, 1394, 960, 280, 14);
  ctx.fillStyle = 'rgba(11, 31, 77, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F87171';
  ctx.font = `800 15px ${FONT_BODY}`;
  ctx.fillText('INDISPONIBILI E DISCIPLINA', 82, 1408);

  const groupedDiscipline = new Map<DisciplineEntry['category'], string[]>();
  for (const item of team.discipline) {
    const arr = groupedDiscipline.get(item.category) ?? [];
    arr.push(item.detail ? `${item.playerName} (${item.detail})` : item.playerName);
    groupedDiscipline.set(item.category, arr);
  }

  let discY = 1436;
  if (groupedDiscipline.size === 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 15px ${FONT_BODY}`;
    ctx.fillText('Nessun calciatore indisponibile o squalificato.', 82, discY);
    discY += 26;
  } else {
    const order: DisciplineEntry['category'][] = [
      'indisponibile',
      'in_dubbio',
      'squalificato',
      'diffidato',
    ];
    for (const cat of order) {
      const items = groupedDiscipline.get(cat);
      if (!items || items.length === 0) continue;
      const text = `${formatDisciplineGroupLabel(cat)}: ${items.join(', ')}`;
      const wrapped = wrapTextLines(ctx, text, 916, `500 15px ${FONT_BODY}`);
      ctx.fillStyle = cat === 'squalificato' ? '#FCA5A5' : '#E2E8F0';
      ctx.font = `500 15px ${FONT_BODY}`;
      for (const line of wrapped) {
        if (discY > 1530) break;
        ctx.fillText(line, 82, discY);
        discY += 22;
      }
    }
  }

  // Tactical brief notes if available
  if (team.description) {
    discY = Math.max(discY + 8, 1534);
    ctx.fillStyle = COLOR_GOLD_LIGHT;
    ctx.font = `800 14px ${FONT_BODY}`;
    ctx.fillText('NOTE TATTICHE', 82, discY);
    discY += 22;

    const noteLines = wrapTextLines(ctx, team.description, 916, `400 15px ${FONT_BODY}`);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `400 15px ${FONT_BODY}`;
    for (const line of noteLines.slice(0, 3)) {
      if (discY > 1650) break;
      ctx.fillText(line, 82, discY);
      discY += 22;
    }
  }

  // 5. Footer Safe Zone (y = 1680..1860)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 1695);
  ctx.lineTo(TIKTOK_WIDTH - 60, 1695);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 22px ${FONT_DISPLAY}`;
  ctx.fillText('FANTA ITALIA CUP • HUB FANTACALCIO SERIE A', 540, 1715);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 15px ${FONT_BODY}`;
  ctx.fillText(
    `Grafica 9:16 per TikTok e Reel • Slide ${slideNum}/${totalSlides} • Fonti Ufficiali Serie A`,
    540,
    1748
  );

  const filename = `g${String(day).padStart(2, '0')}_probabili_${String(slideNum).padStart(
    2,
    '0'
  )}_${slugifyFilePart(team.teamName)}_${sideLabel.toLowerCase()}.png`;

  return canvasToGeneratedImage(canvas, {
    id: `probabili-${day}-${match.matchId}-${sideLabel.toLowerCase()}`,
    filename,
    title: `${team.teamName} (${sideLabel}) • Probabile Formazione`,
    subtitle: `vs ${opponentName} • ${day}ª Giornata (Slide ${slideNum}/${totalSlides})`,
    category: 'probabili',
    day,
  });
}

export async function renderProbabiliMatchPng(
  match: HubMatchFixture,
  day: number,
  seasonLabel: string,
  indexInDay: number,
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

// ---------- 3. CALENDARIO E RISULTATI PNG (1080×1920 Strict TikTok 9:16) ----------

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

  // Preload unique crests
  const crestMap = new Map<string, HTMLImageElement | null>();
  const uniqueUrls = new Set<string>();
  for (const m of fixtures) {
    if (m.homeTeam.crestUrl) uniqueUrls.add(m.homeTeam.crestUrl);
    if (m.awayTeam.crestUrl) uniqueUrls.add(m.awayTeam.crestUrl);
  }
  await Promise.all(
    Array.from(uniqueUrls).map(async (url) => {
      crestMap.set(url, await loadImageCorsSafe(url));
    })
  );

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, TIKTOK_HEIGHT);
  bgGrad.addColorStop(0, COLOR_DEEP_BG);
  bgGrad.addColorStop(0.3, COLOR_NAVY);
  bgGrad.addColorStop(0.7, '#081736');
  bgGrad.addColorStop(1, COLOR_DEEP_BG);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TIKTOK_WIDTH, TIKTOK_HEIGHT);

  // Top header (y = 60..210)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = `800 18px ${FONT_BODY}`;
  ctx.fillText(`FANTA ITALIA CUP • CALENDARIO & RISULTATI`, 60, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 38px ${FONT_DISPLAY}`;
  ctx.fillText(`${day}ª Giornata Serie A`, 60, 102);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 18px ${FONT_BODY}`;
  ctx.fillText(`${fixtures.length} partite in programma • Stagione ${seasonLabel}`, 60, 150);

  // Match items container (y = 205..1685)
  // Serie A standard round = 10 matches. We allocate 136px per card with 10px spacing.
  const displayMatches = fixtures.slice(0, 10);
  const cardH = 134;
  const cardGap = 12;
  let cardY = 200;

  for (const m of displayMatches) {
    drawRoundedRect(ctx, 60, cardY, 960, cardH, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();

    const topRowY = cardY + 36;

    // Time & Status on left
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 18px ${FONT_MONO}`;
    ctx.fillText(m.timeLabel || '--:--', 82, topRowY);

    const isFinal = m.status === 'FULL' || m.status === 'FINISHED' || m.status === 'PLAYED';
    const isLive = m.status === 'LIVE' || m.status === 'IN_PLAY';
    const statusText = isFinal ? 'FINALE' : isLive ? 'LIVE' : 'PROGRAMMA';
    ctx.fillStyle = isFinal ? '#10B981' : isLive ? '#EF4444' : '#94A3B8';
    ctx.font = `800 13px ${FONT_BODY}`;
    ctx.fillText(statusText, 82, topRowY + 22);

    // Center matchup
    const centerX = 540;
    const homeImg = m.homeTeam.crestUrl ? crestMap.get(m.homeTeam.crestUrl) ?? null : null;
    const awayImg = m.awayTeam.crestUrl ? crestMap.get(m.awayTeam.crestUrl) ?? null : null;

    // Home Team right-aligned toward center
    drawCrestOrMonogram(ctx, homeImg, m.homeTeam.name, centerX - 70, topRowY + 8, 40);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 22px ${FONT_DISPLAY}`;
    ctx.fillText(m.homeTeam.name, centerX - 102, topRowY + 8);

    // Score or VS
    const hasScore =
      m.status !== 'PREMATCH' && m.homeTeam.score !== null && m.awayTeam.score !== null;
    ctx.textAlign = 'center';
    ctx.fillStyle = hasScore ? '#FFFFFF' : COLOR_GOLD;
    ctx.font = `900 26px ${FONT_MONO}`;
    ctx.fillText(hasScore ? `${m.homeTeam.score} - ${m.awayTeam.score}` : 'VS', centerX, topRowY + 8);

    // Away Team left-aligned after center
    drawCrestOrMonogram(ctx, awayImg, m.awayTeam.name, centerX + 70, topRowY + 8, 40);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 22px ${FONT_DISPLAY}`;
    ctx.fillText(m.awayTeam.name, centerX + 102, topRowY + 8);

    // Goal scorers if present
    const goalParts: string[] = [];
    if (hasScore && (m.homeTeam.goals.length > 0 || m.awayTeam.goals.length > 0)) {
      const hStr = m.homeTeam.goals
        .map((g) => `${g.formatName || g.playerName} ${g.minute ? `${g.minute}'` : ''}`)
        .join(', ');
      const aStr = m.awayTeam.goals
        .map((g) => `${g.formatName || g.playerName} ${g.minute ? `${g.minute}'` : ''}`)
        .join(', ');
      if (hStr) goalParts.push(`${m.homeTeam.shortName}: ${hStr}`);
      if (aStr) goalParts.push(`${m.awayTeam.shortName}: ${aStr}`);
    }

    if (goalParts.length > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 14px ${FONT_BODY}`;
      ctx.fillText(`Gol: ${goalParts.join('  •  ')}`, centerX, cardY + cardH - 24);
    } else if (m.venue) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 13px ${FONT_BODY}`;
      ctx.fillText(m.venue, centerX, cardY + cardH - 24);
    }

    cardY += cardH + cardGap;
  }

  // Footer Safe Zone (y = 1680..1860)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 1695);
  ctx.lineTo(TIKTOK_WIDTH - 60, 1695);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 22px ${FONT_DISPLAY}`;
  ctx.fillText('FANTA ITALIA CUP • HUB FANTACALCIO SERIE A', 540, 1715);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 15px ${FONT_BODY}`;
  ctx.fillText(`Grafica Ufficiale TikTok 9:16 • Dati Giornalistici Ufficiali Serie A`, 540, 1748);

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

// ---------- 4. STATISTICHE STAGIONALI PNGs (1080×1920 Strict TikTok 9:16) ----------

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
      scopeLabel: 'Portieri',
    };
  }
  if (scope === 'role_D') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'D'),
      scopeLabel: 'Difensori',
    };
  }
  if (scope === 'role_C') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'C'),
      scopeLabel: 'Centrocampisti',
    };
  }
  if (scope === 'role_A') {
    return {
      players: stats.players.filter((p) => p.roleCode === 'A'),
      scopeLabel: 'Attaccanti',
    };
  }
  return {
    players: stats.players,
    scopeLabel: 'Tutti i calciatori',
  };
}

export async function renderSeasonStatsPngs(
  stats: HubSeasonStatsData,
  scope: StatsExportScope = 'top60'
): Promise<GeneratedExportImage[]> {
  const { players, scopeLabel } = getScopePlayers(stats, scope);
  if (players.length === 0) return [];

  // Strictly 24 players per vertical TikTok 9:16 page
  const chunkSize = 24;
  const totalPages = Math.ceil(players.length / chunkSize);
  const images: GeneratedExportImage[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const slice = players.slice(pageIdx * chunkSize, (pageIdx + 1) * chunkSize);
    const startRank = pageIdx * chunkSize + 1;

    const canvas = document.createElement('canvas');
    canvas.width = TIKTOK_WIDTH;
    canvas.height = TIKTOK_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D non supportato.');

    // Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, TIKTOK_HEIGHT);
    bgGrad.addColorStop(0, COLOR_DEEP_BG);
    bgGrad.addColorStop(0.3, COLOR_NAVY);
    bgGrad.addColorStop(0.7, '#081736');
    bgGrad.addColorStop(1, COLOR_DEEP_BG);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, TIKTOK_WIDTH, TIKTOK_HEIGHT);

    // Top Header (y = 60..210)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLOR_GOLD;
    ctx.font = `800 18px ${FONT_BODY}`;
    ctx.fillText(`FANTA ITALIA CUP • STATISTICHE SERIE A`, 60, 68);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 36px ${FONT_DISPLAY}`;
    ctx.fillText(`${scopeLabel} • Pagina ${pageIdx + 1}/${totalPages}`, 60, 102);

    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 17px ${FONT_BODY}`;
    const roundLabel = stats.round ? ` • Aggiornate alla ${stats.round}ª giornata` : '';
    ctx.fillText(
      `Calciatori ${startRank}–${startRank + slice.length - 1} di ${players.length}${roundLabel}`,
      60,
      148
    );

    // Table Container (y = 200..1680)
    const tableX = 50;
    const tableW = 980;
    const headY = 196;
    const tableHeadH = 46;
    const rowH = 57;

    // Header bar
    drawRoundedRect(ctx, tableX, headY, tableW, tableHeadH, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();

    const cols = {
      rank: tableX + 24,
      player: tableX + 56,
      pres: tableX + 410,
      gol: tableX + 480,
      ass: tableX + 545,
      amm: tableX + 610,
      esp: tableX + 675,
      mv: tableX + 760,
      mmv: tableX + 855,
      mp: tableX + 955,
    };

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 14px ${FONT_BODY}`;
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'center';
    ctx.fillText('#', cols.rank, headY + 23);
    ctx.textAlign = 'left';
    ctx.fillText('CALCIATORE (SQUADRA • RUOLO)', cols.player, headY + 23);
    ctx.textAlign = 'right';
    ctx.fillText('PRES', cols.pres, headY + 23);
    ctx.fillText('GOL', cols.gol, headY + 23);
    ctx.fillText('ASS', cols.ass, headY + 23);
    ctx.fillText('AMM', cols.amm, headY + 23);
    ctx.fillText('ESP', cols.esp, headY + 23);
    ctx.fillText('MV', cols.mv, headY + 23);
    ctx.fillText('MMV', cols.mmv, headY + 23);
    ctx.fillText('MP', cols.mp, headY + 23);

    for (let i = 0; i < slice.length; i += 1) {
      const p = slice[i];
      const ry = headY + tableHeadH + 4 + i * rowH;

      drawRoundedRect(ctx, tableX, ry, tableW, rowH - 4, 8);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.02)';
      ctx.fill();

      const midY = ry + (rowH - 4) / 2;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.fillText(String(startRank + i), cols.rank, midY);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 17px ${FONT_BODY}`;
      const nameStr = p.fullName || p.cognome;
      ctx.fillText(nameStr, cols.player, midY - 8);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillText(`${p.teamName} • ${p.roleCode}`, cols.player, midY + 11);

      ctx.textAlign = 'right';
      ctx.font = `700 17px ${FONT_MONO}`;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(String(p.presenze), cols.pres, midY);

      ctx.fillStyle = COLOR_GOLD_LIGHT;
      ctx.fillText(String(p.gol), cols.gol, midY);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(String(p.assist), cols.ass, midY);

      ctx.fillStyle = '#FBBF24';
      ctx.fillText(String(p.ammonizioni), cols.amm, midY);

      ctx.fillStyle = '#F87171';
      ctx.fillText(String(p.espulsioni), cols.esp, midY);

      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(formatDecimalStat(p.mediaVoto), cols.mv, midY);
      ctx.fillStyle = COLOR_SKY_LIGHT;
      ctx.fillText(formatDecimalStat(p.mediaMagicVoto), cols.mmv, midY);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 18px ${FONT_MONO}`;
      ctx.fillText(formatDecimalStat(p.magicPunti), cols.mp, midY);
    }

    // Footer Safe Zone (y = 1680..1860)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, 1695);
    ctx.lineTo(TIKTOK_WIDTH - 60, 1695);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 22px ${FONT_DISPLAY}`;
    ctx.fillText('FANTA ITALIA CUP • HUB FANTACALCIO SERIE A', 540, 1715);

    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillText(
      `Grafica Ufficiale TikTok 9:16 • Pagina ${pageIdx + 1}/${totalPages} • Dati Ufficiali Serie A`,
      540,
      1748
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
        subtitle: `Calciatori ${startRank}–${startRank + slice.length - 1} • 1080×1920`,
        category: 'statistiche',
      })
    );
  }

  return images;
}

// ---------- 5. BROWSER DOWNLOAD & SHARE HELPERS ----------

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
  reason?: string;
} {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return {
      canShareFiles: false,
      reason: 'Il browser attuale non espone la condivisione nativa di sistema. Usa Scarica ZIP o scarica i PNG singoli.',
    };
  }
  if (images.length === 0) {
    return { canShareFiles: false, reason: 'Genera prima almeno una immagine PNG.' };
  }
  try {
    const sampleFiles = images.map(
      (img) => new File([img.blob], img.filename, { type: 'image/png' })
    );
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: sampleFiles })) {
      return {
        canShareFiles: false,
        reason:
          'Questo dispositivo o browser non supporta la condivisione multi-file diretta. Scarica lo ZIP o i singoli PNG qui sotto per inviarli su WhatsApp.',
      };
    }
    return { canShareFiles: true };
  } catch {
    return {
      canShareFiles: false,
      reason:
        'La condivisione multi-file non è supportata in questo ambiente. Usa Scarica ZIP o i singoli PNG.',
    };
  }
}
