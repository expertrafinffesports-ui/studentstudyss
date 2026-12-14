export interface DetectedLanguage {
  bcp47: string;
  label: string;
}

export function detectLanguage(text: string): DetectedLanguage {
  const sample = text.slice(0, 600);

  if (/[\u0980-\u09FF]/.test(sample)) {
    return { bcp47: 'bn-BD', label: 'Bengali' };
  }
  if (/[\u0900-\u097F]/.test(sample)) {
    return { bcp47: 'hi-IN', label: 'Hindi' };
  }
  if (/[\u0600-\u06FF]/.test(sample)) {
    return { bcp47: 'ar-SA', label: 'Arabic' };
  }
  if (/[\u3040-\u30FF]/.test(sample)) {
    return { bcp47: 'ja-JP', label: 'Japanese' };
  }
  if (/[\uAC00-\uD7AF]/.test(sample)) {
    return { bcp47: 'ko-KR', label: 'Korean' };
  }
  if (/[\u4E00-\u9FFF]/.test(sample)) {
    return { bcp47: 'zh-CN', label: 'Chinese' };
  }
  if (/[\u0400-\u04FF]/.test(sample)) {
    return { bcp47: 'ru-RU', label: 'Russian' };
  }

  const lower = ` ${sample.toLowerCase()} `;
  if (/[ñ¿¡áéíóú]/.test(sample) && /\b(el|la|de|que|para|como)\b/.test(lower)) {
    return { bcp47: 'es-ES', label: 'Spanish' };
  }
  if (/[àâçéèêëîïôùûü]/.test(sample) && /\b(le|la|les|de|et|est|pour)\b/.test(lower)) {
    return { bcp47: 'fr-FR', label: 'French' };
  }
  if (/[äöüß]/.test(sample) && /\b(der|die|das|und|ist|für)\b/.test(lower)) {
    return { bcp47: 'de-DE', label: 'German' };
  }
  if (/\b(ami|tumi|apni|korbo|korte|bujhte|ekhon|valo|bhalo|amar|tomar)\b/.test(lower)) {
    return { bcp47: 'en-US', label: 'Banglish / English' };
  }

  return { bcp47: 'en-US', label: 'English' };
}

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\|/g, ' ')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
