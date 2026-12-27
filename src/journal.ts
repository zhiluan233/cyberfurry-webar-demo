import { MAP_LIST, type MapId } from './map-catalog';
import { emblems } from './postcard';
import type { Passport } from './travel';

const ink = '#282840';
const font = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

function seal(ctx: CanvasRenderingContext2D, id: MapId, color: string) {
  ctx.save();
  ctx.rotate(-.25);
  ctx.lineWidth = 3;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = '#fffbf0';
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 39, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.scale(1.32, 1.32);
  ctx.translate(-24, -24);
  ctx.stroke(new Path2D(emblems[id]));
  ctx.restore();
}

// Render from the same local map thumbnails as the gallery. No camera frames,
// filenames, or imported models are kept alongside the stamp IDs.
function drawJournal(page: HTMLCanvasElement, passport: Passport, images: HTMLImageElement[]) {
  page.width = 1080;
  page.height = 1350;
  const ctx = page.getContext('2d');
  if (!ctx) throw new Error('无法创建手账画布');
  const complete = passport.size === MAP_LIST.length;
  const accent = complete ? '#a65f15' : '#5b43b2';
  const paper = ctx.createLinearGradient(0, 0, 320, 1350);
  paper.addColorStop(0, complete ? '#fff2cd' : '#eae8ff');
  paper.addColorStop(.29, '#fffbf0');
  paper.addColorStop(1, '#faf4e5');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = '#88725422';
  for (let y = 22; y < 1350; y += 21) for (let x = 16; x < 1080; x += 21) ctx.fillRect(x, y, 2, 2);
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = [accent, '#fffaf3', '#e16e55', '#fffaf3'][i % 4];
    ctx.fillRect(i * 36, 0, 36, 12);
  }

  ctx.fillStyle = accent;
  ctx.font = 'bold 21px ' + font;
  ctx.fillText('CYBERFURRY    /    TRAVEL   JOURNAL', 51, 75);
  ctx.fillStyle = ink;
  ctx.font = '900 69px ' + font;
  ctx.fillText(complete ? '环游纪念册' : '旅行手账', 46, 163);
  ctx.save();
  ctx.translate(431, 120);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(152, 67, 135, -77, 92, -18);
  ctx.bezierCurveTo(44, 48, 222, 32, 254, -21);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = accent;
  ctx.fill(new Path2D('M258 -31L319 -60L296 -4L282 -24L316 -57L274 -30Z'));
  ctx.restore();
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px ' + font;
  ctx.fillText('0' + passport.size + ' / 0' + MAP_LIST.length, 1024, 114);
  ctx.font = '600 22px ' + font;
  ctx.fillText(complete ? '九枚印章集齐' : '已收集印章', 1023, 157);
  ctx.textAlign = 'left';

  MAP_LIST.forEach((map, i) => {
    const visited = passport.has(map.id);
    const photo = images[i];
    ctx.save();
    ctx.translate(48 + (i % 3) * 334, 211 + Math.floor(i / 3) * 334);
    ctx.fillStyle = '#cdbf9d73';
    ctx.fillRect(1, 6, 316, 309);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 316, 309);
    ctx.fillStyle = map.color + '25';
    ctx.fillRect(11, 11, 294, 196);
    if (photo.naturalWidth) {
      ctx.globalAlpha = visited ? 1 : .53;
      ctx.drawImage(photo, 11, 11, 294, 196);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#22223eca';
    ctx.fillRect(11, 11, 48, 37);
    ctx.fillStyle = 'white';
    ctx.font = '700 19px ' + font;
    ctx.fillText('0' + (i + 1), 23, 37);
    ctx.fillStyle = ink;
    ctx.font = 'bold 30px ' + font;
    ctx.fillText(map.short, 19, 250, 189);
    ctx.fillStyle = visited ? map.color : '#756f82';
    ctx.font = '600 21px ' + font;
    ctx.fillText(visited ? map.stamp : '待打卡', 20, 285);
    ctx.translate(249, 224);
    if (visited) seal(ctx, map.id, map.color);
    else {
      ctx.strokeStyle = '#ada6bf';
      ctx.fillStyle = '#fffaf5';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 41, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#928aab';
      ctx.font = 'bold 37px ' + font;
      ctx.fillText('?', -10, 14);
    }
    ctx.restore();
  });
  ctx.strokeStyle = '#99876888';
  ctx.setLineDash([9, 8]);
  ctx.beginPath();
  ctx.moveTo(49, 1232);
  ctx.lineTo(1031, 1232);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px ' + font;
  ctx.fillText(complete ? '每一站，都留下了我们的脚印。' : '下一站，去哪里？', 51, 1297);
  ctx.textAlign = 'right';
  ctx.font = '600 23px ' + font;
  ctx.fillStyle = '#675c6a';
  const date = new Date();
  ctx.fillText([date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join(' . '), 1028, 1297);
}

export function setupJournal(passport: Passport, error: (message: string) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#journal')!;
  const page = document.querySelector<HTMLCanvasElement>('#journal-page')!;
  const open = document.getElementById('stamp-count')!;
  open.addEventListener('click', async () => {
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('#map-gallery img'));
    const label = MAP_LIST.filter(m => passport.has(m.id)).map(m => m.stamp).join('、');
    page.setAttribute('aria-label', label ? '已收集 ' + label : '九个地点等待打卡');
    try {
      for (const image of images) image.loading = 'eager';
      await Promise.allSettled(images.map(image => image.decode()));
      if (!open.closest('[hidden]') && !dialog.open) {
        drawJournal(page, passport, images);
        dialog.showModal();
      }
    } catch {
      error('旅行手账打开失败，请重试');
    }
  });
  dialog.addEventListener('close', () => { page.width = page.height = 1; });
  document.getElementById('journal-close')!.addEventListener('click', () => dialog.close());
  document.getElementById('journal-save')!.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = page.toDataURL('image/png');
    link.download = 'cyberfurry-journal-' + Date.now() + '.png';
    link.click();
  });
}
