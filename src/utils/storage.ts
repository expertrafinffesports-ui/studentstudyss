import type {
  ChatSession,
  ExamReminder,
  ExamResult,
  Flashcard,
  GalleryVisual,
  StudyNote,
  StudyStats,
  ThemeMode,
  UserProfile,
} from '../types/chat';

const CHATS_KEY = 'studentstudy-chats';
const ACTIVE_CHAT_KEY = 'studentstudy-active-chat';
const THEME_KEY = 'studentstudy-theme';
const NOTES_KEY = 'studentstudy-notes';
const REMINDERS_KEY = 'studentstudy-reminders';
const EXAM_RESULTS_KEY = 'studentstudy-exam-results';
const NOTIFIED_REMINDERS_KEY = 'studentstudy-notified-reminders';
const PROFILE_KEY = 'studentstudy-profile';
const FLASHCARDS_KEY = 'studentstudy-flashcards';
const STATS_KEY = 'studentstudy-stats';
const GALLERY_KEY = 'studentstudy-gallery';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function safeLoadArray<T>(key: string, validator: (item: unknown) => item is T): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(validator);
  } catch {
    return [];
  }
}

function safeSave(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadChats(): ChatSession[] {
  return safeLoadArray<ChatSession>(
    CHATS_KEY,
    (item): item is ChatSession =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ChatSession).id === 'string' &&
      typeof (item as ChatSession).title === 'string' &&
      Array.isArray((item as ChatSession).messages)
  );
}

export function saveChats(chats: ChatSession[]): void {
  safeSave(CHATS_KEY, chats);
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_CHAT_KEY);
  } catch {
    return null;
  }
}

export function saveActiveChatId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_CHAT_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_CHAT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadNotes(): StudyNote[] {
  return safeLoadArray<StudyNote>(
    NOTES_KEY,
    (item): item is StudyNote =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as StudyNote).id === 'string' &&
      typeof (item as StudyNote).content === 'string'
  );
}

export function saveNotes(notes: StudyNote[]): void {
  safeSave(NOTES_KEY, notes);
}

export function loadReminders(): ExamReminder[] {
  return safeLoadArray<ExamReminder>(
    REMINDERS_KEY,
    (item): item is ExamReminder =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ExamReminder).id === 'string' &&
      typeof (item as ExamReminder).subject === 'string' &&
      typeof (item as ExamReminder).examDate === 'string'
  );
}

export function saveReminders(reminders: ExamReminder[]): void {
  safeSave(REMINDERS_KEY, reminders);
}

export function loadExamResults(): ExamResult[] {
  return safeLoadArray<ExamResult>(
    EXAM_RESULTS_KEY,
    (item): item is ExamResult =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ExamResult).id === 'string' &&
      typeof (item as ExamResult).score === 'number'
  );
}

export function saveExamResults(results: ExamResult[]): void {
  safeSave(EXAM_RESULTS_KEY, results);
}

export function loadNotifiedKeys(): string[] {
  return safeLoadArray<string>(
    NOTIFIED_REMINDERS_KEY,
    (item): item is string => typeof item === 'string'
  );
}

export function saveNotifiedKeys(keys: string[]): void {
  safeSave(NOTIFIED_REMINDERS_KEY, keys);
}

const DEFAULT_PROFILE: UserProfile = {
  language: 'English',
  level: 'college',
  subjects: ['Math', 'Science'],
  onboarded: false,
};

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      language: typeof parsed.language === 'string' ? parsed.language : 'English',
      level:
        parsed.level === 'school' ||
        parsed.level === 'college' ||
        parsed.level === 'professional' ||
        parsed.level === 'everyday'
          ? parsed.level
          : 'college',
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      onboarded: Boolean(parsed.onboarded),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: UserProfile): void {
  safeSave(PROFILE_KEY, profile);
}

export function loadFlashcards(): Flashcard[] {
  return safeLoadArray<Flashcard>(
    FLASHCARDS_KEY,
    (item): item is Flashcard =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as Flashcard).id === 'string' &&
      typeof (item as Flashcard).front === 'string' &&
      typeof (item as Flashcard).back === 'string'
  );
}

export function saveFlashcards(cards: Flashcard[]): void {
  safeSave(FLASHCARDS_KEY, cards);
}

const DEFAULT_STATS: StudyStats = {
  streakDays: 0,
  lastStudyDate: '',
  totalMinutesFocused: 0,
  pomodorosCompleted: 0,
  questionsAsked: 0,
  flashcardsReviewed: 0,
  dailyActivity: {},
};

export function loadStats(): StudyStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<StudyStats>;
    return {
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      lastStudyDate:
        typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : '',
      totalMinutesFocused:
        typeof parsed.totalMinutesFocused === 'number'
          ? parsed.totalMinutesFocused
          : 0,
      pomodorosCompleted:
        typeof parsed.pomodorosCompleted === 'number'
          ? parsed.pomodorosCompleted
          : 0,
      questionsAsked:
        typeof parsed.questionsAsked === 'number' ? parsed.questionsAsked : 0,
      flashcardsReviewed:
        typeof parsed.flashcardsReviewed === 'number'
          ? parsed.flashcardsReviewed
          : 0,
      dailyActivity:
        parsed.dailyActivity && typeof parsed.dailyActivity === 'object'
          ? parsed.dailyActivity
          : {},
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveStats(stats: StudyStats): void {
  safeSave(STATS_KEY, stats);
}

export function recordStudyActivity(
  current: StudyStats,
  delta: {
    questionsAsked?: number;
    flashcardsReviewed?: number;
    focusMinutes?: number;
    pomodoros?: number;
  }
): StudyStats {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  let streakDays = current.streakDays;
  if (current.lastStudyDate === today) {
    streakDays = Math.max(1, streakDays);
  } else if (current.lastStudyDate === yesterday) {
    streakDays = streakDays + 1;
  } else {
    streakDays = 1;
  }

  const pointsAdded =
    (delta.questionsAsked ?? 0) +
    (delta.flashcardsReviewed ?? 0) +
    (delta.pomodoros ?? 0) * 3;

  return {
    streakDays,
    lastStudyDate: today,
    totalMinutesFocused:
      current.totalMinutesFocused + (delta.focusMinutes ?? 0),
    pomodorosCompleted: current.pomodorosCompleted + (delta.pomodoros ?? 0),
    questionsAsked: current.questionsAsked + (delta.questionsAsked ?? 0),
    flashcardsReviewed:
      current.flashcardsReviewed + (delta.flashcardsReviewed ?? 0),
    dailyActivity: {
      ...current.dailyActivity,
      [today]: (current.dailyActivity[today] ?? 0) + Math.max(1, pointsAdded),
    },
  };
}

export function loadGallery(): GalleryVisual[] {
  return safeLoadArray<GalleryVisual>(
    GALLERY_KEY,
    (item): item is GalleryVisual =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as GalleryVisual).id === 'string' &&
      typeof (item as GalleryVisual).svgMarkup === 'string'
  );
}

export function saveGallery(items: GalleryVisual[]): void {
  safeSave(GALLERY_KEY, items);
}

export function deriveChatTitle(firstPrompt: string): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Chat';
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 44).trimEnd()}...`;
}

export function deriveNoteMeta(content: string): { title: string; subject: string } {
  const lines = content
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').replace(/[*_`]/g, '').trim())
    .filter(Boolean);
  const firstLine = lines[0] || 'Study Note';
  const title =
    firstLine.length <= 56 ? firstLine : `${firstLine.slice(0, 56).trimEnd()}...`;
  return { title, subject: 'General' };
}

export interface ChatGroup {
  label: string;
  items: ChatSession[];
}

export function groupChatsByDate(chats: ChatSession[]): ChatGroup[] {
  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: ChatSession[] = [];
  const yesterday: ChatSession[] = [];
  const week: ChatSession[] = [];
  const older: ChatSession[] = [];

  for (const chat of sorted) {
    if (chat.updatedAt >= startOfToday) {
      today.push(chat);
    } else if (chat.updatedAt >= startOfYesterday) {
      yesterday.push(chat);
    } else if (chat.updatedAt >= startOfWeek) {
      week.push(chat);
    } else {
      older.push(chat);
    }
  }

  const groups: ChatGroup[] = [];
  if (today.length > 0) groups.push({ label: 'Today', items: today });
  if (yesterday.length > 0) groups.push({ label: 'Yesterday', items: yesterday });
  if (week.length > 0) groups.push({ label: 'Previous 7 Days', items: week });
  if (older.length > 0) groups.push({ label: 'Older', items: older });
  return groups;
}

export interface ReminderCountdown {
  diffDays: number;
  diffHours: number;
  label: string;
  urgency: 'today' | 'tomorrow' | 'soon' | 'upcoming' | 'past';
  windowKey: 'day-0' | 'day-1' | 'day-soon' | 'none';
}

export function getReminderCountdown(
  examDate: string,
  examTime = '09:00',
  nowMs = Date.now()
): ReminderCountdown {
  const safeTime =
    examTime && /^\d{2}:\d{2}$/.test(examTime) ? examTime : '09:00';
  const target = new Date(`${examDate}T${safeTime}:00`);
  const targetMs = target.getTime();

  const nowDate = new Date(nowMs);
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const targetDay = new Date(`${examDate}T00:00:00`).getTime();
  const diffDays = Math.round(
    (targetDay - startOfToday) / (24 * 60 * 60 * 1000)
  );
  const diffMs = targetMs - nowMs;
  const diffHours = Math.max(0, Math.floor(diffMs / (60 * 60 * 1000)));

  if (diffDays < 0 || (diffDays === 0 && diffMs < -3 * 60 * 60 * 1000)) {
    return {
      diffDays,
      diffHours: 0,
      label: 'Completed',
      urgency: 'past',
      windowKey: 'none',
    };
  }

  if (diffDays === 0) {
    const label =
      diffMs > 0
        ? diffHours >= 1
          ? `Today · in ${diffHours}h`
          : 'Today · starting soon'
        : 'Today';
    return {
      diffDays: 0,
      diffHours,
      label,
      urgency: 'today',
      windowKey: 'day-0',
    };
  }

  if (diffDays === 1) {
    return {
      diffDays: 1,
      diffHours,
      label: `Tomorrow · ${safeTime}`,
      urgency: 'tomorrow',
      windowKey: 'day-1',
    };
  }

  if (diffDays <= 4) {
    return {
      diffDays,
      diffHours,
      label: `In ${diffDays} days`,
      urgency: 'soon',
      windowKey: 'day-soon',
    };
  }

  return {
    diffDays,
    diffHours,
    label: `In ${diffDays} days`,
    urgency: 'upcoming',
    windowKey: 'none',
  };
}
