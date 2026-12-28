import { definePresets, INKS, pin, PINK, pt, SKY, springBetween, wall, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '途中で切る・分かれる',
  presets: [
    {
      id: 'cut-circular-motion',
      name: '円運動の糸を切る',
      description: '右下のボタンを押すと糸が切れます。玉は外側へではなく、切れた瞬間に進んでいた向き、つまり円の接線の方向へまっすぐ飛んでいきます。',
      build: cutCircularMotion,
    },
    {
      id: 'projectile-split',
      name: '空中で分裂する玉',
      description: '青い玉は、いちばん高い所で2つに分かれます。灰色は分裂しない玉です。2つの真ん中は灰色と同じ放物線を進み、着地した2つの中点に灰色が落ちます。',
      build: projectileSplit,
    },
    {
      id: 'cut-hanging-spring',
      name: 'ばねでつないだ2つの玉の糸を切る',
      description: '1秒後に上の糸が切れます。ばねの伸びはすぐには変わらないので、切れた直後の加速度は、上の玉が 2g、下の玉は 0 です。遅い再生で見ると、下の玉が少しのあいだ宙に止まって見えます。',
      build: cutHangingSpring,
    },
  ],
});

function cutCircularMotion(): WorldState {
  const length = 0.9;
  return world({
    particles: [pin('center', 0, 0.2), pt('ball', length, 0.2, { vy: 2.5, color: PINK })],
    ropes: [{ id: 'string', aId: 'center', bId: 'ball', length }],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'button' },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: { gravityEnabled: false, maxTrailLength: 200 },
  });
}

function cutHangingSpring(): WorldState {
  const k = 20;
  const natural = 0.5;
  const top = pin('hook', 0, 2.2);
  const upper = pt('upper', 0, 1.8, { color: PINK });
  // 始めから、下の玉の重さとつり合う長さに伸ばしておく
  const lower = pt('lower', 0, 1.8 - natural - 9.8 / k, { color: SKY });
  return world({
    particles: [top, upper, lower],
    ropes: [{ id: 'string', aId: 'hook', bId: 'upper', length: 0.4 }],
    springs: [springBetween(upper, lower, k, 0, natural)],
    walls: [wall('w_ground', -1.5, -1.9, 1.5, -1.9, 0, 1)],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'string' },
      },
    ],
    settings: { maxTrailLength: 0 },
  });
}

function projectileSplit(): WorldState {
  const launch = { vx: 2, vy: 6.3 };
  return world({
    particles: [
      pt('whole', -2, -1.3, { ...launch, color: INKS.silver, radius: 8 }),
      pt('shell', -2, -1.3, { ...launch, color: SKY, radius: 10 }),
    ],
    walls: [wall('w_ground', -2.6, -1.4, 2.6, -1.4, 0, 1)],
    events: [
      {
        id: 'burst',
        // 頂点に着く時刻 v/g。エネルギー 2 J で、後ろの半分がちょうど止まる
        trigger: { kind: 'time', time: launch.vy / 9.8 },
        action: { kind: 'split', targetId: 'shell', ratio: 0.5, energy: 2, angle: 0 },
      },
    ],
    settings: { maxTrailLength: 200 },
  });
}
