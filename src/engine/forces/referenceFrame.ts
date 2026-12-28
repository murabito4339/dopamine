import { targetSubscript, type ForceLaw } from './core';

/**
 * 座標系: 非慣性系で運動方程式を立てたときに現れる見かけの力。
 * 回転系の軸は原点 (0, 0)、角速度 Ω は反時計回りが正。
 */

// --- 回転系: 遠心力 mΩ²r とコリオリ力 -2mΩ×v ---
// 剛体では、どちらも重心まわりのトルクの合計が 0 になる。

const rotatingFrame: ForceLaw = {
  id: 'rotating-frame',
  label: '遠心力・コリオリ力',
  isActive: ({ world }) =>
    world.settings.frame.kind === 'rotating' && world.settings.frame.omega !== 0,
  apply({ world }, out) {
    const { omega } = world.settings.frame;
    const w2 = omega * omega;
    world.particles.forEach((p, i) => {
      out.addToParticle(i, p.mass * w2 * p.x, p.mass * w2 * p.y);
      out.addGyration('particle', i, 2 * omega);
    });
    world.bodies.forEach((b, i) => {
      out.addToBody(i, b.mass * w2 * b.x, b.mass * w2 * b.y, 0);
      out.addGyration('body', i, 2 * omega);
    });
  },
  potential({ world }) {
    const w2 = world.settings.frame.omega ** 2;
    let v = 0;
    for (const p of world.particles) {
      if (!p.isFixed) v -= 0.5 * p.mass * w2 * (p.x * p.x + p.y * p.y);
    }
    for (const b of world.bodies) {
      if (b.motionType === 'dynamic') v -= 0.5 * b.mass * w2 * (b.x * b.x + b.y * b.y);
    }
    return v;
  },
  describe(_ctx, target, terms) {
    const sub = targetSubscript(target);
    terms.force.push(
      `m_{${sub}}\\Omega^2\\mathbf{r}_{${sub}}`,
      `-2m_{${sub}}\\boldsymbol{\\Omega} \\times \\dot{\\mathbf{r}}_{${sub}}`
    );
  },
};

// --- 並進加速系: 慣性力 -mA ---

const acceleratingFrame: ForceLaw = {
  id: 'accelerating-frame',
  label: '慣性力',
  isActive: ({ world }) => {
    const { kind, accelX, accelY } = world.settings.frame;
    return kind === 'accelerating' && (accelX !== 0 || accelY !== 0);
  },
  apply({ world }, out) {
    const { accelX, accelY } = world.settings.frame;
    world.particles.forEach((p, i) => out.addToParticle(i, -p.mass * accelX, -p.mass * accelY));
    world.bodies.forEach((b, i) => out.addToBody(i, -b.mass * accelX, -b.mass * accelY, 0));
  },
  potential({ world }) {
    const { accelX, accelY } = world.settings.frame;
    let v = 0;
    for (const p of world.particles) {
      if (!p.isFixed) v += p.mass * (accelX * p.x + accelY * p.y);
    }
    for (const b of world.bodies) {
      if (b.motionType === 'dynamic') v += b.mass * (accelX * b.x + accelY * b.y);
    }
    return v;
  },
  describe(_ctx, target, terms) {
    terms.force.push(`-m_{${targetSubscript(target)}}\\mathbf{A}`);
  },
};

export const FRAME_LAWS: readonly ForceLaw[] = [rotatingFrame, acceleratingFrame];
