import type {
  AspectRatio,
  CrimeCaseProject,
  RenderOptions,
  StoryScene,
} from '../types/storyboard';
import { CANVAS_H, CANVAS_W, drawBackground, drawWeather } from './backgrounds';
import { drawCreature, drawDrone } from './creatureRenderer';
import { drawStickmanActor } from './stickmanRenderer';
import { drawVehicle } from './vehicleRenderer';

export function getCanvasDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  return aspectRatio === '9:16' ? { width: 720, height: 1280 } : { width: CANVAS_W, height: CANVAS_H };
}

function addSecondsToTimestamp(ts: string, addSec: number): string {
  const parts = ts.split(':').map((p) => parseInt(p, 10));
  if (parts.length < 2 || parts.some(Number.isNaN)) return ts;
  const h = parts[0] || 0;
  const m = parts[1] || 0;
  const s = parts[2] || 0;
  const total = h * 3600 + m * 60 + s + Math.floor(addSec);
  const nh = Math.floor(total / 3600) % 24;
  const nm = Math.floor((total % 3600) / 60);
  const ns = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}:${String(ns).padStart(2, '0')}`;
}

/**
 * Wraps both space-delimited languages (VI, EN, DE, KO) and CJK scripts (JA) cleanly.
 */
export function wrapMultilingualText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const hasCjkNoSpaces = /[\u3040-\u30FF\u4E00-\u9FFF]/.test(trimmed) && trimmed.split(/\s+/).length < 4;
  const tokens = hasCjkNoSpaces ? Array.from(trimmed) : trimmed.split(/\s+/);
  const joiner = hasCjkNoSpaces ? '' : ' ';

  const lines: string[] = [];
  let current = '';

  for (const token of tokens) {
    const test = current ? `${current}${joiner}${token}` : token;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = token;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawWorldScene(
  ctx: CanvasRenderingContext2D,
  project: CrimeCaseProject,
  scene: StoryScene,
  progress: number,
  sceneTime: number,
  showNameplates: boolean,
) {
  const isFullAiArt = Boolean(scene.customBgDataUrl && scene.aiVisualMode === 'ai_stickman_art');

  drawBackground(
    ctx,
    scene.setting,
    scene.timeOfDay,
    sceneTime,
    scene.showPoliceTape,
    scene.showEvidenceMarkers,
    Boolean(scene.showFootprints),
    scene.overlayProps || [],
    scene.customBgDataUrl,
    scene.signText,
    isFullAiArt,
  );

  // Per-scene atmospheric lighting & directional key-light variation so NO two scenes look identical
  if (!isFullAiArt) {
    const v = scene.visualVariant ?? 0;
    if (scene.lightingTint) {
      ctx.fillStyle = scene.lightingTint;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
    const beamX = v % 3 === 0 ? CANVAS_W * 0.22 : v % 3 === 1 ? CANVAS_W * 0.78 : CANVAS_W * 0.5;
    const beamGrad = ctx.createRadialGradient(beamX, 120, 40, beamX, 340, 620);
    const beamColor =
      v % 2 === 0 ? 'rgba(148, 197, 255, 0.11)' : 'rgba(253, 224, 150, 0.10)';
    beamGrad.addColorStop(0, beamColor);
    beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // In full AI Stickman Art mode, the Imagen 3 illustration depicts the characters/scene itself
  // (animated via camera Ken Burns pan/zoom), so only render live stickmen in 2D / Hybrid mode!
  if (!isFullAiArt) {
    const isHighway = scene.setting === 'highway_chase';
    for (const v of scene.vehicles) {
      drawVehicle(ctx, v, progress, sceneTime, isHighway);
    }

    const charMap = new Map(project.characters.map((c) => [c.id, c]));
    for (const actor of scene.actors) {
      const profile = charMap.get(actor.characterId);
      if (!profile) continue;
      drawStickmanActor(ctx, actor, profile, progress, sceneTime, showNameplates);
    }

    if (scene.creatures) {
      for (const creature of scene.creatures) {
        drawCreature(ctx, creature, progress, sceneTime, showNameplates);
      }
    }

    if (scene.drones) {
      for (const drone of scene.drones) {
        drawDrone(ctx, drone, progress, sceneTime);
      }
    }
  }

  drawWeather(ctx, scene.weather, sceneTime);
}

function computeActionFocus(scene: StoryScene, progress: number): { centerX: number; spanW: number } {
  const xs: number[] = [];
  for (const a of scene.actors) {
    xs.push((a.startX + (a.endX - a.startX) * progress) * CANVAS_W);
  }
  for (const c of scene.creatures || []) {
    const eased = c.behavior === 'leap' ? Math.min(1, progress * 1.45) : progress;
    xs.push((c.startX + (c.endX - c.startX) * eased) * CANVAS_W);
  }
  for (const v of scene.vehicles) {
    const x = (v.startX + (v.endX - v.startX) * progress) * CANVAS_W;
    if (x >= 0 && x <= CANVAS_W) xs.push(x);
  }
  if (xs.length === 0) return { centerX: CANVAS_W / 2, spanW: 720 };

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  return {
    centerX: (minX + maxX) / 2,
    spanW: Math.max(620, maxX - minX + 280),
  };
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  project: CrimeCaseProject,
  scene: StoryScene,
  sceneIndex: number,
  sceneTime: number,
  options: RenderOptions,
) {
  const duration = Math.max(0.5, scene.duration);
  const progress = Math.max(0, Math.min(1, sceneTime / duration));
  const isVertical = options.aspectRatio === '9:16';
  const { width: outW, height: outH } = getCanvasDimensions(options.aspectRatio);

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);

  if (isVertical) {
    // =========================================================================
    // 9:16 VERTICAL SHORTS / TIKTOK / REELS LAYOUT (720 x 1280)
    // =========================================================================
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, outW, outH);

    const stageTop = 188;
    const stageH = 740;
    const { centerX, spanW } = computeActionFocus(scene, progress);

    // Smart auto-fit scale so wide standoffs stay visible while close action feels bold
    let worldScale = Math.min(stageH / CANVAS_H, Math.max(0.76, outW / spanW));
    if (scene.camera === 'closeup' || scene.camera === 'zoom_in') {
      worldScale = Math.min(1.18, worldScale * (1.06 + progress * 0.08));
    }

    const shakeX = scene.camera === 'shake' ? Math.sin(sceneTime * 36) * 5 : 0;
    const shakeY = scene.camera === 'shake' ? Math.cos(sceneTime * 29) * 4 : 0;

    // Clamp focusX so camera never shows empty void past [0, CANVAS_W]
    const halfVisibleWorldW = outW / (2 * worldScale);
    const clampedCenterX =
      halfVisibleWorldW >= CANVAS_W / 2
        ? CANVAS_W / 2
        : Math.max(halfVisibleWorldW, Math.min(CANVAS_W - halfVisibleWorldW, centerX));

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageTop, outW, stageH);
    ctx.clip();

    // Seamless sky/ground fill behind clipped stage if zoomed out
    const bgFill = ctx.createLinearGradient(0, stageTop, 0, stageTop + stageH);
    bgFill.addColorStop(0, scene.timeOfDay === 'day' ? '#334e68' : '#090f1d');
    bgFill.addColorStop(0.75, '#111827');
    bgFill.addColorStop(1, '#090d16');
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, stageTop, outW, stageH);

    // Map world center into portrait stage center
    ctx.translate(outW / 2 + shakeX, stageTop + stageH / 2 + shakeY);
    ctx.scale(worldScale, worldScale);
    ctx.translate(-clampedCenterX, -CANVAS_H / 2);

    drawWorldScene(ctx, project, scene, progress, sceneTime, options.showNameplates);
    ctx.restore();

    // Soft top & bottom gradient blends on vertical stage edges
    const topFade = ctx.createLinearGradient(0, stageTop, 0, stageTop + 55);
    topFade.addColorStop(0, 'rgba(6, 10, 20, 0.92)');
    topFade.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = topFade;
    ctx.fillRect(0, stageTop, outW, 55);

    const botFade = ctx.createLinearGradient(0, stageTop + stageH - 70, 0, stageTop + stageH);
    botFade.addColorStop(0, 'rgba(6, 10, 20, 0)');
    botFade.addColorStop(1, 'rgba(6, 10, 20, 0.96)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, stageTop + stageH - 70, outW, 70);

    // CCTV scanlines over action stage
    if (scene.cctvMode) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
      ctx.fillRect(0, stageTop, outW, stageH);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let y = stageTop; y < stageTop + stageH; y += 4) {
        ctx.fillRect(0, y, outW, 1.5);
      }
    }

    // Top Shorts Case-File Header Band (0..188)
    if (options.showHud) {
      const liveTs = addSecondsToTimestamp(scene.timestamp, sceneTime);
      const recVisible = Math.floor(sceneTime * 2) % 2 === 0;

      // Top status pill row
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(24, 24, outW - 48, 52, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = recVisible ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(46, 50, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px "JetBrains Mono", monospace';
      ctx.fillText(
        `${project.caseNumber} • SCENE ${sceneIndex + 1}/${project.scenes.length}`,
        64,
        55,
      );

      ctx.fillStyle = scene.cctvMode ? '#34d399' : '#fbbf24';
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(liveTs, outW - 40, 57);
      ctx.textAlign = 'left';

      // Big Shorts Documentary Title & Location
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 26px "Inter", sans-serif';
      const titleLines = wrapMultilingualText(ctx, scene.title, outW - 56).slice(0, 2);
      titleLines.forEach((ln, idx) => {
        ctx.fillText(ln, 28, 114 + idx * 32);
      });

      ctx.fillStyle = '#60a5fa';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillText(`📍 ${scene.locationLabel.slice(0, 42)}`, 28, 174);
    }

    // Bottom Shorts Subtitles Band (940..1280)
    if (options.showSubtitles && scene.narration.trim()) {
      ctx.save();
      ctx.font = '700 26px "Inter", sans-serif';
      const lines = wrapMultilingualText(ctx, scene.narration, outW - 88).slice(0, 5);
      const boxH = Math.max(130, lines.length * 38 + 44);
      const boxY = Math.min(outH - boxH - 42, stageTop + stageH + 22);

      ctx.fillStyle = 'rgba(13, 20, 36, 0.92)';
      ctx.beginPath();
      ctx.roundRect(24, boxY, outW - 48, boxH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      const startTextY = boxY + (boxH - lines.length * 38) / 2 + 27;
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, outW / 2, startTextY + idx * 38);
      });
      ctx.restore();
      ctx.textAlign = 'left';
    }

    // Sleek bottom scene progress bar
    ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
    ctx.fillRect(24, outH - 20, outW - 48, 6);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(24, outH - 20, (outW - 48) * progress, 6);

    // Vertical Scene Title Card (first 1.15s)
    if (options.showSceneTitleCard && sceneTime < 1.15) {
      const cardAlpha = sceneTime < 0.8 ? 1 : Math.max(0, 1 - (sceneTime - 0.8) / 0.35);
      ctx.save();
      ctx.globalAlpha = cardAlpha * 0.94;
      ctx.fillStyle = '#050811';
      ctx.fillRect(0, 0, outW, outH);

      ctx.globalAlpha = cardAlpha;
      ctx.fillStyle = '#3b82f6';
      ctx.font = 'bold 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCENE 0${sceneIndex + 1}  •  ${scene.timestamp}`, outW / 2, outH / 2 - 64);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 34px "Inter", sans-serif';
      const cLines = wrapMultilingualText(ctx, scene.title, outW - 84).slice(0, 3);
      cLines.forEach((ln, i) => {
        ctx.fillText(ln, outW / 2, outH / 2 - 12 + i * 44);
      });

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(scene.locationLabel.slice(0, 38), outW / 2, outH / 2 + 130);
      ctx.restore();
      ctx.textAlign = 'left';
    }

    if (sceneTime > duration - 0.25) {
      const fade = Math.min(1, (sceneTime - (duration - 0.25)) / 0.25);
      ctx.fillStyle = `rgba(5, 8, 17, ${fade * 0.85})`;
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.restore();
    return;
  }

  // =========================================================================
  // 16:9 WIDESCREEN HD LAYOUT (1280 x 720)
  // =========================================================================
  const variant = scene.visualVariant ?? sceneIndex % 6;
  const variantDriftDir = variant % 2 === 0 ? 1 : -1;
  let scale = 1.02 + (variant % 3) * 0.025;
  let offsetX = variantDriftDir * (14 - progress * 28);
  let offsetY = -6;

  if (scene.camera === 'medium') {
    scale = 1.09;
    offsetX = variantDriftDir * (18 - progress * 36);
    offsetY = -14;
  } else if (scene.camera === 'closeup') {
    scale = 1.24;
    offsetX = variantDriftDir * (24 - progress * 20);
    offsetY = -30;
  } else if (scene.camera === 'pan_right') {
    scale = 1.13;
    offsetX = 52 - progress * 104;
    offsetY = -12;
  } else if (scene.camera === 'pan_left') {
    scale = 1.13;
    offsetX = -52 + progress * 104;
    offsetY = -12;
  } else if (scene.camera === 'zoom_in') {
    scale = 1.03 + progress * 0.18;
    offsetX = variantDriftDir * progress * 18;
    offsetY = -progress * 26;
  } else if (scene.camera === 'shake') {
    scale = 1.06;
    offsetX = Math.sin(sceneTime * 36) * 4.5;
    offsetY = Math.cos(sceneTime * 29) * 3.5;
  }

  ctx.save();
  ctx.translate(CANVAS_W / 2 + offsetX, CANVAS_H / 2 + offsetY);
  ctx.scale(scale, scale);
  ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);

  drawWorldScene(ctx, project, scene, progress, sceneTime, options.showNameplates);
  ctx.restore();

  if (scene.cctvMode) {
    ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < CANVAS_H; y += 4) {
      ctx.fillRect(0, y, CANVAS_W, 1.5);
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = 3;
    const m = 28;
    const b = 32;
    ctx.beginPath();
    ctx.moveTo(m, m + b); ctx.lineTo(m, m); ctx.lineTo(m + b, m);
    ctx.moveTo(CANVAS_W - m - b, m); ctx.lineTo(CANVAS_W - m, m); ctx.lineTo(CANVAS_W - m, m + b);
    ctx.moveTo(m, CANVAS_H - m - b); ctx.lineTo(m, CANVAS_H - m); ctx.lineTo(m + b, CANVAS_H - m);
    ctx.moveTo(CANVAS_W - m - b, CANVAS_H - m); ctx.lineTo(CANVAS_W - m, CANVAS_H - m); ctx.lineTo(CANVAS_W - m, CANVAS_H - m - b);
    ctx.stroke();
  }

  const vig = ctx.createRadialGradient(
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.28,
    CANVAS_W / 2,
    CANVAS_H / 2,
    CANVAS_W * 0.65,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (options.showHud) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(24, 22, 430, 62, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const recVisible = Math.floor(sceneTime * 2) % 2 === 0;
    ctx.fillStyle = recVisible ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(44, 42, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText(
      `${project.caseNumber}  •  SCENE ${sceneIndex + 1}/${project.scenes.length}`,
      60,
      47,
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(scene.locationLabel.slice(0, 46), 40, 70);

    const liveTs = addSecondsToTimestamp(scene.timestamp, sceneTime);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_W - 210, 22, 186, 48, 8);
    ctx.fill();
    ctx.strokeStyle = scene.cctvMode ? 'rgba(16, 185, 129, 0.55)' : 'rgba(245, 158, 11, 0.5)';
    ctx.stroke();

    ctx.fillStyle = scene.cctvMode ? '#34d399' : '#fbbf24';
    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(liveTs, CANVAS_W - 40, 53);
    ctx.textAlign = 'left';
  }

  if (options.showSubtitles && scene.narration.trim()) {
    ctx.save();
    ctx.font = '600 22px "Inter", sans-serif';
    const visibleLines = wrapMultilingualText(ctx, scene.narration, CANVAS_W - 180).slice(0, 3);

    const boxH = visibleLines.length * 30 + 24;
    const boxY = CANVAS_H - boxH - 22;
    ctx.fillStyle = 'rgba(5, 9, 18, 0.82)';
    ctx.beginPath();
    ctx.roundRect(64, boxY, CANVAS_W - 128, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    visibleLines.forEach((ln, idx) => {
      ctx.fillText(ln, CANVAS_W / 2, boxY + 32 + idx * 30);
    });
    ctx.restore();
    ctx.textAlign = 'left';
  }

  if (options.showSceneTitleCard && sceneTime < 1.15) {
    const cardAlpha = sceneTime < 0.8 ? 1 : Math.max(0, 1 - (sceneTime - 0.8) / 0.35);
    ctx.save();
    ctx.globalAlpha = cardAlpha * 0.92;
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.globalAlpha = cardAlpha;
    ctx.fillStyle = '#3b82f6';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SCENE 0${sceneIndex + 1}  •  ${scene.timestamp}`, CANVAS_W / 2, CANVAS_H / 2 - 26);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 36px "Inter", sans-serif';
    ctx.fillText(scene.title.slice(0, 52), CANVAS_W / 2, CANVAS_H / 2 + 20);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(scene.locationLabel, CANVAS_W / 2, CANVAS_H / 2 + 54);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  if (sceneTime > duration - 0.25) {
    const fade = Math.min(1, (sceneTime - (duration - 0.25)) / 0.25);
    ctx.fillStyle = `rgba(5, 8, 17, ${fade * 0.85})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();
}
