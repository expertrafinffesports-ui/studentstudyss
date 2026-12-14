import { useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ChatMessage } from '../types/chat';
import type { VoicePlayerState } from '../hooks/useVoicePlayer';
import { THEME } from '../styles/theme';
import { BrandMark } from './BrandMark';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ExportMenu } from './ExportMenu';

interface MessageItemProps {
  message: ChatMessage;
  chatTitle: string;
  isStreaming: boolean;
  isLastAssistant: boolean;
  voicePlayer: VoicePlayerState;
  onRegenerate: () => void;
  onSaveNote: (content: string) => void;
  onStartPracticeExam: () => void;
  onGoogleSheetsExported: () => void;
  onFollowUpTransform: (
    mode: 'more' | 'eli10' | 'detail',
    content: string
  ) => void;
  onMakeFlashcards: (content: string) => Promise<void>;
}

export function MessageItem({
  message,
  chatTitle,
  isStreaming,
  isLastAssistant,
  voicePlayer,
  onRegenerate,
  onSaveNote,
  onStartPracticeExam,
  onGoogleSheetsExported,
  onFollowUpTransform,
  onMakeFlashcards,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const [makingCards, setMakingCards] = useState(false);

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSaveNote = () => {
    if (!message.content) return;
    onSaveNote(message.content);
    setSavedNote(true);
    window.setTimeout(() => setSavedNote(false), 2500);
  };

  const handleCreateFlashcards = async () => {
    if (!message.content || makingCards) return;
    setMakingCards(true);
    try {
      await onMakeFlashcards(message.content);
    } finally {
      setMakingCards(false);
    }
  };

  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={THEME.motion.springSnappy}
        className="flex justify-end"
      >
        <div className="max-w-[85%] space-y-2 rounded-2xl rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 px-4 py-3 text-[15px] leading-relaxed text-white shadow-md shadow-indigo-500/15 sm:max-w-[75%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {message.attachments.map((att) =>
                att.previewDataUrl ? (
                  <img
                    key={att.id}
                    src={att.previewDataUrl}
                    alt={att.name}
                    className="max-h-40 rounded-xl border border-white/20 object-cover"
                  />
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span className="max-w-[180px] truncate">{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        </div>
      </motion.div>
    );
  }

  const showTypingIndicator =
    isStreaming && isLastAssistant && !message.content && !message.error;
  const isActivelyStreamingText =
    isStreaming && isLastAssistant && Boolean(message.content);
  const showActions = !isStreaming || !isLastAssistant;

  const isThisPlaying =
    voicePlayer.activeMessageId === message.id &&
    voicePlayer.status === 'playing';
  const isThisPaused =
    voicePlayer.activeMessageId === message.id &&
    voicePlayer.status === 'paused';
  const isThisLoading =
    voicePlayer.activeMessageId === message.id &&
    voicePlayer.status === 'loading';

  const mentionsPracticeExam = /practice exam|practice test|quiz/i.test(
    message.content
  );

  const handleListenClick = () => {
    if (isThisPlaying) {
      voicePlayer.pause();
    } else if (isThisPaused) {
      voicePlayer.resume();
    } else {
      void voicePlayer.playMessage(message.id, message.content);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={THEME.motion.springSnappy}
      className="flex items-start gap-3 sm:gap-4"
    >
      <div className="mt-0.5 shrink-0">
        <BrandMark className="h-7 w-7 shadow-xs" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>studentStudy</span>
          {message.isQuickAnswer && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <Zap className="h-3 w-3 fill-current" />
              <span>Quick Answer</span>
            </span>
          )}
        </div>

        <div className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white/95 px-4 py-3.5 shadow-sm shadow-slate-900/5 sm:px-5 dark:border-white/10 dark:bg-slate-900/85 dark:shadow-black/20">
          {showTypingIndicator ? (
            <div
              className="flex items-center gap-2 py-1"
              aria-label="studentStudy is thinking"
            >
              <span className="typing-dot h-2 w-2 rounded-full bg-indigo-500 dark:bg-cyan-400" />
              <span className="typing-dot h-2 w-2 rounded-full bg-indigo-500 dark:bg-cyan-400" />
              <span className="typing-dot h-2 w-2 rounded-full bg-indigo-500 dark:bg-cyan-400" />
              <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                Thinking...
              </span>
            </div>
          ) : (
            <>
              {message.content && (
                <div>
                  <MarkdownRenderer content={message.content} />
                  {isActivelyStreamingText && (
                    <span className="streaming-cursor" aria-hidden="true" />
                  )}
                </div>
              )}

              {message.error && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 ${
                    message.content ? 'mt-3' : ''
                  }`}
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <div className="flex-1">
                    <p className="leading-relaxed">{message.error}</p>
                    {!isStreaming && (
                      <button
                        type="button"
                        onClick={onRegenerate}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 transition-all hover:bg-red-50 active:scale-[0.97] dark:border-red-800 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Try again</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {showActions && (message.content || message.error) && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {message.content && (
              <>
                <button
                  type="button"
                  onClick={handleListenClick}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap ${
                    isThisPlaying || isThisPaused || isThisLoading
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100'
                  }`}
                  aria-label="Listen to response"
                >
                  {isThisLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isThisPlaying ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isThisLoading
                      ? 'Loading...'
                      : isThisPlaying
                        ? 'Pause'
                        : isThisPaused
                          ? 'Resume'
                          : 'Listen'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
                  aria-label="Copy response"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {copied ? (
                      <motion.span
                        key="copied"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>

                <button
                  type="button"
                  onClick={handleSaveNote}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
                  aria-label="Save response as note"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {savedNote ? (
                      <motion.span
                        key="saved"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        <span>Saved Note</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="save"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.7 }}
                        transition={{ duration: 0.14 }}
                        className="inline-flex items-center gap-1.5"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        <span>Save Note</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>

                <ExportMenu
                  content={message.content}
                  titleHint={chatTitle}
                  onGoogleSheetsExported={onGoogleSheetsExported}
                />

                {message.isQuickAnswer && (
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onFollowUpTransform('more', message.content)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition-all hover:bg-amber-50 active:scale-[0.96] disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-500/15 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Explain more</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onFollowUpTransform('eli10', message.content)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Explain like I&apos;m 10</span>
                </button>

                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onFollowUpTransform('detail', message.content)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Explain in detail</span>
                </button>

                <button
                  type="button"
                  disabled={makingCards}
                  onClick={() => void handleCreateFlashcards()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
                >
                  {makingCards ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Layers className="h-3.5 w-3.5" />
                  )}
                  <span>{makingCards ? 'Creating...' : 'Make Flashcards'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onRegenerate}
              disabled={isStreaming}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
              aria-label="Regenerate response"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Regenerate</span>
            </button>

            {mentionsPracticeExam && (
              <button
                type="button"
                onClick={onStartPracticeExam}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-all hover:-translate-y-0.5 hover:bg-indigo-100 active:scale-[0.97] dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30 whitespace-nowrap"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Start Practice Exam</span>
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
