import type { CurvePresetKind, CurveSpec, Vec2 } from './types';

export type FamousCurveKind = Exclude<CurvePresetKind, 'custom'>;

export const CURVE_KIND_META: { kind: FamousCurveKind; label: string }[] = [
  { kind: 'cycloid', label: 'サイクロイド' },
  { kind: 'parabola', label: '放物線' },
  { kind: 'arc', label: '円弧' },
  { kind: 'sine', label: 'サイン波' },
  { kind: 'catenary', label: '懸垂線' },
];

export function createDefaultCurveSpec(
  kind: FamousCurveKind,
  originX: number,
  originY: number
): CurveSpec {
  switch (kind) {
    case 'cycloid':
      return { kind, originX, originY, span: 2.4, amplitude: 1.3, cycles: 1.0, segments: 48 };
    case 'parabola':
      return { kind, originX, originY, span: 2.6, amplitude: 1.0, cycles: 1.0, segments: 48 };
    case 'arc':
      return { kind, originX, originY, span: 2.4, amplitude: 1.2, cycles: 1.0, segments: 48 };
    case 'sine':
      return { kind, originX, originY, span: 3.2, amplitude: 0.55, cycles: 1.5, segments: 64 };
    case 'catenary':
      return { kind, originX, originY, span: 2.6, amplitude: 0.9, cycles: 1.4, segments: 48 };
  }
}

export function generateCurvePoints(spec: CurveSpec): Vec2[] {
  const n = Math.max(8, Math.min(200, Math.round(spec.segments)));
  const pts: Vec2[] = [];

  switch (spec.kind) {
    case 'cycloid': {
      const r = Math.max(0.1, Math.abs(spec.amplitude) / 2);
      const sign = spec.amplitude >= 0 ? 1 : -1;
      const thetaMax = Math.PI * Math.max(0.25, Math.min(6, spec.cycles));
      for (let i = 0; i <= n; i++) {
        const theta = (thetaMax * i) / n;
        pts.push({
          x: spec.originX + r * (theta - Math.sin(theta)),
          y: spec.originY - sign * r * (1 - Math.cos(theta)),
        });
      }
      return pts;
    }

    case 'parabola': {
      const halfSpan = Math.max(0.2, Math.abs(spec.span) / 2);
      for (let i = 0; i <= n; i++) {
        const u = (2 * i) / n - 1; // [-1, 1]
        pts.push({
          x: spec.originX + u * halfSpan,
          y: spec.originY + spec.amplitude * u * u,
        });
      }
      return pts;
    }

    case 'arc': {
      const r = Math.max(0.15, Math.abs(spec.amplitude));
      const sign = spec.amplitude >= 0 ? 1 : -1;
      const cy = spec.originY + sign * r;
      const halfAngle = Math.min(Math.PI * 0.95, Math.PI * 0.5 * Math.max(0.1, spec.cycles));
      for (let i = 0; i <= n; i++) {
        const u = (2 * i) / n - 1; // [-1, 1]
        const theta = sign > 0 ? -Math.PI / 2 + u * halfAngle : Math.PI / 2 - u * halfAngle;
        pts.push({
          x: spec.originX + r * Math.cos(theta),
          y: cy + r * Math.sin(theta),
        });
      }
      return pts;
    }

    case 'sine': {
      const halfSpan = Math.max(0.2, Math.abs(spec.span) / 2);
      const cycles = Math.max(0.25, spec.cycles);
      for (let i = 0; i <= n; i++) {
        const t = i / n; // [0, 1]
        const x = spec.originX - halfSpan + 2 * halfSpan * t;
        const y = spec.originY + spec.amplitude * Math.sin(2 * Math.PI * cycles * t);
        pts.push({ x, y });
      }
      return pts;
    }

    case 'catenary': {
      const halfSpan = Math.max(0.2, Math.abs(spec.span) / 2);
      const c = Math.max(0.3, Math.min(5, spec.cycles * 1.4));
      const denom = Math.cosh(c) - 1;
      for (let i = 0; i <= n; i++) {
        const u = (2 * i) / n - 1; // [-1, 1]
        const shapeRatio = denom > 1e-6 ? (Math.cosh(c * u) - 1) / denom : u * u;
        pts.push({
          x: spec.originX + u * halfSpan,
          y: spec.originY + spec.amplitude * shapeRatio,
        });
      }
      return pts;
    }

    case 'custom': {
      const halfSpan = Math.max(0.2, Math.abs(spec.span) / 2);
      return [
        { x: spec.originX - halfSpan, y: spec.originY },
        { x: spec.originX + halfSpan, y: spec.originY },
      ];
    }
  }
}