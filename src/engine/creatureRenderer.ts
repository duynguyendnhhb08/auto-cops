import type { SceneCreature, SceneDrone } from '../types/storyboard';
import { CANVAS_H, CANVAS_W, GROUND_Y } from './backgrounds';

export function drawCreature(
  ctx: CanvasRenderingContext2D,
  creature: SceneCreature,
  progress: number,
  t: number,
  showNameplates: boolean,
) {
  const eased =
    creature.behavior === 'leap'
      ? Math.min(1, progress * 1.45)
      : progress;
  const x = (creature.startX + (creature.endX - creature.startX) * eased) * CANVAS_W;
  const dir = creature.facing === 'right' ? 1 : -1;
  const scale = creature.scale ?? (creature.type === 'bear' ? 1.25 : creature.type === 'k9_dog' ? 0.78 : 1.08);

  // Vertical arc during a predator leap!
  let yOffset = 0;
  if (creature.behavior === 'leap') {
    const leapPhase = Math.min(1, progress * 1.5);
    yOffset = -Math.sin(leapPhase * Math.PI) * 95;
  } else if (creature.behavior === 'run') {
    yOffset = -Math.abs(Math.sin(t * 14)) * 14;
  } else if (creature.behavior === 'hide') {
    yOffset = 14;
  }

  ctx.save();
  ctx.translate(x, GROUND_Y + yOffset);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 4 - yOffset, 44 * scale, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(dir * scale, scale);

  const stride =
    creature.behavior === 'run'
      ? Math.sin(t * 16) * 22
      : creature.behavior === 'prowl' || creature.behavior === 'sniff'
        ? Math.sin(t * 5) * 11
        : creature.behavior === 'leap'
          ? 24
          : 0;

  const isLeopard = creature.type === 'leopard';
  const isK9 = creature.type === 'k9_dog';
  const isPetDog = creature.type === 'dog';
  const isBear = creature.type === 'bear';
  const isDogLike = isK9 || isPetDog;

  const coatColor = isLeopard
    ? '#d97706'
    : isK9
      ? '#785636'
      : isPetDog
        ? '#b45309'
        : isBear
          ? '#3f2c22'
          : '#64748b';
  const darkColor = isLeopard
    ? '#92400e'
    : isK9
      ? '#3d2a18'
      : isPetDog
        ? '#78350f'
        : isBear
          ? '#261913'
          : '#334155';

  const bodyY = creature.behavior === 'hide' ? -24 : creature.behavior === 'prowl' ? -30 : -38;

  // Tail
  ctx.strokeStyle = coatColor;
  ctx.lineWidth = isBear ? 8 : 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, bodyY - 2);
  if (isLeopard) {
    const wag = Math.sin(t * 5.5) * 14;
    ctx.quadraticCurveTo(-66, bodyY - 22 + wag, -84, bodyY - 4 - wag * 0.5);
  } else if (isDogLike) {
    const wag = Math.sin(t * 12) * 8;
    ctx.quadraticCurveTo(-52, bodyY - 18 + wag, -60, bodyY - 26);
  } else {
    ctx.lineTo(-48, bodyY - 4);
  }
  ctx.stroke();

  // Back legs
  ctx.strokeStyle = darkColor;
  ctx.lineWidth = isBear ? 11 : 7;
  ctx.beginPath();
  ctx.moveTo(-26, bodyY + 6);
  ctx.lineTo(-28 - stride, 0);
  ctx.moveTo(22, bodyY + 6);
  ctx.lineTo(26 + stride, 0);
  ctx.stroke();

  // Torso
  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, isBear ? 46 : 42, isBear ? 24 : 16, creature.behavior === 'leap' ? -0.18 : 0, 0, Math.PI * 2);
  ctx.fill();

  // Leopard rosette spots!
  if (isLeopard) {
    ctx.fillStyle = '#1c1917';
    const spots = [
      [-22, -4], [-10, 4], [2, -6], [14, 3], [24, -4], [-15, -9], [8, 5], [-4, 1],
    ];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx, bodyY + sy, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pet Dog red collar
  if (isPetDog) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(26, bodyY - 11);
    ctx.lineTo(31, bodyY + 5);
    ctx.stroke();
  }

  // K9 tactical vest
  if (isK9) {
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(-16, bodyY - 14, 32, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('K9', 0, bodyY + 2);
    ctx.textAlign = 'left';
  }

  // Front legs
  ctx.strokeStyle = coatColor;
  ctx.lineWidth = isBear ? 11 : 7.5;
  ctx.beginPath();
  ctx.moveTo(-20, bodyY + 6);
  ctx.lineTo(-18 + stride, 0);
  ctx.moveTo(26, bodyY + 6);
  ctx.lineTo(creature.behavior === 'leap' ? 54 : 30 - stride, creature.behavior === 'leap' ? bodyY + 26 : 0);
  ctx.stroke();

  // Head & Snout
  const headX = creature.behavior === 'sniff' ? 48 : 42;
  const headY = creature.behavior === 'sniff' ? bodyY + 18 : bodyY - 12;

  ctx.fillStyle = coatColor;
  ctx.beginPath();
  ctx.arc(headX, headY, isBear ? 18 : 14, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.beginPath();
  ctx.moveTo(headX - 8, headY - 10);
  ctx.lineTo(headX - 3, headY - 22);
  ctx.lineTo(headX + 3, headY - 12);
  ctx.closePath();
  ctx.fill();

  // Snout / Roaring jaws
  if (creature.behavior === 'leap' || creature.behavior === 'bark') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(headX + 8, headY - 2);
    ctx.lineTo(headX + 24, headY - 7);
    ctx.lineTo(headX + 22, headY + 9);
    ctx.closePath();
    ctx.fill();
    // Fangs
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(headX + 18, headY - 5, 3, 5);
    ctx.fillRect(headX + 17, headY + 3, 3, 4);

    // Roar / Bark soundwave arcs
    const wave = (t * 4) % 1;
    ctx.strokeStyle = isK9
      ? `rgba(56, 189, 248, ${(1 - wave) * 0.9})`
      : `rgba(239, 68, 68, ${(1 - wave) * 0.95})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(headX + 24, headY, 14 + wave * 42, -0.7, 0.7);
    ctx.stroke();
  } else {
    ctx.fillStyle = coatColor;
    ctx.fillRect(headX + 6, headY - 3, 13, 9);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headX + 18, headY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing predatory eye (especially eerie when hiding/prowling!)
  ctx.fillStyle = isK9 ? '#fef08a' : '#facc15';
  ctx.beginPath();
  ctx.arc(headX + 5, headY - 4, isLeopard ? 3.5 : 2.5, 0, Math.PI * 2);
  ctx.fill();
  if (isLeopard || creature.behavior === 'hide') {
    const eyeGlow = ctx.createRadialGradient(headX + 5, headY - 4, 1, headX + 5, headY - 4, 16);
    eyeGlow.addColorStop(0, 'rgba(250, 204, 21, 0.75)');
    eyeGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(headX + 5, headY - 4, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Tactical label badge
  if (showNameplates) {
    const label = (
      creature.label ||
      (isLeopard
        ? 'BÁO HOA MAI'
        : isK9
          ? 'CHÓ NGHIỆP VỤ K9'
          : isPetDog
            ? 'DOG / HUND'
            : isBear
              ? 'GẤU RỪNG'
              : 'THÚ DỮ')
    ).toUpperCase();
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, 16 - yOffset, tw, 19, 4);
    ctx.fill();
    ctx.strokeStyle = isK9 ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = isK9 ? '#e0f2fe' : '#fecaca';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 29 - yOffset);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

export function drawDrone(
  ctx: CanvasRenderingContext2D,
  drone: SceneDrone,
  progress: number,
  t: number,
) {
  const x = (drone.startX + (drone.endX - drone.startX) * progress) * CANVAS_W;
  const hover = Math.sin(t * 5.2) * 8;
  const y = drone.altitudeY * CANVAS_H + hover;

  ctx.save();
  ctx.translate(x, y);

  const found = Boolean(drone.scanTargetFound && progress > 0.35);

  // Thermal / Radar scanning cone down to ground!
  const scanHeight = GROUND_Y - y;
  const sweep = Math.sin(t * 3.5) * 40;
  const coneGrad = ctx.createLinearGradient(0, 12, sweep, scanHeight);
  if (found) {
    coneGrad.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
    coneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.06)');
  } else {
    coneGrad.addColorStop(0, 'rgba(34, 197, 94, 0.34)');
    coneGrad.addColorStop(1, 'rgba(34, 197, 94, 0.03)');
  }
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(6, 12);
  ctx.lineTo(135 + sweep, scanHeight);
  ctx.lineTo(-135 + sweep, scanHeight);
  ctx.closePath();
  ctx.fill();

  // Target lock label when detected
  if (found) {
    const pulse = Math.floor(t * 6) % 2 === 0;
    ctx.fillStyle = pulse ? 'rgba(239, 68, 68, 0.92)' : 'rgba(185, 28, 28, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-72, -46, 144, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('THERMAL LOCK!', 0, -31);
    ctx.textAlign = 'left';
  }

  // Drone chassis
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-36, -2);
  ctx.lineTo(36, -2);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-16, -8, 32, 13, 5);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Camera gimbal underneath
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 9, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = found ? '#ef4444' : '#22c55e';
  ctx.beginPath();
  ctx.arc(0, 9, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Spinning rotor blades
  const rotorW = 14 + Math.sin(t * 60) * 6;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 2.5;
  for (const rx of [-34, 34]) {
    ctx.beginPath();
    ctx.moveTo(rx, -2);
    ctx.lineTo(rx, -10);
    ctx.moveTo(rx - rotorW, -10);
    ctx.lineTo(rx + rotorW, -10);
    ctx.stroke();
  }

  // Blinking nav LEDs
  ctx.fillStyle = Math.floor(t * 6) % 2 === 0 ? '#ef4444' : '#38bdf8';
  ctx.beginPath();
  ctx.arc(-34, 0, 3, 0, Math.PI * 2);
  ctx.arc(34, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
