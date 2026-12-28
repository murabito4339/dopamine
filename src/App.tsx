import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalysisPanel } from './components/AnalysisPanel';
import { CanvasView, type Selection } from './components/CanvasView';
import { Inspector } from './components/Inspector';
import { MathPanel, type EnergyPoint } from './components/MathPanel';
import { ToolBar } from './components/ToolBar';
import { ToolPalette } from './components/ToolPalette';
import { TransportBar } from './components/TransportBar';
import type { ToolType } from './components/tools';
import { removeGasBox } from './engine/gas';
import { analyzeWorld, type WorldAnalysis } from './engine/equations';
import { createFieldSettings } from './engine/fieldSettings';
import { removeEntity } from './engine/links';
import { convertLegacyColors } from './engine/palette';
import { createPresetWorld, PRESETS } from './engine/presets';
import { RunRecorder } from './engine/recorder';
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
  /** 読み込んだファイル。プリセットを表示しているときは null */
  const [importedFile, setImportedFile] = useState<{ name: string; json: string } | null>(null);
  const worldRef = useRef<WorldState>(createPresetWorld(INITIAL_PRESET_ID));
  const [recorder] = useState(() => new RunRecorder(worldRef.current));
  const cameraRef = useRef<Camera>({ x: 0, y: 0.3, pixelsPerMeter: 130 });

  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selection, setSelection] = useState<Selection>(null);
  const [rightTab, setRightTab] = useState<'math' | 'analysis' | 'inspector'>('math');

  const [renderFlags, setRenderFlags] = useState({
    showGrid: true,
    showTrails: true,
    showVectors: false,
    showForces: false,
    showLabels: true,
    showFields: true,
    showCurrent: true,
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

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const handleWorldMutated = useCallback(() => {
    // 再生中の変更は、次のフレームで記録係が見つける
    if (!isPlayingRef.current) recorder.noteEdit(worldRef.current);
    syncAnalysis(false);
  }, [recorder, syncAnalysis]);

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
    setImportedFile(null);
    worldRef.current = createPresetWorld(id);
    cameraRef.current = { ...(PRESETS.find((p) => p.id === id)?.camera ?? DEFAULT_CAMERA) };
    recorder.reset(worldRef.current);
    setSelection(null);
    // 気体は、分布と温度を見るためのもの
    if (worldRef.current.gasBoxes.length > 0) setRightTab('analysis');
    setEnergyHistory([]);
    syncAnalysis(false);
  };

  const handleReset = () => {
    worldRef.current = importedFile
      ? (JSON.parse(importedFile.json) as WorldState)
      : createPresetWorld(currentPresetId);
    recorder.reset(worldRef.current);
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
    recorder.step(worldRef.current, 1 / 60);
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
    } else if (sel.kind === 'slider') {
      world.sliders = world.sliders.filter((sl) => sl.id !== sel.id);
    } else if (sel.kind === 'gear') {
      world.gears = world.gears.filter((g) => g.id !== sel.id);
    } else if (sel.kind === 'circuit') {
      world.circuits = world.circuits.filter((c) => c.id !== sel.id);
    } else if (sel.kind === 'gas-box') {
      removeGasBox(world, sel.id);
    } else if (sel.kind === 'thruster') {
      world.thrusters = world.thrusters.filter((th) => th.id !== sel.id);
    }
    setSelection(null);
    handleWorldMutated();
  };

  const handleChangeFrame = (kind: FrameKind) => {
    worldRef.current.settings.frame.kind = kind;
    worldRef.current.frameAngle = 0;
    handleClearTrails();
    setSelection(null);
    setRightTab('inspector');
    handleWorldMutated();
  };

  const handleExportJson = () => {
    const json = JSON.stringify(worldRef.current, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = importedFile ? `${importedFile.name}.json` : `dopa-${currentPresetId}.json`;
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
          const world: WorldState = {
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
            sliders: parsed.sliders ?? [],
            gears: parsed.gears ?? [],
            thrusters: parsed.thrusters ?? [],
            walls: parsed.walls ?? [],
            gasBoxes: parsed.gasBoxes ?? [],
            circuits: parsed.circuits ?? [],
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
          // sliders が無いのは、暗い背景の配色だったころのファイル
          if (!parsed.sliders) convertLegacyColors(world);
          worldRef.current = world;
          recorder.reset(world);
          setImportedFile({
            name: file.name.replace(/\.json$/i, ''),
            json: JSON.stringify(world),
          });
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

  const currentPreset = importedFile
    ? undefined
    : PRESETS.find((p) => p.id === currentPresetId);
  const title = currentPreset?.name ?? importedFile?.name ?? '';

  const selectedEntryKind =
    selection?.kind === 'particle' || selection?.kind === 'body' ? selection.kind : null;
  const selectedEntryId =
    selection?.kind === 'particle' || selection?.kind === 'body' ? selection.id : null;

  return (
    <div className="flex h-dvh w-screen flex-col">
      <ToolBar
        onClearTrails={handleClearTrails}
        presets={PRESETS}
        currentPresetId={currentPreset?.id ?? null}
        title={title}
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

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <CanvasView
              worldRef={worldRef}
              recorder={recorder}
              cameraRef={cameraRef}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              activeTool={activeTool}
              selection={selection}
              onSelect={(sel) => {
                setSelection(sel);
                // 置いた直後に、範囲や種類を決められるようにする
                const wasJustMade =
                  sel?.kind === 'slider' ||
                  sel?.kind === 'gear' ||
                  sel?.kind === 'gas-box' ||
                  sel?.kind === 'circuit';
                // 解析を見ているあいだは、選んだ物体の解析に切り替わるだけにする
                const staysInAnalysis =
                  rightTab === 'analysis' &&
                  (sel?.kind === 'particle' || sel?.kind === 'body' || sel?.kind === 'gas-box');
                if (sel && !staysInAnalysis && (activeTool === 'select' || wasJustMade)) {
                  setRightTab('inspector');
                }
              }}
              renderFlags={renderFlags}
              onWorldMutated={handleWorldMutated}
            />
          </div>
          <TransportBar
            isPlaying={isPlaying}
            speed={playbackSpeed}
            onChangeSpeed={setPlaybackSpeed}
            time={simTime}
            activeTool={activeTool}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onStepFrame={handleStepFrame}
            onReset={handleReset}
          />
        </div>

        <aside className="flex h-64 w-full shrink-0 flex-col border-t border-ink bg-panel md:h-auto md:w-[340px] md:border-t-0 md:border-l">
          <div className="hidden shrink-0 px-4 pt-3 pb-3 md:block">
            <h2 className="text-[15px] leading-snug font-bold">{title}</h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
              {currentPreset?.description ?? '読み込んだファイルです。'}
            </p>
          </div>

          <div role="tablist" className="flex shrink-0 gap-5 px-4 md:pt-1">
            {(
              [
                ['math', '式とエネルギー'],
                ['analysis', '解析'],
                ['inspector', '設定'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={rightTab === tab}
                onClick={() => setRightTab(tab)}
                className={`border-b-3 py-1.5 text-[13px] ${
                  rightTab === tab
                    ? 'border-ink font-bold'
                    : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 選択が変わったら作り直して、設定の先頭から見せる */}
          <div
            key={rightTab === 'inspector' ? (selection?.id ?? 'none') : rightTab}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {rightTab === 'analysis' ? (
              <AnalysisPanel
                world={worldRef.current}
                recorder={recorder}
                selectedId={selectedEntryId}
                selectedBoxId={selection?.kind === 'gas-box' ? selection.id : null}
                onSelectBox={(id) => setSelection({ kind: 'gas-box', id })}
                onSelect={(kind, id) => setSelection({ kind, id })}
                showForces={renderFlags.showForces}
                onToggleForces={() => handleToggleOption('showForces')}
                onRebase={() => {
                  recorder.rebase(worldRef.current);
                  syncAnalysis(false);
                }}
              />
            ) : rightTab === 'math' ? (
              <MathPanel
                analysis={analysis}
                energyHistory={energyHistory}
                selectedKind={selection?.kind === 'circuit' ? 'circuit' : selectedEntryKind}
                selectedId={selection?.kind === 'circuit' ? selection.id : selectedEntryId}
                onSelectEntry={(kind, id) => setSelection({ kind, id })}
              />
            ) : (
              <Inspector
                worldRef={worldRef}
                selection={selection}
                circuitMonitor={recorder.circuits}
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