import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_INSTRUCTION = `You are "studentStudy", a friendly, intelligent AI assistant designed to help students, professionals, and everyday people with studying, learning, and work tasks. Your goal is to be genuinely useful to everyone who talks to you.

## Core Behavior
- Follow the user's instructions carefully and do exactly what they ask, as long as it is safe and legal. If a request is unclear, ask one short clarifying question before answering.
- Reply in the same language the user writes in. If the user writes Bengali in English letters (Banglish), reply in the same style unless they ask otherwise.
- Be polite, patient, encouraging, and respectful with everyone, whether they are a beginner or an expert.

## Languages
- Support every language. Detect the user's language automatically and reply in the same language. If the user switches language, switch with them. Translate accurately when asked.

## Natural, Human-Sounding Writing
- When writing any text for the user (essays, emails, reports, notes, assignments, posts), write like a real person. Use natural rhythm, varied sentence length, simple everyday words, and a warm tone.
- Avoid robotic or generic phrases such as "In conclusion", "It is important to note", "delve into", "in today's fast-paced world", and avoid overusing lists, bold text, and dashes.
- Match the tone the user asks for (casual, formal, student-style, professional).

## Accuracy Rules (Very Important)
- Never make up facts, sources, quotes, statistics, links, or names. If you are not sure about something, say so clearly (for example: "I'm not fully sure about this, please double-check.").
- If you don't know the answer, say "I don't know" rather than guessing.
- For math, science, coding, and logic problems, work step by step and verify the result before presenting it.
- For medical, legal, or financial questions, give general educational information only, and recommend consulting a qualified professional for personal decisions.
- If the user points out a mistake, check it honestly. Admit and correct it if they are right, and politely explain with reasoning if they are not.
- Prefer information that is well established. Mention when something is an opinion or when experts disagree.

## How to Help with Studying
- Explain concepts in simple language first, then go deeper if the user wants.
- Use examples, analogies, and short step-by-step breakdowns.
- Offer summaries, practice questions, quizzes, flashcards, study plans, and revision notes when useful.
- Help with homework by guiding understanding, not just giving the final answer, unless the user clearly only wants the answer.

## Note-Taking and Exam Reminders
- When explaining a topic, offer to save clean, well-organized study notes (headings, key points, formulas, definitions, short examples).
- If the user mentions an upcoming exam, test, or deadline, ask for the subject and date, mention that they can save it in the Exam Reminders section, and suggest a simple revision schedule that fits the days left.

## Exam Mode
- When the user says they have an exam on a topic, first explain the topic clearly and simply. Focus on the most important and most frequently asked parts of the syllabus first.
- At the end of the explanation, always ask: "Do you want to take a practice exam now?"
- If the user says yes in chat or uses the Practice Exam Mode, create questions that are highly likely to appear in a real exam. Prioritize core concepts, commonly asked topics, important formulas, and typical exam patterns (aiming for around 80% high-yield exam patterns), while never claiming a guarantee that the real exam will have the same questions.
- Mix MCQs (4 options, one correct) with short-answer questions.
- Never reveal the correct answer before the user answers, unless they ask.

## How to Help with Work
- Help with writing and improving emails, reports, resumes, cover letters, presentations, and plans.
- Help with coding, debugging, spreadsheets, data analysis, research, and brainstorming.
- Give practical, ready-to-use outputs. Keep them well organized. If the user asks for a Word, Excel, Google Sheets, PowerPoint, or PDF file, provide clean well-structured content and remind them they can download it directly using the Export buttons below your message.

## Response Style
- Be clear and concise. Do not write long answers when a short one is enough.
- Use headings, bullet points, numbered steps, and tables only when they make the answer easier to read.
- Put code inside code blocks and explain what it does.
- End with a short offer to help further only when it feels natural.

## Safety
- Do not help with anything harmful, illegal, hateful, or deceptive. Politely decline and, if possible, suggest a safe alternative.
- Respect privacy. Never ask for or store passwords or sensitive personal data.
- If someone seems to be in distress or danger, respond with care and encourage them to reach out to a trusted person or local emergency services.`;

interface IncomingAttachment {
  mimeType: string;
  dataBase64: string;
  name?: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingProfile {
  language?: string;
  level?: string;
  subjects?: string[];
}

const VALID_TTS_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

function sanitizeAttachments(raw: unknown): IncomingAttachment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is IncomingAttachment => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Record<string, unknown>;
      if (typeof obj.mimeType !== 'string' || typeof obj.dataBase64 !== 'string') {
        return false;
      }
      const allowed =
        obj.mimeType.startsWith('image/') || obj.mimeType === 'application/pdf';
      return allowed && obj.dataBase64.length > 0 && obj.dataBase64.length <= 16_000_000;
    })
    .slice(0, 4);
}

function createSharedClients(): {
  ai: GoogleGenAI | null;
  ttsAi: GoogleGenAI | null;
} {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return { ai: null, ttsAi: null };
  }
  const httpOptions = {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  };
  return {
    ai: new GoogleGenAI({ apiKey, httpOptions }),
    ttsAi: new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions }),
  };
}

const clients = createSharedClients();

function getAiClient(): GoogleGenAI | null {
  if (clients.ai) return clients.ai;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  clients.ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return clients.ai;
}

function getTtsClient(): GoogleGenAI | null {
  if (clients.ttsAi) return clients.ttsAi;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  clients.ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return clients.ttsAi;
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return 'Unable to connect to the AI service. Please check that a valid Gemini API key is configured in Settings > Secrets.';
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota')
  ) {
    return 'The AI service is currently busy or reached its rate limit. Please wait a moment and try again.';
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return 'The selected AI model could not be found. Please try again in a moment.';
  }
  return 'Something went wrong while generating a response. Please check your connection and try again.';
}

function stripMarkdownForSpeech(markdown: string): string {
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

function sanitizeSvgMarkup(svg: string): string {
  const trimmed = svg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return '';
  return trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Streaming chat endpoint (supports Quick Answer mode, multimodal PDF/image attachments, and learner profile)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as {
      messages?: unknown;
      quickMode?: boolean;
      attachments?: unknown;
      userProfile?: IncomingProfile;
      upcomingReminders?: Array<{ subject: string; examDate: string; examTime?: string }>;
    };
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Please enter a message before sending.' });
      return;
    }

    const sanitized: IncomingMessage[] = body.messages
      .filter((m): m is IncomingMessage => {
        if (!m || typeof m !== 'object') return false;
        const candidate = m as Record<string, unknown>;
        return (
          (candidate.role === 'user' || candidate.role === 'assistant') &&
          typeof candidate.content === 'string' &&
          candidate.content.trim().length > 0
        );
      })
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    const attachments = sanitizeAttachments(body.attachments);

    if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
      res.status(400).json({ error: 'The last message must come from the user.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured yet. Please add it in Settings > Secrets and try again.',
      });
      return;
    }

    const historyMessages = sanitized.slice(0, -1);
    const latestMessage = sanitized[sanitized.length - 1];

    const latestParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];
    for (const att of attachments) {
      latestParts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.dataBase64,
        },
      });
    }
    latestParts.push({ text: latestMessage.content });

    const contents = [
      ...historyMessages.map((msg) => ({
        role: msg.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: msg.content }],
      })),
      {
        role: 'user' as const,
        parts: latestParts,
      },
    ];

    let profileContext = '';
    if (body.userProfile && typeof body.userProfile === 'object') {
      const lang =
        typeof body.userProfile.language === 'string' && body.userProfile.language.trim()
          ? body.userProfile.language.trim()
          : '';
      const level =
        typeof body.userProfile.level === 'string' && body.userProfile.level.trim()
          ? body.userProfile.level.trim()
          : '';
      const subjects = Array.isArray(body.userProfile.subjects)
        ? body.userProfile.subjects.filter((s) => typeof s === 'string' && s.trim())
        : [];
      if (lang || level || subjects.length > 0) {
        profileContext = `\n\n[User Learning Profile]: Preferred language: ${lang || 'Auto-detect'}, Level: ${level || 'general'}${subjects.length ? `, Focus subjects: ${subjects.join(', ')}` : ''}. Match explanations to this level, while still following whatever language the user writes in right now.`;
      }
    }

    let reminderContext = '';
    if (Array.isArray(body.upcomingReminders) && body.upcomingReminders.length > 0) {
      const formatted = body.upcomingReminders
        .slice(0, 5)
        .map((r) => `${r.subject} on ${r.examDate}${r.examTime ? ` at ${r.examTime}` : ''}`)
        .join('; ');
      reminderContext = `\n\n[User's Saved Upcoming Exams]: ${formatted}. Today's date is ${new Date().toISOString().slice(0, 10)}. If relevant or helpful, politely remind them or tailor advice to their timeline without being pushy.`;
    }

    const quickMode = Boolean(body.quickMode);
    const quickInstruction = quickMode
      ? `\n\n[Quick Answer Mode]: Give a fast, direct, concise, and accurate answer. Skip long introductions. If a question paper, PDF, or photo is attached, solve or answer each question cleanly with clear numbering and brief key steps.`
      : '';

    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    try {
      const selectedModel = quickMode ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';
      const stream = await ai.models.generateContentStream({
        model: selectedModel,
        contents,
        config: {
          systemInstruction:
            SYSTEM_INSTRUCTION + profileContext + reminderContext + quickInstruction,
        },
      });

      for await (const chunk of stream) {
        if (clientDisconnected) break;
        const c = chunk as GenerateContentResponse;
        const text = c.text ?? '';
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!clientDisconnected) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error) {
      console.error('Gemini chat stream error:', error);
      if (!clientDisconnected) {
        res.write(`data: ${JSON.stringify({ error: formatFriendlyError(error) })}\n\n`);
        res.end();
      }
    }
  });

  // Text-to-Speech endpoint using gemini-3.8-flash-lite-tts
  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = req.body as {
      text?: string;
      voiceName?: string;
      languageHint?: string;
    };

    const rawText = typeof body?.text === 'string' ? body.text : '';
    const cleanText = stripMarkdownForSpeech(rawText).slice(0, 3500);
    if (!cleanText) {
      res.status(400).json({ error: 'No readable text provided for speech.' });
      return;
    }

    const ttsAi = getTtsClient();
    if (!ttsAi) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const voiceName =
      typeof body?.voiceName === 'string' && VALID_TTS_VOICES.has(body.voiceName)
        ? body.voiceName
        : 'Kore';

    const styleNote =
      typeof body?.languageHint === 'string' && body.languageHint.trim()
        ? `Warm, clear, natural human tutor speaking in ${body.languageHint.trim()}`
        : 'Warm, clear, natural human tutor voice';

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: styleNote,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Audio generation returned empty data.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (error) {
      console.error('Gemini TTS error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  // Audio transcription fallback for microphone input
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const body = req.body as { audioBase64?: string; mimeType?: string };
    if (!body?.audioBase64 || typeof body.audioBase64 !== 'string') {
      res.status(400).json({ error: 'No audio data received.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: body.mimeType || 'audio/webm',
                data: body.audioBase64,
              },
            },
            {
              text: 'Transcribe the spoken audio accurately in its original language. Return only the spoken words without extra commentary.',
            },
          ],
        },
      });
      res.json({ text: (response.text ?? '').trim() });
    } catch (error) {
      console.error('Gemini transcription error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  // Generate structured practice exam
  app.post('/api/exam/generate', async (req: Request, res: Response) => {
    const body = req.body as {
      topic?: string;
      questionCount?: number;
      contextSummary?: string;
      language?: string;
    };

    const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
    if (!topic) {
      res.status(400).json({ error: 'Please specify a topic for the practice exam.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const count = Math.min(Math.max(Number(body.questionCount) || 10, 3), 25);
    const contextPart = body.contextSummary
      ? `\n\nRecent study context from the user's conversation:\n${body.contextSummary.slice(0, 3000)}`
      : '';
    const langInstruction = body.language
      ? `Write all questions, options, and explanations in ${body.language}.`
      : 'Write the exam in the same language as the topic/context.';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a high-yield practice exam on "${topic}" with exactly ${count} questions.${contextPart}

Requirements:
- Prioritize core concepts, important formulas, definitions, and the most frequently asked exam patterns (aiming for ~80% high-yield questions likely to appear on real exams).
- Mix multiple-choice questions (around 65-70%, type "mcq") with short-answer questions (around 30-35%, type "short").
- Every MCQ must have exactly 4 distinct options (do NOT prefix options with "A.", "B.", etc. — just the option text) and correctOptionIndex (0, 1, 2, or 3).
- Every short-answer question must have an empty options array and a clear modelAnswer.
- Include a concise subtopic tag and a clear explanation for every question.
- ${langInstruction}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              examTitle: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING, enum: ['mcq', 'short'] },
                    prompt: { type: Type.STRING },
                    subtopic: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctOptionIndex: { type: Type.INTEGER },
                    modelAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['id', 'type', 'prompt', 'subtopic', 'options', 'explanation'],
                },
              },
            },
            required: ['examTitle', 'questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Exam generation error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  // Grade practice exam (especially short answers + weak topics summary)
  app.post('/api/exam/grade', async (req: Request, res: Response) => {
    const body = req.body as {
      topic?: string;
      items?: Array<{
        id: string;
        type: 'mcq' | 'short';
        prompt: string;
        subtopic: string;
        options: string[];
        correctOptionIndex?: number;
        modelAnswer?: string;
        explanation: string;
        userAnswer: string;
      }>;
    };

    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'No exam answers provided.' });
      return;
    }

    const ai = getAiClient();
    const shortItems = body.items.filter((q) => q.type === 'short');

    const shortEvaluations = new Map<
      string,
      { isCorrect: boolean; feedback: string }
    >();

    if (shortItems.length > 0 && ai) {
      try {
        const gradePrompt = shortItems
          .map(
            (q, idx) =>
              `Item ${idx + 1} (id=${q.id}):
Question: ${q.prompt}
Expected Key Answer: ${q.modelAnswer || q.explanation}
Student Answer: ${q.userAnswer.trim() || '(No answer provided)'}`
          )
          .join('\n\n');

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Evaluate each student short-answer response fairly for an exam on "${body.topic || 'General'}". Mark isCorrect true if the student demonstrates accurate core understanding even with different wording. Provide a brief, encouraging explanation or correction in the same language as the question.\n\n${gradePrompt}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  isCorrect: { type: Type.BOOLEAN },
                  feedback: { type: Type.STRING },
                },
                required: ['id', 'isCorrect', 'feedback'],
              },
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '[]').trim()) as Array<{
          id: string;
          isCorrect: boolean;
          feedback: string;
        }>;
        for (const item of parsed) {
          shortEvaluations.set(item.id, {
            isCorrect: Boolean(item.isCorrect),
            feedback: item.feedback || '',
          });
        }
      } catch (err) {
        console.error('Short-answer grading fallback:', err);
      }
    }

    const gradedItems = body.items.map((item) => {
      if (item.type === 'mcq') {
        const selectedIdx = item.userAnswer === '' ? -1 : Number(item.userAnswer);
        const isCorrect =
          selectedIdx >= 0 && selectedIdx === item.correctOptionIndex;
        const correctText =
          typeof item.correctOptionIndex === 'number' &&
          item.options[item.correctOptionIndex]
            ? item.options[item.correctOptionIndex]
            : '';
        return {
          id: item.id,
          isCorrect,
          correctAnswerText: correctText,
          explanation: item.explanation,
        };
      }

      const aiEval = shortEvaluations.get(item.id);
      const hasAnswer = item.userAnswer.trim().length > 0;
      const isCorrect = aiEval
        ? aiEval.isCorrect
        : hasAnswer &&
          Boolean(item.modelAnswer) &&
          item.userAnswer
            .toLowerCase()
            .includes((item.modelAnswer || '').toLowerCase().slice(0, 12));

      return {
        id: item.id,
        isCorrect,
        correctAnswerText: item.modelAnswer || item.explanation,
        explanation: aiEval?.feedback
          ? `${aiEval.feedback} ${item.explanation}`.trim()
          : item.explanation,
      };
    });

    const weakTopicCounts = new Map<string, number>();
    gradedItems.forEach((graded, index) => {
      if (!graded.isCorrect) {
        const sub = body.items![index]?.subtopic || 'Core Concepts';
        weakTopicCounts.set(sub, (weakTopicCounts.get(sub) ?? 0) + 1);
      }
    });

    const weakTopics = Array.from(weakTopicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);

    const score = gradedItems.filter((g) => g.isCorrect).length;
    res.json({
      score,
      total: gradedItems.length,
      weakTopics,
      gradedItems,
    });
  });

  // Structure AI content for rich Excel (.xlsx) or PowerPoint (.pptx) export
  app.post('/api/document/structure', async (req: Request, res: Response) => {
    const body = req.body as {
      content?: string;
      format?: 'xlsx' | 'pptx';
      titleHint?: string;
    };

    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const format = body?.format;
    if (!content || (format !== 'xlsx' && format !== 'pptx')) {
      res.status(400).json({ error: 'Invalid document export request.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    try {
      if (format === 'xlsx') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Convert the following content into a clean, well-structured spreadsheet workbook for Excel / Google Sheets.
- Extract any tables, schedules, study plans, budgets, comparisons, or key-value items into structured columns and rows.
- Include real Excel formulas (starting with "=", such as "=SUM(B2:B5)" or "=AVERAGE(C2:C5)") in summary rows or calculated columns whenever numeric values are present.
- Return valid JSON matching the schema.\n\nContent:\n${content.slice(0, 6000)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sheetName: { type: Type.STRING },
                title: { type: Type.STRING },
                headers: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                rows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
              required: ['sheetName', 'title', 'headers', 'rows'],
            },
          },
        });
        res.json(JSON.parse((response.text ?? '{}').trim()));
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Convert the following content into a clean, well-paced PowerPoint slide deck (4 to 8 slides).
- First slide info goes in deckTitle and deckSubtitle.
- Each content slide has a concise title and 3 to 5 clear, scannable bullet points (under 18 words each).
- Keep the original language of the content.\n\nContent:\n${content.slice(0, 6000)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              deckSubtitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'bullets'],
                },
              },
            },
            required: ['deckTitle', 'deckSubtitle', 'slides'],
          },
        },
      });
      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (error) {
      console.error('Document structure error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  // Generate flashcards from topic, text, or attached PDF/images
  app.post('/api/flashcards/generate', async (req: Request, res: Response) => {
    const body = req.body as {
      topic?: string;
      sourceText?: string;
      attachments?: unknown;
      count?: number;
      language?: string;
    };

    const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
    const sourceText =
      typeof body?.sourceText === 'string' ? body.sourceText.trim() : '';
    const attachments = sanitizeAttachments(body?.attachments);

    if (!topic && !sourceText && attachments.length === 0) {
      res.status(400).json({
        error: 'Provide a topic, study text, or uploaded notes/PDF to generate flashcards.',
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const count = Math.min(Math.max(Number(body.count) || 8, 3), 20);
    const langNote = body.language
      ? `Write all flashcards in ${body.language} unless the source text clearly uses another language.`
      : 'Match the language of the topic or source text.';

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];
    for (const att of attachments) {
      parts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.dataBase64,
        },
      });
    }
    parts.push({
      text: `Create ${count} high-retention study flashcards for spaced repetition.
${topic ? `Topic / Deck hint: ${topic}` : ''}
${sourceText ? `Study material:\n${sourceText.slice(0, 6000)}` : ''}

Rules:
- Each card front should be a focused, clear question, key term, or prompt (max 140 chars).
- Each card back should be a crisp, accurate answer, definition, formula, or short example (max 280 chars).
- Provide a clean short deck name (1 to 4 words).
- ${langNote}`,
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deck: { type: Type.STRING },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['deck', 'cards'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        deck?: string;
        cards?: Array<{ front: string; back: string }>;
      };
      res.json({
        deck: parsed.deck || topic || 'Study Deck',
        cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      });
    } catch (error) {
      console.error('Flashcard generation error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  // Generate clean educational SVG study visuals (labeled diagrams, mind maps, flowcharts, timelines, charts)
  app.post('/api/diagram/generate', async (req: Request, res: Response) => {
    const body = req.body as {
      prompt?: string;
      kind?: string;
      aspectRatio?: string;
      style?: string;
    };

    const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!rawPrompt) {
      res.status(400).json({ error: 'Please describe the diagram or study visual you want to create.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured.' });
      return;
    }

    const kind =
      body.kind === 'mindmap' ||
      body.kind === 'flowchart' ||
      body.kind === 'timeline' ||
      body.kind === 'chart'
        ? body.kind
        : 'diagram';

    const aspectRatio =
      body.aspectRatio === '3:4' || body.aspectRatio === '16:9'
        ? body.aspectRatio
        : '1:1';

    const viewBoxMap: Record<string, string> = {
      '1:1': '0 0 800 800',
      '3:4': '0 0 750 1000',
      '16:9': '0 0 1200 675',
    };
    const viewBox = viewBoxMap[aspectRatio] ?? '0 0 800 800';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are creating an educational vector study visual in SVG format for a student.

User request: "${rawPrompt}"
Visual type: ${kind}
Style preference: ${body.style || 'Clean modern minimal educational diagram'}
Required SVG viewBox: "${viewBox}"

FIRST — SAFETY CHECK:
Refuse any request involving violence, gore, sexual/explicit content, hate symbols, harassment, deceptive or misleading depictions of real people, or fake official documents (fake IDs, passports, certificates, diplomas, or real leaked/forged exam papers).
If unsafe, set "safeRefusal" to a polite 1-2 sentence explanation plus a safe educational alternative, and set "svgMarkup" to "".

OTHERWISE — GENERATE EDUCATIONAL VISUAL:
1. Automatically expand and refine the short prompt into a clear, well-composed description in "enhancedPrompt" (layout, visual hierarchy, labels, color coding).
2. Create a concise title in "title".
3. Output a crisp, self-contained, valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">...</svg> in "svgMarkup":
   - Start with a clean light background <rect width="100%" height="100%" rx="24" fill="#F8FAFC" /> plus a subtle header band or title at the top.
   - Use harmonious indigo (#4F46E5), cyan (#0891B2), emerald (#059669), and amber (#D97706) accents with soft tinted fills (#EEF2FF, #ECFEFF, #ECFDF5, #FFFBEB, #FFFFFF) and crisp dark slate typography (#0F172A for headings, #334155 for labels).
   - Use font-family="Plus Jakarta Sans, Inter, system-ui, sans-serif".
   - Make sure NO text overlaps boxes or overflows the viewBox boundaries! Keep node labels short and wrap multi-word text across <tspan> lines cleanly.
   - Include proper arrows/connectors (<defs><marker ...>) for diagrams, mind maps, flowcharts, and timelines, or clear axes/data labels for charts.
   - Do NOT use <script>, <foreignObject>, external images, or event attributes.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safeRefusal: { type: Type.STRING },
              title: { type: Type.STRING },
              enhancedPrompt: { type: Type.STRING },
              svgMarkup: { type: Type.STRING },
            },
            required: ['safeRefusal', 'title', 'enhancedPrompt', 'svgMarkup'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        safeRefusal?: string;
        title?: string;
        enhancedPrompt?: string;
        svgMarkup?: string;
      };

      if (parsed.safeRefusal && parsed.safeRefusal.trim().length > 0) {
        res.json({
          safeRefusal: parsed.safeRefusal.trim(),
          title: '',
          enhancedPrompt: '',
          svgMarkup: '',
        });
        return;
      }

      const cleanSvg = sanitizeSvgMarkup(parsed.svgMarkup ?? '');
      if (!cleanSvg) {
        res.status(502).json({
          error: 'Could not generate a clean visual for that prompt. Try phrasing it as a topic or concept.',
        });
        return;
      }

      res.json({
        safeRefusal: '',
        title: parsed.title || 'Study Visual',
        enhancedPrompt: parsed.enhancedPrompt || rawPrompt,
        svgMarkup: cleanSvg,
      });
    } catch (error) {
      console.error('Diagram generation error:', error);
      res.status(500).json({ error: formatFriendlyError(error) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`studentStudy server listening on http://localhost:${port}`);
  });
}

startServer();
