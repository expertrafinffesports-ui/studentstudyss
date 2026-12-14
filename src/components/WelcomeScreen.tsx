import { CalendarClock, GraduationCap } from 'lucide-react';
import { motion } from 'motion/react';
import type { ExamReminder } from '../types/chat';
import { THEME } from '../styles/theme';
import { getReminderCountdown } from '../utils/storage';

interface WelcomeScreenProps {
  upcomingReminders: ExamReminder[];
  onStartExamForSubject: (subject: string) => void;
  onOpenReminders: () => void;
}

export function WelcomeScreen({
  upcomingReminders,
  onStartExamForSubject,
  onOpenReminders,
}: WelcomeScreenProps) {
  return (
    <div className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 sm:px-6 sm:py-12">
      {/* Subtle animated aurora mesh backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="aurora-blob-a absolute -top-12 left-1/4 h-72 w-72 rounded-full bg-indigo-300/35 blur-3xl dark:bg-indigo-600/20" />
        <div className="aurora-blob-b absolute top-16 right-1/4 h-64 w-64 rounded-full bg-cyan-200/40 blur-3xl dark:bg-cyan-500/15" />
      </div>

      {upcomingReminders.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: THEME.motion.easeOutExpo }}
          className="relative w-full rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/75"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <CalendarClock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>Upcoming Exams</span>
            </span>
            <button
              type="button"
              onClick={onOpenReminders}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Manage all
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {upcomingReminders.slice(0, 2).map((rem) => {
              const cd = getReminderCountdown(rem.examDate, rem.examTime);
              return (
                <div
                  key={rem.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 dark:border-white/10 dark:bg-slate-950/60"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {rem.subject}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-indigo-600 tabular-nums dark:text-cyan-400">
                      {cd.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartExamForSubject(rem.subject)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:-translate-y-0.5 hover:bg-slate-50 active:scale-[0.97] dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Practice</span>
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}

