import type { ReactNode } from 'react';
import type { FrameKind } from '../engine/types';
import type { ToolType } from './tools';

/** 教科書の図の描き方にならった線画。24×24、線の色は文字色に従う */

const dot = (x: number, y: number, r = 2) => (
  <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
);

const TOOL_ICONS: Record<ToolType, ReactNode> = {
  select: <path d="M6 3.5 18.5 12l-5.6 1.2 3.2 6-2.5 1.3-3.2-6L6 18.4z" />,
  delete: <path d="m4 15.5 9.5-9.5 6.5 6.5-7 7H8zM9 10.5l6.5 6.5M12 19.5h8.5" />,
  velocity: (
    <>
      <path d="M10.5 13.5 20 4M13.5 4H20v6.5M2.5 11.5l4-4M8 21l4-4" />
      {dot(8, 16, 4)}
    </>
  ),
  particle: dot(12, 12, 5),
  fixed: (
    <>
      <path d="m12 8.5-5 8.5h10zM4 17h16M5 21l3-4M10 21l3-4M15 21l3-4" />
      <circle cx="12" cy="6.5" r="2" />
    </>
  ),
  'body-circle': (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 12h8" />
    </>
  ),
  'body-rect': <path d="M3.5 7h17v10h-17z" />,
  'body-right-triangle': <path d="M4 18.5h16.5L4 6.5z" />,
  'body-equilateral-triangle': <path d="m12 4.5 8.5 14.5h-17z" />,
  spring: <path d="M1.5 12h3l1.5-4.5 3 9 3-9 3 9 3-9 1.5 4.5h3" />,
  rod: (
    <>
      <path d="m5.5 17.5 13-11" strokeWidth="2.6" />
      {dot(5, 18, 2.6)}
      {dot(19, 6, 2.6)}
    </>
  ),
  rope: (
    <>
      <path d="M4 6.5C5 20 19 20 20 6.5" />
      {dot(4, 6, 2.2)}
      {dot(20, 6, 2.2)}
    </>
  ),
  pulley: (
    <>
      <circle cx="12" cy="8" r="5" />
      <path d="M7 8v8M17 8v11" />
      <path d="M5 16h4v3.5H5zM15 19h4v2.5h-4z" />
      {dot(12, 8, 1.2)}
    </>
  ),
  hinge: (
    <>
      <path d="M10.2 13.6 4 20M13.8 13.6 20 20M12 9.5V3" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  slider: (
    <>
      <path d="M2 9.5h5M17 9.5h5M2 14.5h5M17 14.5h5M7 7h10v10H7z" />
    </>
  ),
  gear: (
    <>
      <path d="M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.6 5.6l1.9 1.9M16.5 16.5l1.9 1.9M18.4 5.6l-1.9 1.9M7.5 16.5l-1.9 1.9" strokeWidth="2.6" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="1.8" />
    </>
  ),
  torsion: (
    <path d="M12 12c1.6-1 2.6 1.4.6 2.2-2.6 1-4.6-2-2.8-4.4 2.4-3 7.6-1 7.4 3.4-.3 4.2-4.6 6.3-8.4 5M3 20.5l5.8-2.3M12 12l8.5-8" />
  ),
  thruster: (
    <>
      <path d="M12 3v9m-3.5-5.5L12 3l3.5 3.5M8 12h8l1.5 4h-11z" />
      <path d="M9 18.5 8 21M12 18.5V22M15 18.5l1 2.5" />
    </>
  ),
  wall: <path d="M2.5 9.5h19M4 15l4-5.5M9 15l4-5.5M14 15l4-5.5" />,
  curve: <path d="M3 5c.5 7 4.5 13 9 13s8.5-6 9-13" />,
  'charge-positive': (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M8.5 12h7M12 8.5v7" />
    </>
  ),
  'charge-negative': (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M8.5 12h7" />
    </>
  ),
  'charge-fixed-positive': <path d="M5 5h14v14H5zM8.5 12h7M12 8.5v7" />,
  'charge-fixed-negative': <path d="M5 5h14v14H5zM8.5 12h7" />,
  'electric-field': (
    <path d="M3 6.5h17m-3-2.5 3 2.5L17 9M3 17.5h17M17 15l3 2.5-3 2.5" />
  ),
  'magnetic-field': (
    <>
      <circle cx="12" cy="12" r="7.5" />
      {dot(12, 12, 2.2)}
    </>
  ),
  'field-region': (
    <>
      <path d="M3.5 5h17v14h-17z" strokeDasharray="3 2.2" />
      <circle cx="12" cy="12" r="3.6" />
      {dot(12, 12, 1.2)}
    </>
  ),
  'wire-out': (
    <>
      <circle cx="12" cy="12" r="4" />
      {dot(12, 12, 1.5)}
      <path d="M20 12a8 8 0 1 1-3-6.2M17.5 2.5l-.3 3.5-3.5-.2" />
    </>
  ),
  'wire-in': (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6M4 12a8 8 0 1 0 3-6.2M6.5 2.5l.3 3.5 3.5-.2" />
    </>
  ),
  loop: (
    <path d="M10 18.5H4v-13h16v13h-6M10 18.5V22M14 18.5V22M9.5 5.5 12 3.2M9.5 5.5 12 7.8" />
  ),
  coil: (
    <path d="M2 7h3.5M18.5 17H22M5.5 7c0-3 3.5-3 3.5 0v10c0 3 3.2 3 3.2 0V7c0-3 3.2-3 3.2 0v10c0 3 3.1 3 3.1 0" />
  ),
  bar: (
    <>
      <path d="M2 5.5h13M2 18.5h13M17 12h5m-2.3-2.3L22 12l-2.3 2.3" />
      <path d="M12 3.5v17" strokeWidth="3" />
    </>
  ),
  circuit: (
    <path d="M9 5.5H3.5v5M3.5 13.5v5h17v-13H15M9 2.5h6v6H9zM1 10.5h5M2.2 13.5h2.6" />
  ),
  'part-wire': (
    <>
      <path d="M4 18V7h16" />
      {dot(4, 18)}
      {dot(20, 7)}
    </>
  ),
  'part-battery': (
    <>
      <path d="M1.5 12H9M15 12h7.5M15 4.5v15" />
      <path d="M9.5 8.5v7" strokeWidth="3" />
    </>
  ),
  'part-ac': (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M1 12h4M19 12h4M8 12q2-5 4 0t4 0" />
    </>
  ),
  'part-resistor': <path d="M5 8.5h14v7H5zM1 12h4M19 12h4" />,
  'part-capacitor': <path d="M1.5 12H10M14 12h8.5M10 5v14M14 5v14" />,
  'part-inductor': <path d="M1 14h3a2.7 2.7 0 0 1 5.4 0 2.7 2.7 0 0 1 5.4 0 2.7 2.7 0 0 1 5.4 0H23" />,
  'part-switch': (
    <>
      <path d="M1.5 15H5M6.5 14 18 7M19 15h3.5" />
      <circle cx="6" cy="15" r="1.6" />
      <circle cx="18" cy="15" r="1.6" />
    </>
  ),
  'part-bulb': (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M1 12h4M19 12h4M7 7l10 10M7 17 17 7" />
    </>
  ),
  'part-diode': <path d="M1.5 12h6M16.5 12h6M7.5 6v12l9-6zM16.5 6v12" />,
  'part-ammeter': (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M1 12h4M19 12h4M9 15.5l3-7.5 3 7.5M10 13.3h4" />
    </>
  ),
  'part-voltmeter': (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M1 12h4M19 12h4M9 8.5l3 7.5 3-7.5" />
    </>
  ),
  'part-conductor': (
    <>
      <path d="M2 5h20M2 19h20M15 12h6M18.5 9.5 21 12l-2.5 2.5" />
      <path d="M11 3.5v17" strokeWidth="2.8" />
    </>
  ),
  cylinder: (
    <>
      <path d="M5 2v19h14V2" />
      <path d="M5 8.5h14v3.5H5zM12 8.5V3M9.8 5.2 12 3l2.2 2.2" />
      {dot(9, 16, 1.2)}
      {dot(14.5, 17.5, 1.2)}
    </>
  ),
  'cylinder-closed': (
    <>
      <path d="M2 6h20v12H2zM10.5 6h3v12h-3z" />
      {dot(6, 10, 1.2)}
      {dot(7, 14.5, 1.2)}
      {dot(17.5, 12.5, 1.2)}
    </>
  ),
  vessel: (
    <>
      <path d="M3 6h18v12H3z" />
      {dot(8, 10, 1.2)}
      {dot(12, 14.5, 1.2)}
      {dot(16.5, 10.5, 1.2)}
    </>
  ),
  pipe: (
    <>
      <path d="M1.5 10h5.8M1.5 14h5.8M16.7 10h5.8M16.7 14h5.8" />
      <circle cx="12" cy="12" r="5" />
      <path d="M12 7v10" strokeWidth="2.6" />
    </>
  ),
  'heat-link': (
    <>
      <path d="M1.5 7h5v10h-5zM17.5 7h5v10h-5z" />
      <path d="M8.5 12h7M13 9.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  'wave-string': (
    <>
      <path d="M2.5 5v14M21.5 5v14" />
      <path d="M2.5 12c3.2-8 6.3-8 9.5 0s6.3 8 9.5 0" />
    </>
  ),
  'wave-pipe': <path d="M2.5 6h18.5v12H2.5M5.5 9v6M7.8 9v6M11 9v6M15.5 9v6M17.8 9v6" />,
  'wave-tank': (
    <path d="M3 4.5h18v15H3zM6 9.2c2-1.8 4-1.8 6 0s4 1.8 6 0M6 14.8c2-1.8 4-1.8 6 0s4 1.8 6 0" />
  ),
  'wave-source': (
    <>
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="9" />
      {dot(12, 12, 1.8)}
    </>
  ),
  'wave-region': (
    <path d="M3 13h18v7H3zM5.5 3v7M10 3v7M14.5 3v7M19 3v7M6 16.5h.1M12 16.5h.1M18 16.5h.1" />
  ),
  'wave-observer': (
    <>
      <path d="M8.5 3.5h7v7h-7z" />
      <path d="M2.5 17.5c1.6-4 3.2-4 4.8 0s3.1 4 4.7 0 3.1-4 4.7 0 3.2 4 4.8 0" />
    </>
  ),
  'gas-box': (
    <>
      <path d="M17 5H3v14h14M17 4v16M17 12h4.5" />
      {dot(6.5, 9, 1.4)}
      {dot(12.5, 8, 1.4)}
      {dot(9, 13, 1.4)}
      {dot(13.5, 15.5, 1.4)}
      {dot(6, 16, 1.4)}
    </>
  ),
};

const FRAME_ICONS: Record<FrameKind, ReactNode> = {
  inertial: <path d="M5 21V4M2.5 6.5 5 4l2.5 2.5M3 19h17m-2.5-2.5L20 19l-2.5 2.5" />,
  rotating: (
    <>
      <path d="M12 12 6 5.5M12 12l6.5-6" />
      <path d="M4.2 14.5a8.2 8.2 0 0 0 15.6 0M22 16.8l-2.2-2.6-3 1.6" />
      {dot(12, 12, 1.8)}
    </>
  ),
  accelerating: (
    <path d="M4 19V8M1.8 10 4 8l2.2 2M2.5 17.5H13m-2-2 2 2-2 2M11 6h10m-3-3 3 3-3 3M14 11.5h4" />
  ),
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

export const ToolIcon = ({ tool }: { tool: ToolType }) => <Icon>{TOOL_ICONS[tool]}</Icon>;
export const FrameIcon = ({ kind }: { kind: FrameKind }) => <Icon>{FRAME_ICONS[kind]}</Icon>;
