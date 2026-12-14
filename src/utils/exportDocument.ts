import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\u0980-\u09FF\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48);
  return cleaned || 'studentStudy_document';
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseInlineRuns(text: string): TextRun[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return new TextRun({ text: part.slice(2, -2), bold: true });
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return new TextRun({ text: part.slice(1, -1), font: 'Courier New' });
      }
      return new TextRun({ text: part });
    });
}

function parseMarkdownTable(lines: string[], startIndex: number): { rows: string[][]; nextIndex: number } {
  const rows: string[][] = [];
  let i = startIndex;
  while (i < lines.length && lines[i].trim().startsWith('|')) {
    const raw = lines[i].trim();
    const isSeparator = /^\|?[\s:-]+\|[\s|:-]*$/.test(raw);
    if (!isSeparator) {
      const cells = raw
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      rows.push(cells);
    }
    i++;
  }
  return { rows, nextIndex: i };
}

export async function exportAsWord(content: string, title = 'studentStudy Notes'): Promise<void> {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
    }),
  ];

  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: codeLines.join('\n'),
              font: 'Courier New',
              size: 20,
            }),
          ],
          spacing: { before: 120, after: 120 },
        })
      );
      continue;
    }

    if (trimmed.startsWith('|')) {
      const { rows, nextIndex } = parseMarkdownTable(lines, i);
      if (rows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: rows.map(
              (row, rIdx) =>
                new TableRow({
                  children: row.map(
                    (cell) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: cell,
                                bold: rIdx === 0,
                              }),
                            ],
                          }),
                        ],
                      })
                  ),
                })
            ),
          })
        );
      }
      i = nextIndex;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(4),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
        })
      );
    } else if (trimmed.startsWith('## ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(3),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 100 },
        })
      );
    } else if (trimmed.startsWith('# ')) {
      children.push(
        new Paragraph({
          text: trimmed.slice(2),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
        })
      );
    } else if (/^[-*+]\s+/.test(trimmed)) {
      children.push(
        new Paragraph({
          children: parseInlineRuns(trimmed.replace(/^[-*+]\s+/, '')),
          bullet: { level: 0 },
          spacing: { after: 60 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: parseInlineRuns(trimmed),
          spacing: { after: 100 },
        })
      );
    }

    i++;
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFileName(title)}.docx`);
}

function fallbackSpreadsheetStructure(content: string, title: string) {
  const lines = content.split('\n');
  const firstTableIdx = lines.findIndex((l) => l.trim().startsWith('|'));
  if (firstTableIdx >= 0) {
    const { rows } = parseMarkdownTable(lines, firstTableIdx);
    if (rows.length >= 2) {
      return {
        sheetName: 'StudySheet',
        title,
        headers: rows[0],
        rows: rows.slice(1),
      };
    }
  }

  const points = lines
    .map((l) => l.replace(/^#+\s*/, '').replace(/^[-*+]\s+/, '').trim())
    .filter(Boolean);

  return {
    sheetName: 'Notes',
    title,
    headers: ['Item #', 'Content'],
    rows: points.map((p, idx) => [String(idx + 1), p]),
  };
}

export async function exportAsExcel(
  content: string,
  title = 'studentStudy Sheet'
): Promise<void> {
  let structured: {
    sheetName: string;
    title: string;
    headers: string[];
    rows: string[][];
  } | null = null;

  try {
    const res = await fetch('/api/document/structure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, format: 'xlsx', titleHint: title }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.headers) && Array.isArray(data?.rows)) {
        structured = data;
      }
    }
  } catch {
    // Fallback to deterministic parser
  }

  const sheetData = structured ?? fallbackSpreadsheetStructure(content, title);
  const aoa: Array<Array<string | number>> = [
    [sheetData.title || title],
    [],
    sheetData.headers,
    ...sheetData.rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Convert "=..." strings into live Excel formula cells and numeric strings into numbers
  for (let r = 2; r < aoa.length; r++) {
    const row = aoa[r];
    for (let c = 0; c < row.length; c++) {
      const val = row[c];
      const addr = XLSX.utils.encode_cell({ r, c });
      if (typeof val === 'string' && val.trim().startsWith('=')) {
        ws[addr] = { t: 'n', f: val.trim().slice(1) };
      } else if (typeof val === 'string' && /^-?\d+(\.\d+)?$/.test(val.trim())) {
        ws[addr] = { t: 'n', v: Number(val.trim()) };
      }
    }
  }

  const colCount = Math.max(
    sheetData.headers.length,
    ...sheetData.rows.map((r) => r.length),
    2
  );
  ws['!cols'] = Array.from({ length: colCount }, (_, colIdx) => {
    const maxLen = Math.max(
      String(sheetData.headers[colIdx] ?? '').length,
      ...sheetData.rows.map((r) => String(r[colIdx] ?? '').length),
      14
    );
    return { wch: Math.min(maxLen + 4, 48) };
  });

  const wb = XLSX.utils.book_new();
  const safeSheetName = (sheetData.sheetName || 'Sheet1')
    .replace(/[\\/?*[\]:]/g, '')
    .slice(0, 31) || 'Sheet1';
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `${sanitizeFileName(sheetData.title || title)}.xlsx`);
}

function fallbackSlideStructure(content: string, title: string) {
  const lines = content.split('\n');
  const slides: Array<{ title: string; bullets: string[] }> = [];
  let currentTitle = 'Key Takeaways';
  let currentBullets: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#{1,3}\s+/.test(line)) {
      if (currentBullets.length > 0) {
        slides.push({ title: currentTitle, bullets: currentBullets.slice(0, 5) });
      }
      currentTitle = line.replace(/^#{1,3}\s+/, '').trim();
      currentBullets = [];
    } else {
      const clean = line
        .replace(/^[-*+]\s+/, '')
        .replace(/^\d+\.\s+/, '')
        .replace(/[*_`]/g, '')
        .trim();
      if (clean) currentBullets.push(clean);
    }
  }

  if (currentBullets.length > 0) {
    for (let i = 0; i < currentBullets.length; i += 5) {
      slides.push({
        title: i === 0 ? currentTitle : `${currentTitle} (cont.)`,
        bullets: currentBullets.slice(i, i + 5),
      });
    }
  }

  if (slides.length === 0) {
    slides.push({
      title: 'Summary',
      bullets: [content.slice(0, 200)],
    });
  }

  return {
    deckTitle: title,
    deckSubtitle: 'Created with studentStudy',
    slides,
  };
}

export async function exportAsPowerPoint(
  content: string,
  title = 'studentStudy Presentation'
): Promise<void> {
  let structured: {
    deckTitle: string;
    deckSubtitle: string;
    slides: Array<{ title: string; bullets: string[] }>;
  } | null = null;

  try {
    const res = await fetch('/api/document/structure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, format: 'pptx', titleHint: title }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.slides) && data.slides.length > 0) {
        structured = data;
      }
    }
  } catch {
    // Fallback to deterministic parser
  }

  const deck = structured ?? fallbackSlideStructure(content, title);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = deck.deckTitle || title;

  // Title slide
  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: '0F172A' };
  titleSlide.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 1.5,
    w: 0.9,
    h: 0.08,
    fill: { color: '3B82F6' },
  });
  titleSlide.addText(deck.deckTitle || title, {
    x: 0.7,
    y: 1.8,
    w: 11.5,
    h: 1.6,
    fontSize: 34,
    bold: true,
    color: 'F8FAFC',
    fontFace: 'Arial',
  });
  titleSlide.addText(deck.deckSubtitle || 'Study & Presentation Deck', {
    x: 0.7,
    y: 3.5,
    w: 11.5,
    h: 0.8,
    fontSize: 16,
    color: '94A3B8',
    fontFace: 'Arial',
  });

  // Content slides
  deck.slides.forEach((slideItem, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'F8FAFC' };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.33,
      h: 0.12,
      fill: { color: '2563EB' },
    });

    slide.addText(slideItem.title, {
      x: 0.7,
      y: 0.5,
      w: 11.9,
      h: 0.8,
      fontSize: 24,
      bold: true,
      color: '0F172A',
      fontFace: 'Arial',
    });

    const bulletLines = (slideItem.bullets || []).map((b) => ({
      text: b,
      options: {
        bullet: { indent: 18 },
        breakLine: true,
        paraSpaceAfter: 12,
      },
    }));

    slide.addText(bulletLines, {
      x: 0.8,
      y: 1.5,
      w: 11.6,
      h: 5.0,
      fontSize: 17,
      color: '334155',
      valign: 'top',
      fontFace: 'Arial',
    });

    slide.addText(`${idx + 2}`, {
      x: 12.2,
      y: 7.05,
      w: 0.6,
      h: 0.3,
      fontSize: 10,
      color: '94A3B8',
      align: 'right',
    });
  });

  await pptx.writeFile({
    fileName: `${sanitizeFileName(deck.deckTitle || title)}.pptx`,
  });
}

export function exportAsPdf(content: string, title = 'studentStudy Notes'): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(title, maxWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 12;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  const lines = content.split('\n');
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y += 8;
      continue;
    }

    const isHeading = /^#{1,3}\s+/.test(trimmed);
    const cleanText = trimmed
      .replace(/^#{1,6}\s+/, '')
      .replace(/[*_`]/g, '');

    doc.setFont('helvetica', isHeading ? 'bold' : 'normal');
    doc.setFontSize(isHeading ? 13 : 11);
    const lineHeight = isHeading ? 18 : 16;

    const wrapped = doc.splitTextToSize(cleanText, maxWidth) as string[];
    for (const wLine of wrapped) {
      if (y + lineHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(wLine, margin, y);
      y += lineHeight;
    }
    if (isHeading) y += 4;
  }

  doc.save(`${sanitizeFileName(title)}.pdf`);
}

export function exportAsMarkdown(content: string, title = 'studentStudy_note'): void {
  const blob = new Blob([`# ${title}\n\n${content}`], {
    type: 'text/markdown;charset=utf-8',
  });
  triggerDownload(blob, `${sanitizeFileName(title)}.md`);
}
