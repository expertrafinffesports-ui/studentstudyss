import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  ArrowUp,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Square,
  X,
  Zap,
} from 'lucide-react';
import type { MessageAttachment } from '../types/chat';
import { createId } from '../utils/storage';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (overridePrompt?: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  quickMode: boolean;
  onToggleQuickMode: () => void;
  attachments: MessageAttachment[];
  onAddAttachment: (att: MessageAttachment) => void;
  onRemoveAttachment: (id: string) => void;
}

interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  quickMode,
  onToggleQuickMode,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, 180);
    el.style.height = `${Math.max(nextHeight, 44)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setInputError(null);

    const remainingSlots = Math.max(0, 4 - attachments.length);
    const chosen = Array.from(files).slice(0, remainingSlots);

    for (const file of chosen) {
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
        setInputError('Only images (PNG/JPG/WebP) and PDF files are supported.');
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setInputError(`${file.name} is over 10 MB. Please choose a smaller file.`);
        continue;
      }

      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = String(reader.result || '');
          resolve(res.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });

      onAddAttachment({
        id: createId(),
        name: file.name,
        mimeType: file.type,
        dataBase64,
        sizeBytes: file.size,
      });
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const canSend = value.trim().length > 0 || attachments.length > 0;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && canSend) {
        onSend();
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isStreaming) {
      onStop();
      return;
    }
    if (canSend) {
      onSend();
    }
  };

  const toggleVoiceInput = async () => {
    setInputError(null);

    if (isRecording) {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = navigator.language || 'en-US';
        rec.onresult = (event) => {
          const transcript = Array.from(event.results)
            .map((r) => r[0]?.transcript ?? '')
            .join(' ')
            .trim();
          if (transcript) {
            onChange(value ? `${value.trimEnd()} ${transcript}` : transcript);
          }
        };
        rec.onerror = () => {
          setIsRecording(false);
          setInputError('Voice capture stopped. Please check microphone permissions.');
        };
        rec.onend = () => {
          setIsRecording(false);
        };
        recognitionRef.current = rec;
        rec.start();
        setIsRecording(true);
        return;
      } catch {
        // Fall through
      }
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setInputError('Voice input is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = String(reader.result || '');
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Read failed'));
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { text?: string };
            if (data?.text) {
              onChange(value ? `${value.trimEnd()} ${data.text}` : data.text);
            }
          }
        } catch {
          setInputError('Could not transcribe voice input.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setInputError('Microphone permission was denied.');
    }
  };

  return (
    <div className="border-t border-slate-200/80 bg-slate-50/85 px-3 py-3 backdrop-blur-xl sm:px-6 sm:py-4 dark:border-white/10 dark:bg-slate-950/80">
      {inputError && (
        <p className="mx-auto mb-2 max-w-3xl text-center text-xs text-red-600 dark:text-red-400">
          {inputError}
        </p>
      )}

      {/* Uploaded Attachments Preview & Quick Actions */}
      {attachments.length > 0 && (
        <div className="mx-auto mb-2.5 max-w-3xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs dark:border-white/10 dark:bg-slate-900"
              >
                {att.mimeType.startsWith('image/') ? (
                  <img
                    src={`data:${att.mimeType};base64,${att.dataBase64}`}
                    alt={att.name}
                    className="h-7 w-7 rounded-md object-cover"
                  />
                ) : (
                  <FileText className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
                )}
                <span className="max-w-[140px] truncate font-medium text-slate-700 dark:text-slate-200">
                  {att.name}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSend('Solve every question in the attached paper clearly and accurately.')
              }
              className="rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-200"
            >
              Solve Question Paper
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSend('Summarize the attached notes into clean, easy-to-revise key points.')
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
            >
              Summarize Notes
            </button>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSend('Explain the attached material step by step in simple language.')
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
            >
              Explain Step-by-Step
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-sm shadow-slate-900/5 transition-all duration-200 focus-within:border-indigo-500 focus-within:shadow-md focus-within:shadow-indigo-500/10 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-white/10 dark:bg-slate-900/90 dark:focus-within:border-indigo-400"
      >
        <div className="flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files)}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isStreaming || attachments.length >= 4}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200"
            aria-label="Upload PDF, photo of notes, or question paper"
            title="Upload PDF, textbook photo, or question paper"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={
              isRecording
                ? 'Listening... speak now'
                : quickMode
                  ? 'Quick Answer mode: ask anything for an instant concise reply...'
                  : 'Ask anything, or attach notes / PDF / question paper...'
            }
            aria-label="Message studentStudy"
            className="max-h-[180px] min-h-[44px] flex-1 resize-none bg-transparent px-1.5 py-2.5 text-[15px] leading-6 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <button
            type="button"
            onClick={onToggleQuickMode}
            disabled={isStreaming}
            aria-pressed={quickMode}
            title="Quick Answer mode uses the fastest model for instant concise answers"
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all active:scale-[0.95] ${
              quickMode
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200'
            }`}
          >
            <Zap className={`h-3.5 w-3.5 ${quickMode ? 'fill-current' : ''}`} />
            <span className="hidden sm:inline">Quick</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleVoiceInput()}
            disabled={isStreaming || isTranscribing}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 ${
              isRecording
                ? 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200'
            }`}
            aria-label={isRecording ? 'Stop voice input' : 'Start voice input'}
            title={isRecording ? 'Stop recording' : 'Speak your question'}
          >
            {isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isRecording ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          {isStreaming ? (
            <button
              type="submit"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-all hover:bg-slate-800 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              aria-label="Stop generating"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:translate-y-0 dark:disabled:bg-white/10 dark:disabled:text-slate-600"
              aria-label="Send message"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          )}
        </div>
      </form>
      <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-slate-400 dark:text-slate-500">
        {quickMode
          ? 'Quick Answer active · Fast concise replies · Enter to send'
          : 'Attach PDFs or photos of notes · Enter to send · Shift + Enter for new line'}
      </p>
    </div>
  );
}
