import { AMBER, definePresets, GREEN, PINK, pt, SKY, wall, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '日常と遊び',
  presets: [
    {
      id: 'air-linear-drag',
      name: '速さに比例する抵抗の終端速度',
      description:
        '重力を 2 m/s²、抵抗を 1 N·s/m にしてあります。1 kg の 3 つの玉は、静かに放した青も、4 m/s で投げ下ろした赤紫も、始めから 2 m/s の黄色と同じ速さ mg/k = 2 m/s に近づきます。差は m/k = 1 秒ごとに約 37% に減ります。0.5 kg の緑は、半分の時間で、半分の速さ 1 m/s に落ち着きます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 52, minWidth: 5 },
      build: linearDrag,
    },
  ],
});

function linearDrag(): WorldState {
  const [top, floorY] = [5.4, -6];
  const balls = [
    { id: 'released', speed: 0, mass: 1, color: SKY },
    { id: 'steady', speed: 2, mass: 1, color: AMBER },
    { id: 'thrown', speed: 4, mass: 1, color: PINK },
    { id: 'light', speed: 0, mass: 0.5, color: GREEN },
  ];
  return world({
    particles: balls.map(({ id, speed, mass, color }, i) =>
      pt(id, -1.8 + i * 1.2, top, { vy: -speed, mass, color, radius: mass === 1 ? 14 : 10 })
    ),
    walls: [wall('floor', -2.6, floorY, 2.6, floorY, 0, 1)],
    settings: { gravityY: 2, airDrag: 1, maxTrailLength: 400 },
  });
}
