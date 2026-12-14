import {
  BellRing,
  Flame,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  NotebookPen,
  PanelLeftClose,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ChatSession, UserProfile, WorkspaceTab } from '../types/chat';
import { THEME } from '../styles/theme';
import { groupChatsByDate } from '../utils/storage';
import { BrandMark } from './BrandMark';

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  activeTab: WorkspaceTab;
  notesCount: number;
  dueFlashcardsCount: number;
  upcomingRemindersCount: number;
  streakDays: number;
  profile: UserProfile;
  isOpen: boolean;
  isDesktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  onClose: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenProfile: () => void;
}

export function Sidebar({
  chats,
  activeChatId,
  activeTab,
  notesCount,
  dueFlashcardsCount,
  upcomingRemindersCount,
  streakDays,
  profile,
  isOpen,
  isDesktopCollapsed,
  onToggleDesktopCollapse,
  onClose,
  onSelectTab,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onOpenProfile,
}: SidebarProps) {
  const groups = groupChatsByDate(chats);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof MessageSquare;
    count?: number;
  }> = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'notes', label: 'Notes', icon: NotebookPen, count: notesCount },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: Layers,
      count: dueFlashcardsCount,
    },
    { id: 'exam', label: 'Exam Mode', icon: GraduationCap },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: BellRing,
      count: upcomingRemindersCount,
    },
    { id: 'studio', label: 'Visual Studio', icon: ImageIcon },
    {
      id: 'progress',
      label: 'Progress & Timer',
      icon: Flame,
      count: streakDays,
    },
  ];

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white/75 text-slate-900 backdrop-blur-xl dark:bg-slate-900/75 dark:text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 dark:border-white/10">
        <button
          type="button"
          onClick={() => {
            onSelectTab('chat');
            onNewChat();
            onClose();
          }}
          className="flex items-center gap-2.5 rounded-xl text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <BrandMark className="h-7 w-7 shrink-0 shadow-xs" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            studentStudy
          </span>
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-800 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-200"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="space-y-3 p-3.5">
        <button
          type="button"
          onClick={() => {
            onSelectTab('chat');
            onNewChat();
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>New Chat</span>
        </button>

        <nav aria-label="Workspace sections" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onClose();
                }}
                className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.99] whitespace-nowrap ${
                  isSelected
                    ? 'bg-white/95 text-slate-900 shadow-xs border border-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:border-white/10'
                    : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 border border-transparent dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isSelected
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="text-xs font-medium text-slate-400 tabular-nums dark:text-slate-500">
                    {item.id === 'progress' ? `${item.count}d` : item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mx-4 mb-2 border-t border-slate-200/80 dark:border-white/10" />

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 custom-scrollbar">
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No saved conversations yet
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Start a conversation and it will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.label}>
                <h2 className="px-2.5 pb-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {group.label}
                </h2>
                <ul className="space-y-1">
                  <AnimatePresence initial={false} mode="popLayout">
                    {group.items.map((chat) => {
                      const isActive =
                        activeTab === 'chat' && chat.id === activeChatId;
                      return (
                        <motion.li
                          key={chat.id}
                          layout
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -12, transition: { duration: 0.14 } }}
                          transition={THEME.motion.springGentle}
                          className="group relative flex items-center"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTab('chat');
                              onSelectChat(chat.id);
                              onClose();
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 pr-9 text-left text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                              isActive
                                ? 'bg-white/95 font-medium text-slate-900 shadow-xs border border-slate-200/80 dark:bg-white/10 dark:text-slate-100 dark:border-white/10'
                                : 'text-slate-700 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-slate-100 border border-transparent'
                            }`}
                          >
                            <MessageSquare className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                            <span className="truncate">{chat.title}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteChat(chat.id);
                            }}
                            aria-label={`Delete chat ${chat.title}`}
                            className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 opacity-100 transition-all hover:bg-red-50 hover:text-red-600 active:scale-90 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 dark:text-slate-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200/80 p-3 dark:border-white/10">
        <button
          type="button"
          onClick={() => {
            onOpenProfile();
            onClose();
          }}
          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-slate-100"
        >
          <span className="flex items-center gap-2 truncate">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">
              {profile.level.charAt(0).toUpperCase() + profile.level.slice(1)} ·{' '}
              {profile.language}
            </span>
          </span>
          <span className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
            Edit
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <AnimatePresence initial={false}>
        {!isDesktopCollapsed && (
          <motion.aside
            initial={{ x: -288, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -288, opacity: 0 }}
            transition={{ duration: 0.22, ease: THEME.motion.easeOutExpo }}
            className="hidden lg:block lg:w-72 lg:shrink-0 lg:border-r lg:border-slate-200/80 dark:lg:border-white/10"
          >
            {renderSidebarBody(false)}
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-40 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={THEME.motion.springGentle}
              className="relative z-50 h-full w-72 max-w-[85vw] border-r border-slate-200/80 shadow-2xl dark:border-white/10"
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
