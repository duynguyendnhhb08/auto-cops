import type {
  CharacterProfile,
  HeldProp,
  SceneActor,
  StickmanPose,
} from '../types/storyboard';
import { CANVAS_W, GROUND_Y } from './backgrounds';

interface JointPose {
  hipY: number;
  torsoAngle: number; // radians, + leans forward
  headBob: number;
  leftShoulder: number; // angle from straight down (+ forward)
  leftElbow: number;
  rightShoulder: number;
  rightElbow: number;
  leftHip: number;
  leftKnee: number;
  rightHip: number;
  rightKnee: number;
  fallenProgress: number; // 0 standing, 1 lying on ground
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getTargetJoints(pose: StickmanPose, t: number): JointPose {
  const breath = Math.sin(t * 3.2) * 1.5;

  switch (pose) {
    case 'walk': {
      const c = t * 7.5;
      const swing = Math.sin(c) * 0.52;
      return {
        hipY: -56 + Math.abs(Math.cos(c)) * 4,
        torsoAngle: 0.08,
        headBob: Math.abs(Math.sin(c)) * 2,
        leftShoulder: -swing * 0.75,
        leftElbow: 0.35,
        rightShoulder: swing * 0.75,
        rightElbow: 0.35,
        leftHip: swing,
        leftKnee: Math.max(0, -Math.cos(c) * 0.65),
        rightHip: -swing,
        rightKnee: Math.max(0, Math.cos(c) * 0.65),
        fallenProgress: 0,
      };
    }
    case 'run': {
      const c = t * 14.5;
      const swing = Math.sin(c) * 0.92;
      return {
        hipY: -54 + Math.abs(Math.cos(c)) * 8,
        torsoAngle: 0.28,
        headBob: Math.sin(c * 2) * 3,
        leftShoulder: -swing * 1.05,
        leftElbow: 1.2,
        rightShoulder: swing * 1.05,
        rightElbow: 1.2,
        leftHip: swing,
        leftKnee: Math.max(0.15, -Math.cos(c) * 1.15),
        rightHip: -swing,
        rightKnee: Math.max(0.15, Math.cos(c) * 1.15),
        fallenProgress: 0,
      };
    }
    case 'flee': {
      // Panicked sprint with arms flailing high!
      const c = t * 17;
      const swing = Math.sin(c) * 1.0;
      return {
        hipY: -53 + Math.abs(Math.cos(c)) * 9,
        torsoAngle: 0.34,
        headBob: Math.sin(c * 2) * 3.5,
        leftShoulder: 1.9 + Math.sin(c) * 0.45,
        leftElbow: 0.85,
        rightShoulder: 2.1 - Math.sin(c) * 0.45,
        rightElbow: 0.75,
        leftHip: swing,
        leftKnee: Math.max(0.2, -Math.cos(c) * 1.2),
        rightHip: -swing,
        rightKnee: Math.max(0.2, Math.cos(c) * 1.2),
        fallenProgress: 0,
      };
    }
    case 'point': {
      return {
        hipY: -57,
        torsoAngle: 0.14,
        headBob: breath * 0.3,
        leftShoulder: -0.15,
        leftElbow: 0.25,
        rightShoulder: 1.38 + Math.sin(t * 4) * 0.08,
        rightElbow: 0.05,
        leftHip: -0.16,
        leftKnee: 0.08,
        rightHip: 0.2,
        rightKnee: 0.08,
        fallenProgress: 0,
      };
    }
    case 'phone': {
      return {
        hipY: -57,
        torsoAngle: 0.06,
        headBob: breath * 0.4,
        leftShoulder: -0.1,
        leftElbow: 0.3,
        rightShoulder: 1.25,
        rightElbow: 1.55,
        leftHip: -0.12,
        leftKnee: 0.06,
        rightHip: 0.14,
        rightKnee: 0.06,
        fallenProgress: 0,
      };
    }
    case 'crouch': {
      return {
        hipY: -36,
        torsoAngle: 0.48,
        headBob: Math.sin(t * 9) * 1.5,
        leftShoulder: 0.65,
        leftElbow: 1.2,
        rightShoulder: 0.85,
        rightElbow: 1.15,
        leftHip: 0.95,
        leftKnee: 1.55,
        rightHip: 0.6,
        rightKnee: 1.45,
        fallenProgress: 0,
      };
    }
    case 'argue': {
      // Aggressive confrontation: leaning forward, jabbing finger & gesturing angrily!
      const jab = Math.sin(t * 11) * 0.25;
      return {
        hipY: -57,
        torsoAngle: 0.22,
        headBob: Math.sin(t * 14) * 2.5,
        leftShoulder: 0.9 - jab,
        leftElbow: 1.1,
        rightShoulder: 1.55 + jab,
        rightElbow: 0.12,
        leftHip: -0.22,
        leftKnee: 0.12,
        rightHip: 0.24,
        rightKnee: 0.1,
        fallenProgress: 0,
      };
    }
    case 'film_phone': {
      // Holding smartphone extended forward filming the incident!
      return {
        hipY: -57,
        torsoAngle: 0.04,
        headBob: breath * 0.3,
        leftShoulder: 1.15,
        leftElbow: 0.55,
        rightShoulder: 1.32,
        rightElbow: 0.35,
        leftHip: -0.14,
        leftKnee: 0.06,
        rightHip: 0.14,
        rightKnee: 0.06,
        fallenProgress: 0,
      };
    }
    case 'podium_speak': {
      const gesture = Math.sin(t * 4.5) * 0.22;
      return {
        hipY: -58,
        torsoAngle: 0.04,
        headBob: Math.sin(t * 3.8) * 1.2,
        leftShoulder: 0.65,
        leftElbow: 0.9,
        rightShoulder: 0.85 + gesture,
        rightElbow: 0.85,
        leftHip: -0.1,
        leftKnee: 0.04,
        rightHip: 0.1,
        rightKnee: 0.04,
        fallenProgress: 0,
      };
    }
    case 'sit_desk': {
      return {
        hipY: -44,
        torsoAngle: 0.08,
        headBob: breath * 0.4,
        leftShoulder: 0.72,
        leftElbow: 0.95,
        rightShoulder: 0.9 + Math.sin(t * 5) * 0.15,
        rightElbow: 0.85,
        leftHip: 1.2,
        leftKnee: 1.25,
        rightHip: 1.1,
        rightKnee: 1.2,
        fallenProgress: 0,
      };
    }
    case 'throw_item': {
      // Dynamic hurling throw motion (arms swing forward forcefully!)
      const throwPhase = Math.min(1, (t % 2.4) / 0.85);
      const swing = throwPhase < 0.35 ? -0.9 : 1.75;
      return {
        hipY: -55,
        torsoAngle: throwPhase < 0.35 ? -0.15 : 0.32,
        headBob: 0,
        leftShoulder: 1.1,
        leftElbow: 0.4,
        rightShoulder: swing,
        rightElbow: throwPhase < 0.35 ? 1.2 : 0.12,
        leftHip: -0.3,
        leftKnee: 0.2,
        rightHip: 0.32,
        rightKnee: 0.15,
        fallenProgress: 0,
      };
    }
    case 'fight': {
      // Dynamic punching / scuffle action!
      const punch = Math.sin(t * 14);
      return {
        hipY: -55,
        torsoAngle: 0.24,
        headBob: Math.sin(t * 14) * 2.5,
        leftShoulder: 1.0 - punch * 0.65,
        leftElbow: 0.9,
        rightShoulder: 1.35 + punch * 0.75,
        rightElbow: punch > 0 ? 0.12 : 1.15,
        leftHip: -0.32,
        leftKnee: 0.25,
        rightHip: 0.3,
        rightKnee: 0.2,
        fallenProgress: 0,
      };
    }
    case 'type_computer': {
      const tap = Math.sin(t * 22) * 0.12;
      return {
        hipY: -44,
        torsoAngle: 0.2,
        headBob: Math.sin(t * 10) * 1.2,
        leftShoulder: 0.95 + tap,
        leftElbow: 0.9,
        rightShoulder: 1.05 - tap,
        rightElbow: 0.85,
        leftHip: 1.2,
        leftKnee: 1.25,
        rightHip: 1.1,
        rightKnee: 1.2,
        fallenProgress: 0,
      };
    }
    case 'treat_patient': {
      return {
        hipY: -33,
        torsoAngle: 0.42,
        headBob: Math.sin(t * 5) * 1.5,
        leftShoulder: 0.95 + Math.sin(t * 6) * 0.12,
        leftElbow: 0.55,
        rightShoulder: 1.1 - Math.sin(t * 6) * 0.12,
        rightElbow: 0.45,
        leftHip: 1.05,
        leftKnee: 1.5,
        rightHip: -0.15,
        rightKnee: 1.65,
        fallenProgress: 0,
      };
    }
    case 'wave': {
      return {
        hipY: -58,
        torsoAngle: 0.02,
        headBob: Math.sin(t * 4) * 1.5,
        leftShoulder: -0.1,
        leftElbow: 0.25,
        rightShoulder: 2.35 + Math.sin(t * 9) * 0.28,
        rightElbow: 0.65,
        leftHip: -0.12,
        leftKnee: 0.05,
        rightHip: 0.12,
        rightKnee: 0.05,
        fallenProgress: 0,
      };
    }
    case 'hands_up': {
      const tremble = Math.sin(t * 22) * 0.04;
      return {
        hipY: -58,
        torsoAngle: -0.04,
        headBob: 0,
        leftShoulder: 2.35 + tremble,
        leftElbow: 0.65,
        rightShoulder: 2.55 - tremble,
        rightElbow: 0.55,
        leftHip: -0.14,
        leftKnee: 0.05,
        rightHip: 0.14,
        rightKnee: 0.05,
        fallenProgress: 0,
      };
    }
    case 'aim_gun':
    case 'shoot':
    case 'taser': {
      const recoil = pose === 'shoot' ? Math.max(0, Math.sin(t * 16)) * 0.25 : 0;
      return {
        hipY: -55,
        torsoAngle: 0.12 - recoil * 0.3,
        headBob: 0,
        leftShoulder: 1.48 + recoil,
        leftElbow: 0.15,
        rightShoulder: 1.54 + recoil,
        rightElbow: 0.08,
        leftHip: -0.28,
        leftKnee: 0.22,
        rightHip: 0.26,
        rightKnee: 0.14,
        fallenProgress: 0,
      };
    }
    case 'aim_flashlight': {
      return {
        hipY: -57,
        torsoAngle: 0.08,
        headBob: breath * 0.4,
        leftShoulder: -0.15,
        leftElbow: 0.3,
        rightShoulder: 1.42 + Math.sin(t * 2.2) * 0.12,
        rightElbow: 0.15,
        leftHip: -0.18,
        leftKnee: 0.12,
        rightHip: 0.18,
        rightKnee: 0.1,
        fallenProgress: 0,
      };
    }
    case 'cuffed': {
      return {
        hipY: -56,
        torsoAngle: 0.12,
        headBob: 2,
        leftShoulder: -0.55,
        leftElbow: -0.65,
        rightShoulder: -0.5,
        rightElbow: -0.6,
        leftHip: -0.1,
        leftKnee: 0.06,
        rightHip: 0.1,
        rightKnee: 0.06,
        fallenProgress: 0,
      };
    }
    case 'kneel': {
      return {
        hipY: -32,
        torsoAngle: 0.16,
        headBob: 0,
        leftShoulder: 0.75,
        leftElbow: 0.55,
        rightShoulder: 0.95,
        rightElbow: 0.45,
        leftHip: 1.1,
        leftKnee: 1.45,
        rightHip: -0.2,
        rightKnee: 1.65,
        fallenProgress: 0,
      };
    }
    case 'fallen': {
      return {
        hipY: -14,
        torsoAngle: 0.1,
        headBob: 0,
        leftShoulder: 1.2,
        leftElbow: 0.4,
        rightShoulder: -0.4,
        rightElbow: 0.5,
        leftHip: 0.2,
        leftKnee: 0.3,
        rightHip: -0.15,
        rightKnee: 0.4,
        fallenProgress: 1,
      };
    }
    case 'talk': {
      const gesture = Math.sin(t * 6.5) * 0.32;
      return {
        hipY: -58,
        torsoAngle: 0.05,
        headBob: Math.sin(t * 5) * 1.5,
        leftShoulder: 0.45 + gesture * 0.5,
        leftElbow: 0.95,
        rightShoulder: 0.95 + gesture,
        rightElbow: 0.85,
        leftHip: -0.12,
        leftKnee: 0.06,
        rightHip: 0.12,
        rightKnee: 0.06,
        fallenProgress: 0,
      };
    }
    case 'radio': {
      return {
        hipY: -58,
        torsoAngle: 0.04,
        headBob: breath * 0.5,
        leftShoulder: 1.15,
        leftElbow: 1.45,
        rightShoulder: -0.1,
        rightElbow: 0.25,
        leftHip: -0.14,
        leftKnee: 0.06,
        rightHip: 0.14,
        rightKnee: 0.06,
        fallenProgress: 0,
      };
    }
    case 'steal': {
      const reach = Math.sin(t * 8) * 0.2;
      return {
        hipY: -49,
        torsoAngle: 0.42,
        headBob: 0,
        leftShoulder: 1.2 + reach,
        leftElbow: 0.4,
        rightShoulder: 1.35 - reach,
        rightElbow: 0.35,
        leftHip: -0.35,
        leftKnee: 0.42,
        rightHip: 0.35,
        rightKnee: 0.4,
        fallenProgress: 0,
      };
    }
    case 'inspect': {
      return {
        hipY: -44,
        torsoAngle: 0.55,
        headBob: 0,
        leftShoulder: 0.4,
        leftElbow: 0.3,
        rightShoulder: 0.85 + Math.sin(t * 2.5) * 0.18,
        rightElbow: 0.2,
        leftHip: -0.35,
        leftKnee: 0.65,
        rightHip: 0.38,
        rightKnee: 0.55,
        fallenProgress: 0,
      };
    }
    default: {
      // idle
      return {
        hipY: -58 + breath * 0.4,
        torsoAngle: 0.03,
        headBob: breath * 0.4,
        leftShoulder: -0.12,
        leftElbow: 0.22,
        rightShoulder: 0.18,
        rightElbow: 0.22,
        leftHip: -0.12,
        leftKnee: 0.05,
        rightHip: 0.12,
        rightKnee: 0.05,
        fallenProgress: 0,
      };
    }
  }
}

function blendJoints(a: JointPose, b: JointPose, p: number): JointPose {
  return {
    hipY: lerp(a.hipY, b.hipY, p),
    torsoAngle: lerp(a.torsoAngle, b.torsoAngle, p),
    headBob: lerp(a.headBob, b.headBob, p),
    leftShoulder: lerp(a.leftShoulder, b.leftShoulder, p),
    leftElbow: lerp(a.leftElbow, b.leftElbow, p),
    rightShoulder: lerp(a.rightShoulder, b.rightShoulder, p),
    rightElbow: lerp(a.rightElbow, b.rightElbow, p),
    leftHip: lerp(a.leftHip, b.leftHip, p),
    leftKnee: lerp(a.leftKnee, b.leftKnee, p),
    rightHip: lerp(a.rightHip, b.rightHip, p),
    rightKnee: lerp(a.rightKnee, b.rightKnee, p),
    fallenProgress: lerp(a.fallenProgress, b.fallenProgress, p),
  };
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: HeldProp,
  handX: number,
  handY: number,
  armAngle: number,
  pose: StickmanPose,
  t: number,
) {
  if (prop === 'none') return;

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(armAngle - Math.PI / 2);

  if (prop === 'pistol') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, -4, 22, 6);
    ctx.fillRect(-1, 0, 6, 12);
    // Muzzle flash when shooting
    if (pose === 'shoot' && Math.sin(t * 24) > 0.4) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(22, -1);
      ctx.lineTo(48, -12);
      ctx.lineTo(38, -1);
      ctx.lineTo(52, 6);
      ctx.lineTo(22, 3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (prop === 'rifle') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -4, 48, 7);
    ctx.fillRect(10, 2, 6, 13);
    ctx.fillStyle = '#475569';
    ctx.fillRect(36, -3, 10, 4);
    if (pose === 'shoot' && Math.sin(t * 28) > 0.3) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(46, -1);
      ctx.lineTo(74, -10);
      ctx.lineTo(62, 0);
      ctx.lineTo(76, 9);
      ctx.lineTo(46, 3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (prop === 'taser') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, -5, 19, 8);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 1, 6, 10);

    // High-voltage crackling Taser wires & electric sparks!
    if (pose === 'taser') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(19, -2);
      for (let i = 1; i <= 10; i++) {
        const jx = 19 + i * 26;
        const jy = -2 + Math.sin(t * 60 + i * 2.4) * 11;
        ctx.lineTo(jx, jy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(19, 2);
      for (let i = 1; i <= 10; i++) {
        const jx = 19 + i * 26;
        const jy = 8 + Math.cos(t * 55 + i * 3.1) * 9;
        ctx.lineTo(jx, jy);
      }
      ctx.stroke();
    }
  } else if (prop === 'flashlight') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-4, -4, 22, 8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(17, -5, 4, 10);

    // Volumetric beam!
    const grad = ctx.createLinearGradient(20, 0, 290, 0);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.45)');
    grad.addColorStop(0.6, 'rgba(254, 249, 195, 0.14)');
    grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(20, -4);
    ctx.lineTo(295, -82);
    ctx.lineTo(295, 82);
    ctx.lineTo(20, 4);
    ctx.closePath();
    ctx.fill();
  } else if (prop === 'baton') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, -3, 38, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, -4, 10, 8);
  } else if (prop === 'handcuffs') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(8, 2, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(21, 5, 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (prop === 'knife') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2, -3, 10, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(8, -3);
    ctx.lineTo(28, 0);
    ctx.lineTo(8, 3);
    ctx.closePath();
    ctx.fill();
  } else if (prop === 'crowbar') {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(34, 0);
    ctx.lineTo(40, -8);
    ctx.stroke();
  } else if (prop === 'loot_bag') {
    ctx.rotate(-(armAngle - Math.PI / 2)); // keep bag hanging downward
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(6, 22, 18, 22, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText('$', 1, 28);
  } else if (prop === 'clipboard') {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, -14, 16, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, -10, 12, 16);
  } else if (prop === 'briefcase') {
    ctx.rotate(-(armAngle - Math.PI / 2));
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-12, 4, 26, 18);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, 4, 26, 18);
    ctx.fillRect(-4, 0, 10, 4);
  } else if (prop === 'medical_kit') {
    ctx.rotate(-(armAngle - Math.PI / 2));
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-12, 4, 26, 18);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-2, 8, 6, 10);
    ctx.fillRect(-5, 11, 12, 4);
  } else if (prop === 'gavel') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, -2, 22, 4);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(18, -9, 9, 18);
  } else if (prop === 'fire_hose') {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-6, -4, 24, 8);
    // High-pressure water stream!
    const grad = ctx.createLinearGradient(18, 0, 240, 0);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(18, -4);
    ctx.lineTo(240, -34 + Math.sin(t * 25) * 8);
    ctx.lineTo(240, 34 + Math.cos(t * 25) * 8);
    ctx.lineTo(18, 4);
    ctx.closePath();
    ctx.fill();
  } else if (prop === 'package_box') {
    ctx.rotate(-(armAngle - Math.PI / 2));
    // If throwing, animate the cardboard package flying forward in an arc!
    const fly = pose === 'throw_item' ? Math.min(1, Math.max(0, ((t % 2.4) - 0.3) / 0.9)) : 0;
    const dx = fly * 175;
    const dy = fly > 0 ? -Math.sin(fly * Math.PI) * 58 + fly * 52 : 0;
    ctx.save();
    ctx.translate(dx, dy);
    if (fly > 0) ctx.rotate(fly * 3.8);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-14, -12, 28, 24);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -12, 28, 24);
    // Packing tape stripe
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-14, -2, 28, 5);
    ctx.fillRect(-2, -12, 5, 24);
    ctx.restore();
    // Motion lines if thrown!
    if (fly > 0.05 && fly < 0.95) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx - 24, dy);
      ctx.lineTo(dx - 55, dy + 6);
      ctx.stroke();
    }
  } else if (prop === 'laptop') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 0, 22, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, -14, 14, 14);
  } else if (prop === 'microphone') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, -14, 5, 18);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(2.5, -18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-3, -12, 11, 7);
  } else if (prop === 'phone') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2, -12, 12, 20);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, -10, 8, 15);
    if (pose === 'film_phone') {
      ctx.fillStyle = Math.floor(t * 4) % 2 === 0 ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(4, -7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const wave = (t * 3) % 1;
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - wave) * 0.8})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(4, -6, 8 + wave * 18, -1.2, 0.4);
      ctx.stroke();
    }
  } else if (prop === 'megaphone') {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(26, -15);
    ctx.lineTo(26, 15);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(22, -15, 5, 30);
    // Sound wave arcs
    const wave = (t * 3) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - wave) * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(28, 0, 14 + wave * 35, -0.6, 0.6);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  character: CharacterProfile,
  headX: number,
  headY: number,
  headR: number,
) {
  ctx.save();
  ctx.translate(headX, headY);

  const hat = character.appearance?.hat;
  if (hat && hat !== 'none') {
    if (hat === 'chef_hat') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-headR + 2, -headR - 8, headR * 2 - 4, 11);
      ctx.beginPath();
      ctx.arc(-6, -headR - 10, 8, 0, Math.PI * 2);
      ctx.arc(0, -headR - 13, 9, 0, Math.PI * 2);
      ctx.arc(6, -headR - 10, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (hat === 'doctor_headband') {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-headR, -headR * 0.45);
      ctx.lineTo(headR, -headR * 0.45);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(headR * 0.7, -headR * 0.45, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(headR * 0.55, -headR * 0.52, 5, 2);
      ctx.fillRect(headR * 0.65, -headR * 0.62, 2, 5);
    } else if (hat === 'hardhat') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -3, headR + 4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-headR - 6, -5, headR * 2 + 12, 4);
    } else if (hat === 'cap') {
      ctx.fillStyle = character.accentColor || '#2563eb';
      ctx.beginPath();
      ctx.arc(0, -3, headR + 2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, -5, headR + 10, 4);
    } else if (hat === 'hair_long') {
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.arc(0, -2, headR + 2, Math.PI * 0.85, Math.PI * 2.05);
      ctx.fill();
      ctx.fillRect(-headR - 3, -4, 8, headR + 12);
    } else if (hat === 'hijab') {
      ctx.fillStyle = character.accentColor || '#0f766e';
      ctx.beginPath();
      ctx.arc(0, 0, headR + 3, Math.PI * 0.65, Math.PI * 2.1);
      ctx.lineTo(headR + 1, headR + 6);
      ctx.lineTo(-headR - 4, headR + 6);
      ctx.closePath();
      ctx.fill();
    } else if (hat === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-11, -headR + 1);
      ctx.lineTo(-13, -headR - 11);
      ctx.lineTo(-4, -headR - 5);
      ctx.lineTo(0, -headR - 13);
      ctx.lineTo(4, -headR - 5);
      ctx.lineTo(13, -headR - 11);
      ctx.lineTo(11, -headR + 1);
      ctx.closePath();
      ctx.fill();
    } else if (hat === 'beanie') {
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.arc(0, -3, headR + 2, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (hat === 'mask') {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(0, 0, headR + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(3, -5, 9, 4);
    } else if (hat === 'fedora') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-headR - 9, -headR * 0.45, headR * 2 + 18, 5);
      ctx.beginPath();
      ctx.roundRect(-headR + 1, -headR - 10, headR * 2 - 2, 14, 4);
      ctx.fill();
    } else if (hat === 'rescue_helmet') {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(0, -3, headR + 3, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(headR - 3, -10, 6, 5);
    } else if (hat === 'tactical_helmet') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -2, headR + 4, Math.PI * 0.95, Math.PI * 2.08);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(2, -7, headR - 1, 7);
    } else if (hat === 'police_cap') {
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(-headR - 2, -headR * 0.35);
      ctx.lineTo(-headR + 3, -headR - 11);
      ctx.lineTo(headR + 4, -headR - 13);
      ctx.lineTo(headR + 1, -headR * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-headR - 2, -headR * 0.42, headR * 2 + 12, 5);
    } else if (hat === 'ranger_hat') {
      ctx.fillStyle = '#365314';
      ctx.fillRect(-headR - 10, -headR * 0.48, headR * 2 + 20, 5);
      ctx.beginPath();
      ctx.roundRect(-headR + 1, -headR - 10, headR * 2 - 2, 13, 4);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (character.role === 'police') {
    // Police peaked cap
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(-headR - 2, -headR * 0.35);
    ctx.lineTo(-headR + 3, -headR - 11);
    ctx.lineTo(headR + 4, -headR - 13);
    ctx.lineTo(headR + 1, -headR * 0.35);
    ctx.closePath();
    ctx.fill();
    // Visor brim
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-headR - 2, -headR * 0.42, headR * 2 + 12, 5);
    // Gold cap badge
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(headR * 0.45, -headR * 0.85, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (character.role === 'swat') {
    // Tactical ballistic helmet + visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -2, headR + 4, Math.PI * 0.95, Math.PI * 2.08);
    ctx.lineTo(headR + 4, 2);
    ctx.lineTo(-headR - 3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Goggles visor
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -7, headR - 1, 7);
  } else if (character.role === 'ranger') {
    // Forest Ranger broad-brim hat
    ctx.fillStyle = '#365314';
    ctx.fillRect(-headR - 10, -headR * 0.48, headR * 2 + 20, 5);
    ctx.beginPath();
    ctx.roundRect(-headR + 1, -headR - 10, headR * 2 - 2, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-headR + 1, -headR * 0.65, headR * 2 - 2, 3);
  } else if (character.role === 'rescue') {
    // High-vis orange rescue helmet with headlamp
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(0, -3, headR + 3, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(headR - 3, -10, 6, 5);
  } else if (character.role === 'official') {
    // Subtle swept executive hair
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, -4, headR + 1, Math.PI * 1.1, Math.PI * 1.92);
    ctx.fill();
  } else if (character.role === 'villager') {
    // Rural mountain cloth cap / beanie
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.arc(0, -4, headR + 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-headR + 1, -7, headR * 2 - 2, 3);
  } else if (character.role === 'detective') {
    // Classic detective fedora
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-headR - 9, -headR * 0.45, headR * 2 + 18, 5);
    ctx.beginPath();
    ctx.roundRect(-headR + 1, -headR - 10, headR * 2 - 2, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-headR + 1, -headR * 0.65, headR * 2 - 2, 3);
  } else if (character.role === 'suspect' && character.hasMask) {
    // Ski mask / balaclava
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(0, 0, headR + 1, 0, Math.PI * 2);
    ctx.fill();
    // Eye cutout
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(3, -5, 9, 4);
  } else if (character.role === 'suspect') {
    // Dark beanie
    ctx.fillStyle = '#3f3f46';
    ctx.beginPath();
    ctx.arc(0, -3, headR + 2, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawStickmanActor(
  ctx: CanvasRenderingContext2D,
  actor: SceneActor,
  character: CharacterProfile,
  sceneProgress: number,
  sceneTime: number,
  showNameplates: boolean,
) {
  const x = (actor.startX + (actor.endX - actor.startX) * sceneProgress) * CANVAS_W;
  const dir = actor.facing === 'right' ? 1 : -1;

  // Transition pose around the middle of the scene
  const transitionStart = 0.35;
  const transitionEnd = 0.62;
  const blend =
    actor.startPose === actor.endPose
      ? 1
      : Math.max(0, Math.min(1, (sceneProgress - transitionStart) / (transitionEnd - transitionStart)));

  const poseA = getTargetJoints(actor.startPose, sceneTime);
  const poseB = getTargetJoints(actor.endPose, sceneTime);
  const j = blendJoints(poseA, poseB, blend);
  const activePose = blend > 0.5 ? actor.endPose : actor.startPose;

  ctx.save();
  ctx.translate(x, GROUND_Y);

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 4, j.fallenProgress > 0.5 ? 46 : 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  const charScale = character.appearance?.scale ?? 1;
  ctx.scale(dir * charScale, charScale);

  if (j.fallenProgress > 0.01) {
    ctx.translate(0, -10 * j.fallenProgress);
    ctx.rotate(-Math.PI * 0.46 * j.fallenProgress);
  }

  const thighLen = 30;
  const shinLen = 29;
  const torsoLen = 46;
  const upperArmLen = 25;
  const foreArmLen = 24;
  const headR = 16;

  const hipX = 0;
  const hipY = j.hipY;
  const shoulderX = hipX + Math.sin(j.torsoAngle) * torsoLen;
  const shoulderY = hipY - Math.cos(j.torsoAngle) * torsoLen;
  const headX = shoulderX + Math.sin(j.torsoAngle) * (headR + 4);
  const headY = shoulderY - Math.cos(j.torsoAngle) * (headR + 4) + j.headBob;

  const limbColor =
    character.role === 'police' || character.role === 'swat'
      ? '#e2e8f0'
      : character.role === 'suspect'
        ? '#f8fafc'
        : '#cbd5e1';

  const drawLimb = (
    sx: number,
    sy: number,
    a1: number,
    l1: number,
    a2: number,
    l2: number,
    color: string,
    width: number,
  ) => {
    const midX = sx + Math.sin(a1) * l1;
    const midY = sy + Math.cos(a1) * l1;
    const endX = midX + Math.sin(a1 + a2) * l2;
    const endY = midY + Math.cos(a1 + a2) * l2;

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    return { midX, midY, endX, endY, finalAngle: a1 + a2 };
  };

  // Back leg & back arm (slightly darker for crisp 2D depth)
  drawLimb(hipX, hipY, j.leftHip, thighLen, -j.leftKnee, shinLen, '#94a3b8', 6.5);
  drawLimb(shoulderX, shoulderY, j.leftShoulder, upperArmLen, j.leftElbow, foreArmLen, '#94a3b8', 5.8);

  // Torso (with role-styled tactical vest / jacket)
  ctx.strokeStyle = limbColor;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.stroke();

  // Role / Modular Outfit silhouette
  const customOutfit = character.appearance?.outfit;
  const customCol = character.appearance?.outfitColor || character.accentColor;

  if (customOutfit && customOutfit !== 'casual') {
    if (customOutfit === 'lab_coat') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 4, hipY - Math.cos(j.torsoAngle) * 4);
      ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(shoulderX + 2, shoulderY + 5);
      ctx.lineTo(hipX + 3, hipY - 12);
      ctx.stroke();
    } else if (customOutfit === 'robe') {
      // Judge / Priest / Academic robe
      ctx.strokeStyle = customCol || '#18181b';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY + 10);
      ctx.lineTo(shoulderX, shoulderY + 2);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(shoulderX - 2, shoulderY + 4, 8, 7);
    } else if (customOutfit === 'apron') {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY + 4);
      ctx.lineTo(shoulderX, shoulderY + 5);
      ctx.stroke();
    } else if (customOutfit === 'firefighter') {
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 6, hipY - Math.cos(j.torsoAngle) * 6);
      ctx.lineTo(shoulderX, shoulderY + 2);
      ctx.stroke();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hipX - 7, hipY - 16);
      ctx.lineTo(hipX + 9, hipY - 16);
      ctx.stroke();
    } else if (customOutfit === 'suit') {
      ctx.strokeStyle = customCol || '#1e293b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
      ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(shoulderX + 3, shoulderY + 4);
      ctx.lineTo(hipX + 4, hipY - 12);
      ctx.stroke();
    } else {
      ctx.strokeStyle = customCol || '#334155';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
      ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
      ctx.stroke();
    }
  } else if (character.role === 'police' || character.role === 'swat') {
    ctx.strokeStyle = character.role === 'swat' ? '#1e293b' : '#1d4ed8';
    ctx.lineWidth = character.role === 'swat' ? 16 : 13;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 10, hipY - Math.cos(j.torsoAngle) * 10);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 4, shoulderY + Math.cos(j.torsoAngle) * 4);
    ctx.stroke();

    // Gold badge dot + bodycam green LED
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(shoulderX + 4, shoulderY + 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = Math.sin(sceneTime * 6) > 0 ? '#22c55e' : '#14532d';
    ctx.beginPath();
    ctx.arc(shoulderX - 3, shoulderY + 14, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (character.role === 'suspect') {
    // Dark hoodie torso
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
  } else if (character.role === 'ranger') {
    // Forest Ranger olive jacket
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 3, shoulderY + Math.cos(j.torsoAngle) * 3);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(shoulderX + 4, shoulderY + 12, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (character.role === 'rescue') {
    // High-vis orange/yellow rescue vest
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 3, shoulderY + Math.cos(j.torsoAngle) * 3);
    ctx.stroke();
    // Reflective yellow stripe
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hipX - 6, hipY - 18);
    ctx.lineTo(hipX + 8, hipY - 18);
    ctx.stroke();
  } else if (character.role === 'official') {
    // Crisp politician/official suit + red tie!
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
    // Red tie accent
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX + 3, shoulderY + 4);
    ctx.lineTo(hipX + 4, hipY - 12);
    ctx.stroke();
  } else if (character.role === 'reporter') {
    // Media reporter jacket
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
  } else if (character.role === 'civilian') {
    // Distinct colored civilian jacket/shirt
    ctx.strokeStyle = character.accentColor || '#64748b';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
  } else if (character.role === 'villager') {
    // Casual rural jacket / tunic
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 8, hipY - Math.cos(j.torsoAngle) * 8);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
  } else if (character.role === 'detective') {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(hipX + Math.sin(j.torsoAngle) * 6, hipY - Math.cos(j.torsoAngle) * 6);
    ctx.lineTo(shoulderX - Math.sin(j.torsoAngle) * 2, shoulderY + Math.cos(j.torsoAngle) * 2);
    ctx.stroke();
  }

  // Front leg
  drawLimb(hipX, hipY, j.rightHip, thighLen, -j.rightKnee, shinLen, limbColor, 6.8);

  // Head
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = limbColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(headX, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive eye dot
  if (!(character.role === 'suspect' && character.hasMask)) {
    ctx.fillStyle = limbColor;
    ctx.beginPath();
    ctx.arc(headX + 6, headY - 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Role headgear
  drawHeadgear(ctx, character, headX, headY, headR);

  // Front arm + held prop
  const frontArm = drawLimb(
    shoulderX,
    shoulderY,
    j.rightShoulder,
    upperArmLen,
    j.rightElbow,
    foreArmLen,
    limbColor,
    6,
  );

  // Handcuffs glint if cuffed
  if (activePose === 'cuffed') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(frontArm.endX, frontArm.endY, 5, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    drawProp(ctx, actor.prop, frontArm.endX, frontArm.endY, frontArm.finalAngle, activePose, sceneTime);
  }

  // Impact burst lines during fight!
  if (activePose === 'fight') {
    const burst = Math.sin(sceneTime * 18);
    if (burst > 0.35) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      const fx = frontArm.endX + 8;
      const fy = frontArm.endY;
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(ang) * 5, fy + Math.sin(ang) * 5);
        ctx.lineTo(fx + Math.cos(ang) * 16, fy + Math.sin(ang) * 16);
        ctx.stroke();
      }
    }
  }

  // Shout / Anger shock lines when arguing aggressively!
  if (activePose === 'argue') {
    const pulse = (sceneTime * 4) % 1;
    ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - pulse) * 0.9})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(headX + 14, headY - 2, 10 + pulse * 26, -0.65, 0.65);
    ctx.stroke();
  }

  // Radio waves if using police radio
  if (activePose === 'radio') {
    const wave = (sceneTime * 2.5) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - wave) * 0.9})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shoulderX + 6, shoulderY - 4, 12 + wave * 28, -1.2, 0.8);
    ctx.stroke();
  }

  // Speed lines if running or fleeing fast
  if (activePose === 'run' || activePose === 'flee') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sy = hipY - 35 + i * 24;
      const sx = -32 - ((sceneTime * 120 + i * 19) % 28);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 26, sy);
      ctx.stroke();
    }
  }

  ctx.restore(); // undo dir flip & fallen rotation

  // Alert Icon (! / ? / ARRESTED)
  const overheadY = j.fallenProgress > 0.5 ? -58 : -168;
  if (actor.alertIcon && actor.alertIcon !== 'none') {
    const bob = Math.sin(sceneTime * 8) * 3;
    if (actor.alertIcon === 'arrest') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-42, overheadY - 22 + bob, 84, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DETAINED', 0, overheadY - 7 + bob);
    } else {
      ctx.fillStyle = actor.alertIcon === '!' ? '#ef4444' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, overheadY - 10 + bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(actor.alertIcon, 0, overheadY - 4 + bob);
    }
    ctx.textAlign = 'left';
  }

  // Tactical Character Nameplate
  if (showNameplates) {
    const tagY = 26;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const label = character.name.toUpperCase();
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, tagY - 12, tw, 20, 4);
    ctx.fill();
    ctx.strokeStyle = character.accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, tagY + 2);
    ctx.textAlign = 'left';
  }

  // Speech Bubble Dialogue
  if (actor.dialogue) {
    const dStart = actor.dialogueStart ?? 1.0;
    const dDur = actor.dialogueDuration ?? 3.2;
    if (sceneTime >= dStart && sceneTime <= dStart + dDur) {
      const fadeIn = Math.min(1, (sceneTime - dStart) / 0.2);
      const fadeOut = Math.min(1, (dStart + dDur - sceneTime) / 0.25);
      const alpha = Math.min(fadeIn, fadeOut);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '600 15px "Inter", sans-serif';

      // Wrap speech text cleanly (supports space-delimited AND CJK/Japanese)
      const maxW = 240;
      const isCjkNoSpace =
        /[\u3040-\u30FF\u4E00-\u9FFF]/.test(actor.dialogue) &&
        actor.dialogue.split(/\s+/).length < 3;
      const tokens = isCjkNoSpace ? Array.from(actor.dialogue) : actor.dialogue.split(/\s+/);
      const sep = isCjkNoSpace ? '' : ' ';
      const lines: string[] = [];
      let line = '';
      for (const word of tokens) {
        const test = line ? `${line}${sep}${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);

      const boxW = Math.min(maxW + 28, Math.max(110, ...lines.map((l) => ctx.measureText(l).width + 28)));
      const boxH = lines.length * 21 + 18;
      const bx = Math.max(-x + 20, Math.min(CANVAS_W - x - boxW - 20, -boxW / 2));
      const by = overheadY - boxH - (actor.alertIcon && actor.alertIcon !== 'none' ? 32 : 8);

      // Bubble body
      ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = character.accentColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Pointer tail
      ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
      ctx.beginPath();
      ctx.moveTo(-8, by + boxH - 1);
      ctx.lineTo(8, by + boxH - 1);
      ctx.lineTo(0, by + boxH + 11);
      ctx.closePath();
      ctx.fill();

      // Text
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, bx + boxW / 2, by + 23 + idx * 21);
      });
      ctx.restore();
      ctx.textAlign = 'left';
    }
  }

  ctx.restore();
}
