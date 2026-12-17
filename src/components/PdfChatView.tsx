import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { ChangeEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { ChatbotAvatar } from './ChatbotAvatar';
import { GuideChatBox } from './GuideChatBox';

const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

type ChatbotMode = 'guide' | 'custom-pdf';
type MessageVerdict = 'correcta' | 'incorrecta' | 'incompleta' | 'no_aplica';
type ReplyMode = 'intro' | 'correction' | 'out_of_scope' | 'answered_from_pdf';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  mode?: ReplyMode;
  verdict?: MessageVerdict;
  text: string;
  pageReference?: string;
  questionNumber?: number;
  nextQuestion?: string;
}

interface PdfSession {
  fileUri: string;
  fileName: string;
  mimeType: string;
  displayName: string;
  sizeBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function PdfChatView() {
  const [chatMode, setChatMode] = useState<ChatbotMode>('guide');
  const [pdfSession, setPdfSession] = useState<PdfSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [askedQuestions, setAskedQuestions] = useState<string[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string>('');
  const [input, setInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, uploading]);

  const cleanupRemoteFile = async (fileName?: string) => {
    if (!fileName) return;
    await fetch('/api/pdf-chat/cleanup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName }),
    }).catch(() => undefined);
  };

  const handleResetSession = () => {
    const prevName = pdfSession?.fileName;
    setPdfSession(null);
    setMessages([]);
    setAskedQuestions([]);
    setPendingQuestion('');
    setInput('');
    setErrorMsg(null);
    setLastFailedMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    void cleanupRemoteFile(prevName);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);

    const isPdfType =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfType) {
      setErrorMsg('Selecciona un archivo en formato PDF válido.');
      e.target.value = '';
      return;
    }

    if (file.size === 0) {
      setErrorMsg('El archivo PDF seleccionado está vacío.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setErrorMsg('El archivo supera el límite máximo de 50 MB.');
      e.target.value = '';
      return;
    }

    const prevName = pdfSession?.fileName;
    setUploading(true);
    setMessages([]);
    setAskedQuestions([]);
    setPendingQuestion('');
    setPdfSession(null);

    try {
      if (prevName) {
        void cleanupRemoteFile(prevName);
      }

      const res = await fetch('/api/pdf-chat/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });

      const data = (await res.json()) as {
        fileUri?: string;
        fileName?: string;
        mimeType?: string;
        summary?: string;
        firstQuestion?: string;
        error?: string;
      };

      if (!res.ok || !data.fileUri || !data.summary || !data.firstQuestion) {
        throw new Error(data.error || 'No se pudo procesar el documento PDF.');
      }

      setPdfSession({
        fileUri: data.fileUri,
        fileName: data.fileName ?? '',
        mimeType: data.mimeType || 'application/pdf',
        displayName: file.name,
        sizeBytes: file.size,
      });

      setPendingQuestion(data.firstQuestion);
      setAskedQuestions([data.firstQuestion]);
      setMessages([
        {
          id: `intro-${Date.now()}`,
          role: 'assistant',
          mode: 'intro',
          text: data.summary,
          questionNumber: 1,
          nextQuestion: data.firstQuestion,
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el archivo PDF en el servidor.'
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || !pdfSession || sending || uploading) return;

    setErrorMsg(null);
    setLastFailedMessage(null);
    const isRetryingLast =
      messages.length > 0 &&
      messages[messages.length - 1].role === 'user' &&
      messages[messages.length - 1].text === trimmed;

    const baseMessages = isRetryingLast ? messages.slice(0, -1) : messages;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...baseMessages, userMsg]
      .slice(-8)
      .map((m) => ({
        role: m.role,
        text: m.nextQuestion ? `${m.text}\nPregunta: ${m.nextQuestion}` : m.text,
      }));

    setMessages([...baseMessages, userMsg]);
    if (!overrideText) {
      setInput('');
    }
    setSending(true);

    try {
      const res = await fetch('/api/pdf-chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileUri: pdfSession.fileUri,
          mimeType: pdfSession.mimeType,
          message: trimmed,
          pendingQuestion,
          askedQuestions,
          history: nextHistory,
        }),
      });

      const data = (await res.json()) as {
        mode?: 'correction' | 'out_of_scope' | 'answered_from_pdf';
        verdict?: MessageVerdict;
        replyText?: string;
        pageReference?: string;
        nextQuestion?: string;
        error?: string;
      };

      if (!res.ok || !data.replyText) {
        throw new Error(data.error || 'No se pudo obtener respuesta del modelo.');
      }

      const nextQ = (data.nextQuestion || '').trim();
      const isNewQuestion =
        nextQ.length > 0 &&
        !askedQuestions.some((q) => q.trim().toLowerCase() === nextQ.toLowerCase());

      const nextQuestionNumber = isNewQuestion
        ? askedQuestions.length + 1
        : askedQuestions.length;

      if (isNewQuestion) {
        setAskedQuestions((prev) => [...prev, nextQ]);
      }
      if (nextQ) {
        setPendingQuestion(nextQ);
      }

      const replyText = data.replyText;

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          mode: data.mode ?? 'correction',
          verdict: data.verdict ?? 'no_aplica',
          text: replyText,
          pageReference: data.pageReference,
          questionNumber: nextQ ? nextQuestionNumber : undefined,
          nextQuestion: nextQ || undefined,
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error al consultar con Gemini 4 Hydrogen.'
      );
      setLastFailedMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const renderVerdictMeta = (msg: ChatMessage) => {
    if (msg.mode === 'out_of_scope') {
      return {
        label: 'No consta en el PDF',
        cls: 'border-[var(--md-outline-strong)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)]',
        icon: <Info className="h-4 w-4 text-[var(--md-cobalt)] shrink-0" aria-hidden="true" />,
      };
    }
    if (msg.mode === 'answered_from_pdf') {
      return {
        label: 'Respuesta según el PDF',
        cls: 'border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] text-[var(--md-on-cobalt-container)]',
        icon: <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />,
      };
    }
    if (msg.verdict === 'correcta') {
      return {
        label: 'Respuesta correcta',
        cls: 'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)]',
        icon: <CheckCircle2 className="h-4 w-4 text-[var(--md-emerald)] shrink-0" aria-hidden="true" />,
      };
    }
    if (msg.verdict === 'incompleta') {
      return {
        label: 'Respuesta incompleta',
        cls: 'border-[var(--md-gold-fill)] bg-[var(--md-gold-container)] text-[var(--md-on-surface)]',
        icon: <AlertCircle className="h-4 w-4 text-[var(--md-gold-text)] shrink-0" aria-hidden="true" />,
      };
    }
    if (msg.verdict === 'incorrecta') {
      return {
        label: 'Respuesta incorrecta',
        cls: 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]',
        icon: <XCircle className="h-4 w-4 text-[var(--md-primary)] shrink-0" aria-hidden="true" />,
      };
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      {/* Encabezado editorial */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--md-outline)] pb-5">
        <div>
          <p className="text-xs font-medium text-[var(--md-gold-text)] mb-1">
            {chatMode === 'guide'
              ? 'Asistente de ayuda · CINE RETO'
              : 'Tutor interactivo sobre documento'}
          </p>
          <h1 className="flex items-center gap-3 font-display text-3xl md:text-4xl font-extrabold text-[var(--md-on-surface)] text-balance">
            {chatMode === 'guide' && <ChatbotAvatar size="md" />}
            <span>
              {chatMode === 'guide'
                ? 'Chatbot'
                : 'Tutor interactivo'}
            </span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--md-on-surface-muted)]">
            {chatMode === 'guide'
              ? 'Pregunta cualquier duda sobre cómo jugar, las 34 películas del catálogo, sus premios o el contexto histórico de España.'
              : 'Carga un documento de hasta 50 MB y responde una pregunta cada vez con corrección, explicación y número de página.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Selector de modo */}
          <div
            className="inline-flex rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-1"
            role="tablist"
            aria-label="Modo del Chatbot"
          >
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === 'guide'}
              onClick={() => setChatMode('guide')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                chatMode === 'guide'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <ChatbotAvatar size="xs" />
              <span>Chatbot</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatMode === 'custom-pdf'}
              onClick={() => setChatMode('custom-pdf')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                chatMode === 'custom-pdf'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Evaluar documento</span>
            </button>
          </div>

          {chatMode === 'custom-pdf' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Seleccionar archivo PDF de hasta 50 megabytes"
              />
              <button
                type="button"
                disabled={uploading || sending}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-cobalt-container)] border border-[var(--md-cobalt)]/35 px-4 py-2.5 text-xs font-semibold text-[var(--md-on-cobalt-container)] shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{uploading ? 'Procesando archivo...' : 'Subir archivo'}</span>
              </button>

              {pdfSession && (
                <button
                  type="button"
                  disabled={uploading || sending}
                  onClick={handleResetSession}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)] disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reiniciar chat</span>
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {chatMode === 'guide' ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px] items-start">
          <GuideChatBox />

          <aside className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5 space-y-5">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                Cómo funciona el Chatbot
              </h2>
              <p className="text-xs leading-relaxed text-[var(--md-on-surface-muted)]">
                Asistente pensado para resolver tus dudas sobre los juegos, el funcionamiento de la plataforma, las 34 películas y su contexto histórico.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--md-on-surface-muted)] border-t border-[var(--md-outline)] pt-4">
              <li>1. Puedes preguntar al instante sobre cualquier juego, película, reparto, premio o etapa histórica.</li>
              <li>2. Responde en directo de forma clara, breve y práctica.</li>
              <li>3. Si consultas algo fuera de la información disponible, te responderá que no dispone de ese dato sin inventar respuestas.</li>
              <li>4. También puedes abrirlo mientras juegas pulsando «Chatbot» en la barra superior de cualquier partida.</li>
            </ul>

            <div className="border-t border-[var(--md-outline)] pt-4 space-y-1.5">
              <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                Privacidad de la sesión
              </p>
              <p className="text-xs leading-relaxed text-[var(--md-on-surface-muted)]">
                Este chat no solicita ni guarda ningún dato personal ni almacena conversaciones en tu navegador.
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px] items-start">
          {/* Zona principal del chat */}
          <section className="overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm">
          {/* Aviso obligatorio permanente en la parte superior del chat */}
          <div
            role="note"
            className="flex items-start gap-3 border-b border-[var(--md-gold-fill)]/45 bg-[var(--md-gold-container)] px-5 py-3.5 text-sm text-[var(--md-on-surface)]"
          >
            <ShieldCheck className="h-5 w-5 text-[var(--md-gold-text)] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-medium leading-snug">
              Este chat es una inteligencia artificial y puede equivocarse. No escribas datos personales.
            </p>
          </div>

          {/* Barra del PDF cargado */}
          {pdfSession && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-outline)] bg-[var(--md-surface-container)] px-5 py-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[var(--md-cobalt)] shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[var(--md-on-surface)] truncate">
                  {pdfSession.displayName}
                </span>
                <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                <span className="font-mono text-[var(--md-on-surface-muted)] tabular-nums whitespace-nowrap">
                  {formatBytes(pdfSession.sizeBytes)}
                </span>
              </div>
              <span className="font-mono text-[var(--md-gold-text)] font-medium tabular-nums whitespace-nowrap">
                Preguntas formuladas: {askedQuestions.length}
              </span>
            </div>
          )}

          {/* Historial de mensajes */}
          <div className="min-h-[380px] max-h-[540px] overflow-y-auto p-5 md:p-6 space-y-5">
            {!pdfSession && !uploading && (
              <div className="flex flex-col items-center justify-center py-14 text-center space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)]">
                  <FileText className="h-7 w-7 text-[var(--md-primary)]" aria-hidden="true" />
                </div>
                <div className="max-w-md space-y-2">
                  <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
                    Carga un PDF sobre cine español
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                    Pulsa «Subir PDF» para enviar un documento de hasta 50 MB mediante la Files API de Gemini. Al finalizar la lectura, te resumiré de qué trata y te haré la primera pregunta.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-cobalt-container)] border border-[var(--md-cobalt)]/35 px-5 py-2.5 text-sm font-semibold text-[var(--md-on-cobalt-container)] hover:opacity-90 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Subir PDF</span>
                </button>
              </div>
            )}

            {uploading && (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--md-cobalt)]" aria-hidden="true" />
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  Subiendo y analizando el PDF con Gemini Files API...
                </p>
                <p className="text-xs text-[var(--md-on-surface-muted)]">
                  Los documentos extensos pueden tardar unos segundos en procesarse.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl border border-[var(--md-cobalt)]/35 bg-[var(--md-cobalt-container)] px-4 py-3 text-sm leading-relaxed text-[var(--md-on-cobalt-container)]">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              const verdictMeta = renderVerdictMeta(msg);

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[90%] rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4 md:p-5 space-y-3">
                    {verdictMeta && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${verdictMeta.cls}`}
                        >
                          {verdictMeta.icon}
                          <span>{verdictMeta.label}</span>
                        </span>
                        {msg.pageReference && (
                          <span className="font-mono text-xs text-[var(--md-gold-text)] font-medium">
                            {msg.pageReference}
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">
                      {msg.text}
                    </p>

                    {msg.nextQuestion && (
                      <div className="border-t border-[var(--md-outline)] pt-3 space-y-1">
                        <p className="font-mono text-xs font-semibold text-[var(--md-cobalt)]">
                          Pregunta {msg.questionNumber ?? askedQuestions.length}
                        </p>
                        <p className="font-display text-base font-bold leading-snug text-[var(--md-on-surface)]">
                          {msg.nextQuestion}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-3 text-xs text-[var(--md-on-surface-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--md-cobalt)]" aria-hidden="true" />
                  <span>Revisando tu respuesta en el PDF...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Mensaje de error si falla la API o el archivo */}
          {errorMsg && (
            <div
              role="alert"
              className="mx-5 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--md-primary)] bg-[var(--md-primary-container)] px-4 py-3 text-xs font-medium text-[var(--md-on-primary-container)]"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              {lastFailedMessage && !sending && (
                <button
                  type="button"
                  onClick={() => void sendMessage(lastFailedMessage)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reintentar</span>
                </button>
              )}
            </div>
          )}

          {/* Formulario de respuesta */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4 flex items-end gap-3"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!pdfSession || sending || uploading}
              placeholder={
                pdfSession
                  ? 'Escribe tu respuesta o pregunta sobre el PDF (sin datos personales)...'
                  : 'Sube primero un PDF para comenzar la sesión...'
              }
              aria-label="Respuesta o pregunta sobre el documento PDF"
              className="flex-1 resize-none rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-4 py-2.5 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!pdfSession || !input.trim() || sending || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-3 text-sm font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Enviar</span>
            </button>
          </form>
        </section>

        {/* Panel lateral de reglas y privacidad */}
        <aside className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5 space-y-5">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
              Funcionamiento del chat
            </h2>
            <p className="text-xs leading-relaxed text-[var(--md-on-surface-muted)]">
              Tutor conectado en el servidor con el modelo Gemini 4 Hydrogen y la Files API de Gemini.
            </p>
          </div>

          <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--md-on-surface-muted)] border-t border-[var(--md-outline)] pt-4">
            <li>1. Admite archivos PDF de hasta 50 MB.</li>
            <li>2. Resume el documento en una frase y lanza la primera pregunta.</li>
            <li>3. Plantea una sola pregunta cada vez y espera tu respuesta.</li>
            <li>4. Corrige indicando si es correcta, incorrecta o incompleta, explica en 2 o 3 frases y cita la página exacta del PDF.</li>
            <li>5. Avanza con nuevas preguntas sin repetir ninguna.</li>
            <li>6. Si preguntas algo que no aparece en el documento, responde «No lo sé» sin inventar datos.</li>
          </ul>

          <div className="border-t border-[var(--md-outline)] pt-4 space-y-1.5">
            <p className="text-xs font-semibold text-[var(--md-on-surface)]">
              Privacidad de la sesión
            </p>
            <p className="text-xs leading-relaxed text-[var(--md-on-surface-muted)]">
              Este chat no solicita ni guarda ningún dato personal ni almacena historial en tu navegador.
            </p>
          </div>
        </aside>
        </div>
      )}
    </div>
  );
}
