import React from 'react';
import { Pause, Play, RotateCcw, Square } from 'lucide-react';
import type { LogoPlaybackState } from '../logos/types';
import { cn } from '../../utils/format';

interface LogoAnimationControlsProps {
  state: LogoPlaybackState;
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
  onStatic: () => void;
  compact?: boolean;
  className?: string;
}

export const LogoAnimationControls: React.FC<LogoAnimationControlsProps> = ({
  state,
  onPlay,
  onPause,
  onReplay,
  onStatic,
  compact = false,
  className,
}) => {
  const isPlaying = state === 'playing';
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#050B18]/80 p-1 backdrop-blur-md',
        className
      )}
      role="group"
      aria-label="Logo animation controls"
    >
      {isPlaying ? (
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-amber-300 transition hover:bg-white/10"
          title="Pause animation"
        >
          <Pause className="h-3.5 w-3.5" />
          {!compact && <span>Pause</span>}
        </button>
      ) : (
        <button
          type="button"
          onClick={onPlay}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#00D4FF] transition hover:bg-white/10"
          title="Play animation"
        >
          <Play className="h-3.5 w-3.5" />
          {!compact && <span>Play</span>}
        </button>
      )}
      <button
        type="button"
        onClick={onReplay}
        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        title="Replay animation"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        {!compact && <span>Replay</span>}
      </button>
      <button
        type="button"
        onClick={onStatic}
        className={cn(
          'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition hover:bg-white/10',
          state === 'static' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
        )}
        title="Show settled static logo"
      >
        <Square className="h-3 w-3" />
        {!compact && <span>Static</span>}
      </button>
    </div>
  );
};
