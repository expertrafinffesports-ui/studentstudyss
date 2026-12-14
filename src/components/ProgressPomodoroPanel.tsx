import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ExamResult, StudyStats } from '../types/chat';
import { THEME } from '../styles/theme';

interface ProgressPomodoroPanelProps {
  stats: StudyStats;
  examResults: ExamResult[];
  onPomodoroComplete: (minutesFocused: number) => void;
}

type TimerMode = 'focus' | 'short' | 'long';

const MODE_CONFIG: Record<TimerMode, { label: string; minutes: number }> = {
  focus: { label: 'Focus (25m)', minutes: 25 },
  short: { label: 'Short Break (5m)', minutes: 5 },
  long: { label: 'Long Break (15m)', minutes: 15 },
};

function playSoftChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function ProgressPomodoroPanel({
  stats,
  examResults,
  onPomodoroComplete,
}: ProgressPomodoroPanelProps) {
  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(MODE_CONFIG.focus.minutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sessionDoneBanner, setSessionDoneBanner] = useState<string | null>(null);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  const totalSeconds = MODE_CONFIG[mode].minutes * 60;
  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / totalSeconds));
  const ringRadius = 74;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progress);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setIsRunning(false);
          if (soundEnabled) {
            playSoftChime();
          }
          if (modeRef.current === 'focus') {
            onPomodoroComplete(MODE_CONFIG.focus.minutes);
            setSessionDoneBanner('Focus session complete! 25 minutes added to your streak.');
          } else {
            setSessionDoneBanner('Break finished! Ready for another focus session.');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, onPomodoroComplete, soundEnabled]);

  const switchMode = (next: TimerMode) => {
    setIsRunning(false);
    setMode(next);
    setSecondsLeft(MODE_CONFIG[next].minutes * 60);
    setSessionDoneBanner(null);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setSecondsLeft(MODE_CONFIG[mode].minutes * 60);
    setSessionDoneBanner(null);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const avgExamScore = useMemo(() => {
    if (examResults.length === 0) return null;
    const sum = examResults.reduce(
      (acc, r) => acc + (r.total > 0 ? (r.score / r.total) * 100 : 0),
      0
    );
    return Math.round(sum / examResults.length);
  }, [examResults]);

  const last7Days = useMemo(() => {
    const days: Array<{ key: string; label: string; value: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });
      days.push({
        key,
        label,
        value: stats.dailyActivity[key] ?? 0,
      });
    }
    return days;
  }, [stats.dailyActivity]);

  const maxActivity = Math.max(5, ...last7Days.map((d) => d.value));

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 custom-scrollbar">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Progress & Focus Timer
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track your daily study streak, activity, and focused Pomodoro sessions.
          </p>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={THEME.motion.springSnappy}
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/80"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Flame className="h-4 w-4" />
              <span>Daily Streak</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...THEME.motion.springSnappy, delay: 0.04 }}
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/80"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Clock className="h-4 w-4" />
              <span>Focus Time</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {stats.totalMinutesFocused}m
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...THEME.motion.springSnappy, delay: 0.08 }}
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/80"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
              <Layers className="h-4 w-4" />
              <span>Cards Reviewed</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {stats.flashcardsReviewed}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...THEME.motion.springSnappy, delay: 0.12 }}
            className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs dark:border-white/10 dark:bg-slate-900/80"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Award className="h-4 w-4" />
              <span>Exam Average</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {avgExamScore !== null ? `${avgExamScore}%` : '—'}
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Pomodoro Focus Timer */}
          <div className="flex flex-col items-center justify-between rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
            <div className="flex w-full items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Pomodoro Focus Timer
              </h2>
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                aria-label={soundEnabled ? 'Mute chime sound' : 'Enable chime sound'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
                title={soundEnabled ? 'Chime enabled' : 'Chime muted'}
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {(Object.keys(MODE_CONFIG) as TimerMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    mode === m
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-white/5 dark:text-slate-300'
                  }`}
                >
                  {MODE_CONFIG[m].label}
                </button>
              ))}
            </div>

            {/* Circular Timer Ring */}
            <div className="relative my-6 flex h-44 w-44 items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 180 180">
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-100 dark:text-white/10"
                />
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#pomodoroGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
                <defs>
                  <linearGradient id="pomodoroGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <div className="font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                  {mins}:{secs}
                </div>
                <div className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {mode === 'focus' ? 'Stay focused' : 'Take a breather'}
                </div>
              </div>
            </div>

            {sessionDoneBanner && (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{sessionDoneBanner}</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSessionDoneBanner(null);
                  setIsRunning((r) => !r);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 active:scale-[0.97]"
              >
                {isRunning ? (
                  <>
                    <Pause className="h-4 w-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>Start</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetTimer}
                aria-label="Reset timer"
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 7-Day Activity & Study Breakdown */}
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Last 7 Days Study Activity
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Points earned from questions asked, flashcards reviewed, and completed focus sessions.
              </p>

              <div className="mt-6 flex h-44 items-end justify-between gap-2.5 border-b border-slate-200/70 pb-3 dark:border-white/10">
                {last7Days.map((day) => {
                  const pct = Math.max(8, Math.round((day.value / maxActivity) * 100));
                  return (
                    <div
                      key={day.key}
                      className="flex flex-1 flex-col items-center gap-2"
                    >
                      <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                        {day.value > 0 ? day.value : ''}
                      </span>
                      <div className="flex h-28 w-full items-end justify-center">
                        <div
                          style={{ height: `${day.value === 0 ? 6 : pct}%` }}
                          className={`w-full max-w-[34px] rounded-t-xl transition-all duration-500 ${
                            day.value > 0
                              ? 'bg-gradient-to-t from-indigo-600 to-cyan-400'
                              : 'bg-slate-100 dark:bg-white/5'
                          }`}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/5">
                <div className="text-slate-500 dark:text-slate-400">Questions Asked</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {stats.questionsAsked}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-white/5">
                <div className="text-slate-500 dark:text-slate-400">Pomodoros Done</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {stats.pomodorosCompleted}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
