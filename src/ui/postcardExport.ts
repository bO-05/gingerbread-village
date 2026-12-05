import type { VillageMood } from '../types/village';

export interface PostcardExportOptions {
  plaque: string;
  mood: VillageMood;
  decorCount: number;
}

const CARD_WIDTH = 1600;
const CARD_HEIGHT = 1000;

const PHOTO_WIDTH = 1480;
const PHOTO_HEIGHT = 810;
const PHOTO_X = (CARD_WIDTH - PHOTO_WIDTH) / 2; // 60
const PHOTO_Y = 48;

const MOOD_LABELS: Record<VillageMood, string> = {
  dusk: 'Alpenglow Dusk',
  night: 'Starlight Night',
  morning: 'Crisp Alpine Morning'
};

const MOOD_FALLBACK_BG: Record<VillageMood, [string, string]> = {
  dusk: ['#352236', '#1e141a'],
  night: ['#151b2e', '#0d101b'],
  morning: ['#6b88a8', '#3c4b5c']
};

function sanitizeGreeting(plaque: string): string {
  const cleaned = typeof plaque === 'string'
    ? plaque.replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32)
    : '';
  return cleaned.length > 0 ? cleaned : 'Alpenglow Gingerbread Village';
}

function drawPaperTexture(ctx: CanvasRenderingContext2D): void {
  // Subtle warm cream-parchment vertical wash
  const baseGrad = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  baseGrad.addColorStop(0, '#fffbf3');
  baseGrad.addColorStop(0.55, '#faf3e8');
  baseGrad.addColorStop(1, '#f3e7d5');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle deterministic paper fiber speckles for handmade cardstock texture
  let seed = 20261205;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  ctx.save();
  for (let i = 0; i < 650; i++) {
    const x = nextRand() * CARD_WIDTH;
    const y = nextRand() * CARD_HEIGHT;
    const r = 0.5 + nextRand() * 1.1;
    const warm = nextRand() > 0.45;
    ctx.fillStyle = warm ? 'rgba(181, 134, 92, 0.045)' : 'rgba(110, 77, 59, 0.032)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDoubleFrame(ctx: CanvasRenderingContext2D): void {
  ctx.save();

  // Outer crisp card edge hairline
  ctx.strokeStyle = 'rgba(214, 192, 162, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2);

  // Delicate double-line inset frame (#d6c0a2)
  ctx.strokeStyle = '#d6c0a2';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(18, 18, CARD_WIDTH - 36, CARD_HEIGHT - 36);

  ctx.strokeStyle = 'rgba(214, 192, 162, 0.72)';
  ctx.lineWidth = 1;
  ctx.strokeRect(25, 25, CARD_WIDTH - 50, CARD_HEIGHT - 50);

  // Small muted caramel corner pips at inner frame intersections
  const corners: Array<[number, number]> = [
    [25, 25],
    [CARD_WIDTH - 25, 25],
    [25, CARD_HEIGHT - 25],
    [CARD_WIDTH - 25, CARD_HEIGHT - 25]
  ];
  ctx.fillStyle = '#c98324';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawVillageRender(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  mood: VillageMood
): void {
  ctx.save();

  // Soft elevation shadow behind the recessed window
  ctx.shadowColor = 'rgba(43, 24, 16, 0.14)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#2b1810';
  ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_WIDTH, PHOTO_HEIGHT);
  ctx.restore();

  // Clipped photo frame with mood-matched backdrop fallback
  ctx.save();
  ctx.beginPath();
  ctx.rect(PHOTO_X, PHOTO_Y, PHOTO_WIDTH, PHOTO_HEIGHT);
  ctx.clip();

  const [bgTop, bgBot] = MOOD_FALLBACK_BG[mood] ?? MOOD_FALLBACK_BG.dusk;
  const fallbackGrad = ctx.createLinearGradient(0, PHOTO_Y, 0, PHOTO_Y + PHOTO_HEIGHT);
  fallbackGrad.addColorStop(0, bgTop);
  fallbackGrad.addColorStop(1, bgBot);
  ctx.fillStyle = fallbackGrad;
  ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_WIDTH, PHOTO_HEIGHT);

  const srcW = sourceCanvas.width || 0;
  const srcH = sourceCanvas.height || 0;
  if (srcW > 0 && srcH > 0) {
    const targetAspect = PHOTO_WIDTH / PHOTO_HEIGHT;
    const srcAspect = srcW / srcH;

    let sx = 0;
    let sy = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (srcAspect > targetAspect) {
      cropW = srcH * targetAspect;
      sx = (srcW - cropW) * 0.5;
    } else {
      cropH = srcW / targetAspect;
      sy = (srcH - cropH) * 0.5;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    try {
      ctx.drawImage(
        sourceCanvas,
        sx,
        sy,
        cropW,
        cropH,
        PHOTO_X,
        PHOTO_Y,
        PHOTO_WIDTH,
        PHOTO_HEIGHT
      );
    } catch {
      // Ignore if canvas is unavailable or cannot be read in headless mode
    }
  }
  ctx.restore();

  // Crisp inner matte bevel and border around the 3D render
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 251, 243, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PHOTO_X + 1.5, PHOTO_Y + 1.5, PHOTO_WIDTH - 3, PHOTO_HEIGHT - 3);

  ctx.strokeStyle = '#c8af8d';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PHOTO_X - 0.75, PHOTO_Y - 0.75, PHOTO_WIDTH + 1.5, PHOTO_HEIGHT + 1.5);
  ctx.restore();
}

function drawMiniatureCrestSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle circular wax-ink seal ring
  ctx.strokeStyle = 'rgba(181, 74, 36, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(181, 74, 36, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.stroke();

  // Tiny gingerbread house gable silhouette
  ctx.strokeStyle = '#b54a24';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-7.5, -0.5);
  ctx.lineTo(0, -7.2);
  ctx.lineTo(7.5, -0.5);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-5.2, -1);
  ctx.lineTo(-5.2, 6.8);
  ctx.lineTo(5.2, 6.8);
  ctx.lineTo(5.2, -1);
  ctx.stroke();

  // Tiny arched doorway
  ctx.beginPath();
  ctx.arc(0, 3.6, 2.2, Math.PI, 0, false);
  ctx.lineTo(2.2, 6.8);
  ctx.moveTo(-2.2, 3.6);
  ctx.lineTo(-2.2, 6.8);
  ctx.stroke();

  ctx.restore();
}

function drawCaptionStrip(
  ctx: CanvasRenderingContext2D,
  options: PostcardExportOptions
): void {
  const stripTop = PHOTO_Y + PHOTO_HEIGHT; // 858
  const stripBottom = CARD_HEIGHT - 25; // 975
  const stripCenterY = (stripTop + stripBottom) * 0.5; // ~916.5

  const greeting = sanitizeGreeting(options.plaque);
  const decorCount = Math.max(0, Math.floor(options.decorCount || 0));
  const moodLabel = MOOD_LABELS[options.mood] ?? MOOD_LABELS.dusk;
  const subCaption =
    decorCount > 0
      ? `${moodLabel}  ·  ${decorCount} Hand-Placed ${decorCount === 1 ? 'Treat' : 'Treats'}`
      : `${moodLabel}  ·  Hand-Baked Alpine Diorama`;

  // Left side: Fraunces-style serif greeting + warm cocoa caption
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const maxTitleWidth = 980;
  let fontSize = 35;
  ctx.font = `600 ${fontSize}px Fraunces, Georgia, "Times New Roman", serif`;
  while (fontSize > 24 && ctx.measureText(greeting).width > maxTitleWidth) {
    fontSize -= 2;
    ctx.font = `600 ${fontSize}px Fraunces, Georgia, "Times New Roman", serif`;
  }

  ctx.fillStyle = '#2b1810';
  ctx.fillText(greeting, PHOTO_X + 2, stripCenterY - 2);

  ctx.font = '500 13.5px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#6e4d3b';
  ctx.fillText(subCaption, PHOTO_X + 3, stripCenterY + 24);
  ctx.restore();

  // Right side: tasteful stamp ("GUILDMAS · DEC 2026") with subtle cinnamon rule + mini house seal
  const rightEdge = PHOTO_X + PHOTO_WIDTH - 2; // 1538
  const stampText = 'GUILDMAS · DEC 2026';

  ctx.save();
  drawMiniatureCrestSeal(ctx, rightEdge - 19, stripCenterY + 2);

  const textRight = rightEdge - 50;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 14px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#b54a24';

  const stampWidth = ctx.measureText(stampText).width;
  // Subtle cinnamon rule above stamp
  ctx.strokeStyle = 'rgba(181, 74, 36, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(textRight - stampWidth, stripCenterY - 14);
  ctx.lineTo(textRight, stripCenterY - 14);
  ctx.stroke();

  ctx.fillText(stampText, textRight, stripCenterY + 5);

  // Fine subtitle below stamp
  ctx.font = '500 11.5px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#8b6a56';
  ctx.fillText('ALPENGLOW PATISSERIE', textRight, stripCenterY + 24);
  ctx.restore();
}

export function renderHolidayPostcardCanvas(
  canvas: HTMLCanvasElement,
  options: PostcardExportOptions
): HTMLCanvasElement {
  const postcard = document.createElement('canvas');
  postcard.width = CARD_WIDTH;
  postcard.height = CARD_HEIGHT;

  const ctx = postcard.getContext('2d');
  if (!ctx) {
    return postcard;
  }

  drawPaperTexture(ctx);
  drawDoubleFrame(ctx);
  drawVillageRender(ctx, canvas, options.mood);
  drawCaptionStrip(ctx, options);

  return postcard;
}

function triggerDownloadUrl(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportHolidayPostcard(
  canvas: HTMLCanvasElement,
  options: PostcardExportOptions
): void {
  if (typeof document === 'undefined') return;

  try {
    const postcard = renderHolidayPostcardCanvas(canvas, options);
    const filename = 'alpenglow-village-postcard.png';

    if (typeof postcard.toBlob === 'function') {
      postcard.toBlob(
        (blob) => {
          try {
            if (!blob) {
              const dataUrl = postcard.toDataURL('image/png');
              if (dataUrl) triggerDownloadUrl(dataUrl, filename);
              return;
            }
            if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
              const objectUrl = URL.createObjectURL(blob);
              triggerDownloadUrl(objectUrl, filename);
              window.setTimeout(() => {
                try {
                  URL.revokeObjectURL(objectUrl);
                } catch {
                  // Ignore revoke errors
                }
              }, 1000);
            }
          } catch {
            // Never throw in headless or restricted browsers
          }
        },
        'image/png'
      );
    } else if (typeof postcard.toDataURL === 'function') {
      const dataUrl = postcard.toDataURL('image/png');
      if (dataUrl) {
        triggerDownloadUrl(dataUrl, filename);
      }
    }
  } catch {
    // Never throw in headless browsers
  }
}
