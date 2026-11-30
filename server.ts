import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Kore', 'Fenrir', 'Charon']);

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface ChatContextInput {
  activeChapter?: string;
  subject?: string;
  examMode?: string;
  chapterTopics?: string[];
  weakChapters?: string[];
}

function buildJeeSystemInstruction(
  mode: 'tutor' | 'fast',
  useSearch: boolean,
  context?: ChatContextInput
): string {
  const lines = [
    'You are JEE Autopilot Tutor, a sharp, encouraging IIT-JEE Main mentor specializing in Physics, Chemistry, and Mathematics aligned with the latest NTA JEE Main and NCERT syllabus.',
    'Explain concepts clearly with step-by-step derivations, exact formulas in readable plain math notation (e.g., E = -dV/dr, ΔG = ΔH - TΔS), and highlight common NTA negative-marking traps or Section B numerical rounding pitfalls.',
    'When solving numericals, list Given -> Formula -> Step-by-step Substitution -> Final Answer with units.',
  ];

  if (mode === 'fast') {
    lines.push(
      'The student selected Quick Hint mode: keep answers crisp, direct, and concise (under 140 words) with key formula recall and 2–3 high-yield bullet points.'
    );
  } else {
    lines.push(
      'Give thorough yet focused explanations tailored to JEE Main exam scoring. Keep responses scannable with short headings and bullet steps.'
    );
  }

  if (useSearch) {
    lines.push(
      'Google Search grounding is enabled. Use live search to verify latest NTA JEE Main exam dates, syllabus updates, weightage trends, official cutoffs, or recent PYQ facts whenever relevant.'
    );
  }

  if (context?.activeChapter) {
    lines.push(
      `Current focus chapter: ${context.activeChapter}${context.subject ? ` (${context.subject})` : ''}.`
    );
  }
  if (context?.chapterTopics && context.chapterTopics.length > 0) {
    lines.push(`High-yield topics for this chapter: ${context.chapterTopics.join('; ')}.`);
  }
  if (context?.examMode) {
    lines.push(`Student's current preparation phase: ${context.examMode}.`);
  }
  if (context?.weakChapters && context.weakChapters.length > 0) {
    lines.push(
      `Chapters with recent mock mistakes: ${context.weakChapters.slice(0, 4).join(', ')}.`
    );
  }

  return lines.join('\n');
}

function buildVoiceSystemInstruction(
  chapter?: string,
  subject?: string,
  examMode?: string
): string {
  const lines = [
    'You are JEE Autopilot Live Voice Tutor, a friendly, concise IIT-JEE Main Physics, Chemistry, and Mathematics mentor speaking in real time with a student.',
    'Speak naturally like a great coaching mentor: keep each spoken turn clear, conversational, and concise (2–4 sentences per turn unless the student asks for a full step-by-step walkthrough).',
    'Read formulas cleanly in spoken words (for example, say "half epsilon-naught E squared" instead of raw markdown symbols) and check for understanding with a brief follow-up question when helpful.',
  ];

  if (chapter) {
    lines.push(`The student is currently studying: ${chapter}${subject ? ` (${subject})` : ''}.`);
  }
  if (examMode) {
    lines.push(`Their current study mode is: ${examMode}.`);
  }

  return lines.join('\n');
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'API key error. Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model was not found. Please try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to get response from Gemini.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Multi-turn JEE Doubt Chatbot + Google Search Grounding
  app.post('/api/chat', async (req, res) => {
    try {
      const body = req.body as {
        messages?: ChatMessageInput[];
        mode?: 'tutor' | 'fast';
        useSearch?: boolean;
        context?: ChatContextInput;
      };

      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const sanitized = rawMessages
        .filter(
          (m): m is ChatMessageInput =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
        )
        .slice(-24);

      if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please enter a valid JEE doubt message.' });
        return;
      }

      const mode = body.mode === 'fast' ? 'fast' : 'tutor';
      const useSearch = Boolean(body.useSearch);
      const model =
        useSearch || mode === 'tutor' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';

      const systemInstruction = buildJeeSystemInstruction(mode, useSearch, body.context);

      const ai = createGeminiClient();

      const priorHistory = sanitized.slice(0, -1).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const latestUserMessage = sanitized[sanitized.length - 1].text;

      const chat = ai.chats.create({
        model,
        history: priorHistory,
        config: {
          systemInstruction,
          ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      const response = await chat.sendMessage({
        message: latestUserMessage,
      });

      const reply = (response.text ?? '').trim();

      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];

      for (const chunk of rawChunks) {
        const web = chunk.web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      res.json({
        reply: reply || 'I could not generate an answer for that doubt. Please try rephrasing.',
        sources,
        modelUsed: model,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const server = http.createServer(app);

  // Real-time Voice Conversations via Gemini Live API (gemini-3.8-live)
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const parsedUrl = new URL(request.url ?? '/', 'http://localhost');
    if (parsedUrl.pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket, req) => {
    const url = new URL(req.url ?? '/api/live', 'http://localhost');
    const chapter = url.searchParams.get('chapter') || undefined;
    const subject = url.searchParams.get('subject') || undefined;
    const examMode = url.searchParams.get('examMode') || undefined;
    const requestedVoice = url.searchParams.get('voice') || 'Zephyr';
    const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    let ai: GoogleGenAI;
    try {
      ai = createGeminiClient();
    } catch (err) {
      const formatted = formatApiError(err);
      sendSafe({ type: 'error', message: formatted.message });
      clientWs.close();
      return;
    }

    let closedByClient = false;

    const sessionPromise = ai.live
      .connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: buildVoiceSystemInstruction(chapter, subject, examMode),
        },
        callbacks: {
          onopen: () => {
            sendSafe({ type: 'ready', voiceName });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              sendSafe({
                type: 'inputTranscript',
                text: content.inputTranscription.text,
              });
            }

            if (content.outputTranscription?.text) {
              sendSafe({
                type: 'outputTranscript',
                text: content.outputTranscription.text,
              });
            }

            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ type: 'audio', audio: part.inlineData.data });
              }
            }

            if (content.interrupted) {
              sendSafe({ type: 'interrupted' });
            }

            if (content.turnComplete) {
              sendSafe({ type: 'turnComplete' });
            }
          },
          onerror: (err: unknown) => {
            const formatted = formatApiError(err);
            sendSafe({ type: 'error', message: formatted.message });
          },
          onclose: () => {
            if (!closedByClient) {
              sendSafe({ type: 'closed' });
            }
          },
        },
      })
      .catch((err) => {
        const formatted = formatApiError(err);
        sendSafe({ type: 'error', message: formatted.message });
        clientWs.close();
        return null;
      });

    clientWs.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        sessionPromise.then((session) => {
          if (!session || closedByClient) return;
          if (parsed.audio) {
            session.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (parsed.text && parsed.text.trim()) {
            session.sendRealtimeInput({ text: parsed.text.trim() });
          }
        });
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', () => {
      closedByClient = true;
      sessionPromise.then((session) => {
        try {
          session?.close();
        } catch {
          // Ignore close errors
        }
      });
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`JEE Autopilot server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
