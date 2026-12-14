import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Table2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { THEME } from '../styles/theme';
import {
  exportAsExcel,
  exportAsMarkdown,
  exportAsPdf,
  exportAsPowerPoint,
  exportAsWord,
} from '../utils/exportDocument';

interface ExportMenuProps {
  content: string;
  titleHint?: string;
  includeMarkdown?: boolean;
  onGoogleSheetsExported?: () => void;
}

type ExportFormat = 'docx' | 'xlsx' | 'gsheets' | 'pptx' | 'pdf' | 'md';

export function ExportMenu({
  content,
  titleHint = 'studentStudy Document',
  includeMarkdown = false,
  onGoogleSheetsExported,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleExport = async (format: ExportFormat) => {
    setExporting(format);
    setOpen(false);
    try {
      if (format === 'docx') {
        await exportAsWord(content, titleHint);
      } else if (format === 'xlsx') {
        await exportAsExcel(content, titleHint);
      } else if (format === 'gsheets') {
        await exportAsExcel(content, `${titleHint} - Google Sheets`);
        onGoogleSheetsExported?.();
      } else if (format === 'pptx') {
        await exportAsPowerPoint(content, titleHint);
      } else if (format === 'pdf') {
        exportAsPdf(content, titleHint);
      } else if (format === 'md') {
        exportAsMarkdown(content, titleHint);
      }
    } finally {
      setExporting(null);
    }
  };

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={exporting !== null}
        className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-all hover:bg-slate-200/60 hover:text-slate-900 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100 whitespace-nowrap"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {exporting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        <span>{exporting ? 'Creating file...' : 'Download as'}</span>
        <ChevronDown
          className={`h-3 w-3 opacity-70 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.94, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 6 }}
            transition={THEME.motion.springSnappy}
            className="absolute left-0 bottom-full z-30 mb-2 w-56 origin-bottom-left rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-xl shadow-slate-900/10 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/95 dark:shadow-black/40"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleExport('docx')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <FileText className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Word (.docx)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleExport('xlsx')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleExport('gsheets')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Table2 className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
              <span>Google Sheets (.xlsx)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleExport('pptx')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Presentation className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>PowerPoint (.pptx)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleExport('pdf')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <FileText className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>PDF (.pdf)</span>
            </button>

            {includeMarkdown && (
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleExport('md')}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <FileText className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Markdown (.md)</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
