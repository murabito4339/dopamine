import { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasView, type Selection } from './components/CanvasView';
import { Inspector } from './components/Inspector';
import { MathPanel, type EnergyPoint } from './components/MathPanel';
import { ToolBar } from './components/ToolBar';
import { ToolPalette } from './components/ToolPalette';
import type { ToolType } from './components/tools';
import { analyzeWorld, type WorldAnalysis } from './engine/equations';
import { createFieldSettings } from './engine/fieldSettings';
import { removeEntity } from './engine/links';
import { createPresetWorld, PRESETS } from './engine/presets';
import { stepPhysics } from './engine/solver';
import type { FieldSettings, FrameKind, WorldState } from './engine/types';
import type { Camera } from './renderer/drawWorld';

const MAX_ENERGY_HISTORY = 100;
const INITIAL_PRESET_ID = 'moving-wedge';
const DEFAULT_CAMERA: Camera = { x: 0, y: 0.25, pixelsPerMeter: 130 };

/** 古い JSON には無い、場と座標系の設定を初期値で補う */
function importFieldSettings(saved: Partial<FieldSettings>): FieldSettings {
  const base = createFieldSettings();
  return {
    quadraticDrag: saved.quadraticDrag ?? base.quadraticDrag,
    electricFieldX: saved.electricFieldX ?? base.electricFieldX,
    electricFieldY: saved.electricFieldY ?? base.electricFieldY,
    magneticField: saved.magneticField ?? base.magneticField,
    coulombEnabled: saved.coulombEnabled ?? base.coulombEnabled,
    coulombK: saved.coulombK ?? base.coulombK,
    frame: { ...base.frame, ...saved.frame },
  };
}

export default function App() {
  const [currentPresetId, setCurrentPresetId] = useState(INITIAL_PRESET_ID);
  const worldRef = useRef<WorldState>(createPresetWorld(INITIAL_PRESET_ID));
  const cameraRef = useRef<Camera>({ x: 0, y: 0.3, pixelsPerMeter: 130 });

  const [isPlaying, setIsPlaying] = useState(true);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selection, setSelection] = useState<Selection>(null);
  const [rightTab, setRightTab] = useState<'math' | 'inspector'>('math');

  const [renderFlags, setRenderFlags] = useState({
    showGrid: true,
    showTrails: true,
    showVectors: false,
    showLabels: true,
    showFields: true,
  });

  const [analysis, setAnalysis] = useState<WorldAnalysis>(() => analyzeWorld(worldRef.current));
  const [simTime, setSimTime] = useState(0);
  const [energyHistory, setEnergyHistory] = useState<EnergyPoint[]>([]);
  const [, setInspectorTick] = useState(0);

  const syncAnalysis = useCallback((appendHistory: boolean) => {
    const world = worldRef.current;
    const result = analyzeWorld(world);
    setAnalysis(result);
    setSimTime(world.time);
    setInspectorTick((t) => t + 1);

    if (appendHistory) {
      setEnergyHistory((prev) => {
        const next = [
          ...prev,
          {
            t: world.time,
            T: result.kineticEnergy,
            V: result.potentialEnergy,
            E: result.totalEnergy,
          },
        ];
        return next.length > MAX_ENERGY_HISTORY
          ? next.slice(next.length - MAX_ENERGY_HISTORY)
          : next;
      });
    }
  }, []);

  const handleWorldMutated = useCallback(() => {
    syncAnalysis(false);
  }, [syncAnalysis]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      syncAnalysis(true);
    }, 150);
    return () => window.clearInterval(timer);
  }, [isPlaying, syncAnalysis]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectPreset = (id: string) => {
    setCurrentPresetId(id);
    worldRef.current = createPresetWorld(id);
    cameraRef.current = { ...(PRESETS.find((p) => p.id === id)?.camera ?? DEFAULT_CAMERA) };
    setSelection(null);
    setEnergyHistory([]);
    syncAnalysis(false);
  };

  const handleReset = () => {
    worldRef.current = createPresetWorld(currentPresetId);
    setEnergyHistory([]);
    syncAnalysis(false);
  };

  const handleClearTrails = () => {
    for (const p of worldRef.current.particles) {
      p.trail = [];
    }
    for (const b of worldRef.current.bodies) {
      b.trail = [];
    }
  };

  const handleStepFrame = () => {
    stepPhysics(worldRef.current, 1 / 60);
    syncAnalysis(true);
  };

  const handleToggleOption = (key: keyof typeof renderFlags) => {
    setRenderFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDeleteSelection = (sel: NonNullable<Selection>) => {
    const world = worldRef.current;
    if (sel.kind === 'particle' || sel.kind === 'body') {
      removeEntity(world, sel.kind, sel.id);
    } else if (sel.kind === 'wall') {
      world.walls = world.walls.filter((w) => w.id !== sel.id);
    } else if (sel.kind === 'curve') {
      world.curves = world.curves.filter((c) => c.id !== sel.id);
    } else if (sel.kind === 'pulley') {
      world.pulleys = world.pulleys.filter((pl) => pl.id !== sel.id);
    } else if (sel.kind === 'torsion') {
      world.torsionSprings = world.torsionSprings.filter((ts) => ts.id !== sel.id);
    } else if (sel.kind === 'hinge') {
      world.hinges = world.hinges.filter((h) => h.id !== sel.id);
    } else if (sel.kind === 'thruster') {
      world.thrusters = world.thrusters.filter((th) => th.id !== sel.id);
    }
    setSelection(null);
    syncAnalysis(false);
  };

  const handleChangeFrame = (kind: FrameKind) => {
    worldRef.current.settings.frame.kind = kind;
    worldRef.current.frameAngle = 0;
    handleClearTrails();
    setSelection(null);
    setRightTab('inspector');
    syncAnalysis(false);
  };

  const handleExportJson = () => {
    const json = JSON.stringify(worldRef.current, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dopa-${currentPresetId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<WorldState>;
        if (Array.isArray(parsed.particles) && parsed.settings) {
          const s = parsed.settings;
          worldRef.current = {
            time: parsed.time ?? 0,
            frameAngle: parsed.frameAngle,
            particles: parsed.particles,
            bodies: parsed.bodies ?? [],
            springs: parsed.springs ?? [],
            rods: parsed.rods ?? [],
            ropes: parsed.ropes ?? [],
            pulleys: parsed.pulleys ?? [],
            torsionSprings: parsed.torsionSprings ?? [],
            hinges: parsed.hinges ?? [],
            thrusters: parsed.thrusters ?? [],
            walls: parsed.walls ?? [],
            curves: (parsed.curves ?? []).map((c) => ({
              ...c,
              mode: c.mode ?? 'ramp',
            })),
            settings: {
              gravityY: s.gravityY ?? 9.8,
              gravityEnabled: s.gravityEnabled ?? true,
              universalGravitationEnabled: s.universalGravitationEnabled ?? false,
              G: s.G ?? 1.0,
              airDrag: s.airDrag ?? 0,
              substeps: s.substeps ?? 20,
              maxTrailLength: s.maxTrailLength ?? 180,
              particleCollisionsEnabled: s.particleCollisionsEnabled ?? true,
              particleRestitution: s.particleRestitution ?? 0.8,
              particleFriction: s.particleFriction ?? 0.05,
              ...importFieldSettings(s),
            },
          };
          setSelection(null);
          setEnergyHistory([]);
          syncAnalysis(false);
        }
      } catch {
        alert('JSONファイルの形式が正しくありません。');
      }
    };
    reader.readAsText(file);
  };

  const currentPreset = PRESETS.find((p) => p.id === currentPresetId);

  const selectedEntryKind =
    selection?.kind === 'particle' || selection?.kind === 'body' ? selection.kind : null;
  const selectedEntryId =
    selection?.kind === 'particle' || selection?.kind === 'body' ? selection.id : null;

  return (
    <div className="flex h-screen w-screen flex-col bg-[#08090d] text-slate-200">
      <ToolBar
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStepFrame={handleStepFrame}
        onReset={handleReset}
        onClearTrails={handleClearTrails}
        presets={PRESETS}
        currentPresetId={currentPresetId}
        onSelectPreset={handleSelectPreset}
        renderFlags={renderFlags}
        onToggleOption={handleToggleOption}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <main className="flex min-h-0 flex-1 flex-col md:flex-row">
        <ToolPalette
          activeTool={activeTool}
          onChangeTool={setActiveTool}
          frameKind={worldRef.current.settings.frame.kind}
          onChangeFrame={handleChangeFrame}
        />

        <div className="min-h-0 min-w-0 flex-1">
          <CanvasView
            worldRef={worldRef}
            cameraRef={cameraRef}
            isPlaying={isPlaying}
            activeTool={activeTool}
            selection={selection}
            onSelect={(sel) => {
              setSelection(sel);
              if (sel && activeTool === 'select') {
                setRightTab('inspector');
              }
            }}
            renderFlags={renderFlags}
            onWorldMutated={handleWorldMutated}
          />
        </div>

        <aside className="flex h-72 w-full flex-col border-t border-white/10 bg-[#0c0f16] md:h-auto md:w-88 md:border-t-0 md:border-l">
          {currentPreset && (
            <div className="hidden shrink-0 border-b border-white/10 px-4 py-3 md:block">
              <h2 className="text-xs font-semibold text-slate-100">{currentPreset.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{currentPreset.description}</p>
            </div>
          )}

          <div className="grid grid-cols-2 border-b border-white/10 text-xs font-medium">
            <button
              type="button"
              onClick={() => setRightTab('math')}
              className={`py-2.5 transition ${
                rightTab === 'math'
                  ? 'border-b-2 border-sky-400 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              運動方程式・解析
            </button>
            <button
              type="button"
              onClick={() => setRightTab('inspector')}
              className={`py-2.5 transition ${
                rightTab === 'inspector'
                  ? 'border-b-2 border-sky-400 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              詳細設定・環境
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {rightTab === 'math' ? (
              <MathPanel
                analysis={analysis}
                time={simTime}
                energyHistory={energyHistory}
                selectedKind={selectedEntryKind}
                selectedId={selectedEntryId}
                onSelectEntry={(kind, id) => setSelection({ kind, id })}
              />
            ) : (
              <Inspector
                worldRef={worldRef}
                selection={selection}
                onMutateWorld={handleWorldMutated}
                onDeleteSelection={handleDeleteSelection}
              />
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}