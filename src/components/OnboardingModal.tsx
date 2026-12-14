import { useState } from 'react';
import { Check, Globe, GraduationCap, Plus, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { UserProfile } from '../types/chat';
import { THEME } from '../styles/theme';

interface OnboardingModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onSave: (next: UserProfile) => void;
  onClose: () => void;
}

const LANGUAGES = [
  'English',
  'Bengali / Banglish',
  'Hindi',
  'Spanish',
  'Arabic',
  'French',
  'Auto-detect',
];

const LEVELS: Array<{
  id: UserProfile['level'];
  label: string;
  hint: string;
}> = [
  { id: 'school', label: 'School', hint: 'Clear basics & exam prep' },
  { id: 'college', label: 'College / Uni', hint: 'Deep concepts & assignments' },
  { id: 'professional', label: 'Professional', hint: 'Reports, code & productivity' },
  { id: 'everyday', label: 'Everyday Learner', hint: 'Practical skills & curiosity' },
];

const PRESET_SUBJECTS = [
  'Math',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'English & Writing',
  'History',
  'Economics',
  'Business',
];

export function OnboardingModal({
  isOpen,
  profile,
  onSave,
  onClose,
}: OnboardingModalProps) {
  const [language, setLanguage] = useState(profile.language || 'English');
  const [level, setLevel] = useState<UserProfile['level']>(profile.level || 'college');
  const [subjects, setSubjects] = useState<string[]>(profile.subjects || []);
  const [customSubject, setCustomSubject] = useState('');

  const toggleSubject = (subj: string) => {
    setSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const addCustomSubject = () => {
    const trimmed = customSubject.trim();
    if (!trimmed) return;
    if (!subjects.includes(trimmed)) {
      setSubjects((prev) => [...prev, trimmed]);
    }
    setCustomSubject('');
  };

  const handleSave = () => {
    onSave({
      language: language.trim() || 'English',
      level,
      subjects,
      onboarded: true,
    });
  };

  const handleSkip = () => {
    onSave({
      ...profile,
      onboarded: true,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Personalize your learning profile"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleSkip}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={THEME.motion.springSnappy}
            className="relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl custom-scrollbar dark:border-white/10 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-cyan-400">
                  <Sparkles className="h-4 w-4" />
                  <span>Personalize studentStudy</span>
                </div>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Tell us how you learn best
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  We tailor explanations, practice exams, and flashcards to your level. You can change this anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSkip}
                aria-label="Close onboarding"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {/* Language */}
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Globe className="h-4 w-4 text-indigo-500" />
                  <span>Preferred Language</span>
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {LANGUAGES.map((lang) => {
                    const active = language === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all active:scale-[0.97] ${
                          active
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
                            : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Level */}
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <GraduationCap className="h-4 w-4 text-indigo-500" />
                  <span>Study or Work Level</span>
                </label>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {LEVELS.map((item) => {
                    const active = level === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLevel(item.id)}
                        className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                          active
                            ? 'border-indigo-500 bg-indigo-50/70 shadow-xs dark:border-indigo-400 dark:bg-indigo-500/15'
                            : 'border-slate-200/90 bg-slate-50/60 hover:bg-slate-100/70 dark:border-white/10 dark:bg-slate-950/50 dark:hover:bg-white/5'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {item.label}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {item.hint}
                          </div>
                        </div>
                        {active && (
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subjects */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Main Subjects or Focus Areas
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {Array.from(new Set([...PRESET_SUBJECTS, ...subjects])).map((subj) => {
                    const active = subjects.includes(subj);
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleSubject(subj)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.97] ${
                          active
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/60 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        <span>{subj}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomSubject();
                      }
                    }}
                    placeholder="Add another subject (e.g., Accounting, IELTS)..."
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={addCustomSubject}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-7 flex items-center justify-end gap-3 border-t border-slate-200/80 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={handleSkip}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
              >
                <Check className="h-4 w-4" />
                <span>Save & Continue</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
