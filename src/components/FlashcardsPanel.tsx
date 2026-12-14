import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  Loader2,
  Paperclip,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Flashcard, MessageAttachment } from '../types/chat';
import { THEME } from '../styles/theme';
import { createId } from '../utils/storage';

interface FlashcardsPanelProps {
  cards: Flashcard[];
  preferredLanguage: string;
  onAddCards: (newCards: Flashcard[]) => void;
  onUpdateCard: (id: string, updates: Partial<Flashcard>) => void;
  onDeleteCard: (id: string) => void;
  onCardReviewed: () => void;
}

type Rating = 'again' | 'hard' | 'good' | 'easy';

function scheduleNextReview(card: Flashcard, rating: Rating): Partial<Flashcard> {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  if (rating === 'again') {
    return {
      reps: 0,
      lapses: card.lapses + 1,
      intervalDays: 0,
      ease: Math.max(1.3, card.ease - 0.2),
      nextReviewAt: now + 60 * 1000, // Repeat soon
    };
  }

  let nextInterval = 1;
  let nextEase = card.ease || 2.5;

  if (rating === 'hard') {
    nextInterval = card.reps === 0 ? 1 : Math.max(1, Math.round(card.intervalDays * 1.2));
    nextEase = Math.max(1.3, nextEase - 0.12);
  } else if (rating === 'good') {
    if (card.reps === 0) nextInterval = 1;
    else if (card.reps === 1) nextInterval = 3;
    else nextInterval = Math.max(2, Math.round(card.intervalDays * nextEase));
  } else {
    nextInterval =
      card.reps === 0 ? 4 : Math.max(4, Math.round(card.intervalDays * nextEase * 1.35));
    nextEase = Math.min(3.0, nextEase + 0.15);
  }

  return {
    reps: card.reps + 1,
    intervalDays: nextInterval,
    ease: nextEase,
    nextReviewAt: now + nextInterval * dayMs,
  };
}

export function FlashcardsPanel({
  cards,
  preferredLanguage,
  onAddCards,
  onUpdateCard,
  onDeleteCard,
  onCardReviewed,
}: FlashcardsPanelProps) {
  const [selectedDeck, setSelectedDeck] = useState<string>('All');
  const [studyAll, setStudyAll] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);

  const [showCreator, setShowCreator] = useState(false);
  const [topicInput, setTopicInput] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [cardCount, setCardCount] = useState(8);
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [manualFront, setManualFront] = useState('');
  const [manualBack, setManualBack] = useState('');
  const [manualDeck, setManualDeck] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const decks = useMemo(() => {
    const names = Array.from(new Set(cards.map((c) => c.deck))).sort();
    return ['All', ...names];
  }, [cards]);

  const deckCards = useMemo(() => {
    return selectedDeck === 'All'
      ? cards
      : cards.filter((c) => c.deck === selectedDeck);
  }, [cards, selectedDeck]);

  const now = Date.now();
  const dueCards = useMemo(
    () => deckCards.filter((c) => c.nextReviewAt <= now),
    [deckCards, now]
  );

  const reviewQueue = studyAll ? deckCards : dueCards;
  const activeCard =
    reviewQueue.length > 0 ? reviewQueue[cardIndex % reviewQueue.length] : null;

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError('Please upload an image or PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Please keep uploads under 10 MB.');
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        resolve(res.split(',')[1] || '');
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    setAttachment({
      id: createId(),
      name: file.name,
      mimeType: file.type,
      dataBase64: base64,
      sizeBytes: file.size,
    });
    setError(null);
  };

  const handleGenerate = async () => {
    if (!topicInput.trim() && !sourceText.trim() && !attachment) {
      setError('Enter a topic, paste notes, or attach a PDF/photo first.');
      return;
    }
    setIsGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/flashcards/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicInput.trim(),
          sourceText: sourceText.trim(),
          attachments: attachment
            ? [{ mimeType: attachment.mimeType, dataBase64: attachment.dataBase64, name: attachment.name }]
            : [],
          count: cardCount,
          language: preferredLanguage,
        }),
      });
      const data = (await res.json()) as {
        deck?: string;
        cards?: Array<{ front: string; back: string }>;
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.cards)) {
        throw new Error(data.error || 'Could not generate flashcards.');
      }

      const deckName = (data.deck || topicInput || 'Study Deck').trim();
      const createdAt = Date.now();
      const generated: Flashcard[] = data.cards.map((item) => ({
        id: createId(),
        deck: deckName,
        front: item.front,
        back: item.back,
        intervalDays: 0,
        ease: 2.5,
        reps: 0,
        lapses: 0,
        nextReviewAt: createdAt,
        createdAt,
      }));
      onAddCards(generated);
      setSelectedDeck(deckName);
      setStudyAll(false);
      setCardIndex(0);
      setIsFlipped(false);
      setTopicInput('');
      setSourceText('');
      setAttachment(null);
      setShowCreator(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleManualAdd = () => {
    if (!manualFront.trim() || !manualBack.trim()) return;
    const deckName = manualDeck.trim() || (selectedDeck !== 'All' ? selectedDeck : 'General');
    const createdAt = Date.now();
    onAddCards([
      {
        id: createId(),
        deck: deckName,
        front: manualFront.trim(),
        back: manualBack.trim(),
        intervalDays: 0,
        ease: 2.5,
        reps: 0,
        lapses: 0,
        nextReviewAt: createdAt,
        createdAt,
      },
    ]);
    setManualFront('');
    setManualBack('');
    setShowManualForm(false);
    setSelectedDeck(deckName);
  };

  const handleRate = (rating: Rating) => {
    if (!activeCard) return;
    const updates = scheduleNextReview(activeCard, rating);
    onUpdateCard(activeCard.id, updates);
    onCardReviewed();
    setIsFlipped(false);
    setCardIndex((prev) => (reviewQueue.length <= 1 ? 0 : (prev + 1) % reviewQueue.length));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 custom-scrollbar">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Flashcards & Spaced Repetition
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Flip cards to test active recall. Missed cards return sooner; mastered ones space out automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowManualForm((v) => !v);
                setShowCreator(false);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.97] dark:border-white/10 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              <span>Add Card</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreator((v) => !v);
                setShowManualForm(false);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97]"
            >
              <Sparkles className="h-4 w-4" />
              <span>AI Generate Deck</span>
            </button>
          </div>
        </div>

        {/* AI Generator Panel */}
        <AnimatePresence>
          {showCreator && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={THEME.motion.springSnappy}
              className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-md dark:border-white/10 dark:bg-slate-900/90"
            >
              <div className="flex items-center justify-between pb-3">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Generate Flashcards from Topic, Notes, or PDF
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreator(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="Topic (e.g., Cell Biology, Organic Chemistry)"
                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none sm:col-span-2 dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <select
                    value={cardCount}
                    onChange={(e) => setCardCount(Number(e.target.value))}
                    aria-label="Number of cards"
                    className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={5}>5 cards</option>
                    <option value={8}>8 cards</option>
                    <option value={12}>12 cards</option>
                    <option value={16}>16 cards</option>
                  </select>
                </div>

                <textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  rows={3}
                  placeholder="Optional: paste lecture notes, formulas, or vocabulary list..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => void handleFilePick(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-950 dark:text-slate-300"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>Attach Notes / PDF</span>
                    </button>
                    {attachment && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        <span className="max-w-[160px] truncate">{attachment.name}</span>
                        <button
                          type="button"
                          onClick={() => setAttachment(null)}
                          aria-label="Remove attachment"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void handleGenerate()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Generating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Create Deck</span>
                      </>
                    )}
                  </button>
                </div>

                {error && (
                  <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Manual Card Creator */}
        <AnimatePresence>
          {showManualForm && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={THEME.motion.springSnappy}
              className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-md dark:border-white/10 dark:bg-slate-900/90"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={manualDeck}
                  onChange={(e) => setManualDeck(e.target.value)}
                  placeholder="Deck name (e.g., Physics)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-white/10 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={manualFront}
                  onChange={(e) => setManualFront(e.target.value)}
                  placeholder="Front (Question or Term)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-white/10 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={manualBack}
                  onChange={(e) => setManualBack(e.target.value)}
                  placeholder="Back (Answer or Definition)"
                  className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-white/10 dark:bg-slate-950"
                />
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleManualAdd}
                  className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save Card
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Deck Filter & Mode Bar */}
        {cards.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {decks.map((deck) => {
                const active = selectedDeck === deck;
                return (
                  <button
                    key={deck}
                    type="button"
                    onClick={() => {
                      setSelectedDeck(deck);
                      setCardIndex(0);
                      setIsFlipped(false);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {deck}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {dueCards.length} due · {deckCards.length} total
              </span>
              <button
                type="button"
                onClick={() => {
                  setStudyAll((v) => !v);
                  setCardIndex(0);
                  setIsFlipped(false);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-indigo-600 hover:bg-indigo-50 dark:border-white/10 dark:bg-slate-900 dark:text-cyan-400"
              >
                {studyAll ? 'Due Cards Only' : 'Practice All Cards'}
              </button>
            </div>
          </div>
        )}

        {/* Active 3D Flip Card Stage */}
        {cards.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-white/15 dark:bg-slate-900/50">
            <Layers className="mx-auto h-10 w-10 text-indigo-500" />
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              No flashcards yet
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Generate a deck from any topic, paste your notes, upload a PDF, or click &ldquo;Make Flashcards&rdquo; under any AI answer in chat.
            </p>
            <button
              type="button"
              onClick={() => setShowCreator(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              <span>Generate Your First Deck</span>
            </button>
          </div>
        ) : activeCard ? (
          <div className="space-y-4">
            <div className="perspective-1000 mx-auto w-full max-w-2xl">
              <button
                type="button"
                onClick={() => setIsFlipped((f) => !f)}
                aria-label={isFlipped ? 'Show question side' : 'Flip card to reveal answer'}
                className="relative block h-72 w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-3xl"
              >
                <div
                  className={`transform-style-3d relative h-full w-full transition-transform duration-500 ease-out ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-lg shadow-slate-900/5 dark:border-white/10 dark:bg-slate-900">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-400 dark:text-slate-500">
                      <span>{activeCard.deck} · Question</span>
                      <span className="tabular-nums">
                        {(cardIndex % reviewQueue.length) + 1} / {reviewQueue.length}
                      </span>
                    </div>
                    <div className="my-auto text-center text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl dark:text-slate-100">
                      {activeCard.front}
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-cyan-400">
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>Click card to flip</span>
                    </div>
                  </div>

                  {/* Back */}
                  <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-6 shadow-lg dark:border-indigo-500/30 dark:from-indigo-950/60 dark:via-slate-900 dark:to-cyan-950/40">
                    <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-cyan-400">
                      <span>{activeCard.deck} · Answer</span>
                      <span className="tabular-nums">
                        {activeCard.reps > 0 ? `Reviewed ${activeCard.reps}×` : 'New card'}
                      </span>
                    </div>
                    <div className="my-auto text-center text-base font-medium leading-relaxed text-slate-800 sm:text-lg dark:text-slate-100">
                      {activeCard.back}
                    </div>
                    <div className="text-center text-xs text-slate-500 dark:text-slate-400">
                      How well did you remember this?
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Spaced Repetition Rating Buttons */}
            <div className="mx-auto grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => handleRate('again')}
                className="rounded-2xl border border-red-200 bg-red-50/80 px-3 py-3 text-center transition-all hover:bg-red-100 active:scale-[0.97] dark:border-red-900/50 dark:bg-red-950/40 dark:hover:bg-red-950/70"
              >
                <div className="text-xs font-bold text-red-700 dark:text-red-300">
                  Missed
                </div>
                <div className="mt-0.5 text-[11px] text-red-600/80 dark:text-red-400">
                  Repeat soon
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleRate('hard')}
                className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-3 text-center transition-all hover:bg-amber-100 active:scale-[0.97] dark:border-amber-900/50 dark:bg-amber-950/40 dark:hover:bg-amber-950/70"
              >
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  Hard
                </div>
                <div className="mt-0.5 text-[11px] text-amber-600/80 dark:text-amber-400">
                  1 day
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleRate('good')}
                className="rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3 py-3 text-center transition-all hover:bg-indigo-100 active:scale-[0.97] dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:hover:bg-indigo-500/30"
              >
                <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  Good
                </div>
                <div className="mt-0.5 text-[11px] text-indigo-600/80 dark:text-indigo-300">
                  {activeCard.reps === 0 ? '1 day' : activeCard.reps === 1 ? '3 days' : `${Math.max(2, Math.round(activeCard.intervalDays * activeCard.ease))} days`}
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleRate('easy')}
                className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3 py-3 text-center transition-all hover:bg-emerald-100 active:scale-[0.97] dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70"
              >
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Easy
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-600/80 dark:text-emerald-400">
                  {activeCard.reps === 0 ? '4 days' : `${Math.max(4, Math.round(activeCard.intervalDays * activeCard.ease * 1.35))} days`}
                </div>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-emerald-200/80 bg-emerald-50/60 p-8 text-center dark:border-emerald-900/40 dark:bg-emerald-950/30">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
            <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-slate-100">
              All caught up for now!
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              You have reviewed every due card in this deck. Come back later or practice all cards anytime.
            </p>
            <button
              type="button"
              onClick={() => setStudyAll(true)}
              className="mt-4 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              Practice All {deckCards.length} Cards Anyway
            </button>
          </div>
        )}

        {/* Card Library List */}
        {deckCards.length > 0 && (
          <div className="pt-2">
            <h2 className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Cards in {selectedDeck === 'All' ? 'All Decks' : selectedDeck} ({deckCards.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {deckCards.map((card) => (
                <div
                  key={card.id}
                  className="group flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-white/10 dark:bg-slate-900/75"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                      {card.deck} · {card.intervalDays > 0 ? `Next in ${card.intervalDays}d` : 'Due now'}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {card.front}
                    </div>
                    <div className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {card.back}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(card.id)}
                    aria-label="Delete flashcard"
                    className="rounded-lg p-1.5 text-slate-400 opacity-75 transition-colors hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
