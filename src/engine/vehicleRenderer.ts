import type { SceneVehicle } from '../types/storyboard';
import { CANVAS_W, GROUND_Y } from './backgrounds';

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  vehicle: SceneVehicle,
  progress: number,
  t: number,
  isHighway: boolean,
) {
  // Smooth ease-out for arriving patrol cars, linear for highway chases
  const eased = isHighway ? progress : 1 - Math.pow(1 - progress, 2.4);
  const x = (vehicle.startX + (vehicle.endX - vehicle.startX) * eased) * CANVAS_W;
  const dir = vehicle.facing === 'right' ? 1 : -1;
  const speed = Math.abs(vehicle.endX - vehicle.startX) > 0.01 || isHighway ? 1 : 0;
  const bounce = speed ? Math.sin(t * 28) * 1.6 : 0;

  ctx.save();
  ctx.translate(x, GROUND_Y + 8 + bounce);
  ctx.scale(dir, 1);

  if (vehicle.type === 'helicopter') {
    // Flying Police/Rescue Helicopter overhead with sweeping searchlight!
    ctx.restore();
    ctx.save();
    const hoverY = 175 + Math.sin(t * 4) * 10;
    ctx.translate(x, hoverY);
    ctx.scale(dir, 1);

    // Searchlight cone sweeping down to ground!
    const sweep = Math.sin(t * 2.2) * 120;
    const beam = ctx.createLinearGradient(25, 25, 45 + sweep, GROUND_Y - hoverY);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0.02)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(15, 24);
    ctx.lineTo(35, 24);
    ctx.lineTo(140 + sweep, GROUND_Y - hoverY);
    ctx.lineTo(-60 + sweep, GROUND_Y - hoverY);
    ctx.closePath();
    ctx.fill();

    // Tail boom & tail rotor
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-130, -14, 90, 12);
    ctx.fillRect(-136, -32, 10, 30);

    // Cabin body
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Cockpit glass
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(24, -4, 20, -Math.PI * 0.45, Math.PI * 0.25);
    ctx.fill();
    // Landing skids
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, 34);
    ctx.lineTo(44, 34);
    ctx.moveTo(-18, 24);
    ctx.lineTo(-18, 34);
    ctx.moveTo(22, 24);
    ctx.lineTo(22, 34);
    ctx.stroke();

    // Spinning top main rotor
    const rw = 65 + Math.sin(t * 50) * 35;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, -40);
    ctx.moveTo(-rw, -40);
    ctx.lineTo(rw, -40);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (vehicle.type === 'boat') {
    // Boat / Patrol craft
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-110, -28);
    ctx.lineTo(120, -28);
    ctx.lineTo(90, 4);
    ctx.lineTo(-92, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-100, -16, 204, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-40, -64, 88, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-28, -56, 62, 18);
    ctx.restore();
    return;
  }

  if (vehicle.type === 'motorcycle') {
    // Abandoned or parked/moving motorcycle!
    if (vehicle.abandoned) {
      ctx.rotate(-0.22);
      ctx.translate(0, 8);
    }
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 52, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    for (const wx of [-36, 36]) {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(wx, -18, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Motorcycle frame & red fuel tank
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-36, -18);
    ctx.lineTo(-10, -40);
    ctx.lineTo(22, -46);
    ctx.lineTo(36, -18);
    ctx.moveTo(-10, -40);
    ctx.lineTo(-2, -18);
    ctx.lineTo(18, -32);
    ctx.stroke();

    // Tank & Seat
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-2, -48, 28, 13, 6);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-34, -44, 32, 9);

    // Handlebar & headlight
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, -46);
    ctx.lineTo(18, -60);
    ctx.lineTo(10, -60);
    ctx.stroke();

    if (vehicle.headlightsOn) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(28, -46, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  const isPolice = vehicle.type === 'police_car';
  const isSwat = vehicle.type === 'swat_van';
  const isRescue = vehicle.type === 'rescue_truck';
  const isAmbulance = vehicle.type === 'ambulance';
  const isFire = vehicle.type === 'fire_truck';
  const isDelivery = vehicle.type === 'delivery_van';
  const isTaxi = vehicle.type === 'taxi';
  const isBoxVan = isSwat || isRescue || isAmbulance || isFire || isDelivery;
  const bodyW = isBoxVan ? 325 : 285;
  const bodyH = isBoxVan ? 114 : 88;

  // Headlight volumetric beam
  if (vehicle.headlightsOn) {
    const beam = ctx.createLinearGradient(bodyW * 0.48, -38, bodyW * 0.48 + 300, -10);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(bodyW * 0.48, -44);
    ctx.lineTo(bodyW * 0.48 + 310, -95);
    ctx.lineTo(bodyW * 0.48 + 310, 12);
    ctx.lineTo(bodyW * 0.48, -26);
    ctx.closePath();
    ctx.fill();
  }

  // Siren ambient light wash across scene!
  if (vehicle.sirenOn) {
    const redPhase = Math.floor(t * 8) % 2 === 0;
    const sirenColor = redPhase ? 'rgba(239, 68, 68, 0.34)' : 'rgba(59, 130, 246, 0.38)';
    const sirenGrad = ctx.createRadialGradient(-10, -bodyH - 12, 6, -10, -bodyH - 12, 260);
    sirenGrad.addColorStop(0, sirenColor);
    sirenGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sirenGrad;
    ctx.beginPath();
    ctx.arc(-10, -bodyH - 12, 260, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, bodyW * 0.48, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chassis
  if (isBoxVan) {
    ctx.fillStyle = isAmbulance
      ? '#f8fafc'
      : isFire
        ? '#b91c1c'
        : isDelivery
          ? '#451a03'
          : isRescue
            ? '#1e3a2f'
            : '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-bodyW / 2, -bodyH, bodyW, bodyH - 18, 12);
    ctx.fill();
    ctx.strokeStyle = isAmbulance
      ? '#dc2626'
      : isFire
        ? '#facc15'
        : isDelivery
          ? '#f59e0b'
          : isRescue
            ? '#f59e0b'
            : '#334155';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (isAmbulance) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-bodyW / 2 + 4, -52, bodyW - 8, 10);
      // Red Cross
      ctx.fillRect(-72, -96, 12, 34);
      ctx.fillRect(-83, -85, 34, 12);
    } else if (isFire) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-bodyW / 2 + 4, -50, bodyW - 8, 8);
      // Roof ladder
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(-145, -bodyH - 14, 175, 10);
    } else if (isDelivery) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-bodyW / 2 + 4, -54, bodyW - 8, 8);
    } else if (isRescue) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-bodyW / 2 + 4, -54, bodyW - 8, 10);
    }

    // Side window & label
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bodyW * 0.14, -bodyH + 16, 86, 36);
    ctx.fillStyle = isAmbulance ? '#dc2626' : isFire || isDelivery || isRescue ? '#fef08a' : '#e2e8f0';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    const label = isAmbulance
      ? 'AMBULANCE'
      : isFire
        ? 'FIRE DEPT'
        : isDelivery
          ? 'DELIVERY'
          : isRescue
            ? 'RESCUE / RANGER'
            : 'SWAT';
    ctx.fillText(label, -bodyW * 0.42, -62);
  } else {
    // Lower body
    ctx.fillStyle = isPolice ? '#0f172a' : isTaxi ? '#eab308' : '#1e2430';
    ctx.beginPath();
    ctx.moveTo(-bodyW / 2, -20);
    ctx.lineTo(-bodyW / 2 + 8, -56);
    ctx.lineTo(-bodyW * 0.25, -58);
    ctx.lineTo(-bodyW * 0.14, -bodyH);
    ctx.lineTo(bodyW * 0.18, -bodyH);
    ctx.lineTo(bodyW * 0.32, -56);
    ctx.lineTo(bodyW / 2 - 4, -48);
    ctx.lineTo(bodyW / 2, -20);
    ctx.closePath();
    ctx.fill();

    // White police center doors
    if (isPolice) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-bodyW * 0.22, -56, bodyW * 0.44, 34);
      // POLICE text
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('POLICE', 0, -34);
      ctx.textAlign = 'left';
    }

    // Outline
    ctx.strokeStyle = isPolice ? '#64748b' : '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Windows
    ctx.fillStyle = '#0c1629';
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.21, -58);
    ctx.lineTo(-bodyW * 0.12, -bodyH + 6);
    ctx.lineTo(bodyW * 0.15, -bodyH + 6);
    ctx.lineTo(bodyW * 0.26, -58);
    ctx.closePath();
    ctx.fill();

    // Front headlight & rear taillight
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bodyW / 2 - 8, -44, 8, 12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-bodyW / 2, -46, 7, 13);
  }

  // Police / Rescue / Ambulance / Fire Lightbar on roof (not on delivery van!)
  if (isPolice || (isBoxVan && !isDelivery)) {
    const barY = -bodyH - 12;
    const redActive = Math.floor(t * 8) % 2 === 0;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-26, barY + 6, 52, 6);

    ctx.fillStyle = redActive && vehicle.sirenOn ? '#ff2a2a' : '#7f1d1d';
    ctx.fillRect(-24, barY, 22, 8);
    ctx.fillStyle = !redActive && vehicle.sirenOn ? '#3b82f6' : '#1e3a8a';
    ctx.fillRect(2, barY, 22, 8);

    // Bright bloom
    if (vehicle.sirenOn) {
      ctx.fillStyle = redActive ? 'rgba(255, 60, 60, 0.9)' : 'rgba(96, 165, 250, 0.9)';
      ctx.beginPath();
      ctx.arc(redActive ? -13 : 13, barY + 4, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Wheels
  const wheelPositions = [-bodyW * 0.31, bodyW * 0.31];
  const spin = speed ? t * 18 : 0;
  for (const wx of wheelPositions) {
    ctx.save();
    ctx.translate(wx, -16);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Rotating rim spokes
    ctx.rotate(spin);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.restore();
  }

  // Exhaust smoke puffs if speeding
  if (speed && !isPolice) {
    for (let i = 0; i < 3; i++) {
      const p = ((t * 3 + i * 0.33) % 1);
      ctx.fillStyle = `rgba(148, 163, 184, ${(1 - p) * 0.25})`;
      ctx.beginPath();
      ctx.arc(-bodyW / 2 - 14 - p * 45, -18 - p * 12, 6 + p * 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
