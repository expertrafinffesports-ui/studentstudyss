import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  Image as ImageIcon,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { GalleryVisual, VisualKind } from '../types/chat';
import { THEME } from '../styles/theme';
import { createId } from '../utils/storage';

interface StudioGalleryPanelProps {
  gallery: GalleryVisual[];
  onSaveVisual: (visual: GalleryVisual) => void;
  onDeleteVisual: (id: string) => void;
}

const KINDS: Array<{ id: VisualKind; label: string }> = [
  { id: 'diagram', label: 'Labeled Diagram' },
  { id: 'mindmap', label: 'Mind Map' },
  { id: 'flowchart', label: 'Flowchart' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'chart', label: 'Chart / Graph' },
];

const STYLES = [
  'Clean minimal textbook',
  'Structured infographic',
  'Color-coded study sheet',
];

const RATIOS: Array<{ id: GalleryVisual['aspectRatio']; label: string }> = [
  { id: '1:1', label: 'Square (1:1)' },
  { id: '3:4', label: 'Portrait (3:4)' },
  { id: '16:9', label: 'Landscape (16:9)' },
];

function svgToDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

async function downloadSvgAsPng(visual: GalleryVisual) {
  const img = new window.Image();
  const uri = svgToDataUri(visual.svgMarkup);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render SVG'));
    img.src = uri;
  });

  const width =
    visual.aspectRatio === '16:9' ? 1200 : visual.aspectRatio === '3:4' ? 750 : 800;
  const height =
    visual.aspectRatio === '16:9' ? 675 : visual.aspectRatio === '3:4' ? 1000 : 800;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${visual.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'study-visual'}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadRawSvg(visual: GalleryVisual) {
  const blob = new Blob([visual.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${visual.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'study-visual'}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function StudioGalleryPanel({
  gallery,
  onSaveVisual,
  onDeleteVisual,
}: StudioGalleryPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [kind, setKind] = useState<VisualKind>('diagram');
  const [aspectRatio, setAspectRatio] = useState<GalleryVisual['aspectRatio']>('16:9');
  const [style, setStyle] = useState(STYLES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refusalNotice, setRefusalNotice] = useState<string | null>(null);
  const [activeVisual, setActiveVisual] = useState<GalleryVisual | null>(
    gallery[0] ?? null
  );
  const [previewModal, setPreviewModal] = useState<GalleryVisual | null>(null);

  const generateVisual = async (overridePrompt?: string) => {
    const cleanPrompt = (overridePrompt ?? prompt).trim();
    if (!cleanPrompt) {
      setError('Describe the diagram, mind map, flowchart, or timeline you want to create.');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setRefusalNotice(null);

    try {
      const res = await fetch('/api/diagram/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: cleanPrompt,
          kind,
          aspectRatio,
          style,
        }),
      });
      const data = (await res.json()) as {
        safeRefusal?: string;
        title?: string;
        enhancedPrompt?: string;
        svgMarkup?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Could not generate visual.');
      }

      if (data.safeRefusal) {
        setRefusalNotice(data.safeRefusal);
        return;
      }

      if (!data.svgMarkup) {
        throw new Error('Empty visual received. Please try rephrasing.');
      }

      const created: GalleryVisual = {
        id: createId(),
        title: data.title || 'Study Visual',
        prompt: cleanPrompt,
        enhancedPrompt: data.enhancedPrompt || cleanPrompt,
        kind,
        aspectRatio,
        svgMarkup: data.svgMarkup,
        createdAt: Date.now(),
      };
      onSaveVisual(created);
      setActiveVisual(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 custom-scrollbar">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Study Visuals Studio & Gallery
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Turn short study ideas into crisp labeled diagrams, mind maps, flowcharts, timelines, and charts.
          </p>
        </div>

        {/* Honest Capability Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/70 bg-indigo-50/70 px-4 py-3 text-xs leading-relaxed text-indigo-900 dark:border-indigo-500/20 dark:bg-indigo-950/30 dark:text-indigo-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-cyan-400" />
          <div>
            <strong>Educational Vector Visuals are active:</strong> generate and download SVG or PNG study diagrams, mind maps, flowcharts, and timelines. Photorealistic AI image generation and Veo AI video generation require a billing-enabled Gemini API key in Settings &gt; Secrets.
          </div>
        </div>

        {/* Creator Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/85">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="visual-prompt"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                What do you want to visualize?
              </label>
              <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="visual-prompt"
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isGenerating) {
                      void generateVisual();
                    }
                  }}
                  placeholder="e.g., Photosynthesis light and Calvin cycle, or WW2 key events timeline"
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void generateVisual()}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Designing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Create Visual</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Visual Type
                </span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as VisualKind)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-white/10 dark:bg-slate-950 dark:text-slate-200"
                >
                  {KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Style
                </span>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-white/10 dark:bg-slate-950 dark:text-slate-200"
                >
                  {STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Aspect Ratio
                </span>
                <select
                  value={aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(e.target.value as GalleryVisual['aspectRatio'])
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-white/10 dark:bg-slate-950 dark:text-slate-200"
                >
                  {RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            )}

            {refusalNotice && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{refusalNotice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Loading Shimmer or Active Result Card */}
        {isGenerating ? (
          <div className="skeleton-shimmer flex h-80 flex-col items-center justify-center rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-indigo-50/70 via-white to-cyan-50/70 p-8 dark:border-indigo-500/20 dark:from-indigo-950/30 dark:via-slate-900 dark:to-cyan-950/20">
            <Sparkles className="h-8 w-8 animate-pulse text-indigo-500" />
            <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Enhancing prompt and composing labeled study diagram...
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Arranging nodes, connectors, and typography
            </p>
          </div>
        ) : activeVisual ? (
          <motion.div
            key={activeVisual.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={THEME.motion.springSnappy}
            className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-md dark:border-white/10 dark:bg-slate-900/85"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeVisual.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Enhanced prompt: {activeVisual.enhancedPrompt}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void downloadSvgAsPng(activeVisual)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadRawSvg(activeVisual)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrompt(activeVisual.prompt);
                    void generateVisual(activeVisual.prompt);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrompt(activeVisual.enhancedPrompt)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Prompt</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 dark:border-white/10">
              <img
                src={svgToDataUri(activeVisual.svgMarkup)}
                alt={activeVisual.title}
                className="mx-auto max-h-[520px] w-full object-contain"
              />
            </div>
          </motion.div>
        ) : null}

        {/* Saved Gallery Grid */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <ImageIcon className="h-4 w-4" />
            <span>Saved Visuals Gallery ({gallery.length})</span>
          </h2>

          {gallery.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              Your generated study diagrams, mind maps, and timelines will appear here.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.map((item) => (
                <div
                  key={item.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewModal(item)}
                    className="block aspect-video w-full overflow-hidden bg-slate-50"
                  >
                    <img
                      src={svgToDataUri(item.svgMarkup)}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="text-[11px] capitalize text-slate-400">
                        {item.kind} · {item.aspectRatio}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void downloadSvgAsPng(item)}
                        aria-label={`Download ${item.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-white/10"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteVisual(item.id);
                          if (activeVisual?.id === item.id) setActiveVisual(null);
                        }}
                        aria-label={`Delete ${item.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Preview Lightbox */}
      <AnimatePresence>
        {previewModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewModal(null)}
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 max-h-[90dvh] w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-white p-4 shadow-2xl dark:bg-slate-900"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {previewModal.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <img
                src={svgToDataUri(previewModal.svgMarkup)}
                alt={previewModal.title}
                className="max-h-[75dvh] w-full rounded-2xl object-contain"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
