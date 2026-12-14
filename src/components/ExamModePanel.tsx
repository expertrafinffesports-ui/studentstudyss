import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  History,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ExamQuestion,
  ExamResult,
  GradedQuestionResult,
} from '../types/chat';
import { THEME } from '../styles/theme';
import { createId } from '../utils/storage';

interface ExamModePanelProps {
  initialTopic?: string;
  recentChatContext?: string;
  pastResults: ExamResult[];
  onSaveResult: (result: ExamResult) => void;
  onDeleteResult: (id: string) => void;
  onReviseWeakTopics: (topic: string, weakTopics: string[]) => void;
}

type ExamScreen = 'setup' | 'taking' | 'results';

const QUESTION_COUNTS = [5, 10, 15, 20];
const DURATION_OPTIONS = [5, 10, 15, 20, 30];
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function useCountUp(target: number, durationMs = 750): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}

function CircularTimer({
  secondsLeft,
  totalSeconds,
}: {
  secondsLeft: number;
  totalSeconds: number;
}) {
  const ratio = totalSeconds > 0 ? Math.max(0, secondsLeft / totalSeconds) : 0;
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const isLow = secondsLeft <= 60 || ratio <= 0.2;
  const isMid = !isLow && ratio <= 0.5;

  const strokeColor = isLow
    ? 'stroke-red-500'
    : isMid
      ? 'stroke-amber-500'
      : 'stroke-emerald-500';

  const textColor = isLow
    ? 'text-red-600 dark:text-red-400'
    : isMid
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-emerald-700 dark:text-emerald-400';

  return (
    <motion.div
      animate={isLow ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={isLow ? { repeat: Infinity, duration: 1.4 } : undefined}
      className="flex items-center gap-3"
      aria-label={`Time remaining ${formatSeconds(secondsLeft)}`}
    >
      <div className="relative h-14 w-14 shrink-0">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 52 52">
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="none"
            strokeWidth="4"
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <circle
            cx="26"
            cy="26"
            r={radius}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className={`${strokeColor} transition-all duration-700 ease-out`}
          />
        </svg>
        <div
          className={`absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums ${textColor}`}
        >
          {formatSeconds(secondsLeft)}
        </div>
      </div>
      {isLow && (
        <span className="text-xs font-semibold text-red-600 dark:text-red-400">
          Time low
        </span>
      )}
    </motion.div>
  );
}

function ScoreRing({
  score,
  total,
}: {
  score: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const animatedPct = useCountUp(pct, 800);
  const animatedScore = useCountUp(score, 700);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - pct / 100);

  const ringColor =
    pct >= 75
      ? 'stroke-emerald-500'
      : pct >= 50
        ? 'stroke-indigo-500'
        : 'stroke-amber-500';

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-28 w-28 shrink-0">
        <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104">
          <circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            strokeWidth="8"
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <motion.circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.85, ease: THEME.motion.easeOutExpo }}
            className={ringColor}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
            {animatedPct}%
          </span>
          <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {animatedScore}/{total}
          </span>
        </div>
      </div>
    </div>
  );
}

function ConfettiBurst() {
  const particles = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        const distance = 75 + (i % 4) * 28;
        const colors = ['#4F46E5', '#06B6D4', '#10B981', '#8B5CF6', '#F59E0B'];
        return {
          id: i,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 20,
          rotate: (i % 2 === 0 ? 1 : -1) * (90 + i * 15),
          color: colors[i % colors.length],
        };
      }),
    []
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-12 flex justify-center overflow-visible"
    >
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
          animate={{
            opacity: [1, 1, 0],
            x: p.x,
            y: p.y + 40,
            scale: [0.6, 1, 0.8],
            rotate: p.rotate,
          }}
          transition={{ duration: 1.25, ease: THEME.motion.easeOutExpo }}
          style={{ backgroundColor: p.color }}
          className="absolute h-2 w-2 rounded-xs"
        />
      ))}
    </div>
  );
}

function ExamSkeleton() {
  return (
    <div className="mt-5 space-y-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 dark:border-white/10 dark:bg-slate-900/80">
        <div className="skeleton-shimmer h-4 w-40 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="skeleton-shimmer mt-3 h-6 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="mt-5 space-y-2.5">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="skeleton-shimmer h-12 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExamModePanel({
  initialTopic = '',
  recentChatContext = '',
  pastResults,
  onSaveResult,
  onDeleteResult,
  onReviseWeakTopics,
}: ExamModePanelProps) {
  const [screen, setScreen] = useState<ExamScreen>('setup');
  const [topic, setTopic] = useState(initialTopic);
  const [questionCount, setQuestionCount] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [instantFeedback, setInstantFeedback] = useState(false);

  const [loading, setLoading] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [examTitle, setExamTitle] = useState('');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedMcqs, setCheckedMcqs] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [activeResult, setActiveResult] = useState<ExamResult | null>(null);

  const hasSubmittedRef = useRef(false);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  const handleSubmitExam = useCallback(async () => {
    if (hasSubmittedRef.current || questions.length === 0) return;
    hasSubmittedRef.current = true;
    setGrading(true);
    setError(null);

    const elapsedSeconds = Math.max(
      1,
      Math.min(
        durationMinutes * 60,
        Math.round((Date.now() - startTimeRef.current) / 1000)
      )
    );

    try {
      const payloadItems = questions.map((q) => ({
        ...q,
        userAnswer: answers[q.id] ?? '',
      }));

      const res = await fetch('/api/exam/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          items: payloadItems,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not grade the exam.');
      }

      const data = (await res.json()) as {
        score: number;
        total: number;
        weakTopics: string[];
        gradedItems: GradedQuestionResult[];
      };

      const gradedMap = new Map(data.gradedItems.map((g) => [g.id, g]));
      const result: ExamResult = {
        id: createId(),
        examTitle: examTitle || `${topic} Practice Exam`,
        topic,
        score: data.score,
        total: data.total,
        timeTakenSeconds: elapsedSeconds,
        durationMinutes,
        weakTopics: data.weakTopics ?? [],
        completedAt: Date.now(),
        details: questions.map((q) => ({
          question: q,
          userAnswer: answers[q.id] ?? '',
          graded: gradedMap.get(q.id) ?? {
            id: q.id,
            isCorrect: false,
            correctAnswerText: q.modelAnswer || '',
            explanation: q.explanation,
          },
        })),
      };

      onSaveResult(result);
      setActiveResult(result);
      setScreen('results');
    } catch (err) {
      hasSubmittedRef.current = false;
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit exam. Please try again.'
      );
    } finally {
      setGrading(false);
    }
  }, [answers, durationMinutes, examTitle, onSaveResult, questions, topic]);

  useEffect(() => {
    if (screen !== 'taking' || grading) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [grading, handleSubmitExam, screen]);

  const handleStartExam = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setLoading(true);
    setError(null);
    hasSubmittedRef.current = false;

    try {
      const res = await fetch('/api/exam/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          questionCount,
          contextSummary: recentChatContext,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not generate practice exam.');
      }

      const data = (await res.json()) as {
        examTitle?: string;
        questions?: ExamQuestion[];
      };

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('No questions were generated. Please try again.');
      }

      setExamTitle(data.examTitle || `${topic.trim()} Practice Exam`);
      setQuestions(data.questions);
      setAnswers({});
      setCheckedMcqs({});
      setCurrentIndex(0);
      setSlideDir(1);
      setSecondsLeft(durationMinutes * 60);
      startTimeRef.current = Date.now();
      setScreen('taking');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create practice exam.'
      );
    } finally {
      setLoading(false);
    }
  };

  const goToQuestion = (nextIdx: number) => {
    setSlideDir(nextIdx >= currentIndex ? 1 : -1);
    setCurrentIndex(nextIdx);
  };

  if (screen === 'taking' && questions.length > 0) {
    const currentQ = questions[currentIndex];
    const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);
    const answeredCount = questions.filter(
      (q) => (answers[q.id] ?? '').trim() !== ''
    ).length;
    const isMcqChecked = Boolean(checkedMcqs[currentQ.id]);

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: THEME.motion.easeOutExpo }}
        className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-y-auto px-4 py-6 sm:px-6 custom-scrollbar"
      >
        {/* Top Timer & Progress */}
        <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/85">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                {examTitle}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Question {currentIndex + 1} of {questions.length} · {answeredCount} answered
              </p>
            </div>

            <CircularTimer
              secondsLeft={secondsLeft}
              totalSeconds={durationMinutes * 60}
            />
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <motion.div
              className="h-full origin-left rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500"
              initial={false}
              animate={{ scaleX: progressPct / 100 }}
              transition={THEME.motion.springGentle}
            />
          </div>

          {/* Question Navigator */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {questions.map((q, idx) => {
              const isAnswered = (answers[q.id] ?? '').trim() !== '';
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-8 w-8 rounded-xl text-xs font-semibold tabular-nums transition-all active:scale-95 ${
                    isCurrent
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
                      : isAnswered
                        ? 'border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Card with Left/Right Slide Transition */}
        <div className="mt-5 flex-1 overflow-hidden">
          <AnimatePresence mode="wait" custom={slideDir}>
            <motion.div
              key={currentQ.id}
              custom={slideDir}
              initial={{ opacity: 0, x: slideDir * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slideDir * 28 }}
              transition={{ duration: 0.2, ease: THEME.motion.easeOutExpo }}
              className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-slate-900/90"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{currentQ.subtopic || topic}</span>
                <span>
                  {currentQ.type === 'mcq' ? 'Multiple Choice' : 'Short Answer'}
                </span>
              </div>

              <h2 className="mt-3 text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
                {currentIndex + 1}. {currentQ.prompt}
              </h2>

              {currentQ.type === 'mcq' ? (
                <div className="mt-5 space-y-2.5">
                  {currentQ.options.slice(0, 4).map((opt, idx) => {
                    const selected = answers[currentQ.id] === String(idx);
                    const isCorrectOption = idx === currentQ.correctOptionIndex;
                    const showWrongShake =
                      instantFeedback && isMcqChecked && selected && !isCorrectOption;
                    const showCorrectState =
                      instantFeedback && isMcqChecked && isCorrectOption;

                    return (
                      <motion.button
                        key={idx}
                        type="button"
                        disabled={instantFeedback && isMcqChecked}
                        animate={
                          showWrongShake
                            ? { x: [0, -6, 6, -4, 4, 0] }
                            : selected
                              ? { scale: [1, 1.01, 1] }
                              : { x: 0 }
                        }
                        transition={{ duration: 0.28 }}
                        onClick={() => {
                          setAnswers((prev) => ({
                            ...prev,
                            [currentQ.id]: String(idx),
                          }));
                          if (instantFeedback) {
                            setCheckedMcqs((prev) => ({
                              ...prev,
                              [currentQ.id]: true,
                            }));
                          }
                        }}
                        className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left text-sm transition-all duration-150 active:scale-[0.99] ${
                          showCorrectState
                            ? 'border-emerald-500 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/70 dark:bg-emerald-950/40 dark:text-emerald-100'
                            : showWrongShake
                              ? 'border-red-500 bg-red-50/80 text-red-950 dark:border-red-500/70 dark:bg-red-950/40 dark:text-red-100'
                              : selected
                                ? 'border-indigo-600 bg-indigo-50/70 text-slate-900 shadow-xs shadow-indigo-500/10 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-slate-100'
                                : 'border-slate-200/90 bg-white text-slate-700 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-xs dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-400/50'
                        }`}
                      >
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            showCorrectState
                              ? 'bg-emerald-600 text-white'
                              : showWrongShake
                                ? 'bg-red-600 text-white'
                                : selected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                          }`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="flex-1 pt-0.5 leading-relaxed">{opt}</span>
                      </motion.button>
                    );
                  })}

                  {instantFeedback && isMcqChecked && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-300"
                    >
                      {currentQ.explanation}
                    </motion.div>
                  )}
                </div>
              ) : (
                <div className="mt-5">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Your Answer
                  </label>
                  <textarea
                    rows={5}
                    value={answers[currentQ.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQ.id]: e.target.value,
                      }))
                    }
                    placeholder="Write a clear, concise answer..."
                    className="mt-1.5 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}

              {error && (
                <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">
                  {error}
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation & Submit */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => goToQuestion(Math.max(0, currentIndex - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:bg-slate-100 active:scale-[0.97] disabled:opacity-40 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-2.5">
            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  goToQuestion(Math.min(questions.length - 1, currentIndex + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-slate-800 active:scale-[0.97] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}

            <button
              type="button"
              disabled={grading}
              onClick={() => void handleSubmitExam()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] disabled:opacity-60"
            >
              {grading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{grading ? 'Grading...' : 'Submit Exam'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (screen === 'results' && activeResult) {
    const pct = Math.round((activeResult.score / activeResult.total) * 100);
    const subtopicStats = (() => {
      const map = new Map<string, { correct: number; total: number }>();
      for (const d of activeResult.details) {
        const key = d.question.subtopic || 'Core Concepts';
        const cur = map.get(key) ?? { correct: 0, total: 0 };
        cur.total += 1;
        if (d.graded.isCorrect) cur.correct += 1;
        map.set(key, cur);
      }
      return Array.from(map.entries()).map(([name, stat]) => ({
        name,
        ...stat,
        pct: Math.round((stat.correct / stat.total) * 100),
      }));
    })();

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: THEME.motion.easeOutExpo }}
        className="relative mx-auto flex h-full w-full max-w-4xl flex-col overflow-y-auto px-4 py-6 sm:px-6 custom-scrollbar"
      >
        {pct >= 75 && <ConfettiBurst />}

        <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-sm dark:border-white/10 dark:bg-slate-900/90">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-5">
              <ScoreRing score={activeResult.score} total={activeResult.total} />

              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-400">
                  {pct >= 75
                    ? 'Great work — strong mastery'
                    : pct >= 50
                      ? 'Good effort — keep revising'
                      : 'Practice makes progress'}
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activeResult.examTitle}
                </h1>
                <p className="mt-1.5 text-sm text-slate-500 tabular-nums dark:text-slate-400">
                  Time taken: {formatSeconds(activeResult.timeTakenSeconds)} ·{' '}
                  {activeResult.total} questions
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTopic(activeResult.topic);
                setScreen('setup');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-all hover:-translate-y-0.5 hover:bg-slate-50 active:scale-[0.97] dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Test</span>
            </button>
          </div>

          {/* Topic Breakdown Chart */}
          {subtopicStats.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-white/10">
              <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Performance by Topic
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {subtopicStats.map((st, idx) => (
                  <motion.div
                    key={st.name}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                        {st.name}
                      </span>
                      <span className="font-semibold text-slate-600 tabular-nums dark:text-slate-400">
                        {st.correct}/{st.total} ({st.pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <motion.div
                        className={`h-full origin-left rounded-full ${
                          st.pct >= 75
                            ? 'bg-emerald-500'
                            : st.pct >= 50
                              ? 'bg-indigo-500'
                              : 'bg-amber-500'
                        }`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: st.pct / 100 }}
                        transition={{ duration: 0.6, delay: 0.1 + idx * 0.05 }}
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {activeResult.weakTopics.length > 0 && (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Topics to revise: {activeResult.weakTopics.join(', ')}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onReviseWeakTopics(
                        activeResult.topic,
                        activeResult.weakTopics
                      )
                    }
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:bg-amber-700 active:scale-[0.97]"
                  >
                    <span>Revise Weak Topics in Chat</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-3 pb-6">
          {activeResult.details.map(({ question, userAnswer, graded }, idx) => {
            const displayUserAnswer =
              question.type === 'mcq' && userAnswer !== ''
                ? `${OPTION_LETTERS[Number(userAnswer)] ?? ''}. ${
                    question.options[Number(userAnswer)] ?? 'Unanswered'
                  }`
                : userAnswer.trim() || 'No answer provided';

            return (
              <motion.div
                key={question.id}
                initial={{ opacity: 0, y: 8 }}
                animate={
                  !graded.isCorrect
                    ? { opacity: 1, y: 0, x: [0, -3, 3, 0] }
                    : { opacity: 1, y: 0 }
                }
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.25) }}
                className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-2xs dark:border-white/10 dark:bg-slate-900/85"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Question {idx + 1} · {question.subtopic}
                  </span>
                  {graded.isCorrect ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Correct</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                      <XCircle className="h-4 w-4" />
                      <span>Incorrect</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {question.prompt}
                </h3>

                <div className="mt-3 space-y-1.5 text-sm">
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Your answer:
                    </span>{' '}
                    {displayUserAnswer}
                  </p>
                  {!graded.isCorrect && graded.correctAnswerText && (
                    <p className="text-emerald-700 dark:text-emerald-400">
                      <span className="font-medium">Correct answer:</span>{' '}
                      {graded.correctAnswerText}
                    </p>
                  )}
                </div>

                <p className="mt-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-white/5 dark:text-slate-300">
                  {graded.explanation}
                </p>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: THEME.motion.easeOutExpo }}
      className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-y-auto px-4 py-6 sm:px-6 custom-scrollbar"
    >
      <div className="border-b border-slate-200/80 pb-4 dark:border-white/10">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Exam Mode
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Timed practice tests prioritizing core concepts and frequently asked exam patterns.
        </p>
      </div>

      {loading ? (
        <ExamSkeleton />
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleStartExam(e)}
            className="h-fit rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-slate-900/85 lg:col-span-6"
          >
            <div className="flex items-center gap-2.5">
              <GraduationCap className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Configure Practice Test
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Exam Topic or Subject
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Cell Biology, Linear Algebra, Python OOP"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Number of Questions
                </span>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {QUESTION_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      className={`rounded-xl border py-2 text-xs font-semibold tabular-nums transition-all active:scale-95 ${
                        questionCount === cnt
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      {cnt} Qs
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Time Limit (Minutes)
                </span>
                <div className="mt-1.5 grid grid-cols-5 gap-2">
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={`rounded-xl border py-2 text-xs font-semibold tabular-nums transition-all active:scale-95 ${
                        durationMinutes === mins
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Spring Toggle Switch for Instant MCQ Feedback */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-slate-950/60">
                <div>
                  <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Instant MCQ Feedback
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Show explanation immediately after answering
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={instantFeedback}
                  onClick={() => setInstantFeedback((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    instantFeedback
                      ? 'bg-indigo-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <motion.span
                    layout
                    transition={THEME.motion.springSnappy}
                    className={`h-5 w-5 rounded-full bg-white shadow-xs ${
                      instantFeedback ? 'ml-auto' : ''
                    }`}
                  />
                </button>
              </div>

              {error && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !topic.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] disabled:opacity-60"
              >
                <span>Start Practice Exam</span>
              </button>

              <p className="text-xs leading-relaxed text-slate-400 dark:text-slate-500">
                Questions focus on core syllabus concepts and frequently tested patterns for realistic practice, though real exam questions always vary.
              </p>
            </div>
          </form>

          {/* Past Results */}
          <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-slate-900/85 lg:col-span-6">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-slate-500 dark:text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Past Results & Progress
              </h2>
            </div>

            {pastResults.length === 0 ? (
              <div className="mt-6 flex flex-col items-center py-8 text-center">
                <svg
                  viewBox="0 0 80 80"
                  className="h-16 w-16 text-slate-300 dark:text-slate-700"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="40" cy="40" r="30" stroke="currentColor" strokeWidth="3" strokeDasharray="6 6" />
                  <path d="M28 41L36 49L53 31" stroke="#6366F1" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No completed tests yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-400 dark:text-slate-500">
                  Complete a practice exam to see your score ring, topic accuracy, and weak areas.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {[...pastResults]
                  .sort((a, b) => b.completedAt - a.completedAt)
                  .map((res) => {
                    const pct = Math.round((res.score / res.total) * 100);
                    return (
                      <div
                        key={res.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 p-3.5 transition-all hover:border-indigo-300/70 dark:border-white/10 dark:hover:border-indigo-400/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {res.examTitle}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            <span className="font-semibold text-indigo-600 dark:text-cyan-400">
                              {res.score}/{res.total} ({pct}%)
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatSeconds(res.timeTakenSeconds)}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {new Date(res.completedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveResult(res);
                              setScreen('results');
                            }}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteResult(res.id)}
                            aria-label="Delete exam result"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
