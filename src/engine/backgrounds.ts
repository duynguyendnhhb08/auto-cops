import type {
  SceneOverlayProp,
  SceneSetting,
  TimeOfDay,
  WeatherType,
} from '../types/storyboard';

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const GROUND_Y = 555;

const customBgCache = new Map<string, HTMLImageElement>();

export function clearCustomBgCache() {
  customBgCache.clear();
}

function getCustomBgImage(dataUrl: string): HTMLImageElement | null {
  let img = customBgCache.get(dataUrl);
  if (!img) {
    img = new Image();
    if (!dataUrl.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.src = dataUrl;
    customBgCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadSceneImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const existing = customBgCache.get(url);
    if (existing && existing.complete && existing.naturalWidth > 0) {
      resolve();
      return;
    }
    const img = existing || new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve();
    img.onerror = () => resolve();
    if (!existing) {
      img.src = url;
      customBgCache.set(url, img);
    }
  });
}

function drawSkyGradient(ctx: CanvasRenderingContext2D, timeOfDay: TimeOfDay) {
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  if (timeOfDay === 'day') {
    grad.addColorStop(0, '#334e68');
    grad.addColorStop(1, '#627d98');
  } else if (timeOfDay === 'dusk') {
    grad.addColorStop(0, '#14192e');
    grad.addColorStop(0.55, '#3b2547');
    grad.addColorStop(1, '#7c3f3f');
  } else if (timeOfDay === 'interior') {
    grad.addColorStop(0, '#111622');
    grad.addColorStop(1, '#1b2232');
  } else {
    grad.addColorStop(0, '#050811');
    grad.addColorStop(0.6, '#0d1526');
    grad.addColorStop(1, '#182338');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawStars(ctx: CanvasRenderingContext2D, t: number) {
  for (let i = 0; i < 42; i++) {
    const sx = (i * 197 + 43) % CANVAS_W;
    const sy = (i * 79 + 19) % 240;
    const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2 + i));
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, i % 4 === 0 ? 2.5 : 1.6, i % 4 === 0 ? 2.5 : 1.6);
  }
}

function drawStreetLamp(ctx: CanvasRenderingContext2D, x: number, groundY: number, flicker = 1) {
  // Pole
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, 150);
  ctx.lineTo(x + 36, 150);
  ctx.stroke();

  // Lamp head
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x + 22, 150, 20, 6);

  // Volumetric light cone
  const coneGrad = ctx.createLinearGradient(x + 32, 155, x + 32, groundY);
  coneGrad.addColorStop(0, `rgba(254, 240, 138, ${0.28 * flicker})`);
  coneGrad.addColorStop(0.6, `rgba(254, 240, 138, ${0.08 * flicker})`);
  coneGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(x + 22, 156);
  ctx.lineTo(x + 42, 156);
  ctx.lineTo(x + 175, groundY);
  ctx.lineTo(x - 110, groundY);
  ctx.closePath();
  ctx.fill();
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  height: number,
  color: string,
) {
  ctx.fillStyle = '#271e1a';
  ctx.fillRect(x - 6, groundY - height * 0.25, 12, height * 0.25);

  ctx.fillStyle = color;
  for (let layer = 0; layer < 3; layer++) {
    const base = groundY - height * (0.2 + layer * 0.24);
    const top = base - height * (0.38 - layer * 0.04);
    const halfW = (height * 0.28) * (1 - layer * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - halfW, base);
    ctx.lineTo(x + halfW, base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCottage(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  isNight: boolean,
) {
  // Walls
  ctx.fillStyle = isNight ? '#1e2433' : '#4a3d35';
  ctx.fillRect(x, groundY - h, w, h);
  ctx.strokeStyle = isNight ? '#334155' : '#2d231d';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, groundY - h, w, h);

  // Sloped roof
  ctx.fillStyle = isNight ? '#111827' : '#6b3e2e';
  ctx.beginPath();
  ctx.moveTo(x - 16, groundY - h + 4);
  ctx.lineTo(x + w / 2, groundY - h - 52);
  ctx.lineTo(x + w + 16, groundY - h + 4);
  ctx.closePath();
  ctx.fill();

  // Door
  ctx.fillStyle = '#291f1a';
  ctx.fillRect(x + w * 0.16, groundY - 68, 34, 68);

  // Window
  ctx.fillStyle = isNight ? 'rgba(253, 224, 71, 0.72)' : '#1e293b';
  ctx.fillRect(x + w * 0.56, groundY - h * 0.62, 38, 30);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + w * 0.56, groundY - h * 0.62, 38, 30);

  if (isNight) {
    const winGlow = ctx.createRadialGradient(
      x + w * 0.56 + 19,
      groundY - h * 0.62 + 15,
      4,
      x + w * 0.56 + 19,
      groundY - h * 0.62 + 15,
      85,
    );
    winGlow.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
    winGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = winGlow;
    ctx.beginPath();
    ctx.arc(x + w * 0.56 + 19, groundY - h * 0.62 + 15, 85, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  setting: SceneSetting,
  timeOfDay: TimeOfDay,
  t: number,
  showPoliceTape: boolean,
  showEvidenceMarkers: boolean,
  showFootprints = false,
  overlayProps: SceneOverlayProp[] = [],
  customBgDataUrl?: string,
  signText?: string,
  isFullAiArt = false,
) {
  if (customBgDataUrl) {
    const img = getCustomBgImage(customBgDataUrl);
    if (img) {
      const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
      if (!isFullAiArt) {
        // Subtle contrast scrim so live 2D stickmen pop cleanly
        ctx.fillStyle = 'rgba(7, 11, 20, 0.28)';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
      }
    } else {
      drawSkyGradient(ctx, timeOfDay);
    }
  } else {
    drawSkyGradient(ctx, timeOfDay);
  }

  if (!customBgDataUrl) {

  if (setting === 'street_night') {
    // Distant city skyline
    const buildings = [
      { x: 0, w: 140, h: 300 },
      { x: 130, w: 110, h: 370 },
      { x: 230, w: 160, h: 260 },
      { x: 380, w: 130, h: 400 },
      { x: 500, w: 170, h: 310 },
      { x: 660, w: 120, h: 350 },
      { x: 770, w: 180, h: 280 },
      { x: 940, w: 150, h: 390 },
      { x: 1080, w: 200, h: 320 },
    ];
    for (const b of buildings) {
      ctx.fillStyle = '#0e1624';
      ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, GROUND_Y - b.h, b.w, b.h);

      // Lit windows
      for (let wy = GROUND_Y - b.h + 24; wy < GROUND_Y - 70; wy += 36) {
        for (let wx = b.x + 16; wx < b.x + b.w - 22; wx += 28) {
          const hash = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453;
          if (hash - Math.floor(hash) > 0.68) {
            ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
            ctx.fillRect(wx, wy, 14, 18);
          }
        }
      }
    }

    // Sidewalk & asphalt
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, GROUND_Y - 35, CANVAS_W, 38);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);

    // Road lane dashes
    ctx.fillStyle = 'rgba(248, 250, 252, 0.22)';
    for (let x = 20; x < CANVAS_W; x += 110) {
      ctx.fillRect(x, GROUND_Y + 75, 58, 7);
    }

    // Street lamps
    drawStreetLamp(ctx, 210, GROUND_Y - 12);
    drawStreetLamp(ctx, 940, GROUND_Y - 12);
  } else if (setting === 'convenience_store') {
    // Store walls & checkered floor
    ctx.fillStyle = '#1a2333';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Fluorescent ceiling fixtures
    for (const lx of [220, 640, 1060]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(lx - 90, 42, 180, 10);
      const glow = ctx.createRadialGradient(lx, 52, 10, lx, 160, 260);
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
      glow.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 260, 42, 520, 320);
    }

    // Glass entrance door on left
    ctx.fillStyle = '#0a101d';
    ctx.fillRect(55, 190, 165, GROUND_Y - 190);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(55, 190, 165, GROUND_Y - 190);
    // "OPEN 24H" neon sign
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('OPEN 24H', 88, 232);

    // Product shelves in background
    for (let sx = 280; sx <= 640; sx += 180) {
      ctx.fillStyle = '#243044';
      ctx.fillRect(sx, 240, 150, GROUND_Y - 240);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, 240, 150, GROUND_Y - 240);
      for (let sy = 285; sy < GROUND_Y - 20; sy += 58) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx + 6, sy, 138, 6);
        // Product boxes
        const colors = ['#38bdf8', '#f59e0b', '#ef4444', '#22c55e', '#a78bfa'];
        for (let px = sx + 14; px < sx + 130; px += 24) {
          ctx.fillStyle = colors[(px + sy) % colors.length];
          ctx.globalAlpha = 0.55;
          ctx.fillRect(px, sy - 26, 16, 26);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Checkout counter on right
    ctx.fillStyle = '#2c3a4f';
    ctx.fillRect(820, GROUND_Y - 115, 360, 115);
    ctx.fillStyle = '#475569';
    ctx.fillRect(810, GROUND_Y - 125, 380, 14);
    // Cash register
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(910, GROUND_Y - 170, 74, 45);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(922, GROUND_Y - 160, 32, 12);

    // Floor tiles
    ctx.fillStyle = '#141c2b';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 40, CANVAS_H);
      ctx.stroke();
    }
  } else if (setting === 'alleyway') {
    // Dark brick walls left and right
    ctx.fillStyle = '#151923';
    ctx.fillRect(0, 80, CANVAS_W, GROUND_Y - 80);

    // Brick texture lines
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.18)';
    ctx.lineWidth = 1;
    for (let by = 95; by < GROUND_Y; by += 24) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(CANVAS_W, by);
      ctx.stroke();
      const offset = (by / 24) % 2 === 0 ? 0 : 25;
      for (let bx = offset; bx < CANVAS_W; bx += 50) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by + 24);
        ctx.stroke();
      }
    }

    // Chain-link fence dead-end on right
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    for (let fx = 940; fx < CANVAS_W; fx += 24) {
      ctx.beginPath();
      ctx.moveTo(fx, 180);
      ctx.lineTo(fx + 60, GROUND_Y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx + 60, 180);
      ctx.lineTo(fx, GROUND_Y);
      ctx.stroke();
    }

    // Green metal dumpster
    ctx.fillStyle = '#16382b';
    ctx.fillRect(140, GROUND_Y - 125, 210, 125);
    ctx.strokeStyle = '#2d5a47';
    ctx.lineWidth = 3;
    ctx.strokeRect(140, GROUND_Y - 125, 210, 125);
    ctx.fillStyle = '#0f2920';
    ctx.fillRect(134, GROUND_Y - 135, 222, 14);

    // Flickering wall lamp
    const flicker = Math.sin(t * 17) > -0.82 ? 1 : 0.35;
    drawStreetLamp(ctx, 590, GROUND_Y, flicker);

    // Wet ground + puddles
    ctx.fillStyle = '#0d121c';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.beginPath();
    ctx.ellipse(540, GROUND_Y + 45, 160, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (setting === 'highway_chase') {
    // High-speed scrolling night highway
    const scroll = (t * 680) % 240;
    const poleScroll = (t * 520) % 420;

    // Distant horizon hills
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 40);
    for (let x = 0; x <= CANVAS_W; x += 160) {
      ctx.lineTo(x, GROUND_Y - 70 - Math.sin(x * 0.01) * 35);
    }
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Guardrail
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, GROUND_Y - 38, CANVAS_W, 8);
    for (let gx = -scroll; gx < CANVAS_W + 60; gx += 80) {
      ctx.fillRect(gx, GROUND_Y - 42, 6, 42);
    }

    // Passing highway lamps
    for (let lx = CANVAS_W + 200 - poleScroll; lx > -200; lx -= 420) {
      drawStreetLamp(ctx, lx, GROUND_Y - 25, 0.9);
    }

    // Asphalt
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y - 6, CANVAS_W, CANVAS_H - GROUND_Y + 6);

    // Fast scrolling dashed lines
    ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
    for (let dx = -scroll; dx < CANVAS_W + 240; dx += 240) {
      ctx.fillRect(dx, GROUND_Y + 62, 110, 8);
    }
  } else if (setting === 'interrogation_room') {
    // Concrete room walls
    ctx.fillStyle = '#181e29';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // One-way observation mirror
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(360, 120, 560, 210);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    ctx.strokeRect(360, 120, 560, 210);
    // Subtle diagonal glass reflection
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(430, 125);
    ctx.lineTo(380, 325);
    ctx.moveTo(510, 125);
    ctx.lineTo(460, 325);
    ctx.stroke();

    // Hanging overhead single cone light
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(640, 0);
    ctx.lineTo(640, 145);
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(605, 165);
    ctx.lineTo(675, 165);
    ctx.lineTo(656, 140);
    ctx.lineTo(624, 140);
    ctx.closePath();
    ctx.fill();

    // Harsh noir spotlight cone
    const cone = ctx.createLinearGradient(640, 165, 640, GROUND_Y);
    cone.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
    cone.addColorStop(1, 'rgba(254, 249, 195, 0.02)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(608, 165);
    ctx.lineTo(672, 165);
    ctx.lineTo(940, GROUND_Y);
    ctx.lineTo(340, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Metal interrogation table in center
    ctx.fillStyle = '#334155';
    ctx.fillRect(510, GROUND_Y - 100, 260, 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(535, GROUND_Y - 86, 14, 86);
    ctx.fillRect(731, GROUND_Y - 86, 14, 86);
    // Evidence folder on table
    ctx.fillStyle = '#d97706';
    ctx.fillRect(585, GROUND_Y - 106, 62, 6);

    // Floor
    ctx.fillStyle = '#0f141e';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'house_interior') {
    // Apartment wall
    ctx.fillStyle = '#1a202e';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    // Baseboard
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, GROUND_Y - 16, CANVAS_W, 16);

    // Night window showing moon
    ctx.fillStyle = '#091020';
    ctx.fillRect(460, 130, 280, 190);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(460, 130, 280, 190);
    ctx.beginPath();
    ctx.moveTo(600, 130);
    ctx.lineTo(600, 320);
    ctx.moveTo(460, 225);
    ctx.lineTo(740, 225);
    ctx.stroke();
    // Moon
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(680, 175, 22, 0, Math.PI * 2);
    ctx.fill();

    // Door on left
    ctx.fillStyle = '#293244';
    ctx.fillRect(90, 210, 140, GROUND_Y - 210);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(90, 210, 140, GROUND_Y - 210);

    // Couch silhouette on right
    ctx.fillStyle = '#263042';
    ctx.fillRect(830, GROUND_Y - 110, 310, 110);
    ctx.fillStyle = '#1e2736';
    ctx.fillRect(850, GROUND_Y - 72, 270, 48);

    // Hardwood floor
    ctx.fillStyle = '#171316';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'bank_lobby') {
    // Grand bank interior
    ctx.fillStyle = '#151c2c';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Classical marble columns
    for (const px of [140, 440, 840, 1140]) {
      ctx.fillStyle = '#253147';
      ctx.fillRect(px - 28, 60, 56, GROUND_Y - 60);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 36, 52, 72, 16);
      ctx.fillRect(px - 36, GROUND_Y - 18, 72, 18);
    }

    // Round vault door in center background
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(640, 340, 115, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(640, 340, 40, 0, Math.PI * 2);
    ctx.stroke();

    // Pulsing red bank alarm strobe
    const pulse = (Math.sin(t * 9) + 1) * 0.5;
    const alarmGlow = ctx.createRadialGradient(640, 90, 10, 640, 280, 480);
    alarmGlow.addColorStop(0, `rgba(239, 68, 68, ${0.32 * pulse})`);
    alarmGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = alarmGlow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Marble floor
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'village') {
    const isNight = timeOfDay === 'night';
    const isDusk = timeOfDay === 'dusk';

    // Distant Himalayan / mountain silhouettes
    ctx.fillStyle = isNight ? '#0c1526' : isDusk ? '#2d243b' : '#4a627a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 60);
    ctx.lineTo(190, 175);
    ctx.lineTo(380, 320);
    ctx.lineTo(620, 135);
    ctx.lineTo(860, 290);
    ctx.lineTo(1090, 155);
    ctx.lineTo(CANVAS_W, 270);
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Subtle snow caps on high peaks
    ctx.fillStyle = isNight ? 'rgba(203, 213, 225, 0.18)' : 'rgba(241, 245, 249, 0.45)';
    ctx.beginPath();
    ctx.moveTo(620, 135);
    ctx.lineTo(568, 195);
    ctx.lineTo(605, 185);
    ctx.lineTo(632, 202);
    ctx.lineTo(672, 188);
    ctx.closePath();
    ctx.fill();

    // Foothills & treeline
    ctx.fillStyle = isNight ? '#0d1c1b' : isDusk ? '#1f2b29' : '#2f4b3c';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 30);
    for (let x = 0; x <= CANVAS_W; x += 120) {
      ctx.lineTo(x, GROUND_Y - 95 - Math.sin(x * 0.008) * 32);
    }
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Background pine trees
    const treeCol = isNight ? '#0b1e19' : isDusk ? '#182b24' : '#1f4030';
    drawPineTree(ctx, 40, GROUND_Y - 12, 190, treeCol);
    drawPineTree(ctx, 430, GROUND_Y - 14, 165, treeCol);
    drawPineTree(ctx, 940, GROUND_Y - 12, 210, treeCol);
    drawPineTree(ctx, 1140, GROUND_Y - 10, 235, treeCol);
    drawPineTree(ctx, 1225, GROUND_Y - 8, 195, treeCol);

    // Village cottages
    drawCottage(ctx, 85, GROUND_Y - 8, 185, 135, isNight);
    drawCottage(ctx, 515, GROUND_Y - 10, 160, 118, isNight);

    // Wooden farm fence
    ctx.strokeStyle = isNight ? '#3b2f2a' : '#6b5344';
    ctx.lineWidth = 4;
    for (let fx = 285; fx <= 890; fx += 48) {
      ctx.beginPath();
      ctx.moveTo(fx, GROUND_Y - 8);
      ctx.lineTo(fx, GROUND_Y - 48);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(285, GROUND_Y - 38);
    ctx.lineTo(890, GROUND_Y - 38);
    ctx.moveTo(285, GROUND_Y - 22);
    ctx.lineTo(890, GROUND_Y - 22);
    ctx.stroke();

    // Dirt village path
    ctx.fillStyle = isNight ? '#1b1817' : isDusk ? '#342923' : '#4a3d33';
    ctx.fillRect(0, GROUND_Y - 8, CANVAS_W, CANVAS_H - GROUND_Y + 8);
    ctx.fillStyle = isNight ? 'rgba(15, 23, 42, 0.3)' : 'rgba(214, 190, 165, 0.14)';
    ctx.fillRect(0, GROUND_Y + 18, CANVAS_W, 48);
  } else if (setting === 'forest_road') {
    const isNight = timeOfDay === 'night';
    const isDusk = timeOfDay === 'dusk';

    // Dense tree line behind road
    const backTree = isNight ? '#071411' : isDusk ? '#15221e' : '#1d382a';
    const frontTree = isNight ? '#0c211b' : isDusk ? '#1d332a' : '#254d38';
    for (let tx = 40; tx < CANVAS_W; tx += 95) {
      drawPineTree(ctx, tx, GROUND_Y - 25, 210 + ((tx * 13) % 90), backTree);
    }
    for (let tx = 680; tx < CANVAS_W + 60; tx += 110) {
      drawPineTree(ctx, tx, GROUND_Y - 8, 260 + ((tx * 7) % 80), frontTree);
    }

    // Forest entrance sign / shrubs on right
    ctx.fillStyle = isNight ? '#0a1f18' : '#1b3a2b';
    for (const bx of [820, 920, 1030, 1140, 1230]) {
      ctx.beginPath();
      ctx.arc(bx, GROUND_Y - 6, 48, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Rural roadside dirt & grass verge
    ctx.fillStyle = isNight ? '#14201b' : '#263b2d';
    ctx.fillRect(0, GROUND_Y - 18, CANVAS_W, 24);
    ctx.fillStyle = isNight ? '#1d1917' : isDusk ? '#362b24' : '#4f4034';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);

    // Tire tracks on dirt road
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 42);
    ctx.lineTo(CANVAS_W, GROUND_Y + 42);
    ctx.moveTo(0, GROUND_Y + 74);
    ctx.lineTo(CANVAS_W, GROUND_Y + 74);
    ctx.stroke();
  } else if (setting === 'dense_forest') {
    const isNight = timeOfDay === 'night';
    const isDusk = timeOfDay === 'dusk';

    // Atmospheric misty woods backdrop
    ctx.fillStyle = isNight ? '#06100e' : isDusk ? '#141f1c' : '#182e24';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Light shafts filtering down through canopy
    for (const sx of [260, 620, 960]) {
      const ray = ctx.createLinearGradient(sx, 0, sx + 90, GROUND_Y);
      ray.addColorStop(
        0,
        isNight
          ? 'rgba(148, 163, 184, 0.14)'
          : isDusk
            ? 'rgba(251, 146, 60, 0.18)'
            : 'rgba(254, 249, 195, 0.2)',
      );
      ray.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 80, 0);
      ctx.lineTo(sx + 190, GROUND_Y);
      ctx.lineTo(sx + 40, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Thick tree trunks across depth layers
    const trunks = [70, 210, 390, 560, 740, 890, 1040, 1185];
    for (let i = 0; i < trunks.length; i++) {
      const tx = trunks[i];
      const w = i % 2 === 0 ? 44 : 28;
      ctx.fillStyle = i % 2 === 0 ? '#111c17' : '#0b1410';
      ctx.fillRect(tx - w / 2, 0, w, GROUND_Y);
    }

    // Canopy overhang at top
    ctx.fillStyle = isNight ? '#040c0a' : '#0d1f18';
    for (let cx = 0; cx <= CANVAS_W; cx += 110) {
      ctx.beginPath();
      ctx.arc(cx, 35, 95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rustling dense bushes on right & left foreground edges
    const rustle = Math.sin(t * 7) * 3;
    ctx.fillStyle = isNight ? '#0a1c15' : '#173527';
    for (const bx of [860, 950, 1050, 1140, 1230]) {
      ctx.beginPath();
      ctx.arc(bx + rustle, GROUND_Y - 12, 62, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Forest floor with fallen leaves & mist
    ctx.fillStyle = isNight ? '#0c1511' : '#1b281d';
    ctx.fillRect(0, GROUND_Y - 8, CANVAS_W, CANVAS_H - GROUND_Y + 8);
  } else if (setting === 'warehouse') {
    const isDay = timeOfDay === 'day';

    // Old abandoned timber / corrugated warehouse interior
    ctx.fillStyle = '#141312';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Vertical wooden plank lines
    ctx.strokeStyle = 'rgba(120, 95, 70, 0.16)';
    ctx.lineWidth = 2;
    for (let px = 0; px < CANVAS_W; px += 46) {
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, GROUND_Y);
      ctx.stroke();
    }

    // Roof rafters / beams
    ctx.fillStyle = '#261f1a';
    ctx.fillRect(0, 0, CANVAS_W, 44);
    for (const rx of [160, 480, 800, 1120]) {
      ctx.fillRect(rx - 14, 44, 28, GROUND_Y - 44);
    }

    // Dusty sunbeams / light shafts pouring from high broken windows
    if (isDay || timeOfDay === 'dusk') {
      for (const wx of [260, 660]) {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
        ctx.fillRect(wx, 95, 90, 48);
        const beam = ctx.createLinearGradient(wx + 45, 140, wx + 180, GROUND_Y);
        beam.addColorStop(0, 'rgba(254, 243, 199, 0.2)');
        beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(wx, 143);
        ctx.lineTo(wx + 90, 143);
        ctx.lineTo(wx + 240, GROUND_Y);
        ctx.lineTo(wx + 60, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Wooden crates & hay barrels stacked on right hiding corner
    ctx.fillStyle = '#3b2b1e';
    ctx.fillRect(880, GROUND_Y - 95, 110, 95);
    ctx.strokeStyle = '#5c4330';
    ctx.lineWidth = 3;
    ctx.strokeRect(880, GROUND_Y - 95, 110, 95);
    ctx.beginPath();
    ctx.moveTo(880, GROUND_Y - 95);
    ctx.lineTo(990, GROUND_Y);
    ctx.stroke();

    ctx.fillStyle = '#2e2219';
    ctx.fillRect(1010, GROUND_Y - 135, 125, 135);
    ctx.strokeRect(1010, GROUND_Y - 135, 125, 135);

    // Shadowy hiding nook on right
    const shadow = ctx.createLinearGradient(760, 0, CANVAS_W, 0);
    shadow.addColorStop(0, 'rgba(0,0,0,0)');
    shadow.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = shadow;
    ctx.fillRect(760, 0, CANVAS_W - 760, GROUND_Y);

    // Dusty concrete / dirt barn floor
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'suburb_neighborhood') {
    const isNight = timeOfDay === 'night';
    const isDusk = timeOfDay === 'dusk';

    // Soft clouds in daytime
    if (!isNight) {
      ctx.fillStyle = isDusk ? 'rgba(251, 146, 60, 0.2)' : 'rgba(241, 245, 249, 0.25)';
      for (const [cx, cy, r] of [[220, 105, 42], [260, 95, 52], [305, 108, 38], [860, 120, 46], [910, 110, 54], [955, 124, 36]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Suburban leafy trees in background
    const leafCol = isNight ? '#11261f' : isDusk ? '#1f3a2e' : '#2e5d43';
    for (const tx of [90, 495, 770, 1195]) {
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(tx - 8, GROUND_Y - 120, 16, 95);
      ctx.fillStyle = leafCol;
      ctx.beginPath();
      ctx.arc(tx, GROUND_Y - 145, 52, 0, Math.PI * 2);
      ctx.arc(tx - 32, GROUND_Y - 122, 36, 0, Math.PI * 2);
      ctx.arc(tx + 32, GROUND_Y - 122, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    // Suburban House 1 (left-center)
    const drawSuburbHouse = (hx: number, wallCol: string, roofCol: string) => {
      ctx.fillStyle = wallCol;
      ctx.fillRect(hx, GROUND_Y - 225, 310, 195);
      ctx.strokeStyle = 'rgba(15,23,42,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(hx, GROUND_Y - 225, 310, 195);
      // Roof
      ctx.fillStyle = roofCol;
      ctx.beginPath();
      ctx.moveTo(hx - 24, GROUND_Y - 220);
      ctx.lineTo(hx + 155, GROUND_Y - 315);
      ctx.lineTo(hx + 334, GROUND_Y - 220);
      ctx.closePath();
      ctx.fill();
      // Front Door & Porch
      ctx.fillStyle = '#475569';
      ctx.fillRect(hx + 128, GROUND_Y - 128, 52, 98);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(hx + 112, GROUND_Y - 36, 84, 12);
      // Windows
      const winFill = isNight ? 'rgba(254, 240, 138, 0.7)' : '#1e3a5f';
      for (const [wx, wy] of [[hx + 35, GROUND_Y - 185], [hx + 215, GROUND_Y - 185], [hx + 35, GROUND_Y - 108], [hx + 215, GROUND_Y - 108]]) {
        ctx.fillStyle = winFill;
        ctx.fillRect(wx, wy, 56, 44);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(wx, wy, 56, 44);
      }
    };

    drawSuburbHouse(145, isNight ? '#263245' : '#64748b', isNight ? '#111827' : '#334155');
    drawSuburbHouse(815, isNight ? '#2a2e3d' : '#78716c', isNight ? '#111827' : '#44403c');

    // Green suburban front lawn
    ctx.fillStyle = isNight ? '#132a1d' : isDusk ? '#1f452d' : '#2f6841';
    ctx.fillRect(0, GROUND_Y - 38, CANVAS_W, 38);

    // Concrete sidewalk
    ctx.fillStyle = isNight ? '#334155' : '#94a3b8';
    ctx.fillRect(0, GROUND_Y - 8, CANVAS_W, 44);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 2;
    for (let sx = 0; sx < CANVAS_W; sx += 110) {
      ctx.beginPath();
      ctx.moveTo(sx, GROUND_Y - 8);
      ctx.lineTo(sx - 18, GROUND_Y + 36);
      ctx.stroke();
    }

    // Curb & Residential Asphalt Road
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, GROUND_Y + 36, CANVAS_W, CANVAS_H - (GROUND_Y + 36));
  } else if (setting === 'office') {
    // Representative / Executive Office Interior
    ctx.fillStyle = '#1b2333';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Wood wall wainscoting
    ctx.fillStyle = '#2b211a';
    ctx.fillRect(0, GROUND_Y - 150, CANVAS_W, 150);
    ctx.fillStyle = '#473629';
    ctx.fillRect(0, GROUND_Y - 156, CANVAS_W, 8);

    // Large office window on left
    ctx.fillStyle = timeOfDay === 'night' ? '#0b1426' : '#385d82';
    ctx.fillRect(80, 110, 320, 240);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(80, 110, 320, 240);
    ctx.beginPath();
    ctx.moveTo(240, 110);
    ctx.lineTo(240, 350);
    ctx.stroke();

    // Bookshelf on right
    ctx.fillStyle = '#33251b';
    ctx.fillRect(920, 120, 270, GROUND_Y - 120);
    ctx.strokeStyle = '#573f2d';
    ctx.lineWidth = 4;
    ctx.strokeRect(920, 120, 270, GROUND_Y - 120);
    for (let by = 180; by < GROUND_Y - 40; by += 68) {
      ctx.fillStyle = '#4a3525';
      ctx.fillRect(926, by, 258, 8);
      const bookCols = ['#1d4ed8', '#b91c1c', '#15803d', '#b45309', '#475569'];
      for (let bx = 938; bx < 1165; bx += 22) {
        ctx.fillStyle = bookCols[(bx + by) % bookCols.length];
        ctx.fillRect(bx, by - 42, 16, 42);
      }
    }

    // Framed official seal on center wall
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(640, 200, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OFFICIAL', 640, 205);
    ctx.textAlign = 'left';

    // Executive desk in center
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(430, GROUND_Y - 102, 420, 102);
    ctx.fillStyle = '#63432d';
    ctx.fillRect(416, GROUND_Y - 114, 448, 16);
    // Computer monitor on desk
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(665, GROUND_Y - 182, 106, 62);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(672, GROUND_Y - 175, 92, 48);
    ctx.fillStyle = '#475569';
    ctx.fillRect(712, GROUND_Y - 120, 12, 12);

    // Carpet floor
    ctx.fillStyle = '#131a29';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'press_media') {
    // Press Briefing / Media Interview Room
    ctx.fillStyle = '#0f1a2e';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Step-and-repeat press wall pattern
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.14)';
    ctx.lineWidth = 1.5;
    for (let px = 60; px < CANVAS_W; px += 120) {
      for (let py = 70; py < GROUND_Y - 60; py += 90) {
        ctx.strokeRect(px, py, 76, 42);
      }
    }

    // Studio spotlights from ceiling
    for (const lx of [340, 640, 940]) {
      const beam = ctx.createLinearGradient(lx, 0, lx, GROUND_Y);
      beam.addColorStop(0, 'rgba(224, 242, 254, 0.25)');
      beam.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 26, 0);
      ctx.lineTo(lx + 26, 0);
      ctx.lineTo(lx + 150, GROUND_Y);
      ctx.lineTo(lx - 150, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Speaker Podium in center-left
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(390, GROUND_Y - 125, 118, 125);
    ctx.fillStyle = '#334155';
    ctx.fillRect(376, GROUND_Y - 138, 146, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(449, GROUND_Y - 76, 20, 0, Math.PI * 2);
    ctx.fill();
    // Twin podium microphones
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(426, GROUND_Y - 138);
    ctx.lineTo(436, GROUND_Y - 166);
    ctx.moveTo(472, GROUND_Y - 138);
    ctx.lineTo(462, GROUND_Y - 166);
    ctx.stroke();

    // Press camera silhouettes on right
    ctx.fillStyle = '#090d16';
    for (const cx of [980, 1110]) {
      ctx.fillRect(cx - 24, GROUND_Y - 130, 52, 34);
      ctx.fillRect(cx - 42, GROUND_Y - 122, 20, 16);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, GROUND_Y - 96);
      ctx.lineTo(cx - 24, GROUND_Y);
      ctx.moveTo(cx, GROUND_Y - 96);
      ctx.lineTo(cx + 24, GROUND_Y);
      ctx.stroke();
    }

    // Stage floor
    ctx.fillStyle = '#0b111e';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'police_station') {
    // Police Department Lobby / Report Desk
    ctx.fillStyle = '#162033';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Header banner
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(320, 75, 640, 58);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(320, 75, 640, 58);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('POLICE DEPARTMENT', 640, 114);
    ctx.textAlign = 'left';

    // Gold shield emblem
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(640, 162);
    ctx.lineTo(682, 178);
    ctx.lineTo(674, 232);
    ctx.lineTo(640, 256);
    ctx.lineTo(606, 232);
    ctx.lineTo(598, 178);
    ctx.closePath();
    ctx.fill();

    // Evidence/Notice board on left
    ctx.fillStyle = '#293548';
    ctx.fillRect(70, 170, 210, 170);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(70, 170, 210, 170);
    for (const [nx, ny] of [[95, 195], [160, 200], [110, 260], [185, 265]]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(nx, ny, 44, 48);
    }

    // Police reception counter
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(180, GROUND_Y - 108, 420, 108);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(180, GROUND_Y - 114, 420, 8);

    // Floor
    ctx.fillStyle = '#0f1624';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'news_studio') {
    // TV News & Documentary Studio
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, GROUND_Y);
    grad.addColorStop(0, '#0a1633');
    grad.addColorStop(0.5, '#132854');
    grad.addColorStop(1, '#091124');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Big studio monitor wall with abstract map grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1.5;
    for (let gx = 80; gx < CANVAS_W; gx += 80) {
      ctx.beginPath();
      ctx.moveTo(gx, 50);
      ctx.lineTo(gx, GROUND_Y - 60);
      ctx.stroke();
    }
    for (let gy = 80; gy < GROUND_Y - 60; gy += 70) {
      ctx.beginPath();
      ctx.moveTo(80, gy);
      ctx.lineTo(CANVAS_W - 80, gy);
      ctx.stroke();
    }

    // LIVE NEWS header bar on wall
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(100, 92, 165, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText('NEWS REPORT', 118, 117);

    // Curved News Desk
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(350, GROUND_Y - 106, 580, 106, [22, 22, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(380, GROUND_Y - 62, 520, 10);

    // Glossy studio floor
    ctx.fillStyle = '#070c18';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'courtroom') {
    // Classic Wood-Paneled Courtroom!
    ctx.fillStyle = '#231b15';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Warm oak wall paneling
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
    ctx.lineWidth = 3;
    for (let px = 40; px < CANVAS_W - 40; px += 120) {
      ctx.strokeRect(px, 85, 100, GROUND_Y - 190);
    }

    // Court Seal / Scales of Justice crest centered on wall
    ctx.fillStyle = '#14100d';
    ctx.beginPath();
    ctx.arc(640, 175, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('COURT OF LAW', 640, 180);
    ctx.textAlign = 'left';

    // Overhead warm courtroom spotlights
    for (const lx of [340, 640, 940]) {
      const beam = ctx.createLinearGradient(lx, 0, lx, GROUND_Y);
      beam.addColorStop(0, 'rgba(254, 243, 199, 0.2)');
      beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 24, 0);
      ctx.lineTo(lx + 24, 0);
      ctx.lineTo(lx + 140, GROUND_Y);
      ctx.lineTo(lx - 140, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Elevated Judge Bench in center
    ctx.fillStyle = '#451a03';
    ctx.fillRect(465, GROUND_Y - 145, 350, 145);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(450, GROUND_Y - 158, 380, 18);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(485, GROUND_Y - 125, 310, 105);

    // Plaintiff (left) and Defense (right) wood tables
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(110, GROUND_Y - 82, 230, 82);
    ctx.fillRect(940, GROUND_Y - 82, 230, 82);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(102, GROUND_Y - 90, 246, 12);
    ctx.fillRect(932, GROUND_Y - 90, 246, 12);

    // Polished hardwood courtroom floor
    ctx.fillStyle = '#17110d';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'hospital') {
    // Clinical Hospital / ER Interior
    ctx.fillStyle = '#132030';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    // Upper sterile wall band + lower teal medical wainscoting
    ctx.fillStyle = '#1b2e42';
    ctx.fillRect(0, 0, CANVAS_W, 330);
    ctx.fillStyle = '#134e4a';
    ctx.fillRect(0, 330, CANVAS_W, 12);

    // Overhead fluorescent medical ceiling panels
    for (const lx of [260, 640, 1020]) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(lx - 75, 16, 150, 10);
      const glow = ctx.createLinearGradient(lx, 26, lx, GROUND_Y);
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
      glow.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(lx - 75, 26);
      ctx.lineTo(lx + 75, 26);
      ctx.lineTo(lx + 210, GROUND_Y);
      ctx.lineTo(lx - 210, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Double swinging ER doors with glowing red cross emblem
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(110, 195, 180, GROUND_Y - 195);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(110, 195, 180, GROUND_Y - 195);
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(128, 225, 62, 115);
    ctx.fillRect(210, 225, 62, 115);
    ctx.globalAlpha = 1;
    // Red cross sign above door
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(190, 130, 20, 48);
    ctx.fillRect(176, 144, 48, 20);

    // Privacy curtain rail & draped curtain on right
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(820, 140, 380, GROUND_Y - 140);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let cx = 840; cx < 1190; cx += 34) {
      ctx.fillRect(cx, 140, 12, GROUND_Y - 140);
    }

    // Hospital bed + IV drip + live ECG monitor
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(855, GROUND_Y - 76, 230, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(865, GROUND_Y - 94, 52, 18);
    ctx.fillStyle = '#475569';
    ctx.fillRect(855, GROUND_Y - 54, 12, 54);
    ctx.fillRect(1073, GROUND_Y - 54, 12, 54);
    // Live ECG monitor
    ctx.fillStyle = '#090d16';
    ctx.fillRect(670, 240, 126, 86);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(670, 240, 126, 86);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const beatX = (t * 70) % 82;
    ctx.moveTo(680, 286);
    ctx.lineTo(680 + beatX, 286);
    ctx.lineTo(687 + beatX, 260);
    ctx.lineTo(695 + beatX, 306);
    ctx.lineTo(702 + beatX, 286);
    ctx.lineTo(786, 286);
    ctx.stroke();

    // Tiled clinical floor
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let tx = 0; tx < CANVAS_W; tx += 80) {
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y);
      ctx.lineTo(tx - 40, CANVAS_H);
      ctx.stroke();
    }
  } else if (setting === 'prison') {
    // Concrete Prison Cell Block
    ctx.fillStyle = '#151921';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    // Concrete cinder-block lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let y = 60; y < GROUND_Y; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
    // Small high barred cell window with moonbeam
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(880, 95, 190, 95);
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(880, 95, 190, 95);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    for (let wx = 915; wx < 1070; wx += 36) {
      ctx.beginPath();
      ctx.moveTo(wx, 95);
      ctx.lineTo(wx, 190);
      ctx.stroke();
    }
    // Steel cell wall bars across center-back
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    for (let bx = 110; bx < 760; bx += 68) {
      ctx.beginPath();
      ctx.moveTo(bx, 50);
      ctx.lineTo(bx, GROUND_Y);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(90, 48, 690, 22);
    ctx.fillRect(90, 285, 690, 16);
    // Cell plaque
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(790, 210, 74, 30);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText('CELL 04', 798, 230);
    // Bunk bed silhouette on right
    ctx.fillStyle = '#334155';
    ctx.fillRect(910, GROUND_Y - 110, 240, 12);
    ctx.fillRect(910, GROUND_Y - 220, 240, 12);
    ctx.fillRect(910, GROUND_Y - 220, 10, 220);
    ctx.fillRect(1140, GROUND_Y - 220, 10, 220);
    // Concrete floor
    ctx.fillStyle = '#0f131a';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'school') {
    // Classroom / School Interior
    ctx.fillStyle = '#1e2633';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    // Bright classroom windows on left
    for (const wx of [60, 185]) {
      ctx.fillStyle = '#38bdf8';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(wx, 120, 96, 210);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, 120, 96, 210);
    }
    // Large green chalkboard
    ctx.fillStyle = '#14532d';
    ctx.fillRect(340, 118, 620, 225);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 10;
    ctx.strokeRect(340, 118, 620, 225);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.5)';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText('A + B = C', 390, 185);
    ctx.fillRect(390, 215, 290, 5);
    ctx.fillRect(390, 245, 220, 5);
    ctx.fillRect(390, 275, 340, 5);
    // Wall clock
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(1090, 145, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1090, 145);
    ctx.lineTo(1090, 126);
    ctx.moveTo(1090, 145);
    ctx.lineTo(1106, 148);
    ctx.stroke();
    // Student desks row
    for (const dx of [200, 480, 760, 1020]) {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(dx - 64, GROUND_Y - 82, 128, 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - 54, GROUND_Y - 70, 8, 70);
      ctx.fillRect(dx + 46, GROUND_Y - 70, 8, 70);
    }
    // Classroom floor
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'restaurant_bar') {
    // Warm Restaurant / Cafe / Bar
    ctx.fillStyle = '#1b1418';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    // Brick / wood accent wall
    ctx.fillStyle = '#291a1c';
    ctx.fillRect(0, 260, CANVAS_W, GROUND_Y - 260);
    // Neon OPEN / BAR sign
    const neonPulse = 0.8 + Math.sin(t * 5) * 0.2;
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${neonPulse})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(110, 110, 150, 52);
    ctx.fillStyle = `rgba(251, 113, 133, ${neonPulse})`;
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText('CAFE • BAR', 124, 144);
    ctx.restore();
    // Hanging warm pendant lamps
    for (const lx of [340, 640, 940]) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, 125);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(lx, 136, 18, Math.PI, 0);
      ctx.fill();
      const beam = ctx.createLinearGradient(lx, 140, lx, GROUND_Y);
      beam.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
      beam.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 18, 140);
      ctx.lineTo(lx + 18, 140);
      ctx.lineTo(lx + 145, GROUND_Y);
      ctx.lineTo(lx - 145, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    // Back bar counter + shelf bottles
    ctx.fillStyle = '#451a03';
    ctx.fillRect(760, GROUND_Y - 108, 430, 108);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(748, GROUND_Y - 118, 454, 14);
    for (let bx = 800; bx < 1160; bx += 36) {
      ctx.fillStyle = bx % 72 === 0 ? '#22c55e' : '#f59e0b';
      ctx.fillRect(bx, GROUND_Y - 196, 12, 34);
    }
    ctx.fillStyle = '#78350f';
    ctx.fillRect(785, GROUND_Y - 162, 390, 8);
    // Dining tables on left
    for (const tx of [240, 520]) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 72, GROUND_Y - 88, 144, 12);
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 6, GROUND_Y - 76, 12, 76);
    }
    // Polished dark tile floor
    ctx.fillStyle = '#120d10';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'airport_station') {
    // Airport Terminal / Train Station Concourse
    drawSkyGradient(ctx, timeOfDay);
    // Giant arched terminal glass wall
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 6;
    for (let gx = 0; gx <= CANVAS_W; gx += 160) {
      ctx.beginPath();
      ctx.moveTo(gx, 70);
      ctx.lineTo(gx, GROUND_Y);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, CANVAS_W, 82);
    // Distant airplane / high-speed train silhouette outside glass
    ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.beginPath();
    ctx.roundRect(140, 320, 320, 44, 22);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(185, 320);
    ctx.lineTo(145, 255);
    ctx.lineTo(220, 320);
    ctx.closePath();
    ctx.fill();
    // Glowing Departures Board in center
    ctx.fillStyle = '#090d16';
    ctx.fillRect(460, 118, 380, 155);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(460, 118, 380, 155);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText('DEPARTURES / GATE B12', 485, 148);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillText('FLT 402   ON TIME    GATE 12', 485, 184);
    ctx.fillText('TRN 118   BOARDING   PLAT 04', 485, 214);
    ctx.fillStyle = '#f87171';
    ctx.fillText('FLT 889   DELAYED    GATE 07', 485, 244);
    // Polished airport terrazzo floor
    ctx.fillStyle = '#162030';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'gas_station') {
    // 24H Roadside Gas Station
    drawSkyGradient(ctx, timeOfDay);
    if (timeOfDay === 'night') drawStars(ctx, t);
    // Illuminated canopy roof
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(140, 145, 1000, 42);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(140, 187, 1000, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL 24H • MINI MART', CANVAS_W / 2, 173);
    ctx.textAlign = 'left';
    // Canopy pillars & downward glow
    for (const px of [240, 640, 1040]) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px - 14, 199, 28, GROUND_Y - 199);
    }
    const canopyGlow = ctx.createLinearGradient(0, 199, 0, GROUND_Y);
    canopyGlow.addColorStop(0, 'rgba(248, 250, 252, 0.2)');
    canopyGlow.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.fillStyle = canopyGlow;
    ctx.fillRect(160, 199, 960, GROUND_Y - 199);
    // Red & Blue fuel dispensers
    for (const gx of [360, 840]) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(gx, GROUND_Y - 140, 78, 140);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx + 10, GROUND_Y - 120, 58, 42);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gx + 16, GROUND_Y - 112, 46, 24);
    }
    // Forecourt asphalt
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, GROUND_Y + 4, CANVAS_W, 4);
  } else if (setting === 'river_bridge') {
    // River / Bridge / Waterfront Panorama
    drawSkyGradient(ctx, timeOfDay);
    if (timeOfDay === 'night') drawStars(ctx, t);
    // Distant hills & skyline across water
    ctx.fillStyle = timeOfDay === 'day' ? '#334155' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 395);
    ctx.lineTo(240, 325);
    ctx.lineTo(540, 365);
    ctx.lineTo(860, 300);
    ctx.lineTo(1120, 345);
    ctx.lineTo(CANVAS_W, 320);
    ctx.lineTo(CANVAS_W, 430);
    ctx.lineTo(0, 430);
    ctx.closePath();
    ctx.fill();
    // Shimmering water expanse
    ctx.fillStyle = timeOfDay === 'day' ? '#0369a1' : '#082f49';
    ctx.fillRect(0, 395, CANVAS_W, GROUND_Y - 395);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)';
    ctx.lineWidth = 2;
    for (let wy = 415; wy < GROUND_Y - 12; wy += 24) {
      ctx.beginPath();
      for (let wx = 0; wx <= CANVAS_W; wx += 48) {
        ctx.lineTo(wx, wy + Math.sin(wx * 0.025 + t * 3.5 + wy) * 4);
      }
      ctx.stroke();
    }
    // Steel suspension bridge towers & cables behind walkway
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    for (const tx of [290, 990]) {
      ctx.beginPath();
      ctx.moveTo(tx, 110);
      ctx.lineTo(tx, GROUND_Y);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.quadraticCurveTo(290, 110, 640, 340);
    ctx.quadraticCurveTo(990, 110, CANVAS_W, 290);
    ctx.stroke();
    // Bridge pedestrian railing
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 78);
    ctx.lineTo(CANVAS_W, GROUND_Y - 78);
    ctx.stroke();
    for (let rx = 20; rx < CANVAS_W; rx += 56) {
      ctx.beginPath();
      ctx.moveTo(rx, GROUND_Y - 78);
      ctx.lineTo(rx, GROUND_Y);
      ctx.stroke();
    }
    // Bridge concrete deck
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'park_plaza') {
    // Public Park / City Square
    drawSkyGradient(ctx, timeOfDay);
    if (timeOfDay === 'night') drawStars(ctx, t);
    // Distant city buildings beyond trees
    ctx.fillStyle = timeOfDay === 'day' ? '#334155' : '#0f172a';
    for (let bx = 40; bx < CANVAS_W; bx += 140) {
      const bh = 140 + ((bx * 17) % 130);
      ctx.fillRect(bx, GROUND_Y - 120 - bh, 100, bh + 120);
    }
    // Lush park trees
    for (const tx of [140, 390, 890, 1140]) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(tx - 10, GROUND_Y - 155, 20, 155);
      ctx.fillStyle = timeOfDay === 'day' ? '#15803d' : '#14532d';
      ctx.beginPath();
      ctx.arc(tx, GROUND_Y - 185, 62, 0, Math.PI * 2);
      ctx.arc(tx - 40, GROUND_Y - 155, 44, 0, Math.PI * 2);
      ctx.arc(tx + 40, GROUND_Y - 155, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    // Center plaza fountain silhouette
    ctx.fillStyle = '#475569';
    ctx.fillRect(555, GROUND_Y - 32, 170, 32);
    ctx.fillRect(625, GROUND_Y - 92, 30, 60);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
    ctx.lineWidth = 3;
    const sp = Math.sin(t * 7) * 6;
    ctx.beginPath();
    ctx.moveTo(640, GROUND_Y - 92);
    ctx.quadraticCurveTo(605, GROUND_Y - 138 + sp, 580, GROUND_Y - 32);
    ctx.moveTo(640, GROUND_Y - 92);
    ctx.quadraticCurveTo(675, GROUND_Y - 138 - sp, 700, GROUND_Y - 32);
    ctx.stroke();
    // Wooden park benches
    for (const bx of [240, 960]) {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(bx - 52, GROUND_Y - 46, 104, 14);
      ctx.fillRect(bx - 52, GROUND_Y - 26, 104, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx - 42, GROUND_Y - 26, 8, 26);
      ctx.fillRect(bx + 34, GROUND_Y - 26, 8, 26);
    }
    // Park cobblestone walkway
    ctx.fillStyle = timeOfDay === 'day' ? '#334155' : '#1e293b';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'construction_factory') {
    // Construction Site / Industrial Factory
    drawSkyGradient(ctx, timeOfDay);
    if (timeOfDay === 'night') drawStars(ctx, t);
    // Steel tower crane silhouette
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(960, GROUND_Y);
    ctx.lineTo(960, 90);
    ctx.lineTo(1005, 90);
    ctx.lineTo(1005, GROUND_Y);
    ctx.moveTo(520, 115);
    ctx.lineTo(1160, 115);
    ctx.stroke();
    // Industrial factory sheds & steel scaffolding
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(60, 240, 420, GROUND_Y - 240);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    for (let sx = 90; sx < 460; sx += 75) {
      ctx.beginPath();
      ctx.moveTo(sx, 240);
      ctx.lineTo(sx, GROUND_Y);
      ctx.stroke();
    }
    // Yellow-black hazard barriers & orange safety cones
    for (const hx of [200, 620, 1040]) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(hx - 65, GROUND_Y - 64, 130, 22);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hx - 40, GROUND_Y - 64, 22, 22);
      ctx.fillRect(hx + 12, GROUND_Y - 64, 22, 22);
      ctx.fillStyle = '#475569';
      ctx.fillRect(hx - 54, GROUND_Y - 42, 8, 42);
      ctx.fillRect(hx + 46, GROUND_Y - 42, 8, 42);
    }
    // Concrete industrial ground
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else if (setting === 'rooftop') {
    // High-rise City Rooftop Panorama
    drawSkyGradient(ctx, timeOfDay);
    if (timeOfDay === 'night') drawStars(ctx, t);
    // City skyline below the rooftop edge
    const bldgs = [
      { x: 20, w: 120, h: 250 },
      { x: 160, w: 95, h: 310 },
      { x: 280, w: 140, h: 220 },
      { x: 450, w: 110, h: 340 },
      { x: 610, w: 130, h: 270 },
      { x: 780, w: 120, h: 350 },
      { x: 930, w: 150, h: 240 },
      { x: 1110, w: 140, h: 295 },
    ];
    for (const b of bldgs) {
      ctx.fillStyle = timeOfDay === 'day' ? '#334155' : '#0b1120';
      ctx.fillRect(b.x, GROUND_Y - 60 - b.h, b.w, b.h + 60);
      // Glowing skyline windows
      ctx.fillStyle = timeOfDay === 'day' ? 'rgba(148,163,184,0.35)' : 'rgba(250, 204, 21, 0.45)';
      for (let wy = GROUND_Y - 40 - b.h; wy < GROUND_Y - 85; wy += 24) {
        for (let wx = b.x + 14; wx < b.x + b.w - 18; wx += 22) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 10, 12);
        }
      }
    }
    // Blinking red aviation beacon on tallest tower
    if (Math.sin(t * 5) > 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(840, GROUND_Y - 418, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rooftop HVAC box on left + concrete parapet wall
    ctx.fillStyle = '#334155';
    ctx.fillRect(90, GROUND_Y - 122, 140, 72);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, GROUND_Y - 58, CANVAS_W, 58);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, GROUND_Y - 66, CANVAS_W, 10);
    // Rooftop gravel/concrete floor
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  } else {
    // parking_lot
    ctx.fillStyle = '#121824';
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

    // Ceiling beams
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, CANVAS_W, 55);

    // Concrete columns with yellow/black hazard stripes
    for (const cx of [200, 640, 1080]) {
      ctx.fillStyle = '#242e3f';
      ctx.fillRect(cx - 32, 55, 64, GROUND_Y - 55);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(cx - 32, GROUND_Y - 120, 64, 34);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 32, GROUND_Y - 108, 64, 10);
    }

    // Overhead parking lights
    for (const lx of [420, 860]) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(lx - 60, 55, 120, 8);
      const glow = ctx.createLinearGradient(lx, 63, lx, GROUND_Y);
      glow.addColorStop(0, 'rgba(226, 232, 240, 0.2)');
      glow.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(lx - 60, 63);
      ctx.lineTo(lx + 60, 63);
      ctx.lineTo(lx + 210, GROUND_Y);
      ctx.lineTo(lx - 210, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Concrete floor
    ctx.fillStyle = '#0f1520';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  }
  } // end if (!customBgDataUrl)

  // Dynamic Story Overlay Props (usable on ANY setting!)
  if (overlayProps.includes('for_sale_sign')) {
    const sx = 395;
    const sy = GROUND_Y - 22;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx, sy - 95, 7, 95);
    ctx.fillRect(sx, sy - 95, 76, 7);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(sx + 12, sy - 84, 72, 46);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 12, sy - 84, 72, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FOR SALE', sx + 48, sy - 57);
    ctx.textAlign = 'left';
  }

  if (overlayProps.includes('viral_social')) {
    const bob = Math.sin(t * 4) * 5;
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_W - 260, 110 + bob, 224, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText('▶ VIRAL VIDEO • 1.4M', CANVAS_W - 242, 136 + bob);
    ctx.restore();
  }

  if (overlayProps.includes('email_alerts')) {
    const items = [
      { x: 520, y: 240, label: '✉ EMAIL +48' },
      { x: 750, y: 210, label: '☎ CALL +19' },
    ];
    items.forEach((it, idx) => {
      const bob = Math.sin(t * 5 + idx * 2) * 7;
      ctx.fillStyle = idx === 0 ? 'rgba(37, 99, 235, 0.92)' : 'rgba(220, 38, 38, 0.92)';
      ctx.beginPath();
      ctx.roundRect(it.x, it.y + bob, 134, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillText(it.label, it.x + 14, it.y + 21 + bob);
    });
  }

  if (overlayProps.includes('press_flashes')) {
    const flash = Math.sin(t * 14);
    if (flash > 0.82) {
      const fx = 960 + Math.sin(t * 31) * 140;
      const fy = 415;
      const grad = ctx.createRadialGradient(fx, fy, 4, fx, fy, 95);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, 95, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Composable Universal Architectural Props (usable to build ANY setting on Earth!)
  if (!isFullAiArt && overlayProps.includes('hospital_bed')) {
    // Hospital bed + heart-rate ECG monitor
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(720, GROUND_Y - 72, 230, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(710, GROUND_Y - 108, 14, 108);
    ctx.fillRect(944, GROUND_Y - 88, 12, 88);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(732, GROUND_Y - 84, 58, 16);
    // ECG Monitor
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(985, GROUND_Y - 180, 96, 66);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(992, GROUND_Y - 148);
    const beat = (t * 60) % 70;
    ctx.lineTo(992 + beat, GROUND_Y - 148);
    ctx.lineTo(998 + beat, GROUND_Y - 168);
    ctx.lineTo(1004 + beat, GROUND_Y - 132);
    ctx.lineTo(1074, GROUND_Y - 148);
    ctx.stroke();
  }

  if (!isFullAiArt && overlayProps.includes('judge_bench')) {
    // Courtroom elevated judge bench + scales emblem
    ctx.fillStyle = '#451a03';
    ctx.fillRect(450, GROUND_Y - 155, 380, 155);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(435, GROUND_Y - 168, 410, 18);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(475, GROUND_Y - 135, 330, 115);
  }

  if (!isFullAiArt && overlayProps.includes('school_board')) {
    // Classroom green chalkboard
    ctx.fillStyle = '#14532d';
    ctx.fillRect(260, 130, 760, 220);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 10;
    ctx.strokeRect(260, 130, 760, 220);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
    ctx.fillRect(300, 185, 220, 6);
    ctx.fillRect(300, 225, 340, 6);
    ctx.fillRect(300, 265, 160, 6);
  }

  if (!isFullAiArt && overlayProps.includes('jail_bars')) {
    // Prison cell vertical steel bars across background
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    for (let bx = 140; bx < CANVAS_W - 100; bx += 78) {
      ctx.beginPath();
      ctx.moveTo(bx, 40);
      ctx.lineTo(bx, GROUND_Y);
      ctx.stroke();
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(100, 40, CANVAS_W - 200, 18);
    ctx.fillRect(100, 280, CANVAS_W - 200, 14);
  }

  if (!isFullAiArt && overlayProps.includes('cafe_table')) {
    // Restaurant / Cafe tables & hanging lamps
    for (const tx of [330, 860]) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 65, GROUND_Y - 88, 130, 12);
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 6, GROUND_Y - 76, 12, 76);
      ctx.fillRect(tx - 34, GROUND_Y - 6, 68, 6);
    }
  }

  if (!isFullAiArt && overlayProps.includes('hacker_desk')) {
    // Multi-monitor cyber/hacker command desk with green Matrix glow
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(420, GROUND_Y - 96, 440, 96);
    for (const mx of [450, 585, 720]) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(mx, GROUND_Y - 178, 118, 72);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx + 4, GROUND_Y - 174, 110, 64);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
      for (let ly = 0; ly < 4; ly++) {
        ctx.fillRect(mx + 12, GROUND_Y - 164 + ly * 13, 30 + ((mx + ly * 23 + Math.floor(t * 20)) % 62), 4);
      }
    }
  }

  if (!isFullAiArt && overlayProps.includes('fire_flames')) {
    // Animated fire flames & smoke rising on right side!
    for (let i = 0; i < 8; i++) {
      const fx = 760 + i * 58;
      const fh = 90 + Math.sin(t * 11 + i * 1.7) * 34;
      const fGrad = ctx.createLinearGradient(fx, GROUND_Y, fx, GROUND_Y - fh);
      fGrad.addColorStop(0, 'rgba(239, 68, 68, 0.9)');
      fGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.85)');
      fGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(fx - 34, GROUND_Y);
      ctx.quadraticCurveTo(fx, GROUND_Y - fh * 1.25, fx + 34, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (!isFullAiArt && overlayProps.includes('water_bridge')) {
    // Animated ocean/river waves + bridge railing
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, GROUND_Y + 6, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 3;
    for (let wy = GROUND_Y + 26; wy < CANVAS_H; wy += 32) {
      ctx.beginPath();
      for (let wx = 0; wx <= CANVAS_W; wx += 40) {
        ctx.lineTo(wx, wy + Math.sin(wx * 0.03 + t * 4 + wy) * 5);
      }
      ctx.stroke();
    }
  }

  if (!isFullAiArt && overlayProps.includes('airplane_cabin')) {
    // Airplane / Train oval passenger windows
    for (let wx = 120; wx < CANVAS_W - 80; wx += 140) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(wx, 180, 68, 105, 34);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  if (!isFullAiArt && overlayProps.includes('gas_pump')) {
    // Gas station fuel islands
    for (const gx of [260, 920]) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(gx, GROUND_Y - 135, 76, 135);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx + 10, GROUND_Y - 115, 56, 40);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gx + 16, GROUND_Y - 108, 44, 24);
    }
  }

  if (!isFullAiArt && overlayProps.includes('chalk_outline')) {
    // Crime scene white chalk outline on ground
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(640, GROUND_Y + 46, 72, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Dynamic In-World Location Signboard (when signText is provided!)
  if (!isFullAiArt && signText && signText.trim()) {
    const label = signText.trim().toUpperCase().slice(0, 32);
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    const sw = Math.max(180, ctx.measureText(label).width + 38);
    const sx = CANVAS_W / 2 - sw / 2;
    const sy = 96;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, 38, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(label, CANVAS_W / 2, sy + 25);
    ctx.textAlign = 'left';
  }

  // Optional Crime-Scene Police Tape
  if (showPoliceTape) {
    ctx.save();
    ctx.translate(0, GROUND_Y - 115);
    ctx.rotate(-0.015);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-40, 0, CANVAS_W + 80, 20);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    for (let tx = 10; tx < CANVAS_W; tx += 230) {
      ctx.fillText('POLICE LINE  DO NOT CROSS', tx, 14);
    }
    ctx.restore();
  }

  // Optional Numbered Yellow Evidence Tent Markers
  if (showEvidenceMarkers) {
    const markers = [
      { x: 430, y: GROUND_Y + 20, num: '1' },
      { x: 645, y: GROUND_Y + 34, num: '2' },
      { x: 830, y: GROUND_Y + 18, num: '3' },
    ];
    for (const m of markers) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - 26);
      ctx.lineTo(m.x - 16, m.y);
      ctx.lineTo(m.x + 16, m.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.num, m.x, m.y - 5);
    }
    ctx.textAlign = 'left';
  }

  // Optional Giant Clawed Beast Footprints trail leading into the right edge
  if (showFootprints) {
    const prints = [520, 620, 725, 835, 950, 1065];
    prints.forEach((px, idx) => {
      const py = GROUND_Y + 34 + (idx % 2 === 0 ? -8 : 12);
      // Forensic amber highlight ring
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, 24, 11, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Main pad
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.ellipse(px - 4, py + 1, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 4 claw toes pointing right
      for (let toe = -1.5; toe <= 1.5; toe += 1) {
        ctx.beginPath();
        ctx.ellipse(px + 10, py + toe * 4.5, 4.5, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

export function drawWeather(
  ctx: CanvasRenderingContext2D,
  weather: WeatherType,
  t: number,
) {
  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 110; i++) {
      const seed = i * 97.31;
      const rx = ((seed * 37 + t * 220) % (CANVAS_W + 160)) - 80;
      const ry = ((seed * 53 + t * 920) % (CANVAS_H + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 26);
      ctx.stroke();
    }
    ctx.restore();
  } else if (weather === 'fog') {
    const fogGrad = ctx.createLinearGradient(0, GROUND_Y - 180, 0, CANVAS_H);
    fogGrad.addColorStop(0, 'rgba(148, 163, 184, 0)');
    fogGrad.addColorStop(0.6, 'rgba(148, 163, 184, 0.14)');
    fogGrad.addColorStop(1, 'rgba(148, 163, 184, 0.22)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, GROUND_Y - 180, CANVAS_W, CANVAS_H - (GROUND_Y - 180));
  }
}
