export type MessageRole = 'user' | 'assistant';

export interface MessageAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataBase64: string;
  sizeBytes: number;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  error?: string;
  isQuickAnswer?: boolean;
  attachments?: Array<{
    id: string;
    name: string;
    mimeType: string;
    previewDataUrl?: string;
  }>;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'light' | 'dark';

export type WorkspaceTab =
  | 'chat'
  | 'notes'
  | 'flashcards'
  | 'exam'
  | 'reminders'
  | 'studio'
  | 'progress';

export interface UserProfile {
  language: string;
  level: 'school' | 'college' | 'professional' | 'everyday';
  subjects: string[];
  onboarded: boolean;
}

export interface StudyNote {
  id: string;
  title: string;
  subject: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExamReminder {
  id: string;
  subject: string;
  examDate: string; // YYYY-MM-DD
  examTime: string; // HH:MM
  notes: string;
  createdAt: number;
}

export interface ExamQuestion {
  id: string;
  type: 'mcq' | 'short';
  prompt: string;
  subtopic: string;
  options: string[];
  correctOptionIndex?: number;
  modelAnswer?: string;
  explanation: string;
}

export interface GradedQuestionResult {
  id: string;
  isCorrect: boolean;
  correctAnswerText: string;
  explanation: string;
}

export interface ExamResult {
  id: string;
  examTitle: string;
  topic: string;
  score: number;
  total: number;
  timeTakenSeconds: number;
  durationMinutes: number;
  weakTopics: string[];
  completedAt: number;
  details: Array<{
    question: ExamQuestion;
    userAnswer: string;
    graded: GradedQuestionResult;
  }>;
}

export interface Flashcard {
  id: string;
  deck: string;
  front: string;
  back: string;
  intervalDays: number;
  ease: number;
  reps: number;
  lapses: number;
  nextReviewAt: number;
  createdAt: number;
}

export interface StudyStats {
  streakDays: number;
  lastStudyDate: string; // YYYY-MM-DD
  totalMinutesFocused: number;
  pomodorosCompleted: number;
  questionsAsked: number;
  flashcardsReviewed: number;
  dailyActivity: Record<string, number>;
}

export type VisualKind =
  | 'diagram'
  | 'mindmap'
  | 'flowchart'
  | 'timeline'
  | 'chart';

export interface GalleryVisual {
  id: string;
  title: string;
  prompt: string;
  enhancedPrompt: string;
  kind: VisualKind;
  aspectRatio: '1:1' | '3:4' | '16:9';
  svgMarkup: string;
  createdAt: number;
}
