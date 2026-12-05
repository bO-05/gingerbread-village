import * as THREE from 'three';

export interface VillageMaterials {
  gingerbreadWall: THREE.MeshStandardMaterial;
  gingerbreadDark: THREE.MeshStandardMaterial;
  gingerbreadRoof: THREE.MeshStandardMaterial;
  waferCobble: THREE.MeshStandardMaterial;
  royalIcing: THREE.MeshPhysicalMaterial;
  powderedSnow: THREE.MeshPhysicalMaterial;
  sugarGlassWindow: THREE.MeshStandardMaterial;
  stainedRoseGlass: THREE.MeshStandardMaterial;
  peppermintStripe: THREE.MeshPhysicalMaterial;
  peppermintSwirl: THREE.MeshPhysicalMaterial;
  gumdropRuby: THREE.MeshPhysicalMaterial;
  gumdropEmerald: THREE.MeshPhysicalMaterial;
  gumdropAmber: THREE.MeshPhysicalMaterial;
  gumdropPlum: THREE.MeshPhysicalMaterial;
  gumdropSky: THREE.MeshPhysicalMaterial;
  chocolateDark: THREE.MeshStandardMaterial;
  caramelGlaze: THREE.MeshPhysicalMaterial;
  pretzelWood: THREE.MeshStandardMaterial;
  frostedPine: THREE.MeshStandardMaterial;
  sugarPondIce: THREE.MeshPhysicalMaterial;
  walnutPlatter: THREE.MeshStandardMaterial;
  brassPlaque: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  sleighRed: THREE.MeshPhysicalMaterial;
  windowMaterials: THREE.MeshStandardMaterial[];
  setWindowGlow: (intensity: number) => void;
  dispose: () => void;
}

// --- Deterministic PRNG & Seamless Tileable 2D Noise ---

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function tileValueNoise2D(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);

  const ix0 = mod(x0, period);
  const iy0 = mod(y0, period);
  const ix1 = mod(x0 + 1, period);
  const iy1 = mod(y0 + 1, period);

  const n00 = hash2D(ix0, iy0, seed);
  const n10 = hash2D(ix1, iy0, seed);
  const n01 = hash2D(ix0, iy1, seed);
  const n11 = hash2D(ix1, iy1, seed);

  return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fy);
}

function tileFbm2D(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += tileValueNoise2D(u, v, period, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

// --- Canvas & Texture Helpers ---

function makeCanvas(width: number, height = width): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for procedural PBR material.');
  }
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  textures: THREE.Texture[],
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  textures.push(tex);
  return tex;
}

function paintSeamlessCircle(
  ctx: CanvasRenderingContext2D,
  size: number,
  cx: number,
  cy: number,
  r: number,
  fillStyle: string
): void {
  ctx.fillStyle = fillStyle;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      const px = cx + ox * size;
      const py = cy + oy * size;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- Procedural Baking Texture Generators ---

interface GingerbreadMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function buildGingerbreadMaps(
  textures: THREE.Texture[],
  options: {
    baseRgb: [number, number, number];
    darkRgb: [number, number, number];
    lightRgb: [number, number, number];
    seed: number;
    roughBase: number;
    edgeToast: number;
    repeat: number;
  }
): GingerbreadMaps {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  const { baseRgb, darkRgb, lightRgb, seed, roughBase, edgeToast } = options;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const edgeV = Math.min(v, 1 - v);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const edgeU = Math.min(u, 1 - u);

      // Multi-scale baked molasses mottling & porous crumb grain
      const macro = tileFbm2D(u, v, 4, 4, seed);
      const medium = tileFbm2D(u, v, 16, 3, seed + 31);
      const fine = tileValueNoise2D(u, v, 64, seed + 73);
      const micro = tileValueNoise2D(u, v, 128, seed + 131);

      // Subtle biscuit baked-edge caramelization along border bands
      const borderProx = clamp(1 - Math.min(edgeU, edgeV) * 6.5, 0, 1);
      const toastFactor = borderProx * borderProx * edgeToast * (0.65 + 0.35 * macro);

      // Baking dimple pores
      const poreMask = micro < 0.16 && fine < 0.42 ? (0.16 - micro) / 0.16 : 0;

      // Crumb tonal mix
      const crumb = macro * 0.55 + medium * 0.3 + fine * 0.15;
      let r: number;
      let g: number;
      let b: number;
      if (crumb < 0.5) {
        const t = crumb * 2;
        r = lerp(darkRgb[0], baseRgb[0], t);
        g = lerp(darkRgb[1], baseRgb[1], t);
        b = lerp(darkRgb[2], baseRgb[2], t);
      } else {
        const t = (crumb - 0.5) * 2;
        r = lerp(baseRgb[0], lightRgb[0], t);
        g = lerp(baseRgb[1], lightRgb[1], t);
        b = lerp(baseRgb[2], lightRgb[2], t);
      }

      // Darken inside toasted borders and baked air pores
      const darken = 1 - toastFactor * 0.34 - poreMask * 0.28;
      r *= darken;
      g *= darken * (1 - toastFactor * 0.08);
      b *= darken * (1 - toastFactor * 0.14);

      // Fine crystalline sugar / flour glint highlights
      const flourGlint = micro > 0.945 && medium > 0.52 ? (micro - 0.945) / 0.055 : 0;
      if (flourGlint > 0) {
        r = lerp(r, 236, flourGlint * 0.28);
        g = lerp(g, 214, flourGlint * 0.25);
        b = lerp(b, 190, flourGlint * 0.22);
      }

      const idx = (y * size + x) * 4;
      aData[idx] = clampByte(r);
      aData[idx + 1] = clampByte(g);
      aData[idx + 2] = clampByte(b);
      aData[idx + 3] = 255;

      // Height / bump map: domed crumb + depressed baking pores
      const height = clamp(0.45 + (medium - 0.5) * 0.32 + (fine - 0.5) * 0.28 - poreMask * 0.42, 0, 1);
      const bVal = clampByte(height * 255);
      bData[idx] = bVal;
      bData[idx + 1] = bVal;
      bData[idx + 2] = bVal;
      bData[idx + 3] = 255;

      // Roughness map: matte-crisp baked crumb, slightly smoother caramelized toast
      const rough = clamp(
        roughBase + (fine - 0.5) * 0.12 + poreMask * 0.14 - toastFactor * 0.09 - flourGlint * 0.08,
        0.55,
        0.96
      );
      const rVal = clampByte(rough * 255);
      rData[idx] = rVal;
      rData[idx + 1] = rVal;
      rData[idx + 2] = rVal;
      rData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Add subtle clove, cinnamon, and ginger spice flecks + tiny toasted air pits
  const rng = createRng(seed + 503);
  for (let i = 0; i < 650; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 0.6 + rng() * 1.45;
    const isLight = rng() > 0.78;
    const fill = isLight
      ? `rgba(225, 178, 130, ${(0.12 + rng() * 0.16).toFixed(2)})`
      : `rgba(54, 21, 9, ${(0.22 + rng() * 0.28).toFixed(2)})`;
    paintSeamlessCircle(aCtx, size, cx, cy, rad, fill);
    if (!isLight && rng() > 0.45) {
      paintSeamlessCircle(bCtx, size, cx, cy, rad * 1.1, 'rgba(30, 30, 30, 0.35)');
    }
  }

  return {
    map: toTexture(albedoCanvas, true, textures, options.repeat, options.repeat),
    bumpMap: toTexture(bumpCanvas, false, textures, options.repeat, options.repeat),
    roughnessMap: toTexture(roughCanvas, false, textures, options.repeat, options.repeat)
  };
}

function buildGingerbreadRoofMaps(textures: THREE.Texture[]): GingerbreadMaps {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);

  // Fill recessed under-shingle shadow base
  aCtx.fillStyle = '#4e2410';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdddd';
  rCtx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const tileW = size / cols;
  const tileH = size / rows;
  const radius = tileW * 0.54;
  const rng = createRng(2107);

  // Draw from top row to bottom row so lower rows tuck naturally under upper rows
  // Wait: on real roofs, upper rows overlap lower rows? No — upper rows overlap the top of lower rows!
  // Drawing top-to-bottom means lower rows draw OVER upper rows, so draw bottom-to-top so upper rows overlap lower rows!
  for (let row = rows; row >= -1; row--) {
    const stagger = (mod(row, 2) === 1 ? 0.5 : 0) * tileW;
    const baseY = row * tileH;

    for (let col = -1; col <= cols + 1; col++) {
      const cx = col * tileW + stagger + tileW * 0.5;
      const cy = baseY + tileH * 0.55;
      const toneShift = (rng() - 0.5) * 18;

      // Soft cast shadow beneath each scalloped biscuit shingle
      aCtx.save();
      aCtx.beginPath();
      aCtx.arc(cx, cy + 5, radius + 1.5, 0, Math.PI);
      aCtx.lineTo(cx - radius - 1.5, cy - tileH * 0.72);
      aCtx.lineTo(cx + radius + 1.5, cy - tileH * 0.72);
      aCtx.closePath();
      aCtx.fillStyle = 'rgba(40, 16, 6, 0.45)';
      aCtx.fill();
      aCtx.restore();

      // Main scalloped biscuit tile body
      const drawTilePath = (ctx: CanvasRenderingContext2D, rScale = 1, yOff = 0) => {
        const rr = radius * rScale;
        ctx.beginPath();
        ctx.arc(cx, cy + yOff, rr, 0, Math.PI);
        ctx.lineTo(cx - rr, cy - tileH * 0.72 + yOff);
        ctx.lineTo(cx + rr, cy - tileH * 0.72 + yOff);
        ctx.closePath();
      };

      const grad = aCtx.createRadialGradient(
        cx - radius * 0.15,
        cy - tileH * 0.1,
        radius * 0.1,
        cx,
        cy + radius * 0.15,
        radius * 1.15
      );
      const r0 = clampByte(168 + toneShift);
      const g0 = clampByte(96 + toneShift * 0.6);
      const b0 = clampByte(48 + toneShift * 0.35);
      const r1 = clampByte(132 + toneShift * 0.8);
      const g1 = clampByte(66 + toneShift * 0.5);
      const b1 = clampByte(31 + toneShift * 0.3);
      const rEdge = clampByte(96 + toneShift * 0.6);
      const gEdge = clampByte(44 + toneShift * 0.35);
      const bEdge = clampByte(19 + toneShift * 0.25);

      grad.addColorStop(0, `rgb(${r0}, ${g0}, ${b0})`);
      grad.addColorStop(0.68, `rgb(${r1}, ${g1}, ${b1})`);
      grad.addColorStop(1, `rgb(${rEdge}, ${gEdge}, ${bEdge})`);

      drawTilePath(aCtx);
      aCtx.fillStyle = grad;
      aCtx.fill();

      // Subtle toasted biscuit rim
      aCtx.lineWidth = 2;
      aCtx.strokeStyle = 'rgba(72, 30, 12, 0.55)';
      aCtx.stroke();

      // Subtle royal-icing / powdered-sugar dusting arc along lower scallop rim
      const frostAlpha = 0.2 + rng() * 0.24;
      aCtx.beginPath();
      aCtx.arc(cx, cy - 2, radius * 0.82, 0.22 * Math.PI, 0.78 * Math.PI);
      aCtx.lineWidth = 4.2;
      aCtx.lineCap = 'round';
      aCtx.strokeStyle = `rgba(252, 246, 238, ${frostAlpha.toFixed(2)})`;
      aCtx.stroke();

      // Bump map dome for each shingle
      const bGrad = bCtx.createRadialGradient(
        cx,
        cy - tileH * 0.08,
        radius * 0.12,
        cx,
        cy + radius * 0.12,
        radius * 1.08
      );
      bGrad.addColorStop(0, '#ededed');
      bGrad.addColorStop(0.75, '#a8a8a8');
      bGrad.addColorStop(1, '#3d3d3d');
      drawTilePath(bCtx);
      bCtx.fillStyle = bGrad;
      bCtx.fill();
      bCtx.lineWidth = 2;
      bCtx.strokeStyle = '#1f1f1f';
      bCtx.stroke();

      // Roughness map: baked biscuit body + frost highlight
      drawTilePath(rCtx);
      rCtx.fillStyle = `rgb(${clampByte(206 + toneShift * 0.5)}, ${clampByte(206 + toneShift * 0.5)}, ${clampByte(206 + toneShift * 0.5)})`;
      rCtx.fill();
      rCtx.beginPath();
      rCtx.arc(cx, cy - 2, radius * 0.82, 0.22 * Math.PI, 0.78 * Math.PI);
      rCtx.lineWidth = 4.5;
      rCtx.strokeStyle = 'rgba(170, 170, 170, 0.5)';
      rCtx.stroke();
    }
  }

  // Overlay fine baked biscuit crumb & spice speckles seamlessly
  const aImg = aCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  const aData = aImg.data;
  const bData = bImg.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = (tileValueNoise2D(u, v, 96, 911) - 0.5) * 20;
      const speck = tileValueNoise2D(u, v, 128, 947) < 0.06 ? -24 : 0;
      const idx = (y * size + x) * 4;
      aData[idx] = clampByte(aData[idx] + grain + speck);
      aData[idx + 1] = clampByte(aData[idx + 1] + grain * 0.7 + speck * 0.7);
      aData[idx + 2] = clampByte(aData[idx + 2] + grain * 0.5 + speck * 0.5);
      bData[idx] = clampByte(bData[idx] + grain * 0.65);
      bData[idx + 1] = bData[idx];
      bData[idx + 2] = bData[idx];
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 2, 2),
    bumpMap: toTexture(bumpCanvas, false, textures, 2, 2),
    roughnessMap: toTexture(roughCanvas, false, textures, 2, 2)
  };
}

function buildWaferCobbleMaps(textures: THREE.Texture[]): GingerbreadMaps {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  const cells = 12;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const gy = (v * cells) % 1;
    const edgeY = Math.min(gy, 1 - gy);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gx = (u * cells) % 1;
      const edgeX = Math.min(gx, 1 - gx);

      // Waffle ridge profile: raised flat-topped grid ribs with beveled pockets
      const minEdge = Math.min(edgeX, edgeY);
      const ridge = 1 - smoothstep(clamp((minEdge - 0.08) / 0.14, 0, 1));

      const toast = tileFbm2D(u, v, 6, 3, 303);
      const fine = tileValueNoise2D(u, v, 96, 317);
      const sugarPocket = ridge < 0.22 && toast > 0.6 ? (toast - 0.6) / 0.4 : 0;

      // Golden wafer biscuit base (#c89258)
      const pocketR = 166 + (toast - 0.5) * 28;
      const pocketG = 114 + (toast - 0.5) * 22;
      const pocketB = 64 + (toast - 0.5) * 14;

      const ridgeR = 216 + (toast - 0.5) * 24;
      const ridgeG = 164 + (toast - 0.5) * 18;
      const ridgeB = 104 + (toast - 0.5) * 14;

      let r = lerp(pocketR, ridgeR, ridge) + (fine - 0.5) * 14;
      let g = lerp(pocketG, ridgeG, ridge) + (fine - 0.5) * 11;
      let b = lerp(pocketB, ridgeB, ridge) + (fine - 0.5) * 8;

      if (sugarPocket > 0) {
        r = lerp(r, 245, sugarPocket * 0.42);
        g = lerp(g, 240, sugarPocket * 0.42);
        b = lerp(b, 234, sugarPocket * 0.42);
      }

      const idx = (y * size + x) * 4;
      aData[idx] = clampByte(r);
      aData[idx + 1] = clampByte(g);
      aData[idx + 2] = clampByte(b);
      aData[idx + 3] = 255;

      const hVal = clampByte((0.2 + ridge * 0.72 + (fine - 0.5) * 0.08) * 255);
      bData[idx] = hVal;
      bData[idx + 1] = hVal;
      bData[idx + 2] = hVal;
      bData[idx + 3] = 255;

      const rough = clamp(0.78 - ridge * 0.1 + sugarPocket * 0.1 + (fine - 0.5) * 0.08, 0.55, 0.92);
      const rVal = clampByte(rough * 255);
      rData[idx] = rVal;
      rData[idx + 1] = rVal;
      rData[idx + 2] = rVal;
      rData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 2, 2),
    bumpMap: toTexture(bumpCanvas, false, textures, 2, 2),
    roughnessMap: toTexture(roughCanvas, false, textures, 2, 2)
  };
}

function buildRoyalIcingMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const swirl = tileFbm2D(u, v, 6, 3, 409);
      const grain = tileValueNoise2D(u, v, 48, 421);
      const idx = (y * size + x) * 4;

      aImg.data[idx] = clampByte(253 + (swirl - 0.5) * 5);
      aImg.data[idx + 1] = clampByte(248 + (swirl - 0.5) * 7);
      aImg.data[idx + 2] = clampByte(239 + (swirl - 0.5) * 9);
      aImg.data[idx + 3] = 255;

      const h = clampByte((0.5 + (swirl - 0.5) * 0.4 + (grain - 0.5) * 0.18) * 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildPowderedSnowMaps(textures: THREE.Texture[]): GingerbreadMaps {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const drift = tileFbm2D(u, v, 4, 4, 509);
      const ripple = tileFbm2D(u * 2, v, 8, 2, 523);
      const sparkle = tileValueNoise2D(u, v, 128, 541);
      const isCrystal = sparkle > 0.965 ? (sparkle - 0.965) / 0.035 : 0;

      const idx = (y * size + x) * 4;
      const shade = (drift - 0.5) * 14 + (ripple - 0.5) * 6;

      aImg.data[idx] = clampByte(243 + shade + isCrystal * 14);
      aImg.data[idx + 1] = clampByte(247 + shade * 0.9 + isCrystal * 10);
      aImg.data[idx + 2] = clampByte(253 + shade * 0.6 + isCrystal * 4);
      aImg.data[idx + 3] = 255;

      const h = clamp(0.48 + (drift - 0.5) * 0.34 + (ripple - 0.5) * 0.2 + isCrystal * 0.3, 0, 1);
      const bv = clampByte(h * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      // Sparkling ice crystals have sharp low roughness pinpoints
      const rough = clamp(0.76 + (drift - 0.5) * 0.1 - isCrystal * 0.58, 0.12, 0.9);
      const rv = clampByte(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 4, 4),
    bumpMap: toTexture(bumpCanvas, false, textures, 4, 4),
    roughnessMap: toTexture(roughCanvas, false, textures, 4, 4)
  };
}

function buildSugarGlassWindowMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [emissiveCanvas, eCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);

  // Warm melted honey-amber sugar glass backdrop with hearth-lit center gradient
  const glassGrad = aCtx.createRadialGradient(
    size * 0.5,
    size * 0.58,
    size * 0.06,
    size * 0.5,
    size * 0.5,
    size * 0.65
  );
  glassGrad.addColorStop(0, '#ffea9c');
  glassGrad.addColorStop(0.42, '#ffc356');
  glassGrad.addColorStop(0.8, '#e38724');
  glassGrad.addColorStop(1, '#b85a16');
  aCtx.fillStyle = glassGrad;
  aCtx.fillRect(0, 0, size, size);

  const emGrad = eCtx.createRadialGradient(
    size * 0.5,
    size * 0.58,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.68
  );
  emGrad.addColorStop(0, '#fff2bc');
  emGrad.addColorStop(0.45, '#ffbe4d');
  emGrad.addColorStop(0.85, '#df781b');
  emGrad.addColorStop(1, '#9f4710');
  eCtx.fillStyle = emGrad;
  eCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Melted sugar-glass bubbles and organic poured-candy ripples
  const rng = createRng(613);
  for (let i = 0; i < 95; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 6 + rng() * 24;
    const bubbleGrad = aCtx.createRadialGradient(cx - rad * 0.25, cy - rad * 0.25, 1, cx, cy, rad);
    bubbleGrad.addColorStop(0, 'rgba(255, 248, 210, 0.24)');
    bubbleGrad.addColorStop(0.7, 'rgba(255, 204, 102, 0.08)');
    bubbleGrad.addColorStop(1, 'rgba(204, 102, 20, 0)');
    aCtx.fillStyle = bubbleGrad;
    aCtx.beginPath();
    aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    aCtx.fill();

    const bGrad = bCtx.createRadialGradient(cx, cy, 1, cx, cy, rad);
    bGrad.addColorStop(0, 'rgba(170, 170, 170, 0.28)');
    bGrad.addColorStop(1, 'rgba(112, 112, 112, 0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Piped cream royal-icing leaded mullion crossbars (2 columns x 3 rows + outer border)
  const barW = 24;
  const borderW = 30;
  const drawMullions = (
    ctx: CanvasRenderingContext2D,
    fill: string,
    shadow: string | null
  ) => {
    if (shadow) {
      ctx.save();
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3;
    }
    ctx.fillStyle = fill;

    // Outer frame
    ctx.fillRect(0, 0, size, borderW);
    ctx.fillRect(0, size - borderW, size, borderW);
    ctx.fillRect(0, 0, borderW, size);
    ctx.fillRect(size - borderW, 0, borderW, size);

    // Center vertical mullion
    ctx.fillRect(size * 0.5 - barW * 0.5, 0, barW, size);

    // Two horizontal mullions (creating 6 cozy cottage panes)
    ctx.fillRect(0, size * 0.34 - barW * 0.5, size, barW);
    ctx.fillRect(0, size * 0.67 - barW * 0.5, size, barW);

    if (shadow) {
      ctx.restore();
    }
  };

  drawMullions(aCtx, '#f8eedc', 'rgba(92, 42, 12, 0.55)');
  // Mask out mullions in emissive map so leading stays crisp against candlelit glow
  drawMullions(eCtx, '#1c0f08', null);
  // Raise mullions strongly in bump map
  drawMullions(bCtx, '#f0f0f0', null);

  // Subtle cream highlight piping down center of each mullion
  aCtx.strokeStyle = 'rgba(255, 253, 248, 0.7)';
  aCtx.lineWidth = 4;
  aCtx.beginPath();
  aCtx.moveTo(size * 0.5, borderW);
  aCtx.lineTo(size * 0.5, size - borderW);
  aCtx.moveTo(borderW, size * 0.34);
  aCtx.lineTo(size - borderW, size * 0.34);
  aCtx.moveTo(borderW, size * 0.67);
  aCtx.lineTo(size - borderW, size * 0.67);
  aCtx.stroke();

  const map = toTexture(albedoCanvas, true, textures, 1, 1);
  const emissiveMap = toTexture(emissiveCanvas, true, textures, 1, 1);
  const bumpMap = toTexture(bumpCanvas, false, textures, 1, 1);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapS = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap, bumpMap };
}

function buildStainedRoseGlassMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [emissiveCanvas, eCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);

  // Deep spiced chocolate background outside rosette ring
  aCtx.fillStyle = '#3b1f13';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#120905';
  eCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#d8d8d8';
  bCtx.fillRect(0, 0, size, size);

  const jewelPalette = [
    { albedo: '#ffbe44', emissive: '#ffbd3a' }, // amber gold
    { albedo: '#dd384d', emissive: '#ea3b52' }, // ruby candy
    { albedo: '#3ab3c2', emissive: '#42c4d4' }, // sugar turquoise
    { albedo: '#f48c2c', emissive: '#ff9630' }, // burnt caramel
    { albedo: '#45a86b', emissive: '#48ba73' }, // alpine emerald
    { albedo: '#a34fb3', emissive: '#b55cc7' } // sugared plum
  ];

  const petals = 12;
  const rings = [
    { inner: 0.0, outer: 0.16, offset: 0 },
    { inner: 0.16, outer: 0.34, offset: 1 },
    { inner: 0.34, outer: 0.47, offset: 3 }
  ];

  for (const ring of rings) {
    const rIn = ring.inner * size;
    const rOut = ring.outer * size;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 1) / petals) * Math.PI * 2;
      const swatch = jewelPalette[(i + ring.offset) % jewelPalette.length];

      const paintWedge = (ctx: CanvasRenderingContext2D, color: string) => {
        ctx.beginPath();
        ctx.arc(cx, cy, rOut, a0, a1);
        if (rIn > 0) {
          ctx.arc(cx, cy, rIn, a1, a0, true);
        } else {
          ctx.lineTo(cx, cy);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };

      paintWedge(aCtx, swatch.albedo);
      paintWedge(eCtx, swatch.emissive);
      paintWedge(bCtx, '#727272');
    }
  }

  // Luminous golden center medallion
  aCtx.beginPath();
  aCtx.arc(cx, cy, size * 0.095, 0, Math.PI * 2);
  aCtx.fillStyle = '#fff0a6';
  aCtx.fill();

  eCtx.beginPath();
  eCtx.arc(cx, cy, size * 0.095, 0, Math.PI * 2);
  eCtx.fillStyle = '#fff3b8';
  eCtx.fill();

  // Ornate leaded icing & dark chocolate rosette tracery
  const drawTracery = (ctx: CanvasRenderingContext2D, color: string, lineW: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineW;

    for (const frac of [0.095, 0.16, 0.34, 0.47]) {
      ctx.beginPath();
      ctx.arc(cx, cy, size * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < petals; i++) {
      const ang = (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * size * 0.095, cy + Math.sin(ang) * size * 0.095);
      ctx.lineTo(cx + Math.cos(ang) * size * 0.47, cy + Math.sin(ang) * size * 0.47);
      ctx.stroke();
    }

    // Scalloped gothic arches inside outer ring
    for (let i = 0; i < petals; i++) {
      const mid = ((i + 0.5) / petals) * Math.PI * 2;
      const px = cx + Math.cos(mid) * size * 0.405;
      const py = cy + Math.sin(mid) * size * 0.405;
      ctx.beginPath();
      ctx.arc(px, py, size * 0.048, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  drawTracery(aCtx, '#f5e8d4', 9);
  drawTracery(aCtx, '#522c1a', 3.5);
  drawTracery(eCtx, '#160b06', 10);
  drawTracery(bCtx, '#f2f2f2', 10);

  const map = toTexture(albedoCanvas, true, textures, 1, 1);
  const emissiveMap = toTexture(emissiveCanvas, true, textures, 1, 1);
  const bumpMap = toTexture(bumpCanvas, false, textures, 1, 1);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapS = THREE.ClampToEdgeWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap, bumpMap };
}

function buildPeppermintStripeMap(textures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Seamless 45-degree diagonal candy-cane stripes:
  // phase = (u + v) * stripes wraps seamlessly at u=1 and v=1 when stripes is integer!
  const stripes = 3;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const phase = ((u + v) * stripes) % 1;

      // Primary crisp crimson band (0.04..0.44) + delicate flanking pinstripe (0.50..0.55)
      const inMain = phase >= 0.04 && phase <= 0.44;
      const inPin = phase >= 0.51 && phase <= 0.56;
      const edgeSoftMain =
        Math.min(Math.abs(phase - 0.04), Math.abs(phase - 0.44)) < 0.012;

      let r = 255;
      let g = 248;
      let b = 240;

      if (inMain) {
        const bandT = (phase - 0.04) / 0.4;
        const gloss = Math.sin(bandT * Math.PI) * 16;
        r = 217 + gloss;
        g = 43 + gloss * 0.4;
        b = 43 + gloss * 0.4;
      } else if (inPin) {
        r = 218;
        g = 52;
        b = 52;
      } else if (edgeSoftMain) {
        r = 238;
        g = 160;
        b = 152;
      } else {
        // Subtle pulled-sugar cream sheen
        const creamT = Math.sin(phase * Math.PI * 2) * 4;
        r = 255;
        g = 248 + creamT * 0.4;
        b = 240 + creamT * 0.5;
      }

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, true, textures, 1, 1);
}

function buildPeppermintSwirlMap(textures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const arms = 6;
  const twist = 2.6;

  for (let y = 0; y < size; y++) {
    const dy = (y / size - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const dx = (x / size - 0.5) * 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx);

      // Pinwheel spiral phase
      const swirlVal = Math.sin(arms * ang + dist * twist * Math.PI);
      const isRed = swirlVal > 0.06;
      const isEdge = Math.abs(swirlVal - 0.06) < 0.09;

      // Subtle glossy rim tint near outer edge of mint disc
      const rim = smoothstep(clamp((dist - 0.78) / 0.22, 0, 1));
      const centerCream = 1 - smoothstep(clamp((dist - 0.03) / 0.08, 0, 1));

      let r = 255;
      let g = 248;
      let b = 240;

      if (isRed) {
        r = 219 - rim * 24;
        g = 40 - rim * 8;
        b = 42 - rim * 8;
      } else if (isEdge) {
        r = 238;
        g = 148;
        b = 144;
      } else {
        r = 255 - rim * 12;
        g = 248 - rim * 14;
        b = 240 - rim * 16;
      }

      if (centerCream > 0) {
        r = lerp(r, 255, centerCream * 0.7);
        g = lerp(g, 246, centerCream * 0.7);
        b = lerp(b, 238, centerCream * 0.7);
      }

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = toTexture(canvas, true, textures, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function buildSugarCrystalMaps(textures: THREE.Texture[]): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grainA = tileValueNoise2D(u, v, 48, 701);
      const grainB = tileValueNoise2D(u, v, 96, 719);
      const facet = Math.max(grainA, grainB);
      const sparkle = grainB > 0.88 ? (grainB - 0.88) / 0.12 : 0;

      const idx = (y * size + x) * 4;
      const bv = clampByte(facet * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      // Coarse sanding sugar: crystalline facets vary from glossy glint to matte coat
      const rough = clamp(0.46 - sparkle * 0.34 + (grainA - 0.5) * 0.18, 0.12, 0.65);
      const rv = clampByte(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    bumpMap: toTexture(bumpCanvas, false, textures, 2, 2),
    roughnessMap: toTexture(roughCanvas, false, textures, 2, 2)
  };
}

function buildGumdropAlbedo(
  textures: THREE.Texture[],
  baseHex: string,
  seed: number
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const baseColor = new THREE.Color(baseHex);
  const br = baseColor.r * 255;
  const bg = baseColor.g * 255;
  const bb = baseColor.b * 255;

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tone = tileFbm2D(u, v, 6, 3, seed);
      const crystal = tileValueNoise2D(u, v, 64, seed + 17);
      const sugarDust = crystal > 0.76 ? ((crystal - 0.76) / 0.24) * 0.48 : 0;

      const idx = (y * size + x) * 4;
      const shift = 0.88 + tone * 0.24;
      img.data[idx] = clampByte(lerp(br * shift, 255, sugarDust));
      img.data[idx + 1] = clampByte(lerp(bg * shift, 252, sugarDust));
      img.data[idx + 2] = clampByte(lerp(bb * shift, 248, sugarDust));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, true, textures, 2, 2);
}

function buildPretzelWoodMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Longitudinal baked pretzel crust grain
      const stretch = tileFbm2D(u * 2, v * 0.5, 4, 4, 811);
      const micro = tileValueNoise2D(u, v, 64, 829);
      const grain = stretch * 0.75 + micro * 0.25;

      const idx = (y * size + x) * 4;
      aImg.data[idx] = clampByte(106 + grain * 42);
      aImg.data[idx + 1] = clampByte(52 + grain * 26);
      aImg.data[idx + 2] = clampByte(20 + grain * 14);
      aImg.data[idx + 3] = 255;

      const bv = clampByte((0.35 + grain * 0.35) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Coarse white pretzel-salt crystals scattered across the glazed crust
  const rng = createRng(853);
  for (let i = 0; i < 110; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const w = 2.5 + rng() * 4.5;
    const h = 2.0 + rng() * 3.8;
    const rot = rng() * Math.PI;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = cx + ox * size;
        const py = cy + oy * size;
        if (px < -10 || px > size + 10 || py < -10 || py > size + 10) continue;

        aCtx.save();
        aCtx.translate(px, py);
        aCtx.rotate(rot);
        aCtx.fillStyle = 'rgba(249, 245, 236, 0.92)';
        aCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
        aCtx.restore();

        bCtx.save();
        bCtx.translate(px, py);
        bCtx.rotate(rot);
        bCtx.fillStyle = '#ffffff';
        bCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
        bCtx.restore();
      }
    }
  }

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildFrostedPineMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#1b3b25';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  const rng = createRng(907);
  // Layered feathery evergreen pine needle clusters
  for (let i = 0; i < 1900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 8 + rng() * 16;
    const angle = Math.PI * 0.5 + (rng() - 0.5) * 1.15;
    const frostTip = rng() > 0.72;

    const shade = rng();
    const color = frostTip
      ? `rgba(${clampByte(218 + shade * 30)}, ${clampByte(232 + shade * 20)}, ${clampByte(236 + shade * 16)}, 0.72)`
      : shade < 0.35
        ? '#173420'
        : shade < 0.75
          ? '#244d31'
          : '#316441';

    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = x + ox * size;
        const py = y + oy * size;
        if (px < -24 || px > size + 24 || py < -24 || py > size + 24) continue;

        aCtx.strokeStyle = color;
        aCtx.lineWidth = frostTip ? 2.1 : 1.8;
        aCtx.beginPath();
        aCtx.moveTo(px, py);
        aCtx.lineTo(px + dx, py + dy);
        aCtx.stroke();

        bCtx.strokeStyle = frostTip ? '#dcdcdc' : shade > 0.5 ? '#a4a4a4' : '#686868';
        bCtx.lineWidth = 2;
        bCtx.beginPath();
        bCtx.moveTo(px, py);
        bCtx.lineTo(px + dx, py + dy);
        bCtx.stroke();
      }
    }
  }

  return {
    map: toTexture(albedoCanvas, true, textures, 2, 2),
    bumpMap: toTexture(bumpCanvas, false, textures, 2, 2)
  };
}

function buildSugarPondIceMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const swirl = tileFbm2D(u, v, 5, 4, 1013);
      const frost = tileFbm2D(u + swirl * 0.18, v - swirl * 0.14, 10, 3, 1031);
      const ridge = Math.abs(frost - 0.5) < 0.045 ? (0.045 - Math.abs(frost - 0.5)) / 0.045 : 0;

      const idx = (y * size + x) * 4;
      const r = lerp(118, 168, swirl) + ridge * 78;
      const g = lerp(202, 228, swirl) + ridge * 38;
      const b = lerp(214, 240, swirl) + ridge * 24;

      aImg.data[idx] = clampByte(r);
      aImg.data[idx + 1] = clampByte(g);
      aImg.data[idx + 2] = clampByte(b);
      aImg.data[idx + 3] = 255;

      const bv = clampByte((0.48 + (swirl - 0.5) * 0.22 + ridge * 0.35) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Delicate icy skate-scuff arcs across the glazed sugar pond
  const rng = createRng(1049);
  aCtx.strokeStyle = 'rgba(235, 250, 255, 0.26)';
  bCtx.strokeStyle = 'rgba(220, 220, 220, 0.3)';
  for (let i = 0; i < 24; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 28 + rng() * 90;
    const a0 = rng() * Math.PI * 2;
    const a1 = a0 + 0.5 + rng() * 1.1;

    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.arc(cx, cy, rad, a0, a1);
    aCtx.stroke();

    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, a0, a1);
    bCtx.stroke();
  }

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildWalnutPlatterMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = tileFbm2D(u, v, 3, 4, 1103);
      // Seamless flowing walnut wood rings along U with gentle cathedral wave
      const ringPhase = (v * 9 + warp * 2.2) * Math.PI * 2;
      const ring = 0.5 + 0.5 * Math.sin(ringPhase);
      const sharpRing = Math.pow(ring, 0.72);
      const pore = tileValueNoise2D(u * 4, v, 32, 1129);
      const fine = tileValueNoise2D(u, v, 96, 1151);

      const t = sharpRing * 0.72 + warp * 0.2 + fine * 0.08;
      const idx = (y * size + x) * 4;

      // Rich heirloom dark walnut (#26140b to #492a19)
      aImg.data[idx] = clampByte(lerp(36, 72, t) - (pore < 0.14 ? 8 : 0));
      aImg.data[idx + 1] = clampByte(lerp(19, 41, t) - (pore < 0.14 ? 5 : 0));
      aImg.data[idx + 2] = clampByte(lerp(11, 24, t) - (pore < 0.14 ? 3 : 0));
      aImg.data[idx + 3] = 255;

      const bv = clampByte((0.46 + (sharpRing - 0.5) * 0.28 - (pore < 0.14 ? 0.22 : 0)) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = clampByte(clamp(0.32 + (1 - sharpRing) * 0.1 + (pore < 0.14 ? 0.18 : 0), 0.22, 0.62) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 2, 2),
    bumpMap: toTexture(bumpCanvas, false, textures, 2, 2),
    roughnessMap: toTexture(roughCanvas, false, textures, 2, 2)
  };
}

function buildBrushedBrassMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [roughCanvas, rCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowStreak = tileValueNoise2D(0.15, v, 64, 1217);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = tileValueNoise2D(u * 0.25, v, 48, 1231) * 0.65 + rowStreak * 0.35;
      const idx = (y * size + x) * 4;

      aImg.data[idx] = clampByte(206 + (brush - 0.5) * 24);
      aImg.data[idx + 1] = clampByte(162 + (brush - 0.5) * 20);
      aImg.data[idx + 2] = clampByte(72 + (brush - 0.5) * 14);
      aImg.data[idx + 3] = 255;

      const rv = clampByte(clamp(0.24 + brush * 0.14, 0.18, 0.42) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const bv = clampByte((0.4 + brush * 0.25) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    roughnessMap: toTexture(roughCanvas, false, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildChocolateMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const temper = tileFbm2D(u, v, 5, 3, 1301);
      const fine = tileValueNoise2D(u, v, 48, 1319);
      const idx = (y * size + x) * 4;

      aImg.data[idx] = clampByte(52 + temper * 16 + (fine - 0.5) * 5);
      aImg.data[idx + 1] = clampByte(25 + temper * 10 + (fine - 0.5) * 4);
      aImg.data[idx + 2] = clampByte(15 + temper * 7 + (fine - 0.5) * 3);
      aImg.data[idx + 3] = 255;

      const bv = clampByte((0.48 + (temper - 0.5) * 0.22 + (fine - 0.5) * 0.12) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildCaramelMaps(textures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const [bumpCanvas, bCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const ribbon = tileFbm2D(u, v, 4, 3, 1409);
      const streak = 0.5 + 0.5 * Math.sin((u * 4 + ribbon * 2.4) * Math.PI * 2);
      const idx = (y * size + x) * 4;

      aImg.data[idx] = clampByte(lerp(186, 228, streak * 0.65 + ribbon * 0.35));
      aImg.data[idx + 1] = clampByte(lerp(98, 146, streak * 0.65 + ribbon * 0.35));
      aImg.data[idx + 2] = clampByte(lerp(22, 44, streak * 0.65 + ribbon * 0.35));
      aImg.data[idx + 3] = 255;

      const bv = clampByte((0.46 + (streak - 0.5) * 0.22) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: toTexture(albedoCanvas, true, textures, 1, 1),
    bumpMap: toTexture(bumpCanvas, false, textures, 1, 1)
  };
}

function buildSleighLacquerMap(textures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = tileFbm2D(u * 2, v, 6, 3, 1511);
      const idx = (y * size + x) * 4;

      img.data[idx] = clampByte(158 + grain * 24);
      img.data[idx + 1] = clampByte(30 + grain * 12);
      img.data[idx + 2] = clampByte(32 + grain * 12);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, true, textures, 1, 1);
}

// --- Public Material Library Factory ---

export function createVillageMaterials(): VillageMaterials {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  // 1. Gingerbread walls & dark crust trim
  const wallMaps = buildGingerbreadMaps(textures, {
    baseRgb: [156, 83, 40],
    darkRgb: [122, 60, 26],
    lightRgb: [182, 108, 58],
    seed: 101,
    roughBase: 0.82,
    edgeToast: 0.72,
    repeat: 1
  });
  const gingerbreadWall = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'gingerbreadWall',
      map: wallMaps.map,
      bumpMap: wallMaps.bumpMap,
      bumpScale: 0.045,
      roughnessMap: wallMaps.roughnessMap,
      roughness: 0.84,
      metalness: 0.02
    })
  );

  const darkMaps = buildGingerbreadMaps(textures, {
    baseRgb: [110, 53, 24],
    darkRgb: [79, 34, 14],
    lightRgb: [136, 70, 34],
    seed: 199,
    roughBase: 0.78,
    edgeToast: 0.85,
    repeat: 1
  });
  const gingerbreadDark = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'gingerbreadDark',
      map: darkMaps.map,
      bumpMap: darkMaps.bumpMap,
      bumpScale: 0.04,
      roughnessMap: darkMaps.roughnessMap,
      roughness: 0.8,
      metalness: 0.02
    })
  );

  // 2. Scalloped biscuit shingle roof
  const roofMaps = buildGingerbreadRoofMaps(textures);
  const gingerbreadRoof = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'gingerbreadRoof',
      map: roofMaps.map,
      bumpMap: roofMaps.bumpMap,
      bumpScale: 0.065,
      roughnessMap: roofMaps.roughnessMap,
      roughness: 0.82,
      metalness: 0.02
    })
  );

  // 3. Crisp waffle/wafer biscuit cobble
  const waferMaps = buildWaferCobbleMaps(textures);
  const waferCobble = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'waferCobble',
      map: waferMaps.map,
      bumpMap: waferMaps.bumpMap,
      bumpScale: 0.055,
      roughnessMap: waferMaps.roughnessMap,
      roughness: 0.76,
      metalness: 0.02
    })
  );

  // 4. Creamy piped royal icing
  const icingMaps = buildRoyalIcingMaps(textures);
  const royalIcing = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'royalIcing',
      color: new THREE.Color('#fffaf1'),
      map: icingMaps.map,
      bumpMap: icingMaps.bumpMap,
      bumpScale: 0.014,
      roughness: 0.28,
      metalness: 0.0,
      clearcoat: 0.36,
      clearcoatRoughness: 0.22,
      sheen: 0.18,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#fff4e2')
    })
  );

  // 5. Sparkling crystalline powdered snow
  const snowMaps = buildPowderedSnowMaps(textures);
  const powderedSnow = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'powderedSnow',
      color: new THREE.Color('#f3f7fc'),
      map: snowMaps.map,
      bumpMap: snowMaps.bumpMap,
      bumpScale: 0.028,
      roughnessMap: snowMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
      sheen: 0.32,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#dfeeff')
    })
  );

  // 6. Warm amber stained sugar-glass windows + colorful rose window
  const windowMaps = buildSugarGlassWindowMaps(textures);
  const sugarGlassWindow = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'sugarGlassWindow',
      map: windowMaps.map,
      emissive: new THREE.Color('#ffad3b'),
      emissiveMap: windowMaps.emissiveMap,
      emissiveIntensity: 1.35,
      bumpMap: windowMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.18,
      metalness: 0.04
    })
  );

  const roseMaps = buildStainedRoseGlassMaps(textures);
  const stainedRoseGlass = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'stainedRoseGlass',
      map: roseMaps.map,
      emissive: new THREE.Color('#ffd082'),
      emissiveMap: roseMaps.emissiveMap,
      emissiveIntensity: 1.25,
      bumpMap: roseMaps.bumpMap,
      bumpScale: 0.028,
      roughness: 0.16,
      metalness: 0.05
    })
  );

  // 7. Glossy pulled-sugar peppermint stripe & radial swirl
  const stripeMap = buildPeppermintStripeMap(textures);
  const peppermintStripe = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'peppermintStripe',
      map: stripeMap,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85
    })
  );

  const swirlMap = buildPeppermintSwirlMap(textures);
  const peppermintSwirl = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'peppermintSwirl',
      map: swirlMap,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85
    })
  );

  // 8. Jewel-toned sugar-dusted gumdrops
  const crystalMaps = buildSugarCrystalMaps(textures);
  const makeGumdropMat = (name: string, hex: string, emissiveHex: string, seed: number) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        name,
        map: buildGumdropAlbedo(textures, hex, seed),
        bumpMap: crystalMaps.bumpMap,
        bumpScale: 0.032,
        roughnessMap: crystalMaps.roughnessMap,
        roughness: 0.34,
        metalness: 0.0,
        clearcoat: 0.28,
        clearcoatRoughness: 0.3,
        sheen: 0.38,
        sheenRoughness: 0.42,
        sheenColor: new THREE.Color('#ffffff'),
        emissive: new THREE.Color(emissiveHex),
        emissiveIntensity: 0.14
      })
    );

  const gumdropRuby = makeGumdropMat('gumdropRuby', '#d62849', '#6e0d20', 731);
  const gumdropEmerald = makeGumdropMat('gumdropEmerald', '#1e8c56', '#0c4728', 743);
  const gumdropAmber = makeGumdropMat('gumdropAmber', '#eb961e', '#6e3f08', 757);
  const gumdropPlum = makeGumdropMat('gumdropPlum', '#823c99', '#3d154d', 769);
  const gumdropSky = makeGumdropMat('gumdropSky', '#3292c7', '#124663', 787);

  // 9. Dark tempered chocolate, spun caramel glaze, salted pretzel bark
  const chocMaps = buildChocolateMaps(textures);
  const chocolateDark = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'chocolateDark',
      map: chocMaps.map,
      bumpMap: chocMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.32,
      metalness: 0.06
    })
  );

  const caramelMaps = buildCaramelMaps(textures);
  const caramelGlaze = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'caramelGlaze',
      map: caramelMaps.map,
      bumpMap: caramelMaps.bumpMap,
      bumpScale: 0.012,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.88,
      clearcoatRoughness: 0.1
    })
  );

  const pretzelMaps = buildPretzelWoodMaps(textures);
  const pretzelWood = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'pretzelWood',
      map: pretzelMaps.map,
      bumpMap: pretzelMaps.bumpMap,
      bumpScale: 0.042,
      roughness: 0.45,
      metalness: 0.02
    })
  );

  // 10. Frosted alpine pine & translucent sugar-glass pond ice
  const pineMaps = buildFrostedPineMaps(textures);
  const frostedPine = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'frostedPine',
      map: pineMaps.map,
      bumpMap: pineMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.78,
      metalness: 0.0
    })
  );

  const pondMaps = buildSugarPondIceMaps(textures);
  const sugarPondIce = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'sugarPondIce',
      color: new THREE.Color('#a4e3ed'),
      map: pondMaps.map,
      bumpMap: pondMaps.bumpMap,
      bumpScale: 0.016,
      roughness: 0.08,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.88,
      reflectivity: 0.9
    })
  );

  // 11. Heirloom walnut platter, brushed brass plaque, lantern glow, sleigh red
  const walnutMaps = buildWalnutPlatterMaps(textures);
  const walnutPlatter = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'walnutPlatter',
      map: walnutMaps.map,
      bumpMap: walnutMaps.bumpMap,
      bumpScale: 0.018,
      roughnessMap: walnutMaps.roughnessMap,
      roughness: 0.35,
      metalness: 0.04
    })
  );

  const brassMaps = buildBrushedBrassMaps(textures);
  const brassPlaque = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'brassPlaque',
      map: brassMaps.map,
      roughnessMap: brassMaps.roughnessMap,
      bumpMap: brassMaps.bumpMap,
      bumpScale: 0.01,
      roughness: 0.28,
      metalness: 0.78
    })
  );

  const lanternGlow = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'lanternGlow',
      color: new THREE.Color('#ffebb8'),
      emissive: new THREE.Color('#ffd478'),
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.0
    })
  );

  const sleighMap = buildSleighLacquerMap(textures);
  const sleighRed = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'sleighRed',
      map: sleighMap,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.68,
      clearcoatRoughness: 0.14
    })
  );

  const windowMaterials: THREE.MeshStandardMaterial[] = [
    sugarGlassWindow,
    stainedRoseGlass
  ];

  const setWindowGlow = (intensity: number): void => {
    const safe = Math.max(0, intensity);
    sugarGlassWindow.emissiveIntensity = safe;
    stainedRoseGlass.emissiveIntensity = safe * 0.92;
  };

  const dispose = (): void => {
    for (const tex of textures) {
      tex.dispose();
    }
    for (const mat of materials) {
      mat.dispose();
    }
  };

  return {
    gingerbreadWall,
    gingerbreadDark,
    gingerbreadRoof,
    waferCobble,
    royalIcing,
    powderedSnow,
    sugarGlassWindow,
    stainedRoseGlass,
    peppermintStripe,
    peppermintSwirl,
    gumdropRuby,
    gumdropEmerald,
    gumdropAmber,
    gumdropPlum,
    gumdropSky,
    chocolateDark,
    caramelGlaze,
    pretzelWood,
    frostedPine,
    sugarPondIce,
    walnutPlatter,
    brassPlaque,
    lanternGlow,
    sleighRed,
    windowMaterials,
    setWindowGlow,
    dispose
  };
}
