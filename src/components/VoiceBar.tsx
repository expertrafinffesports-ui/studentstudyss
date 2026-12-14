import { Pause, Play, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { GEMINI_VOICES, type VoicePlayerState } from '../hooks/useVoicePlayer';
import { THEME } from '../styles/theme';

interface VoiceBarProps {
  player: VoicePlayerState;
}

const SPEED_OPTIONS = [0.85, 1, 1.25, 1.5];
const WAVE_BARS = [
  { delay: '0s', height: 'h-3' },
  { delay: '0.15s', height: 'h-5' },
  { delay: '0.3s', height: 'h-6' },
  { delay: '0.1s', height: 'h-4' },
  { delay: '0.25s', height: 'h-6' },
  { delay: '0.4s', height: 'h-5' },
  { delay: '0.2s', height: 'h-3' },
];

export function VoiceBar({ player }: VoiceBarProps) {
  if (player.status === 'idle' && !player.errorMessage) {
    return null;
  }

  const isPlaying = player.status === 'playing';
  const isLoading = player.status === 'loading';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={THEME.motion.springSnappy}
      className="border-t border-slate-200/80 bg-white/85 px-3 py-2.5 backdrop-blur-xl sm:px-6 dark:border-white/10 dark:bg-slate-900/85"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Animated Audio Waveform */}
          <div
            aria-hidden="true"
            className="flex h-9 w-11 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-indigo-50 px-2 dark:bg-indigo-500/15"
          >
            {WAVE_BARS.map((bar, idx) => (
              <span
                key={idx}
                style={{
                  animationDelay: bar.delay,
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
                className={`w-1 rounded-full ${bar.height} ${
                  isLoading
                    ? 'bg-cyan-500/70 animate-pulse'
                    : isPlaying
                      ? 'voice-wave-bar bg-gradient-to-t from-indigo-600 to-cyan-500'
                      : 'bg-indigo-400/50 scale-y-50'
                }`}
              />
            ))}
          </div>

          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
              {isLoading
                ? 'Preparing natural voice...'
                : player.status === 'paused'
                  ? 'Paused'
                  : 'Speaking aloud'}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {player.detectedLangLabel} ·{' '}
              {player.engine === 'gemini' ? 'Natural Voice' : 'Browser Voice'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPlaying ? (
            <button
              type="button"
              onClick={player.pause}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-all hover:bg-slate-100 active:scale-95 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : player.status === 'paused' ? (
            <button
              type="button"
              onClick={player.resume}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-all hover:bg-slate-100 active:scale-95 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={player.stop}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-all hover:bg-slate-100 active:scale-95 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Stop</span>
          </button>

          <label className="inline-flex items-center text-xs text-slate-500 dark:text-slate-400">
            <span className="sr-only">Playback speed</span>
            <select
              value={player.speed}
              onChange={(e) => player.setSpeed(Number(e.target.value))}
              className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
            >
              {SPEED_OPTIONS.map((spd) => (
                <option key={spd} value={spd}>
                  {spd}x
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center text-xs text-slate-500 dark:text-slate-400">
            <span className="sr-only">Voice selection</span>
            <select
              value={player.selectedVoice}
              onChange={(e) => player.setSelectedVoice(e.target.value)}
              className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
            >
              {GEMINI_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </motion.div>
  );
}
