import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createWoodFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  // Warm honey-walnut hardwood planks matching cozy 3D diorama
  ctx.fillStyle = '#7c4827';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const tone = (i % 3) * 11 - 10;
    ctx.fillStyle = `rgb(${132 + tone}, ${79 + Math.round(tone * 0.7)}, ${45 + Math.round(tone * 0.45)})`;
    ctx.fillRect(0, y + 2, 512, plankH - 3);

    // Subtle warm grain streaks
    ctx.strokeStyle = 'rgba(60, 30, 14, 0.2)';
    ctx.lineWidth = 1.25;
    for (let g = 0; g < 10; g++) {
      const gy = y + 6 + (g * (plankH - 10)) / 10;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + ((g % 2) * 3 - 1.5), 340, gy - ((g % 2) * 3 - 1.5), 512, gy);
      ctx.stroke();
    }

    // Crisp dark plank seam
    ctx.fillStyle = '#472613';
    ctx.fillRect(0, y, 512, 2.5);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, y, 512, 3);

    const jointX = ((i * 193 + 80) % 420) + 40;
    ctx.fillRect(jointX, y, 2, plankH);
    bCtx.fillRect(jointX, y, 2, plankH);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.5, 3.5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.5, 3.5);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createMonitorScreenTexture(
  accentHex = '#38bdf8',
  isWorking = false,
  qualityScore = 20,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 288);

  const grad = ctx.createLinearGradient(0, 0, 512, 288);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 288);

  // Top bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillStyle = accentHex;
  ctx.fillRect(12, 7, 52, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(72, 7, 36, 10);

  // Vibrant game / video preview viewport
  ctx.fillStyle = '#090d16';
  ctx.fillRect(16, 34, 308, 152);
  const pGrad = ctx.createLinearGradient(24, 42, 316, 178);
  pGrad.addColorStop(0, '#38bdf8');
  pGrad.addColorStop(0.55, '#34d399');
  pGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = pGrad;
  ctx.fillRect(24, 42, 292, 136);

  // Stylized mountain/landscape silhouette inside preview
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.moveTo(24, 178);
  ctx.lineTo(110, 105);
  ctx.lineTo(185, 145);
  ctx.lineTo(255, 88);
  ctx.lineTo(316, 178);
  ctx.closePath();
  ctx.fill();

  // Play icon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.moveTo(160, 92);
  ctx.lineTo(160, 126);
  ctx.lineTo(190, 109);
  ctx.closePath();
  ctx.fill();

  // Right inspector / chat panel
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(334, 34, 162, 152);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#38bdf8';
    const w = 42 + ((qualityScore + i * 21) % 95);
    ctx.fillRect(346, 48 + i * 22, w, 10);
  }

  // Bottom Timeline tracks
  ctx.fillStyle = '#090d16';
  ctx.fillRect(16, 196, 480, 78);
  const trackColors = [accentHex, '#34d399', '#f59e0b'];
  for (let t = 0; t < 3; t++) {
    ctx.fillStyle = trackColors[t];
    for (let c = 0; c < 4; c++) {
      const cx = 28 + c * 114 + t * 14;
      const cw = 84 + ((c * 17) % 24);
      ctx.fillRect(cx, 206 + t * 21, cw, 13);
    }
  }

  // Playhead
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(isWorking ? 294 : 185, 194, 3, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNeonWallSignTexture(label: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 224);
  ctx.clearRect(0, 0, 512, 224);

  // Soft outer cyan halo
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#a5f3fc';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cleanText = (label || 'Studio').trim();
  const fontSize = cleanText.length > 14 ? 46 : 58;
  ctx.font = `italic 800 ${fontSize}px Cairo, Georgia, serif`;
  ctx.fillText(cleanText, 256, 92);

  // Decorative neon underline wave
  ctx.beginPath();
  ctx.moveTo(110, 152);
  ctx.bezierCurveTo(190, 134, 322, 168, 402, 146);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#67e8f9';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTvDashboardTexture(subs: number, totalViews: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 288);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 288);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(24, 24, 62, 40);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(48, 34);
  ctx.lineTo(48, 54);
  ctx.lineTo(66, 44);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(subs.toLocaleString('en-US'), 105, 56);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px sans-serif';
  ctx.fillText(`TOTAL VIEWS: ${totalViews.toLocaleString('en-US')}`, 24, 96);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 4;
  ctx.beginPath();
  const points = [230, 215, 220, 190, 175, 185, 145, 125, 132, 108];
  points.forEach((py, idx) => {
    const px = 28 + idx * 50;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBoxTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c49563';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(80, 48, 22, 0.1)';
  for (let i = 0; i < 50; i++) {
    ctx.fillRect((i * 43) % 256, (i * 29) % 256, 16, 2);
  }

  ctx.fillStyle = '#e0c294';
  ctx.fillRect(108, 0, 40, 256);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 42, 68, 54);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(36, 52, 52, 6);
  ctx.fillRect(36, 64, 38, 4);
  ctx.fillRect(36, 74, 46, 12);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(185, 180, 28, 0.25, Math.PI - 0.25);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlaqueTexture(variant: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 192);
  const bg =
    variant === 'plaque_gold'
      ? '#d97706'
      : variant === 'plaque_diamond'
        ? '#0891b2'
        : '#94a3b8';
  const hi =
    variant === 'plaque_gold'
      ? '#fde68a'
      : variant === 'plaque_diamond'
        ? '#cffafe'
        : '#f1f5f9';

  const grad = ctx.createLinearGradient(0, 0, 256, 192);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.5, hi);
  grad.addColorStop(1, bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(78, 46, 100, 68);
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.moveTo(118, 62);
  ctx.lineTo(118, 98);
  ctx.lineTo(148, 80);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(68, 134, 120, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
