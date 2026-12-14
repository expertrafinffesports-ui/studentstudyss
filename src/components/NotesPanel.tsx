import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  GripVertical,
  Maximize2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { StudyNote } from '../types/chat';
import { THEME } from '../styles/theme';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ExportMenu } from './ExportMenu';

interface NotesPanelProps {
  notes: StudyNote[];
  onCreateNote: () => string;
  onUpdateNote: (id: string, updates: Partial<StudyNote>) => void;
  onDeleteNote: (id: string) => void;
  onReorderNotes: (fromId: string, toId: string) => void;
  onGoogleSheetsExported: () => void;
}

function getPreviewSnippet(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export function NotesPanel({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onReorderNotes,
  onGoogleSheetsExported,
}: NotesPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [isEditing, setIsEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      if (n.subject.trim()) set.add(n.subject.trim());
    }
    return ['All', ...Array.from(set).sort()];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((note) => {
      if (subjectFilter !== 'All' && note.subject.trim() !== subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.subject.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q)
      );
    });
  }, [notes, search, subjectFilter]);

  const expandedNote = notes.find((n) => n.id === expandedId) ?? null;

  const handleNew = () => {
    const id = onCreateNote();
    setSubjectFilter('All');
    setExpandedId(id);
    setIsEditing(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: THEME.motion.easeOutExpo }}
      className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-y-auto px-4 py-6 sm:px-6 custom-scrollbar"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Study Notes
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize saved explanations, drag cards to prioritize, and export anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Note</span>
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by title, subject, or keyword..."
            className="w-full rounded-xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-slate-900/80 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-white/5">
          {subjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                subjectFilter === subj
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="mt-8 flex flex-1 flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white/95 p-10 text-center shadow-sm dark:border-white/10 dark:bg-slate-900/85">
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 text-slate-300 dark:text-slate-700"
            fill="none"
            aria-hidden="true"
          >
            <rect x="16" y="12" width="48" height="56" rx="10" stroke="currentColor" strokeWidth="3" />
            <path d="M27 28H53" stroke="#6366F1" strokeWidth="3" strokeLinecap="round" />
            <path d="M27 40H48" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <path d="M27 52H42" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            No study notes yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Click "Save Note" under any AI response in Chat, or create a note here to build your revision library.
          </p>
          <button
            type="button"
            onClick={handleNew}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Note</span>
          </button>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white/90 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-slate-900/80 dark:text-slate-400">
          No notes match your search or subject filter.
        </div>
      ) : (
        /* Masonry Grid */
        <div className="mt-5 columns-1 gap-4 space-y-4 sm:columns-2 lg:columns-3 pb-8">
          {filteredNotes.map((note, idx) => {
            const snippet = getPreviewSnippet(note.content);
            const dateStr = new Date(note.updatedAt).toLocaleDateString(
              undefined,
              { month: 'short', day: 'numeric' }
            );

            return (
              <motion.article
                key={note.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: Math.min(idx * 0.03, 0.25),
                  duration: 0.22,
                }}
                draggable
                onDragStart={() => setDraggingId(note.id)}
                onDragEnd={() => setDraggingId(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId && draggingId !== note.id) {
                    onReorderNotes(draggingId, note.id);
                  }
                  setDraggingId(null);
                }}
                onClick={() => {
                  setExpandedId(note.id);
                  setIsEditing(false);
                }}
                className={`group break-inside-avoid cursor-pointer rounded-2xl border border-slate-200/85 bg-white/95 p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/10 dark:border-white/10 dark:bg-slate-900/85 dark:hover:border-indigo-400/50 ${
                  draggingId === note.id ? 'opacity-50 scale-[0.98]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-indigo-600 dark:text-cyan-400">
                        {note.subject || 'General'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{dateStr}</span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {note.title || 'Untitled Note'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-slate-400">
                    <GripVertical
                      className="h-4 w-4 opacity-40 group-hover:opacity-90"
                      aria-hidden="true"
                    />
                    <Maximize2
                      className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100 text-indigo-500"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {snippet ? (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {snippet}
                    {note.content.length > 220 ? '...' : ''}
                  </p>
                ) : (
                  <p className="mt-3 text-xs italic text-slate-400 dark:text-slate-500">
                    Empty note — click to write
                  </p>
                )}
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Expanded Note Spring Modal */}
      <AnimatePresence>
        {expandedNote && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={expandedNote.title}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setExpandedId(null)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={THEME.motion.springSnappy}
              className="relative z-10 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/10">
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={expandedNote.title}
                        onChange={(e) =>
                          onUpdateNote(expandedNote.id, {
                            title: e.target.value,
                          })
                        }
                        placeholder="Note title"
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={expandedNote.subject}
                        onChange={(e) =>
                          onUpdateNote(expandedNote.id, {
                            subject: e.target.value,
                          })
                        }
                        placeholder="Subject (e.g. Biology)"
                        className="w-full sm:w-44 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                      />
                    </div>
                  ) : (
                    <>
                      <h2 className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                        {expandedNote.title}
                      </h2>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-indigo-600 dark:text-cyan-400">
                          {expandedNote.subject || 'General'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Updated{' '}
                          {new Date(expandedNote.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    {isEditing ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Done</span>
                      </>
                    ) : (
                      <>
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </>
                    )}
                  </button>

                  <ExportMenu
                    content={expandedNote.content}
                    titleHint={expandedNote.title}
                    includeMarkdown
                    onGoogleSheetsExported={onGoogleSheetsExported}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      onDeleteNote(expandedNote.id);
                      setExpandedId(null);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(null)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    aria-label="Close note"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-6 custom-scrollbar">
                {isEditing ? (
                  <div className="flex h-full flex-col gap-2">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Markdown formatting supported</span>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>
                    </div>
                    <textarea
                      value={expandedNote.content}
                      onChange={(e) =>
                        onUpdateNote(expandedNote.id, {
                          content: e.target.value,
                        })
                      }
                      rows={14}
                      placeholder="Write your study notes here..."
                      className="w-full flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-200"
                    />
                  </div>
                ) : (
                  <MarkdownRenderer content={expandedNote.content} />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
