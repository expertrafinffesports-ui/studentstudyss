import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Flame,
  Menu,
  Moon,
  PanelLeftOpen,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type {
  ChatMessage,
  ChatSession,
  ExamReminder,
  ExamResult,
  Flashcard,
  GalleryVisual,
  MessageAttachment,
  StudyNote,
  StudyStats,
  ThemeMode,
  UserProfile,
  WorkspaceTab,
} from './types/chat';
import { THEME } from './styles/theme';
import {
  createId,
  deriveChatTitle,
  deriveNoteMeta,
  getReminderCountdown,
  loadActiveChatId,
  loadChats,
  loadExamResults,
  loadFlashcards,
  loadGallery,
  loadNotes,
  loadNotifiedKeys,
  loadProfile,
  loadReminders,
  loadStats,
  loadTheme,
  recordStudyActivity,
  saveActiveChatId,
  saveChats,
  saveExamResults,
  saveFlashcards,
  saveGallery,
  saveNotes,
  saveNotifiedKeys,
  saveProfile,
  saveReminders,
  saveStats,
  saveTheme,
} from './utils/storage';
import { useVoicePlayer } from './hooks/useVoicePlayer';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { MessageItem } from './components/MessageItem';
import { ChatInput } from './components/ChatInput';
import { VoiceBar } from './components/VoiceBar';
import { NotesPanel } from './components/NotesPanel';
import { RemindersPanel } from './components/RemindersPanel';
import { ExamModePanel } from './components/ExamModePanel';
import { OnboardingModal } from './components/OnboardingModal';
import { FlashcardsPanel } from './components/FlashcardsPanel';
import { ProgressPomodoroPanel } from './components/ProgressPomodoroPanel';
import { StudioGalleryPanel } from './components/StudioGalleryPanel';

interface ToastBanner {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const [chats, setChats] = useState<ChatSession[]>(() => loadChats());
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const savedId = loadActiveChatId();
    const initialChats = loadChats();
    if (savedId && initialChats.some((c) => c.id === savedId)) {
      return savedId;
    }
    return null;
  });
  const [notes, setNotes] = useState<StudyNote[]>(() => loadNotes());
  const [reminders, setReminders] = useState<ExamReminder[]>(() => loadReminders());
  const [examResults, setExamResults] = useState<ExamResult[]>(() =>
    loadExamResults()
  );
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(
    () => !loadProfile().onboarded
  );
  const [flashcards, setFlashcards] = useState<Flashcard[]>(() => loadFlashcards());
  const [stats, setStats] = useState<StudyStats>(() => loadStats());
  const [gallery, setGallery] = useState<GalleryVisual[]>(() => loadGallery());

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [examInitialTopic, setExamInitialTopic] = useState('');
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [input, setInput] = useState('');
  const [quickMode, setQuickMode] = useState(false);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const [streamingChatId, setStreamingChatId] = useState<string | null>(null);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  const voicePlayer = useVoicePlayer();
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const toastTimerRef = useRef<number | null>(null);

  const activeChat = useMemo(
    () => chats.find((chat) => chat.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  const isStreaming = streamingChatId !== null && streamingChatId === activeChatId;

  const dueFlashcardsCount = useMemo(() => {
    const now = Date.now();
    return flashcards.filter((c) => c.nextReviewAt <= now).length;
  }, [flashcards]);

  const upcomingReminders = useMemo(() => {
    return [...reminders]
      .filter((r) => getReminderCountdown(r.examDate, r.examTime).urgency !== 'past')
      .sort((a, b) =>
        `${a.examDate}T${a.examTime}`.localeCompare(`${b.examDate}T${b.examTime}`)
      );
  }, [reminders]);

  const urgentReminderBanner = useMemo(() => {
    for (const r of upcomingReminders) {
      const cd = getReminderCountdown(r.examDate, r.examTime);
      if (
        (cd.urgency === 'today' ||
          cd.urgency === 'tomorrow' ||
          cd.urgency === 'soon') &&
        dismissedBannerId !== r.id
      ) {
        return { reminder: r, countdown: cd };
      }
    }
    return null;
  }, [dismissedBannerId, upcomingReminders]);

  const showToast = useCallback(
    (
      text: string,
      actionLabel?: string,
      onAction?: () => void,
      durationMs = 5500
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: createId(), text, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, durationMs);
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveChats(chats);
  }, [chats]);

  useEffect(() => {
    saveActiveChatId(activeChatId);
  }, [activeChatId]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  useEffect(() => {
    saveExamResults(examResults);
  }, [examResults]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveFlashcards(flashcards);
  }, [flashcards]);

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  useEffect(() => {
    saveGallery(gallery);
  }, [gallery]);

  useEffect(() => {
    if (notificationPermission !== 'granted' || upcomingReminders.length === 0) {
      return;
    }

    const checkAndNotify = () => {
      const notified = new Set(loadNotifiedKeys());
      let changed = false;

      for (const rem of upcomingReminders) {
        const cd = getReminderCountdown(rem.examDate, rem.examTime);
        if (cd.windowKey === 'none') continue;

        const key = `${rem.id}:${cd.windowKey}`;
        if (!notified.has(key)) {
          try {
            new Notification(`Exam Reminder: ${rem.subject}`, {
              body: `${cd.label} (${rem.examDate} at ${rem.examTime || '09:00'}). Ready for a quick review?`,
            });
            notified.add(key);
            changed = true;
          } catch {
            // Ignore notification errors in restricted iframes
          }
        }
      }

      if (changed) {
        saveNotifiedKeys(Array.from(notified));
      }
    };

    checkAndNotify();
    const timer = window.setInterval(checkAndNotify, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [notificationPermission, upcomingReminders]);

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && isSidebarOpen) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior,
    });
  }, []);

  useEffect(() => {
    if (
      activeTab === 'chat' &&
      shouldAutoScrollRef.current &&
      activeChat?.messages.length
    ) {
      scrollToBottom('auto');
    }
  }, [activeChat?.messages, activeTab, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 100;
  };

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingChatId(null);
  }, []);

  const streamAssistantReply = useCallback(
    async (
      targetChatId: string,
      historyForApi: Array<{ role: 'user' | 'assistant'; content: string }>,
      assistantMessageId: string,
      options?: {
        useQuickMode?: boolean;
        attachedFiles?: MessageAttachment[];
      }
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingChatId(targetChatId);
      shouldAutoScrollRef.current = true;

      const updateAssistantMessage = (
        updater: (msg: ChatMessage) => ChatMessage
      ) => {
        setChats((prev) =>
          prev.map((chat) => {
            if (chat.id !== targetChatId) return chat;
            return {
              ...chat,
              updatedAt: Date.now(),
              messages: chat.messages.map((msg) =>
                msg.id === assistantMessageId ? updater(msg) : msg
              ),
            };
          })
        );
      };

      try {
        const useQuick = options?.useQuickMode ?? quickMode;
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi,
            quickMode: useQuick,
            attachments: (options?.attachedFiles ?? []).map((a) => ({
              mimeType: a.mimeType,
              dataBase64: a.dataBase64,
              name: a.name,
            })),
            userProfile: {
              language: profile.language,
              level: profile.level,
              subjects: profile.subjects,
            },
            upcomingReminders: upcomingReminders.slice(0, 5).map((r) => ({
              subject: r.subject,
              examDate: r.examDate,
              examTime: r.examTime,
            })),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errorText =
            'Unable to reach studentStudy right now. Please try again.';
          try {
            const payload = (await response.json()) as { error?: string };
            if (payload?.error) {
              errorText = payload.error;
            }
          } catch {
            // Keep default friendly message
          }
          updateAssistantMessage((msg) => ({ ...msg, error: errorText }));
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          updateAssistantMessage((msg) => ({
            ...msg,
            error: 'Streaming response was unavailable. Please try again.',
          }));
          return;
        }

        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const eventChunk of events) {
            const lines = eventChunk.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const jsonPart = line.slice(6).trim();
              if (!jsonPart) continue;

              try {
                const data = JSON.parse(jsonPart) as {
                  text?: string;
                  done?: boolean;
                  error?: string;
                };

                if (data.error) {
                  updateAssistantMessage((msg) => ({
                    ...msg,
                    error: data.error,
                  }));
                  return;
                }

                if (data.text) {
                  updateAssistantMessage((msg) => ({
                    ...msg,
                    content: msg.content + data.text,
                  }));
                }
              } catch {
                // Ignore malformed SSE event line
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        updateAssistantMessage((msg) => ({
          ...msg,
          error:
            'Connection lost while receiving a response. Please check your internet and try again.',
        }));
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamingChatId(null);
        }
      }
    },
    [profile.language, profile.level, profile.subjects, quickMode, upcomingReminders]
  );

  const startNewChatWithPrompt = useCallback(
    (
      text: string,
      options?: { useQuickMode?: boolean; attachedFiles?: MessageAttachment[] }
    ) => {
      if (streamingChatId !== null) {
        stopStreaming();
      }
      setActiveTab('chat');
      setInput('');
      setAttachments([]);
      shouldAutoScrollRef.current = true;

      const attachedFiles = options?.attachedFiles ?? [];
      const useQuick = options?.useQuickMode ?? quickMode;
      const now = Date.now();
      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: text,
        createdAt: now,
        attachments: attachedFiles.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          previewDataUrl: a.mimeType.startsWith('image/')
            ? `data:${a.mimeType};base64,${a.dataBase64}`
            : undefined,
        })),
      };
      const assistantMessage: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        isQuickAnswer: useQuick,
      };
      const newChatId = createId();
      const newChat: ChatSession = {
        id: newChatId,
        title: deriveChatTitle(text),
        messages: [userMessage, assistantMessage],
        createdAt: now,
        updatedAt: now,
      };
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChatId);
      setStats((prev) => recordStudyActivity(prev, { questionsAsked: 1 }));

      void streamAssistantReply(
        newChatId,
        [{ role: 'user', content: text }],
        assistantMessage.id,
        { useQuickMode: useQuick, attachedFiles }
      );
    },
    [quickMode, stopStreaming, streamAssistantReply, streamingChatId]
  );

  const handleSendMessage = useCallback(
    (overrideText?: string, forceQuick?: boolean) => {
      const rawText = (overrideText ?? input).trim();
      const currentAttachments = [...attachments];
      const text =
        rawText ||
        (currentAttachments.length > 0
          ? 'Please analyze and help me with the attached file(s).'
          : '');
      if (!text || streamingChatId !== null) return;

      const useQuick = forceQuick !== undefined ? forceQuick : quickMode;

      if (!activeChat) {
        startNewChatWithPrompt(text, {
          useQuickMode: useQuick,
          attachedFiles: currentAttachments,
        });
        return;
      }

      setInput('');
      setAttachments([]);
      shouldAutoScrollRef.current = true;

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: text,
        createdAt: now,
        attachments: currentAttachments.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          previewDataUrl: a.mimeType.startsWith('image/')
            ? `data:${a.mimeType};base64,${a.dataBase64}`
            : undefined,
        })),
      };
      const assistantMessage: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        isQuickAnswer: useQuick,
      };

      const targetChatId = activeChat.id;
      const priorValidMessages = activeChat.messages
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const updatedTitle =
        activeChat.messages.length === 0
          ? deriveChatTitle(text)
          : activeChat.title;

      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? {
                ...chat,
                title: updatedTitle,
                updatedAt: now,
                messages: [...chat.messages, userMessage, assistantMessage],
              }
            : chat
        )
      );
      setStats((prev) => recordStudyActivity(prev, { questionsAsked: 1 }));

      void streamAssistantReply(
        targetChatId,
        [...priorValidMessages, { role: 'user', content: text }],
        assistantMessage.id,
        { useQuickMode: useQuick, attachedFiles: currentAttachments }
      );
    },
    [
      activeChat,
      attachments,
      input,
      quickMode,
      startNewChatWithPrompt,
      streamAssistantReply,
      streamingChatId,
    ]
  );

  const handleFollowUpTransform = useCallback(
    (mode: 'more' | 'eli10' | 'detail', content: string) => {
      if (streamingChatId !== null) return;
      const snippet = content.slice(0, 1200);
      const prompt =
        mode === 'more'
          ? `Please expand on your previous quick answer with clearer explanations, step-by-step reasoning, and helpful examples.`
          : mode === 'eli10'
            ? `Explain this as if I am 10 years old, using simple everyday words and a relatable analogy:\n\n${snippet}`
            : `Explain this in thorough detail with step-by-step reasoning, key formulas or rules, and concrete examples:\n\n${snippet}`;

      handleSendMessage(prompt, false);
    },
    [handleSendMessage, streamingChatId]
  );

  const handleMakeFlashcardsFromMessage = useCallback(
    async (content: string) => {
      try {
        const res = await fetch('/api/flashcards/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: activeChat?.title || 'Chat Study Deck',
            sourceText: content,
            count: 6,
            language: profile.language,
          }),
        });
        const data = (await res.json()) as {
          deck?: string;
          cards?: Array<{ front: string; back: string }>;
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.cards) || data.cards.length === 0) {
          throw new Error(data.error || 'Could not extract flashcards.');
        }

        const createdAt = Date.now();
        const deckName = (data.deck || activeChat?.title || 'Study Deck').trim();
        const newCards: Flashcard[] = data.cards.map((c) => ({
          id: createId(),
          deck: deckName,
          front: c.front,
          back: c.back,
          intervalDays: 0,
          ease: 2.5,
          reps: 0,
          lapses: 0,
          nextReviewAt: createdAt,
          createdAt,
        }));
        setFlashcards((prev) => [...newCards, ...prev]);
        showToast(
          `Added ${newCards.length} flashcards to "${deckName}"`,
          'Study Cards',
          () => {
            setActiveTab('flashcards');
            setToast(null);
          }
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to create flashcards.'
        );
      }
    },
    [activeChat?.title, profile.language, showToast]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      if (!activeChat || streamingChatId !== null) return;

      const msgIndex = activeChat.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (msgIndex <= 0) return;

      const prefixMessages = activeChat.messages.slice(0, msgIndex);
      if (!prefixMessages.some((m) => m.role === 'user')) return;

      const freshAssistant: ChatMessage = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        isQuickAnswer: quickMode,
      };

      const targetChatId = activeChat.id;
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? {
                ...chat,
                updatedAt: Date.now(),
                messages: [...prefixMessages, freshAssistant],
              }
            : chat
        )
      );

      const historyForApi = prefixMessages
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      void streamAssistantReply(targetChatId, historyForApi, freshAssistant.id);
    },
    [activeChat, quickMode, streamAssistantReply, streamingChatId]
  );

  const handleNewChat = useCallback(() => {
    if (streamingChatId !== null) {
      stopStreaming();
    }
    setActiveChatId(null);
    setInput('');
    setAttachments([]);
  }, [stopStreaming, streamingChatId]);

  const handleSelectChat = useCallback(
    (id: string) => {
      if (id === activeChatId) return;
      if (streamingChatId !== null) {
        stopStreaming();
      }
      setActiveChatId(id);
      shouldAutoScrollRef.current = true;
    },
    [activeChatId, stopStreaming, streamingChatId]
  );

  const handleDeleteChat = useCallback(
    (id: string) => {
      if (streamingChatId === id) {
        stopStreaming();
      }
      setChats((prev) => prev.filter((chat) => chat.id !== id));
      if (activeChatId === id) {
        setActiveChatId(null);
      }
    },
    [activeChatId, stopStreaming, streamingChatId]
  );

  const handleSaveNoteFromChat = useCallback(
    (content: string) => {
      const meta = deriveNoteMeta(content);
      const now = Date.now();
      const newNote: StudyNote = {
        id: createId(),
        title: activeChat?.title ? `${activeChat.title}` : meta.title,
        subject: meta.subject,
        content,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [newNote, ...prev]);
      showToast('Saved to Study Notes', 'View Notes', () => {
        setActiveTab('notes');
        setToast(null);
      });
    },
    [activeChat?.title, showToast]
  );

  const handleCreateBlankNote = useCallback(() => {
    const id = createId();
    const now = Date.now();
    setNotes((prev) => [
      {
        id,
        title: 'Untitled Note',
        subject: 'General',
        content: '',
        createdAt: now,
        updatedAt: now,
      },
      ...prev,
    ]);
    return id;
  }, []);

  const handleUpdateNote = useCallback(
    (id: string, updates: Partial<StudyNote>) => {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, ...updates, updatedAt: Date.now() } : n
        )
      );
    },
    []
  );

  const handleDeleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const handleReorderNotes = useCallback((fromId: string, toId: string) => {
    setNotes((prev) => {
      const fromIndex = prev.findIndex((n) => n.id === fromId);
      const toIndex = prev.findIndex((n) => n.id === toId);
      if (fromIndex < 0 || toIndex < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  };

  const handleAddReminder = useCallback(
    (rem: Omit<ExamReminder, 'id' | 'createdAt'>) => {
      setReminders((prev) => [
        { ...rem, id: createId(), createdAt: Date.now() },
        ...prev,
      ]);
      showToast(`Reminder saved for ${rem.subject}`);
    },
    [showToast]
  );

  const handleDeleteReminder = useCallback((id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleGoogleSheetsTip = useCallback(() => {
    showToast(
      'Spreadsheet downloaded! Open sheets.google.com, click File > Import > Upload, and select this .xlsx file.',
      undefined,
      undefined,
      9000
    );
  }, [showToast]);

  const handleStartExamFromSubject = useCallback((subject: string) => {
    setExamInitialTopic(subject);
    setActiveTab('exam');
  }, []);

  const recentChatContext = useMemo(() => {
    if (!activeChat) return '';
    return activeChat.messages
      .slice(-6)
      .map((m) => `${m.role}: ${m.content}`)
      .join('\n\n');
  }, [activeChat]);

  const lastAssistantId = useMemo(() => {
    if (!activeChat) return null;
    for (let i = activeChat.messages.length - 1; i >= 0; i--) {
      if (activeChat.messages[i].role === 'assistant') {
        return activeChat.messages[i].id;
      }
    }
    return null;
  }, [activeChat]);

  const headerTitle = useMemo(() => {
    if (activeTab === 'notes') return 'Study Notes';
    if (activeTab === 'flashcards') return 'Flashcards';
    if (activeTab === 'exam') return 'Exam Mode';
    if (activeTab === 'reminders') return 'Exam Reminders';
    if (activeTab === 'studio') return 'Visual Studio';
    if (activeTab === 'progress') return 'Progress & Timer';
    return activeChat ? activeChat.title : 'studentStudy';
  }, [activeChat, activeTab]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh w-full overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          activeTab={activeTab}
          notesCount={notes.length}
          dueFlashcardsCount={dueFlashcardsCount}
          upcomingRemindersCount={upcomingReminders.length}
          streakDays={stats.streakDays}
          profile={profile}
          isOpen={isSidebarOpen}
          isDesktopCollapsed={isDesktopCollapsed}
          onToggleDesktopCollapse={() => setIsDesktopCollapsed(true)}
          onClose={() => setIsSidebarOpen(false)}
          onSelectTab={setActiveTab}
          onNewChat={handleNewChat}
          onSelectChat={handleSelectChat}
          onDeleteChat={handleDeleteChat}
          onOpenProfile={() => setIsOnboardingOpen(true)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/75 px-3 backdrop-blur-xl sm:px-6 dark:border-white/10 dark:bg-[#090D16]/75">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              {isDesktopCollapsed && (
                <button
                  type="button"
                  onClick={() => setIsDesktopCollapsed(false)}
                  className="hidden lg:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                  aria-label="Expand sidebar"
                  title="Expand sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}

              <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                {headerTitle}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/90 px-2.5 text-xs font-semibold text-amber-600 shadow-2xs transition-all hover:bg-amber-50 dark:border-white/10 dark:bg-slate-900/90 dark:text-amber-400 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                title="Open Progress & Focus Timer"
              >
                <Flame className="h-3.5 w-3.5" />
                <span className="tabular-nums">{stats.streakDays}d</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('chat');
                  handleNewChat();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-all hover:bg-slate-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden dark:border-white/10 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                aria-label="Start new chat"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                }
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 text-xs font-medium text-slate-700 shadow-2xs transition-all hover:bg-slate-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-white/10 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                aria-label={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
              >
                <AnimatePresence mode="wait" initial={false}>
                  {theme === 'light' ? (
                    <motion.span
                      key="moon"
                      initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-2"
                    >
                      <Moon className="h-4 w-4 text-indigo-600" />
                      <span className="hidden sm:inline">Dark mode</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="sun"
                      initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-2"
                    >
                      <Sun className="h-4 w-4 text-amber-400" />
                      <span className="hidden sm:inline">Light mode</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </header>

          {/* In-app Exam Reminder Banner */}
          <AnimatePresence>
            {urgentReminderBanner && activeTab === 'chat' && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.18 }}
                className="border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-xs text-amber-900 sm:px-6 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <BellRing className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="truncate font-medium">
                      Exam reminder:{' '}
                      <strong>{urgentReminderBanner.reminder.subject}</strong> (
                      {urgentReminderBanner.countdown.label})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleStartExamFromSubject(
                          urgentReminderBanner.reminder.subject
                        )
                      }
                      className="font-semibold text-amber-800 underline hover:text-amber-950 dark:text-amber-300"
                    >
                      Practice now
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedBannerId(urgentReminderBanner.reminder.id)
                      }
                      aria-label="Dismiss reminder banner"
                      className="rounded-md p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Toast Notification */}
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={THEME.motion.springSnappy}
                className="fixed right-4 top-16 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 text-xs text-slate-800 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/95 dark:text-slate-100"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="flex-1 leading-relaxed">
                  <span>{toast.text}</span>
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={toast.onAction}
                      className="ml-2 font-semibold text-indigo-600 hover:underline dark:text-cyan-400"
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  aria-label="Close notification"
                  className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Page Transitions Across Views */}
          <AnimatePresence mode="wait">
            {activeTab === 'notes' ? (
              <motion.div
                key="notes-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <NotesPanel
                  notes={notes}
                  onCreateNote={handleCreateBlankNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onReorderNotes={handleReorderNotes}
                  onGoogleSheetsExported={handleGoogleSheetsTip}
                />
              </motion.div>
            ) : activeTab === 'flashcards' ? (
              <motion.div
                key="flashcards-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <FlashcardsPanel
                  cards={flashcards}
                  preferredLanguage={profile.language}
                  onAddCards={(newCards) =>
                    setFlashcards((prev) => [...newCards, ...prev])
                  }
                  onUpdateCard={(id, updates) =>
                    setFlashcards((prev) =>
                      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
                    )
                  }
                  onDeleteCard={(id) =>
                    setFlashcards((prev) => prev.filter((c) => c.id !== id))
                  }
                  onCardReviewed={() =>
                    setStats((prev) =>
                      recordStudyActivity(prev, { flashcardsReviewed: 1 })
                    )
                  }
                />
              </motion.div>
            ) : activeTab === 'studio' ? (
              <motion.div
                key="studio-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <StudioGalleryPanel
                  gallery={gallery}
                  onSaveVisual={(visual) =>
                    setGallery((prev) => [visual, ...prev])
                  }
                  onDeleteVisual={(id) =>
                    setGallery((prev) => prev.filter((g) => g.id !== id))
                  }
                />
              </motion.div>
            ) : activeTab === 'progress' ? (
              <motion.div
                key="progress-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <ProgressPomodoroPanel
                  stats={stats}
                  examResults={examResults}
                  onPomodoroComplete={(minutesFocused) =>
                    setStats((prev) =>
                      recordStudyActivity(prev, {
                        focusMinutes: minutesFocused,
                        pomodoros: 1,
                      })
                    )
                  }
                />
              </motion.div>
            ) : activeTab === 'reminders' ? (
              <motion.div
                key="reminders-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <RemindersPanel
                  reminders={reminders}
                  notificationPermission={notificationPermission}
                  onRequestNotifications={handleRequestNotifications}
                  onAddReminder={handleAddReminder}
                  onDeleteReminder={handleDeleteReminder}
                  onPracticeSubject={handleStartExamFromSubject}
                  onAskStudyPlan={(subj, date) =>
                    startNewChatWithPrompt(
                      `I have an exam on ${subj} on ${date}. Please suggest a simple revision schedule that fits the days left.`
                    )
                  }
                />
              </motion.div>
            ) : activeTab === 'exam' ? (
              <motion.div
                key="exam-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <ExamModePanel
                  initialTopic={examInitialTopic}
                  recentChatContext={recentChatContext}
                  pastResults={examResults}
                  onSaveResult={(res) =>
                    setExamResults((prev) => [res, ...prev])
                  }
                  onDeleteResult={(id) =>
                    setExamResults((prev) => prev.filter((r) => r.id !== id))
                  }
                  onReviseWeakTopics={(topic, weak) =>
                    startNewChatWithPrompt(
                      `I just took a practice exam on ${topic}. Please explain these weak topics simply with short examples and key points: ${weak.join(', ')}.`
                    )
                  }
                />
              </motion.div>
            ) : (
              <motion.div
                key="chat-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-1 flex-col overflow-hidden"
              >
                <main
                  ref={scrollContainerRef}
                  onScroll={handleScroll}
                  className="flex flex-1 flex-col overflow-y-auto custom-scrollbar"
                >
                  {!activeChat || activeChat.messages.length === 0 ? (
                    <WelcomeScreen
                      upcomingReminders={upcomingReminders}
                      onStartExamForSubject={handleStartExamFromSubject}
                      onOpenReminders={() => setActiveTab('reminders')}
                    />
                  ) : (
                    <div className="mx-auto w-full max-w-3xl space-y-6 px-3 py-6 sm:px-6 sm:py-8">
                      {activeChat.messages.map((message) => (
                        <MessageItem
                          key={message.id}
                          message={message}
                          chatTitle={activeChat.title}
                          isStreaming={isStreaming}
                          isLastAssistant={message.id === lastAssistantId}
                          voicePlayer={voicePlayer}
                          onRegenerate={() => handleRegenerate(message.id)}
                          onSaveNote={handleSaveNoteFromChat}
                          onStartPracticeExam={() =>
                            handleStartExamFromSubject(activeChat.title)
                          }
                          onGoogleSheetsExported={handleGoogleSheetsTip}
                          onFollowUpTransform={handleFollowUpTransform}
                          onMakeFlashcards={handleMakeFlashcardsFromMessage}
                        />
                      ))}
                    </div>
                  )}
                </main>

                <AnimatePresence>
                  <VoiceBar player={voicePlayer} />
                </AnimatePresence>

                <ChatInput
                  value={input}
                  onChange={setInput}
                  onSend={(overridePrompt) => handleSendMessage(overridePrompt)}
                  onStop={stopStreaming}
                  isStreaming={isStreaming}
                  quickMode={quickMode}
                  onToggleQuickMode={() => setQuickMode((q) => !q)}
                  attachments={attachments}
                  onAddAttachment={(att) =>
                    setAttachments((prev) => [...prev, att])
                  }
                  onRemoveAttachment={(id) =>
                    setAttachments((prev) => prev.filter((a) => a.id !== id))
                  }
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <OnboardingModal
          isOpen={isOnboardingOpen}
          profile={profile}
          onSave={(next) => {
            setProfile(next);
            setIsOnboardingOpen(false);
          }}
          onClose={() => setIsOnboardingOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
