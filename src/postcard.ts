import { MAP_LIST, destination, type MapId } from './map-catalog';

type Card = {
  id: MapId | null;
  title: string;
  companions: string[];
  date: Date;
  collected: boolean;
  complete: boolean;
};

// 48-unit line drawings, inked again at export resolution.
export const emblems: Record<MapId, string> = {
  park: 'M13 40 Q8 39 12 31 L19 23 Q24 18 29 23 L36 31 Q41 41 32 40 Q24 36 16 40Z M5 18a4 5 0 1 0 8 0a4 5 0 1 0-8 0 M15 11a4 6 0 1 0 8 0a4 6 0 1 0-8 0 M27 11a4 6 0 1 0 8 0a4 6 0 1 0-8 0 M36 18a4 5 0 1 0 8 0a4 5 0 1 0-8 0',
  'beacon-bay': 'M3 39 Q8 35 13 39T23 39T33 39T44 39 M16 35L20 18H28L32 35 M15 18H33 M18 15V9L24 4L30 9V15 M18 10H30 M18 29L30 25 M4 10L12 12M5 18L12 15M44 10L36 12M43 18L36 15',
  'aurora-peak': 'M6 20L33 7L40 21L12 32Z M30 9L36 22 M14 17L20 29M23 27L12 43 M24 27L35 43 M24 26V40 M11 4V12M7 8H15 M39 29V39M34 34H44',
  'cloud-teahouse': 'M5 19H34V24Q34 36 25 36H15Q5 36 5 24Z M34 20C48 18 45 31 33 31 M4 41H40M14 14Q9 11 15 6M22 14Q16 10 23 4M29 14Q26 11 31 7',
  'windflower-isles': 'M19 27L15 42H33L29 27M24 21L9 9L14 4L24 21L37 6L42 11L24 21L39 34L34 39L24 21L11 36L6 31ZM22 21a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  'sakura-shrine': 'M24 17 C11 0 38 0 24 17 C37-1 51 22 30 22 C52 30 32 50 27 28 C25 53 1 37 19 25 C-6 26 9 3 24 17Z M20 22a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  'cyber-rooftop': 'M4 42V20H14V9H26V15H36V25H44V42Z M19 8V3 M9 28H11M9 34H11M19 16H21M19 22H21 M31 19L22 30H30L25 38',
  'forest-campsite': 'M5 37L23 9L42 37Z M14 37L23 23L33 37 M20 4L26 13M27 4L21 13M5 42H42M38 5V15M33 10H43',
  'hero-sanctuary': 'M5 17L14 7H34L43 17L24 41Z M5 17H43 M14 7L17 17L24 41L31 17L34 7 M17 17L24 7L31 17',
};

/** Keep every pixel of the view. Borders and the caption use extra space outside the photo. */
export function postcard(frame: HTMLCanvasElement, note: Card) {
  const { width: w, height: h } = frame;
  const paper = document.createElement('canvas');
  const u = Math.min(w / 788, h / 576);
  const margin = Math.ceil(u * 25);
  const twoLines = note.companions.length > 5 && w / u < 1120;
  const footer = Math.ceil(u * (twoLines ? 185 : 156));
  paper.width = w + margin * 2;
  paper.height = h + margin + footer;
  const ctx = paper.getContext('2d');
  if (!ctx) throw new Error('设备无法分配明信片画布');
  const map = note.id ? destination(note.id) : null;
  const ink = map?.color ?? '#67479e';
  const accent = note.complete ? '#b17211' : ink;
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, paper.width, paper.height);
  ctx.drawImage(frame, margin, margin);
  ctx.scale(u, u);
  ctx.translate(margin / u, (margin + h) / u);
  const width = w / u;
  const font = '"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle = accent;
  ctx.font = 'bold 15px ' + font;
  ctx.fillText(note.complete ? 'CYBERFURRY   /   GRAND TOUR' : 'CYBERFURRY   /   TRAVEL NOTES', 2, 32);
  ctx.fillStyle = '#292943';
  ctx.font = 'bold 40px ' + font;
  ctx.fillText(note.title, 0, 82, width - 288);
  ctx.font = '500 21px ' + font;
  ctx.fillStyle = '#59576a';
  const date = [note.date.getFullYear(), note.date.getMonth() + 1, note.date.getDate()].map(n => String(n).padStart(2, '0')).join('.');
  const line = (names: string[]) => names.join(' · ');
  if (twoLines) {
    // Keep the ten names legible next to the stamp on a portrait postcard.
    const split = Math.ceil(note.companions.length / 2);
    ctx.fillText(date, 2, 124);
    const indent = ctx.measureText(date).width + 26;
    ctx.fillText(line(note.companions.slice(0, split)), indent, 124, width - 305 - indent);
    ctx.fillText(line(note.companions.slice(split)), indent, 154, width - 305 - indent);
  } else {
    ctx.fillText([date, line(note.companions)].join('     ').trim(), 2, 124, width - 305);
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = .5;
  for (let i = 0; i < 3; ++i) {
    const y = 52 + i * 14;
    ctx.beginPath();
    ctx.moveTo(width - 246, y);
    ctx.bezierCurveTo(width - 198, y - 25, width - 178, y + 25, width - 125, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 16px ' + font;
  ctx.fillStyle = ink;
  if (map && note.collected) ctx.fillText(map.stamp, width - 217, 119);
  ctx.translate(width - 61, 76);
  ctx.rotate(-.18);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  for (const r of [59, 52]) {
    ctx.beginPath();
    if (r === 52) ctx.setLineDash([2, 5]);
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px ' + font;
  const n = map ? MAP_LIST.indexOf(map) + 1 : 0;
  ctx.fillStyle = accent;
  ctx.fillText(note.collected ? 'VISITED  ·  0' + n : 'TRAVEL', 0, 32);
  ctx.translate(-26, -36);
  ctx.scale(1.09, 1.09);
  ctx.stroke(new Path2D(emblems[note.id ?? 'park']));
  return paper;
}
