import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Bell,
  BellOff,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ExamReminder } from '../types/chat';
import { THEME } from '../styles/theme';
import { getReminderCountdown } from '../utils/storage';

interface RemindersPanelProps {
  reminders: ExamReminder[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void>;
  onAddReminder: (reminder: Omit<ExamReminder, 'id' | 'createdAt'>) => void;
  onDeleteReminder: (id: string) => void;
  onPracticeSubject: (subject: string) => void;
  onAskStudyPlan: (subject: string, examDate: string) => void;
}

function CountdownRing({
  diffDays,
  urgency,
}: {
  diffDays: number;
  urgency: 'today' | 'tomorrow' | 'soon' | 'upcoming' | 'past';
}) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  // Closer exam -> fuller progress ring (14-day window)
  const ratio =
    urgency === 'past'
      ? 1
      : urgency === 'today'
        ? 0.98
        : Math.max(0.08, Math.min(1, (14 - Math.min(diffDays, 14)) / 14));
  const strokeDashoffset = circumference * (1 - ratio);

  const strokeClass =
    urgency === 'today'
      ? 'stroke-red-500'
      : urgency === 'tomorrow' || urgency === 'soon'
        ? 'stroke-amber-500'
        : urgency === 'past'
          ? 'stroke-slate-300 dark:stroke-slate-700'
          : 'stroke-indigo-500';

  const centerText =
    urgency === 'past'
      ? 'Done'
      : urgency === 'today'
        ? '0d'
        : `${diffDays}d`;

  return (
    <div className="relative h-12 w-12 shrink-0">
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          strokeWidth="3.5"
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <motion.circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.7, ease: THEME.motion.easeOutExpo }}
          className={strokeClass}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-slate-800 tabular-nums dark:text-slate-200">
        {centerText}
      </div>
    </div>
  );
}

export function RemindersPanel({
  reminders,
  notificationPermission,
  onRequestNotifications,
  onAddReminder,
  onDeleteReminder,
  onPracticeSubject,
  onAskStudyPlan,
}: RemindersPanelProps) {
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [examTime, setExamTime] = useState('09:00');
  const [notes, setNotes] = useState('');

  const sortedReminders = useMemo(() => {
    return [...reminders].sort((a, b) =>
      `${a.examDate}T${a.examTime}`.localeCompare(`${b.examDate}T${b.examTime}`)
    );
  }, [reminders]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !examDate) return;
    onAddReminder({
      subject: subject.trim(),
      examDate,
      examTime: examTime || '09:00',
      notes: notes.trim(),
    });
    setSubject('');
    setNotes('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: THEME.motion.easeOutExpo }}
      className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-y-auto px-4 py-6 sm:px-6 custom-scrollbar"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Exam Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track upcoming exams with countdown rings and timely study alerts.
          </p>
        </div>

        {notificationPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={() => void onRequestNotifications()}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.97] whitespace-nowrap ${
              notificationPermission === 'granted'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {notificationPermission === 'granted' ? (
              <>
                <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Browser Alerts Enabled</span>
              </>
            ) : notificationPermission === 'denied' ? (
              <>
                <BellOff className="h-4 w-4 text-slate-500" />
                <span>Alerts Blocked in Browser</span>
              </>
            ) : (
              <>
                <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Enable Browser Reminders</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add Reminder Form */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-slate-900/85 lg:col-span-5"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Add Exam or Deadline
          </h2>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject or Exam Name
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Organic Chemistry Midterm"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Exam Date
                </label>
                <input
                  type="date"
                  required
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Time
                </label>
                <input
                  type="time"
                  value={examTime}
                  onChange={(e) => setExamTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Syllabus / Notes (optional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Chapters 1–4, reaction mechanisms, key formulas..."
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>Save Reminder</span>
            </button>
          </div>
        </form>

        {/* Reminders List */}
        <div className="space-y-3.5 lg:col-span-7">
          {sortedReminders.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white/95 p-10 text-center shadow-sm dark:border-white/10 dark:bg-slate-900/85">
              <svg
                viewBox="0 0 80 80"
                className="h-16 w-16 text-slate-300 dark:text-slate-700"
                fill="none"
                aria-hidden="true"
              >
                <rect x="14" y="18" width="52" height="48" rx="10" stroke="currentColor" strokeWidth="3" />
                <path d="M14 32H66" stroke="currentColor" strokeWidth="3" />
                <circle cx="40" cy="49" r="9" stroke="#6366F1" strokeWidth="3" />
                <path d="M40 45V49L43 51" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                No exams scheduled yet
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Add your upcoming exams to track countdown rings and receive timely study reminders.
              </p>
            </div>
          ) : (
            sortedReminders.map((item, idx) => {
              const countdown = getReminderCountdown(item.examDate, item.examTime);
              const isUrgent =
                countdown.urgency === 'today' || countdown.urgency === 'tomorrow';

              const urgencyGlow =
                countdown.urgency === 'today'
                  ? 'border-red-300/80 shadow-md shadow-red-500/10 dark:border-red-500/40 dark:shadow-red-500/10'
                  : countdown.urgency === 'tomorrow'
                    ? 'border-amber-300/80 shadow-md shadow-amber-500/10 dark:border-amber-500/40 dark:shadow-amber-500/10'
                    : 'border-slate-200/80 shadow-2xs dark:border-white/10';

              const urgencyTextClass =
                countdown.urgency === 'today'
                  ? 'text-red-600 dark:text-red-400'
                  : countdown.urgency === 'tomorrow' || countdown.urgency === 'soon'
                    ? 'text-amber-600 dark:text-amber-400'
                    : countdown.urgency === 'past'
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-indigo-600 dark:text-cyan-400';

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.22 }}
                  className={`rounded-3xl border bg-white/95 p-4 sm:p-5 transition-all hover:-translate-y-0.5 dark:bg-slate-900/90 ${urgencyGlow}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <CountdownRing
                        diffDays={countdown.diffDays}
                        urgency={countdown.urgency}
                      />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                          <span className={urgencyTextClass}>
                            {countdown.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-slate-300 dark:text-slate-700"
                          >
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {item.examDate} at {item.examTime || '09:00'}
                          </span>
                          {isUrgent && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-slate-300 dark:text-slate-700"
                              >
                                ·
                              </span>
                              <span className={urgencyTextClass}>Priority</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                          {item.subject}
                        </h3>

                        {item.notes && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                            {item.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteReminder(item.id)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      aria-label={`Delete reminder for ${item.subject}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => onPracticeSubject(item.subject)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-100 active:scale-[0.97] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
                    >
                      <GraduationCap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Take Practice Exam</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAskStudyPlan(item.subject, item.examDate)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-100 active:scale-[0.97] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                      <span>Create Revision Schedule</span>
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </motion.div>
  );
}
