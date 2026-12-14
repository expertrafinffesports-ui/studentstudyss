import { useCallback, useEffect, useRef, useState } from 'react';
import { detectLanguage, stripMarkdownForSpeech } from '../utils/language';

export const GEMINI_VOICES = [
  { id: 'Kore', label: 'Kore (Warm & Clear)' },
  { id: 'Puck', label: 'Puck (Friendly & Bright)' },
  { id: 'Charon', label: 'Charon (Calm & Deep)' },
  { id: 'Fenrir', label: 'Fenrir (Steady & Crisp)' },
  { id: 'Zephyr', label: 'Zephyr (Soft & Gentle)' },
] as const;

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';

export interface VoicePlayerState {
  activeMessageId: string | null;
  status: PlaybackStatus;
  speed: number;
  selectedVoice: string;
  detectedLangLabel: string;
  engine: 'gemini' | 'browser';
  errorMessage: string | null;
  playMessage: (messageId: string, markdownText: string) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setSpeed: (speed: number) => void;
  setSelectedVoice: (voice: string) => void;
}

export function useVoicePlayer(): VoicePlayerState {
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [speed, setSpeedState] = useState<number>(1);
  const [selectedVoice, setSelectedVoiceState] = useState<string>('Kore');
  const [detectedLangLabel, setDetectedLangLabel] = useState<string>('English');
  const [engine, setEngine] = useState<'gemini' | 'browser'>('gemini');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastTextRef = useRef<{ id: string; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cleanupAudio = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, [cleanupAudio]);

  const speakWithBrowser = useCallback(
    (messageId: string, cleanText: string, bcp47: string, rate: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setStatus('idle');
        setActiveMessageId(null);
        setErrorMessage('Speech playback is not supported in this browser.');
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText.slice(0, 4000));
      utterance.lang = bcp47;
      utterance.rate = rate;

      const voices = window.speechSynthesis.getVoices();
      const baseLang = bcp47.split('-')[0].toLowerCase();
      const matchingVoice =
        voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(baseLang)) ||
        voices.find((v) => v.default);
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }

      utterance.onstart = () => {
        setEngine('browser');
        setStatus('playing');
      };
      utterance.onend = () => {
        setStatus('idle');
        setActiveMessageId(null);
      };
      utterance.onerror = () => {
        setStatus('idle');
        setActiveMessageId(null);
      };

      setEngine('browser');
      setStatus('playing');
      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const playMessage = useCallback(
    async (messageId: string, markdownText: string, voiceOverride?: string) => {
      cleanupAudio();
      setErrorMessage(null);

      const cleanText = stripMarkdownForSpeech(markdownText);
      if (!cleanText) return;

      const lang = detectLanguage(cleanText);
      setDetectedLangLabel(lang.label);
      setActiveMessageId(messageId);
      setStatus('loading');
      lastTextRef.current = { id: messageId, text: markdownText };

      const voiceToUse = voiceOverride ?? selectedVoice;
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleanText,
            voiceName: voiceToUse,
            languageHint: lang.label,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error('Gemini TTS unavailable');
        }

        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
        };

        if (!data?.audioBase64) {
          throw new Error('Empty audio payload');
        }

        const audio = new Audio(
          `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
        );
        audio.playbackRate = speed;
        audioRef.current = audio;

        audio.onended = () => {
          setStatus('idle');
          setActiveMessageId(null);
        };
        audio.onerror = () => {
          speakWithBrowser(messageId, cleanText, lang.bcp47, speed);
        };

        setEngine('gemini');
        await audio.play();
        setStatus('playing');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fallback smoothly to browser Web Speech API
        speakWithBrowser(messageId, cleanText, lang.bcp47, speed);
      }
    },
    [cleanupAudio, selectedVoice, speakWithBrowser, speed]
  );

  const pause = useCallback(() => {
    if (engine === 'gemini' && audioRef.current) {
      audioRef.current.pause();
      setStatus('paused');
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, [engine]);

  const resume = useCallback(() => {
    if (engine === 'gemini' && audioRef.current) {
      void audioRef.current.play();
      setStatus('playing');
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setStatus('playing');
    }
  }, [engine]);

  const stop = useCallback(() => {
    cleanupAudio();
    setStatus('idle');
    setActiveMessageId(null);
    setErrorMessage(null);
  }, [cleanupAudio]);

  const setSpeed = useCallback(
    (nextSpeed: number) => {
      setSpeedState(nextSpeed);
      if (engine === 'gemini' && audioRef.current) {
        audioRef.current.playbackRate = nextSpeed;
      } else if (
        engine === 'browser' &&
        status === 'playing' &&
        lastTextRef.current
      ) {
        const clean = stripMarkdownForSpeech(lastTextRef.current.text);
        const lang = detectLanguage(clean);
        speakWithBrowser(lastTextRef.current.id, clean, lang.bcp47, nextSpeed);
      }
    },
    [engine, speakWithBrowser, status]
  );

  const setSelectedVoice = useCallback(
    (voice: string) => {
      setSelectedVoiceState(voice);
      if (lastTextRef.current && (status === 'playing' || status === 'paused')) {
        void playMessage(
          lastTextRef.current.id,
          lastTextRef.current.text,
          voice
        );
      }
    },
    [playMessage, status]
  );

  return {
    activeMessageId,
    status,
    speed,
    selectedVoice,
    detectedLangLabel,
    engine,
    errorMessage,
    playMessage,
    pause,
    resume,
    stop,
    setSpeed,
    setSelectedVoice,
  };
}
