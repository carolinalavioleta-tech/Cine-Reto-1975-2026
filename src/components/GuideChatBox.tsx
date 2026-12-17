import {
  AlertCircle,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { ChatbotAvatar } from './ChatbotAvatar';

interface GuideMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  streaming?: boolean;
}

interface GuideChatBoxProps {
  compact?: boolean;
}

const STARTER_QUESTIONS = [
  '¿Cómo funcionan las etapas históricas?',
  '¿Qué pasaba en España cuando se estrenó Mar adentro?',
  '¿Qué películas del catálogo ganaron el Óscar?',
  '¿Cómo subo de nivel y dónde se guardan mis puntos?',
];

function sanitizeChatbotOutput(text: string): string {
  return text
    .replace(/\*/g, '')
    .replace(/\bchatbot\s+pdf\b/gi, 'Chatbot')
    .replace(/\bchat\s+pdf\b/gi, 'Chatbot')
    .replace(/\bgu[ií]a\s+(?:oficial\s+)?(?:en\s+)?\.?pdf\b/gi, 'información de ayuda')
    .replace(/\bsubir\s+(?:el\s+)?\.?pdf\b/gi, 'subir el documento')
    .replace(/\bdocumentos?\s+\.?pdf\b/gi, 'documentos')
    .replace(/\barchivos?\s+\.?pdf\b/gi, 'archivo')
    .replace(/\ben\s+el\s+\.?pdf\b/gi, 'en la plataforma')
    .replace(/\bdel\s+\.?pdf\b/gi, 'de la plataforma')
    .replace(/\bun\s+\.?pdf\b/gi, 'un documento')
    .replace(/\ben\s+\.?pdf\b/gi, '')
    .replace(/\.pdf\b/gi, '')
    .replace(/\bpdf\b/gi, 'Chatbot')
    .replace(/[ \t]{2,}/g, ' ');
}

export function GuideChatBox({ compact = false }: GuideChatBoxProps) {
  const [messages, setMessages] = useState<GuideMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/guide-chat/status')
      .then((res) => res.json())
      .then((data: { aiConfigured?: boolean; pdfAvailable?: boolean }) => {
        if (!active) return;
        setAiAvailable(Boolean(data.aiConfigured && data.pdfAvailable));
      })
      .catch(() => {
        if (active) setAiAvailable(null);
      });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const handleClear = () => {
    abortRef.current?.abort();
    setMessages([]);
    setInput('');
    setErrorMsg(null);
    setLastFailedQuestion(null);
    setStreaming(false);
  };

  const askQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || streaming) return;

    setErrorMsg(null);
    setLastFailedQuestion(null);
    const isRetryingLast =
      messages.length > 0 &&
      messages[messages.length - 1].role === 'user' &&
      messages[messages.length - 1].text === trimmed;

    const baseMessages = isRetryingLast ? messages.slice(0, -1) : messages;

    const userMsg: GuideMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const assistantId = `assistant-${Date.now() + 1}`;
    const placeholderAssistant: GuideMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      streaming: true,
    };

    const historyPayload = baseMessages
      .filter((m) => !m.streaming && m.text.trim().length > 0)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages([...baseMessages, userMsg, placeholderAssistant]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/guide-chat/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          history: historyPayload,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('text/event-stream')) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          errData.error || 'No se pudo consultar al Chatbot en este momento.'
        );
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('La respuesta en directo no está disponible en este navegador.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const line = rawEvent
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!line) continue;

          const jsonText = line.slice(6).trim();
          if (!jsonText) continue;

          const parsed = JSON.parse(jsonText) as {
            type?: 'delta' | 'done' | 'error';
            text?: string;
            error?: string;
          };

          if (parsed.type === 'error') {
            throw new Error(parsed.error || 'Error al responder desde el Chatbot.');
          }

          if (parsed.type === 'delta' && parsed.text) {
            accumulated += parsed.text;
            const cleanText = sanitizeChatbotOutput(accumulated);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: cleanText } : m
              )
            );
          }
        }
      }

      const finalClean = sanitizeChatbotOutput(accumulated).trim();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text:
                  finalClean ||
                  'Lo siento, no dispongo de esta información. ¿Tienes otra pregunta para hacerme?',
                streaming: false,
              }
            : m
        )
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la consulta en el Chatbot.';
      setErrorMsg(message);
      setLastFailedQuestion(trimmed);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
    } finally {
      setStreaming(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void askQuestion(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void askQuestion(input);
    }
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm ${
        compact ? 'h-full' : ''
      }`}
    >
      {/* Aviso obligatorio permanente en la parte superior del chat */}
      <div
        role="note"
        className="flex items-start gap-3 border-b border-[var(--md-gold-fill)]/45 bg-[var(--md-gold-container)] px-4 py-3 text-xs md:text-sm text-[var(--md-on-surface)] shrink-0"
      >
        <ShieldCheck className="h-4 w-4 md:h-5 md:w-5 text-[var(--md-gold-text)] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="font-medium leading-snug">
          Este chat es una inteligencia artificial y puede equivocarse. No escribas datos personales.
        </p>
      </div>

      {/* Cabecera del asistente */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2.5 text-xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 text-[var(--md-on-surface-muted)]">
          <ChatbotAvatar size="sm" />
          <span className="font-semibold text-[var(--md-on-surface)] truncate">
            Chatbot · Asistente de CINE RETO
          </span>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-2.5 py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpiar chat</span>
          </button>
        )}
      </div>

      {/* Aviso si falta clave API en el servidor */}
      {aiAvailable === false && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-start gap-2.5 rounded-xl border border-[var(--md-primary)] bg-[var(--md-primary-container)] px-3.5 py-2.5 text-xs text-[var(--md-on-primary-container)] shrink-0"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Falta configurar la clave de Gemini en el entorno del servidor para activar el Chatbot.
          </span>
        </div>
      )}

      {/* Historial de mensajes */}
      <div
        className={`flex-1 overflow-y-auto p-4 md:p-5 space-y-4 ${
          compact ? 'min-h-[240px]' : 'min-h-[360px] max-h-[520px]'
        }`}
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-6 md:py-10 text-center space-y-4">
            <ChatbotAvatar size="lg" className="shadow-sm" />
            <div className="max-w-md space-y-1.5">
              <h2 className="font-display text-lg md:text-xl font-bold text-[var(--md-on-surface)] text-balance">
                ¿Tienes dudas sobre la app o las películas?
              </h2>
              <p className="text-xs md:text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                Pregúntame sobre cómo jugar, las 34 películas del catálogo, sus premios, intérpretes o el contexto histórico de España.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2 max-w-lg pt-1">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={streaming}
                  onClick={() => void askQuestion(q)}
                  className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3 py-2 text-left text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl border border-[var(--md-cobalt)]/35 bg-[var(--md-cobalt-container)] px-4 py-2.5 text-sm leading-relaxed text-[var(--md-on-cobalt-container)]">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="max-w-[92%] rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--md-cobalt)]">
                  <ChatbotAvatar size="xs" />
                  <span>Chatbot</span>
                  {msg.streaming && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin ml-1" aria-hidden="true" />
                  )}
                </div>

                {msg.text ? (
                  <p className="text-sm leading-relaxed text-[var(--md-on-surface)] whitespace-pre-line">
                    {msg.text}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--md-on-surface-muted)]">
                    Buscando respuesta...
                  </p>
                )}
              </div>
            </div>
          );
        })}

        <div ref={chatEndRef} />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--md-primary)] bg-[var(--md-primary-container)] px-3.5 py-2.5 text-xs font-medium text-[var(--md-on-primary-container)] shrink-0"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          {lastFailedQuestion && !streaming && (
            <button
              type="button"
              onClick={() => void askQuestion(lastFailedQuestion)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reintentar</span>
            </button>
          )}
        </div>
      )}

      {/* Entrada de consulta */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-[var(--md-outline)] bg-[var(--md-surface-container)] p-3.5 flex items-end gap-2.5 shrink-0"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={streaming}
          placeholder="Pregunta sobre el juego, películas, premios o historia (sin datos personales)..."
          aria-label="Pregunta sobre la aplicación o las películas"
          className="flex-1 resize-none rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3.5 py-2 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!input.trim() || streaming}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)] disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          {streaming ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Preguntar</span>
        </button>
      </form>
    </div>
  );
}
