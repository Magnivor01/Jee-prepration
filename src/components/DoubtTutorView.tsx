import { FormEvent, Fragment, KeyboardEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Globe,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { Chapter, ExamMode } from '../types/jee';
import {
  computeRmsLevel,
  createGaplessPlayer,
  float32ToPcm16Base64,
  GaplessAudioPlayer,
} from '../utils/liveAudio';

interface GroundingSource {
  title: string;
  uri: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: GroundingSource[];
  modelUsed?: string;
  timestamp: string;
}

interface VoiceTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface DoubtTutorViewProps {
  chapters: Chapter[];
  examMode: ExamMode;
  initialChapterId: string | null;
  onShowToast: (msg: string) => void;
}

type TutorTab = 'chat' | 'voice';
type ChatSpeedMode = 'tutor' | 'fast';
type VoiceName = 'Zephyr' | 'Puck' | 'Kore' | 'Fenrir' | 'Charon';

const EXAM_MODE_LABELS: Record<ExamMode, string> = {
  full: 'Full Prep (6+ Months)',
  sprint: 'Revision Sprint (2–3 Months)',
  crash: 'Final 30-Day Crash',
};

const VOICE_OPTIONS: Array<{ id: VoiceName; desc: string }> = [
  { id: 'Zephyr', desc: 'Clear & balanced' },
  { id: 'Puck', desc: 'Energetic mentor' },
  { id: 'Kore', desc: 'Calm & structured' },
  { id: 'Fenrir', desc: 'Deep & steady' },
  { id: 'Charon', desc: 'Crisp & direct' },
];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderInlineFormatting(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-on-surface">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[12px] px-1.5 py-0.5 rounded bg-surface-container text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedMessageBody({ text }: { text: string }) {
  const blocks = text.split('\n');
  return (
    <div className="flex flex-col gap-1.5 text-[14px] leading-relaxed break-words">
      {blocks.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const cleanHeading = line.replace(/^#{1,3}\s+/, '');
          return (
            <h4 key={idx} className="text-[14px] font-bold text-on-surface pt-1">
              {renderInlineFormatting(cleanHeading)}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-primary font-bold select-none mt-0.5">•</span>
              <span className="flex-1">{renderInlineFormatting(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          if (match) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-1">
                <span className="font-mono text-[12px] font-semibold text-primary shrink-0 mt-0.5 tabular-nums">
                  {match[1]}
                </span>
                <span className="flex-1">{renderInlineFormatting(match[2])}</span>
              </div>
            );
          }
        }
        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

export function DoubtTutorView({
  chapters,
  examMode,
  initialChapterId,
  onShowToast,
}: DoubtTutorViewProps) {
  const [subTab, setSubTab] = useState<TutorTab>('chat');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId ?? 'all'
  );
  const [speedMode, setSpeedMode] = useState<ChatSpeedMode>('tutor');
  const [useSearch, setUseSearch] = useState<boolean>(true);
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text:
        'Ask any JEE Main Physics, Chemistry, or Mathematics doubt—from step-by-step numericals and derivations to NCERT exceptions or latest NTA JEE Main exam updates with Web Search.',
      timestamp: formatTimeNow(),
    },
  ]);

  // Voice Live API state
  const [voiceName, setVoiceName] = useState<VoiceName>('Zephyr');
  const [voiceStatus, setVoiceStatus] = useState<
    'idle' | 'connecting' | 'live' | 'error'
  >('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [voiceTurns, setVoiceTurns] = useState<VoiceTurn[]>([]);
  const [voiceTextPrompt, setVoiceTextPrompt] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const voiceEndRef = useRef<HTMLDivElement | null>(null);

  // Refs for Live API audio/WebSocket lifecycle (no stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const playerRef = useRef<GaplessAudioPlayer | null>(null);
  const isMutedRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialChapterId) {
      setSelectedChapterId(initialChapterId);
    }
  }, [initialChapterId]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  useEffect(() => {
    voiceEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [voiceTurns]);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) ?? null,
    [chapters, selectedChapterId]
  );

  const weakChapters = useMemo(
    () => chapters.filter((c) => c.mistakes > 0).map((c) => c.name),
    [chapters]
  );

  const starterPrompts = useMemo(() => {
    if (activeChapter) {
      return [
        `Explain the highest-yield JEE Main trap in ${activeChapter.name}`,
        `Walk me through a typical JEE Main numerical from ${activeChapter.topics[0] ?? activeChapter.name}`,
        `Give me a rapid formula sheet & NCERT checklist for ${activeChapter.name}`,
        'Check latest NTA JEE Main exam dates, syllabus changes, and 99 percentile marks trend',
      ];
    }
    return [
      "Explain Gauss's Law symmetry traps with a JEE Main PYQ example",
      'Check latest NTA JEE Main exam dates, syllabus updates, and 99 percentile cutoff trends',
      "How do I quickly recognize when to apply King's Property in Definite Integration?",
      'Compare SN1, SN2, E1, and E2 reactivity rules for JEE Main Organic Chemistry',
    ];
  }, [activeChapter]);

  async function sendChatMessage(overrideText?: string) {
    const text = (overrideText ?? inputText).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatTimeNow(),
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!overrideText) setInputText('');
    setChatError(null);
    setIsSending(true);

    try {
      const payloadMessages = nextThread
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          mode: speedMode,
          useSearch,
          context: {
            activeChapter: activeChapter?.name,
            subject: activeChapter?.subject,
            chapterTopics: activeChapter?.topics,
            examMode: EXAM_MODE_LABELS[examMode],
            weakChapters,
          },
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        sources?: GroundingSource[];
        modelUsed?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Could not reach JEE Doubt Tutor.');
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: data.reply || 'No response received.',
        sources: Array.isArray(data.sources) ? data.sources : [],
        modelUsed: data.modelUsed,
        timestamp: formatTimeNow(),
      };

      setMessages((prev) => [...prev, modelMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error sending doubt.';
      setChatError(msg);
    } finally {
      setIsSending(false);
    }
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendChatMessage();
    }
  }

  function handleClearChat() {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text:
          'Thread cleared. Ask your next JEE Main Physics, Chemistry, or Mathematics doubt whenever you are ready.',
        timestamp: formatTimeNow(),
      },
    ]);
    setChatError(null);
    onShowToast('Doubt chat cleared');
  }

  function appendVoiceTranscript(role: 'user' | 'model', chunk: string) {
    const text = chunk;
    if (!text) return;
    setVoiceTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const updated = [...prev];
        updated[updated.length - 1] = { ...last, text: `${last.text}${text}` };
        return updated;
      }
      return [...prev, { id: `${role}-${Date.now()}-${prev.length}`, role, text }];
    });
  }

  async function stopVoiceSession(silent = false) {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      if (inputCtxRef.current.state !== 'closed') {
        await inputCtxRef.current.close().catch(() => {});
      }
      inputCtxRef.current = null;
    }
    if (playerRef.current) {
      await playerRef.current.close().catch(() => {});
      playerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setMicLevel(0);
    setIsMuted(false);
    setVoiceStatus('idle');
    if (!silent) {
      onShowToast('Voice session ended');
    }
  }

  useEffect(() => {
    return () => {
      void stopVoiceSession(true);
    };
  }, []);

  async function startVoiceSession() {
    if (voiceStatus === 'connecting' || voiceStatus === 'live') return;
    setVoiceError(null);
    setVoiceStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;

      const player = createGaplessPlayer(24000);
      playerRef.current = player;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams();
      params.set('voice', voiceName);
      params.set('examMode', EXAM_MODE_LABELS[examMode]);
      if (activeChapter) {
        params.set('chapter', activeChapter.name);
        params.set('subject', activeChapter.subject);
      }

      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (wsRef.current?.readyState !== WebSocket.OPEN) return;
          if (isMutedRef.current) {
            setMicLevel(0);
            return;
          }
          const channelData = event.inputBuffer.getChannelData(0);
          setMicLevel(computeRmsLevel(channelData));
          const base64 = float32ToPcm16Base64(channelData);
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            audio?: string;
            text?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            setVoiceStatus('live');
            onShowToast('Live Voice Tutor connected');
          } else if (msg.type === 'audio' && msg.audio) {
            playerRef.current?.enqueueBase64Pcm(msg.audio);
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendVoiceTranscript('user', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendVoiceTranscript('model', msg.text);
          } else if (msg.type === 'interrupted') {
            playerRef.current?.stopAll();
          } else if (msg.type === 'error') {
            setVoiceError(msg.message || 'Voice session encountered an error.');
            setVoiceStatus('error');
            void stopVoiceSession(true);
          } else if (msg.type === 'closed') {
            void stopVoiceSession(true);
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onerror = () => {
        setVoiceError('Could not establish real-time voice connection.');
        setVoiceStatus('error');
        void stopVoiceSession(true);
      };

      ws.onclose = () => {
        setVoiceStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access is required for Live Voice Tutor.';
      setVoiceError(msg);
      setVoiceStatus('error');
      await stopVoiceSession(true);
    }
  }

  function handleSendVoiceText(e: FormEvent) {
    e.preventDefault();
    const trimmed = voiceTextPrompt.trim();
    if (!trimmed || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ text: trimmed }));
    appendVoiceTranscript('user', `${trimmed} `);
    setVoiceTextPrompt('');
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header & Mode Switch */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col min-w-0">
          <h1 className="text-[24px] sm:text-[28px] font-bold text-on-surface tracking-tight leading-tight">
            JEE Doubt Tutor
          </h1>
          <p className="text-[13px] text-on-surface-variant">
            Multi-turn JEE problem solving, live web verification &amp; real-time voice
          </p>
        </div>

        {/* Segmented Mode Control */}
        <div className="flex items-center gap-1 p-1 bg-surface-low rounded-xl border border-outline-variant/40 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('chat')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              subTab === 'chat'
                ? 'bg-surface-lowest text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Ask Doubts</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('voice')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              subTab === 'voice'
                ? 'bg-surface-lowest text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>Voice Tutor</span>
            {voiceStatus === 'live' && (
              <span
                className="w-2 h-2 rounded-full bg-secondary animate-pulse"
                aria-label="Live voice active"
              />
            )}
          </button>
        </div>
      </section>

      {/* Shared Chapter Context & Controls Bar */}
      <section className="bg-surface-lowest rounded-2xl p-3.5 shadow-sm border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <BookOpen className="w-4 h-4 text-primary shrink-0" />
          <label
            htmlFor="doubt-chapter-select"
            className="text-[12px] font-semibold text-on-surface-variant whitespace-nowrap"
          >
            Focus Chapter
          </label>
          <select
            id="doubt-chapter-select"
            value={selectedChapterId}
            onChange={(e) => setSelectedChapterId(e.target.value)}
            className="min-h-[38px] flex-1 max-w-xs bg-surface-low text-on-surface text-[13px] font-semibold rounded-lg px-2.5 py-1.5 border border-outline-variant/30 focus:outline-2 focus:outline-primary truncate"
          >
            <option value="all">All JEE Main Syllabus</option>
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name} ({ch.subject})
              </option>
            ))}
          </select>
        </div>

        {subTab === 'chat' ? (
          <div className="flex flex-wrap items-center gap-2">
            {/* Response Depth Selector */}
            <div className="flex items-center gap-1 bg-surface-low p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setSpeedMode('tutor')}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap flex items-center gap-1 ${
                  speedMode === 'tutor'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Full Tutor</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpeedMode('fast');
                  setUseSearch(false);
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap flex items-center gap-1 ${
                  speedMode === 'fast'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Quick Hint</span>
              </button>
            </div>

            {/* Google Search Grounding Toggle */}
            <button
              type="button"
              onClick={() => {
                setUseSearch((prev) => {
                  const next = !prev;
                  if (next && speedMode === 'fast') setSpeedMode('tutor');
                  return next;
                });
              }}
              aria-pressed={useSearch}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                useSearch
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-low text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Search: {useSearch ? 'On' : 'Off'}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-primary shrink-0" />
            <label
              htmlFor="voice-persona-select"
              className="text-[12px] font-semibold text-on-surface-variant whitespace-nowrap"
            >
              Tutor Voice
            </label>
            <select
              id="voice-persona-select"
              disabled={voiceStatus === 'live' || voiceStatus === 'connecting'}
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value as VoiceName)}
              className="min-h-[38px] bg-surface-low text-on-surface text-[13px] font-semibold rounded-lg px-2.5 py-1.5 border border-outline-variant/30 disabled:opacity-60"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} — {v.desc}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* CHAT MODE */}
      {subTab === 'chat' && (
        <section className="bg-surface-lowest rounded-2xl shadow-sm border border-outline-variant/40 flex flex-col overflow-hidden">
          {/* Quick Starter Prompts */}
          <div className="p-3.5 border-b border-outline-variant/30 bg-surface-low/50 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Quick JEE Prompts
              </span>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="text-[12px] font-semibold text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear Thread</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {starterPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendChatMessage(prompt)}
                  className="min-h-[36px] shrink-0 px-3 py-1.5 rounded-lg bg-surface-lowest border border-outline-variant/40 text-[12px] font-medium text-on-surface hover:border-primary hover:text-primary transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="h-[420px] sm:h-[460px] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 max-w-[90%] sm:max-w-[82%] ${
                    isUser ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div className="flex items-center gap-2 text-[11px] font-medium text-on-surface-variant px-1">
                    <span>{isUser ? 'You' : 'JEE Tutor'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-secondary font-semibold">Search Grounded</span>
                      </>
                    )}
                  </div>

                  <div
                    className={`rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-primary text-on-primary rounded-br-md'
                        : 'bg-surface-low text-on-surface rounded-bl-md border border-outline-variant/30'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[14px] leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </p>
                    ) : (
                      <FormattedMessageBody text={msg.text} />
                    )}
                  </div>

                  {/* Grounding Citations */}
                  {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.sources.slice(0, 5).map((src, sIdx) => (
                        <a
                          key={sIdx}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container text-[11px] font-medium text-primary hover:underline max-w-[260px]"
                        >
                          <Globe className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="self-start flex items-center gap-2.5 bg-surface-low border border-outline-variant/30 rounded-2xl px-4 py-3 text-[13px] text-on-surface-variant">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span>
                  {useSearch
                    ? 'Verifying with Google Search & solving...'
                    : 'Working through your JEE doubt...'}
                </span>
              </div>
            )}

            {chatError && (
              <div
                role="alert"
                className="rounded-xl bg-error-container text-on-error-container p-3.5 text-[13px] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{chatError}</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendChatMessage();
            }}
            className="p-3 sm:p-4 border-t border-outline-variant/30 bg-surface-lowest flex items-end gap-2"
          >
            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder={
                activeChapter
                  ? `Ask a JEE Main doubt about ${activeChapter.name}...`
                  : 'Ask a Physics, Chemistry, or Maths JEE Main doubt...'
              }
              className="flex-1 bg-surface-low text-on-surface text-[14px] rounded-xl px-3.5 py-2.5 placeholder:text-outline border border-outline-variant/30 focus:outline-2 focus:outline-primary resize-none"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              aria-label="Send doubt"
              className="min-h-[46px] px-4 rounded-xl bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      )}

      {/* LIVE VOICE TUTOR MODE */}
      {subTab === 'voice' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Voice Control Card */}
          <div className="lg:col-span-5 bg-surface-lowest rounded-2xl p-5 shadow-sm border border-outline-variant/40 flex flex-col items-center text-center gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Real-Time Spoken Tutor
              </span>
              <h2 className="text-[20px] font-bold text-on-surface">
                {voiceStatus === 'live'
                  ? 'Listening & Ready'
                  : voiceStatus === 'connecting'
                  ? 'Connecting Voice Session...'
                  : 'Talk Through Any JEE Concept'}
              </h2>
              <p className="text-[13px] text-on-surface-variant max-w-xs">
                Ask out loud about formulas, derivations, or tricky numericals—interrupt naturally anytime.
              </p>
            </div>

            {/* Interactive Mic Core */}
            <div className="relative w-32 h-32 flex items-center justify-center my-1">
              {voiceStatus === 'live' && (
                <div
                  className="absolute inset-0 rounded-full bg-primary/15 transition-transform duration-100"
                  style={{ transform: `scale(${1 + micLevel * 0.35})` }}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  if (voiceStatus === 'live' || voiceStatus === 'connecting') {
                    void stopVoiceSession();
                  } else {
                    void startVoiceSession();
                  }
                }}
                aria-label={
                  voiceStatus === 'live'
                    ? 'End voice session'
                    : 'Start live voice conversation'
                }
                className={`relative z-10 w-24 h-24 rounded-full flex items-center justify-center shadow-lg transition-all active:scale-95 ${
                  voiceStatus === 'live'
                    ? 'bg-error text-on-error'
                    : 'bg-primary text-on-primary hover:opacity-95'
                }`}
              >
                {voiceStatus === 'connecting' ? (
                  <Loader2 className="w-9 h-9 animate-spin" />
                ) : voiceStatus === 'live' ? (
                  <PhoneOff className="w-8 h-8" />
                ) : (
                  <Mic className="w-9 h-9" />
                )}
              </button>
            </div>

            {/* Live Mic Level Meter */}
            <div className="w-full max-w-[220px] flex flex-col gap-1.5">
              <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-on-surface-variant">
                {voiceStatus === 'live'
                  ? isMuted
                    ? 'Microphone muted'
                    : 'Live 16kHz mic input · 24kHz voice output'
                  : activeChapter
                  ? `Context: ${activeChapter.name}`
                  : 'Context: Full JEE Main Syllabus'}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full">
              {voiceStatus === 'live' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className={`flex-1 min-h-[42px] rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 ${
                      isMuted
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                        : 'bg-surface-low text-on-surface'
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Mute Mic</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void stopVoiceSession()}
                    className="flex-1 min-h-[42px] rounded-xl bg-error-container text-on-error-container text-[13px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Call</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={voiceStatus === 'connecting'}
                  onClick={() => void startVoiceSession()}
                  className="w-full min-h-[44px] rounded-xl bg-primary text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  <Mic className="w-4 h-4" />
                  <span>
                    {voiceStatus === 'connecting'
                      ? 'Starting Session...'
                      : 'Start Live Voice Session'}
                  </span>
                </button>
              )}
            </div>

            {voiceError && (
              <div
                role="alert"
                className="w-full rounded-xl bg-error-container text-on-error-container p-3 text-[12px] text-left flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}
          </div>

          {/* Live Transcript Panel */}
          <div className="lg:col-span-7 bg-surface-lowest rounded-2xl shadow-sm border border-outline-variant/40 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant/30 flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[14px] font-bold text-on-surface">
                  Live Conversation Transcript
                </span>
                <span className="text-[12px] text-on-surface-variant">
                  Real-time audio captions from you and JEE Voice Tutor
                </span>
              </div>
              {voiceTurns.length > 0 && (
                <button
                  type="button"
                  onClick={() => setVoiceTurns([])}
                  className="text-[12px] font-semibold text-on-surface-variant hover:text-on-surface"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="h-[320px] sm:h-[360px] overflow-y-auto p-4 flex flex-col gap-3">
              {voiceTurns.length === 0 ? (
                <div className="m-auto text-center max-w-xs flex flex-col gap-1.5 text-on-surface-variant">
                  <span className="text-[14px] font-semibold text-on-surface">
                    Ready when you are
                  </span>
                  <p className="text-[13px]">
                    Tap &ldquo;Start Live Voice Session&rdquo; and ask a question like
                    &ldquo;Quiz me on 3 high-yield Electrostatics formulas&rdquo; or
                    &ldquo;Explain parallel axis theorem simply.&rdquo;
                  </p>
                </div>
              ) : (
                voiceTurns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`flex flex-col gap-1 max-w-[88%] ${
                      turn.role === 'user' ? 'self-end items-end' : 'self-start items-start'
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-on-surface-variant px-1">
                      {turn.role === 'user' ? 'You (Spoken)' : `JEE Tutor (${voiceName})`}
                    </span>
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                        turn.role === 'user'
                          ? 'bg-primary text-on-primary rounded-br-md'
                          : 'bg-surface-low text-on-surface border border-outline-variant/30 rounded-bl-md'
                      }`}
                    >
                      {turn.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={voiceEndRef} />
            </div>

            {/* Optional text nudge while live */}
            <form
              onSubmit={handleSendVoiceText}
              className="p-3 border-t border-outline-variant/30 flex items-center gap-2"
            >
              <input
                type="text"
                disabled={voiceStatus !== 'live'}
                value={voiceTextPrompt}
                onChange={(e) => setVoiceTextPrompt(e.target.value)}
                placeholder={
                  voiceStatus === 'live'
                    ? 'Or type a formula/equation to discuss aloud...'
                    : 'Start a live session to speak or send equations...'
                }
                className="flex-1 min-h-[40px] bg-surface-low text-on-surface text-[13px] rounded-xl px-3 py-2 placeholder:text-outline border border-outline-variant/30 disabled:opacity-60 focus:outline-2 focus:outline-primary"
              />
              <button
                type="submit"
                disabled={voiceStatus !== 'live' || !voiceTextPrompt.trim()}
                className="min-h-[40px] px-3.5 rounded-xl bg-primary text-on-primary text-[12px] font-semibold disabled:opacity-50"
              >
                Send
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
