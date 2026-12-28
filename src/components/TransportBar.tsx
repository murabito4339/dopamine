import { getToolMeta, type ToolType } from './tools';
import { Segmented } from './ui';

const SPEEDS = [0.25, 0.5, 1, 2, 4].map((v) => ({ value: String(v), label: `${v}×` }));

interface TransportBarProps {
  isPlaying: boolean;
  /** 再生の速さ。1 が実際の時間どおり */
  speed: number;
  onChangeSpeed: (speed: number) => void;
  time: number;
  activeTool: ToolType;
  onTogglePlay: () => void;
  onStepFrame: () => void;
  onReset: () => void;
}

/** キャンバスの下: 再生の操作、時刻、いま選んでいるツールの使い方 */
export function TransportBar({
  isPlaying,
  speed,
  onChangeSpeed,
  time,
  activeTool,
  onTogglePlay,
  onStepFrame,
  onReset,
}: TransportBarProps) {
  const tool = getToolMeta(activeTool);
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-ink bg-panel px-3 py-2">
      <div className="flex">
        <button
          type="button"
          onClick={onTogglePlay}
          title="Space キーでも切り替えられます"
          className={`flex w-28 items-center justify-center gap-2 border px-3 py-1.5 text-[13px] font-bold ${
            isPlaying
              ? 'border-signal bg-signal text-paper'
              : 'border-ink bg-ink text-paper hover:bg-ink-soft'
          }`}
        >
          <svg aria-hidden viewBox="0 0 10 10" width="10" height="10" fill="currentColor">
            {isPlaying ? <path d="M1 0h3v10H1zM6 0h3v10H6z" /> : <path d="M1 0l9 5-9 5z" />}
          </svg>
          {isPlaying ? '一時停止' : '再生'}
        </button>
        <button
          type="button"
          onClick={onStepFrame}
          disabled={isPlaying}
          title="停止中に 1/60 秒だけ進める"
          className="btn -ml-px"
        >
          コマ送り
        </button>
        <button
          type="button"
          onClick={onReset}
          title="最初の状態に戻す"
          className="btn -ml-px"
        >
          最初に戻す
        </button>
      </div>

      <div role="group" aria-label="再生の速さ" title="再生の速さ">
        <Segmented
          options={SPEEDS}
          value={String(speed)}
          onChange={(v) => onChangeSpeed(Number(v))}
        />
      </div>

      <output className="text-[13px] whitespace-nowrap">
        t = {time.toFixed(2).padStart(5, '\u2007')} s
      </output>

      <p
        title="ホイールで拡大・縮小、何もない所をドラッグで視点を移動"
        className="w-full min-w-0 text-[11px] leading-snug text-ink-soft 2xl:w-auto 2xl:flex-1"
      >
        <b className="mr-1.5 text-ink">{tool.label}</b>
        {tool.hint}
      </p>
    </div>
  );
}
