import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import zlib from 'zlib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OFFICIAL_GUIDE_PDF_PATH = path.resolve(
  __dirname,
  'public',
  'assets',
  'aistudio',
  'Guia_de_funcionamiento_CINE_RETO_33f9ecdb.pdf'
);
const CHRONOLOGY_DOSSIER_PDF_PATH = path.resolve(
  __dirname,
  'public',
  'assets',
  'aistudio',
  'Resumen_y_Cronologia_CINE_RETO_85096aae.pdf'
);
const GUIDE_CACHE_TTL_MS = 40 * 60 * 60 * 1000; // 40 horas (bajo el límite de 48h de Files API)

interface CachedOfficialPdf {
  uri: string;
  name: string;
  mimeType: string;
  uploadedAtMs: number;
}

let cachedGuidePdf: CachedOfficialPdf | null = null;
let guideUploadInFlight: Promise<CachedOfficialPdf> | null = null;
let cachedCombinedKnowledgeText: string | null = null;
let combinedKnowledgeInFlight: Promise<string> | null = null;

let hydrogenCooldownUntilMs = 0;

function sanitizeGuideSourceText(text: string): string {
  return text
    .replace(/\bchatbot\s+pdf\b/gi, 'Chatbot')
    .replace(/\bchat\s+pdf\b/gi, 'Chatbot')
    .replace(/\bgu[ií]a\s+(?:oficial\s+)?(?:en\s+)?\.?pdf\b/gi, 'información oficial')
    .replace(/\bsubir\s+(?:el\s+)?\.?pdf\b/gi, 'subir el documento')
    .replace(/\bdocumentos?\s+\.?pdf\b/gi, 'documentos')
    .replace(/\barchivos?\s+\.?pdf\b/gi, 'archivo')
    .replace(/\bde\s+la\s+p[aá]gina\s+\d+\b/gi, '')
    .replace(/\(p[aá]gs?\.\s*\d+(?:[–-]\d+)?\)/gi, '')
    .replace(/\ben\s+el\s+\.?pdf\b/gi, 'en la plataforma')
    .replace(/\bdel\s+\.?pdf\b/gi, 'de la plataforma')
    .replace(/\bun\s+\.?pdf\b/gi, 'un documento')
    .replace(/\ben\s+\.?pdf\b/gi, '')
    .replace(/\.pdf\b/gi, '')
    .replace(/\bpdf\b/gi, 'documento')
    .replace(/[ \t]{2,}/g, ' ');
}

function sanitizeChatbotStreamText(text: string): string {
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

function isAiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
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

function getErrorText(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    const maybeStatus = (err as Error & { status?: unknown }).status;
    const extra = typeof maybeStatus === 'number' ? ` ${maybeStatus}` : '';
    return `${err.message}${extra}`;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function isTransientOverloadError(err: unknown): boolean {
  const lower = getErrorText(err).toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('try again later')
  );
}

function isRateLimitOrOverloadError(err: unknown): boolean {
  const lower = getErrorText(err).toLowerCase();
  return (
    isTransientOverloadError(err) ||
    lower.includes('429') ||
    lower.includes('resource_exhausted')
  );
}

function isMissingFileError(err: unknown): boolean {
  const lower = getErrorText(err).toLowerCase();
  if (isRateLimitOrOverloadError(err)) return false;
  return (
    lower.includes('not_found') ||
    lower.includes('404') ||
    lower.includes('permission_denied') ||
    lower.includes('expired') ||
    (lower.includes('file') && lower.includes('not found'))
  );
}

async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  options: { maxAttempts?: number; shouldAbort?: () => boolean } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (options.shouldAbort?.()) {
      throw new Error('Solicitud cancelada.');
    }
    const startedAt = Date.now();
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const elapsed = Date.now() - startedAt;
      if (!isTransientOverloadError(err) || attempt >= maxAttempts || elapsed > 10000) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 + Math.floor(Math.random() * 250)));
    }
  }

  throw lastError;
}

function formatSpanishAiError(err: unknown): {
  status: number;
  code: string;
  error: string;
} {
  const rawMessage = getErrorText(err) || 'Error al conectar con Gemini.';
  const lower = rawMessage.toLowerCase();

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      code: 'AI_UNAVAILABLE',
      error:
        'La clave de Gemini no está disponible en el entorno del servidor. Configura GEMINI_API_KEY en Settings > Secrets.',
    };
  }

  if (
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      code: 'AI_HIGH_DEMAND',
      error:
        'Gemini 4 Hydrogen tiene mucha demanda en este momento (error temporal 503 de los servidores de Google). Espera unos segundos y pulsa «Reintentar».',
    };
  }

  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      code: 'AI_QUOTA',
      error:
        'Se ha alcanzado el límite temporal de peticiones a Gemini. Espera un momento antes de volver a intentarlo.',
    };
  }

  return {
    status: 500,
    code: 'AI_ERROR',
    error: `No se pudo completar la consulta con Gemini: ${rawMessage}`,
  };
}

async function ensureOfficialGuideFile(
  ai: GoogleGenAI,
  forceRefresh = false
): Promise<CachedOfficialPdf> {
  if (
    !forceRefresh &&
    cachedGuidePdf &&
    Date.now() - cachedGuidePdf.uploadedAtMs < GUIDE_CACHE_TTL_MS
  ) {
    return cachedGuidePdf;
  }

  if (forceRefresh) {
    cachedGuidePdf = null;
  }

  if (guideUploadInFlight) {
    return guideUploadInFlight;
  }

  guideUploadInFlight = (async () => {
    const pdfBytes = await fs.promises.readFile(OFFICIAL_GUIDE_PDF_PATH);
    const pdfBlob = new Blob([new Uint8Array(pdfBytes)], {
      type: 'application/pdf',
    });

    let uploaded = await withGeminiRetry(() =>
      ai.files.upload({
        file: pdfBlob,
        config: {
          mimeType: 'application/pdf',
          displayName: 'Guia_de_funcionamiento_CINE_RETO.pdf',
        },
      })
    );

    const maxAttempts = 60;
    let attempts = 0;
    while (uploaded.state === 'PROCESSING' && attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (!uploaded.name) break;
      const currentName = uploaded.name;
      uploaded = await withGeminiRetry(() => ai.files.get({ name: currentName }));
      attempts += 1;
    }

    if (uploaded.state === 'FAILED' || !uploaded.uri) {
      throw new Error('Gemini Files API no pudo procesar la guía oficial en PDF.');
    }

    if (uploaded.state === 'PROCESSING') {
      throw new Error('La guía en PDF sigue procesándose en Gemini Files API.');
    }

    const result: CachedOfficialPdf = {
      uri: uploaded.uri,
      name: uploaded.name ?? '',
      mimeType: uploaded.mimeType || 'application/pdf',
      uploadedAtMs: Date.now(),
    };
    cachedGuidePdf = result;
    return result;
  })();

  try {
    return await guideUploadInFlight;
  } finally {
    guideUploadInFlight = null;
  }
}

type CMapTable = Map<number, { ch: string; byteLen: number }>;

function parsePdfToUnicodeCmap(cmapText: string): CMapTable {
  const map: CMapTable = new Map();
  if (!cmapText) return map;

  for (const sec of cmapText.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const line of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const src = parseInt(line[1], 16);
      const dstBuf = Buffer.from(line[2], 'hex');
      const ch =
        dstBuf.length === 2
          ? dstBuf.swap16().toString('utf16le')
          : String.fromCodePoint(parseInt(line[2], 16));
      map.set(src, { ch, byteLen: line[1].length / 2 });
    }
  }

  for (const sec of cmapText.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    const body = sec[1];
    for (const r of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const start = parseInt(r[1], 16);
      const end = parseInt(r[2], 16);
      let dst = parseInt(r[3], 16);
      const byteLen = r[1].length / 2;
      for (let c = start; c <= end; c += 1, dst += 1) {
        map.set(c, { ch: String.fromCodePoint(dst), byteLen });
      }
    }
    for (const r of body.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([\s\S]*?)\]/g)) {
      const start = parseInt(r[1], 16);
      const byteLen = r[1].length / 2;
      const vals = [...r[3].matchAll(/<([0-9A-Fa-f]+)>/g)];
      vals.forEach((v, idx) => {
        const hex = v[1];
        const ch =
          hex.length > 4
            ? Buffer.from(hex, 'hex').swap16().toString('utf16le')
            : String.fromCodePoint(parseInt(hex, 16));
        map.set(start + idx, { ch, byteLen });
      });
    }
  }

  return map;
}

function decodePdfBytesWithCmap(bytes: number[], cmap: CMapTable | null): string {
  if (!cmap || cmap.size === 0) {
    return Buffer.from(bytes).toString('latin1');
  }
  const sample = cmap.values().next().value;
  const step = sample?.byteLen === 2 ? 2 : 1;
  let out = '';
  for (let i = 0; i < bytes.length; i += step) {
    const code =
      step === 2 && i + 1 < bytes.length ? (bytes[i] << 8) | bytes[i + 1] : bytes[i];
    const entry = cmap.get(code);
    if (entry) {
      out += entry.ch;
    } else if (code >= 32 && code < 127) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function unescapePdfLiteralBytes(lit: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < lit.length; i += 1) {
    if (lit[i] === '\\' && i + 1 < lit.length) {
      const n = lit[i + 1];
      if (n === 'n') {
        bytes.push(10);
        i += 1;
      } else if (n === 'r') {
        bytes.push(13);
        i += 1;
      } else if (n === 't') {
        bytes.push(9);
        i += 1;
      } else if (n === 'b') {
        bytes.push(8);
        i += 1;
      } else if (n === 'f') {
        bytes.push(12);
        i += 1;
      } else if (/[0-7]/.test(n)) {
        const octMatch = lit.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
        const oct = octMatch ? octMatch[0] : n;
        bytes.push(parseInt(oct, 8));
        i += oct.length;
      } else {
        bytes.push(lit.charCodeAt(i + 1) & 0xff);
        i += 1;
      }
    } else {
      bytes.push(lit.charCodeAt(i) & 0xff);
    }
  }
  return bytes;
}

async function extractPdfTextLocal(filePath: string): Promise<string> {
  const buf = await fs.promises.readFile(filePath);
  const str = buf.toString('latin1');
  const objects = new Map<number, { body: string; streamText: string | null }>();

  for (const m of str.matchAll(/(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g)) {
    const objId = Number(m[1]);
    const body = m[2];
    let streamText: string | null = null;
    const sm = body.match(/stream\r?\n([\s\S]*?)\r?\nendstream/);
    if (sm) {
      try {
        streamText = zlib.inflateSync(Buffer.from(sm[1], 'latin1')).toString('latin1');
      } catch {
        streamText = sm[1];
      }
    }
    objects.set(objId, { body, streamText });
  }

  const fontCmaps = new Map<number, CMapTable>();
  for (const [objId, obj] of objects.entries()) {
    const tuMatch = obj.body.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    if (tuMatch) {
      const cmapObj = objects.get(Number(tuMatch[1]));
      if (cmapObj?.streamText) {
        fontCmaps.set(objId, parsePdfToUnicodeCmap(cmapObj.streamText));
      }
    }
  }

  const globalFontByName = new Map<string, CMapTable>();
  for (const [, obj] of objects.entries()) {
    const fb = obj.body.match(/\/Font\s*<<([\s\S]*?)>>/);
    if (fb) {
      for (const fm of fb[1].matchAll(/\/([A-Za-z0-9_.-]+)\s+(\d+)\s+\d+\s+R/g)) {
        const fObjId = Number(fm[2]);
        const cmap = fontCmaps.get(fObjId);
        if (cmap) globalFontByName.set(fm[1], cmap);
      }
    }
  }

  const pageTexts: string[] = [];
  for (const [, obj] of objects.entries()) {
    if (!/\/Type\s*\/Page\b/.test(obj.body) || /\/Type\s*\/Pages\b/.test(obj.body)) {
      continue;
    }
    const cm = obj.body.match(/\/Contents\s+(\d+)\s+\d+\s+R|\/Contents\s*\[([\s\S]*?)\]/);
    if (!cm) continue;

    const cids = cm[1]
      ? [Number(cm[1])]
      : [...cm[2].matchAll(/(\d+)\s+\d+\s+R/g)].map((m) => Number(m[1]));

    const localFonts = new Map(globalFontByName);
    const resRef = obj.body.match(/\/Resources\s+(\d+)\s+\d+\s+R/);
    const resText = resRef ? objects.get(Number(resRef[1]))?.body || '' : obj.body;
    const fb = resText.match(/\/Font\s*<<([\s\S]*?)>>/);
    if (fb) {
      for (const fm of fb[1].matchAll(/\/([A-Za-z0-9_.-]+)\s+(\d+)\s+\d+\s+R/g)) {
        const cmap = fontCmaps.get(Number(fm[2]));
        if (cmap) localFonts.set(fm[1], cmap);
      }
    }

    let currentFont: CMapTable | null = null;
    let pageOut = '';
    for (const cid of cids) {
      const st = objects.get(cid)?.streamText || '';
      const tokenRe =
        /\/([A-Za-z0-9_.-]+)\s+[\d.]+\s+Tf|(?:\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f]+)>)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
      for (const tk of st.matchAll(tokenRe)) {
        if (tk[1]) {
          currentFont = localFonts.get(tk[1]) || null;
        } else if (tk[2] !== undefined) {
          pageOut += `${decodePdfBytesWithCmap(unescapePdfLiteralBytes(tk[2]), currentFont)}\n`;
        } else if (tk[3] !== undefined) {
          pageOut += `${decodePdfBytesWithCmap([...Buffer.from(tk[3], 'hex')], currentFont)}\n`;
        } else if (tk[4] !== undefined) {
          for (const part of tk[4].matchAll(/<([0-9A-Fa-f]+)>|\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)) {
            if (part[1] !== undefined) {
              pageOut += decodePdfBytesWithCmap([...Buffer.from(part[1], 'hex')], currentFont);
            } else if (part[2] !== undefined) {
              pageOut += decodePdfBytesWithCmap(unescapePdfLiteralBytes(part[2]), currentFont);
            }
          }
          pageOut += '\n';
        }
      }
    }
    pageTexts.push(pageOut);
  }

  return sanitizeGuideSourceText(
    pageTexts
      .join('\n')
      .replace(/Página \d+ de \d+/gi, '')
      .replace(/Proyecto educativo CIFO La Violeta · Cine español 1975–2026/gi, '')
      .replace(/CINE RETO \(1975–2026\)\s*·\s*Enciclopedia de películas y cronología histórica de España/gi, '')
      .replace(/CINE RETO \(1975–2026\)\s*·\s*Guía de funcionamiento/gi, '')
      .replace(/Fuentes de referencia:\s*ICAA\s*·\s*Academia de Cine\s*·\s*Premios Goya\s*·\s*Filmoteca Española\s*·\s*Oscars\.org\s*·\s*Wikimedia Commons/gi, '')
      .replace(/^CIFO La Violeta$/gim, '')
      .replace(/\n{2,}/g, '\n')
      .trim()
  );
}

async function extractCombinedChatbotKnowledgeLocal(): Promise<string> {
  if (cachedCombinedKnowledgeText) {
    return cachedCombinedKnowledgeText;
  }
  if (combinedKnowledgeInFlight) {
    return combinedKnowledgeInFlight;
  }

  combinedKnowledgeInFlight = (async () => {
    const sections: string[] = [];

    if (fs.existsSync(OFFICIAL_GUIDE_PDF_PATH)) {
      const guideText = await extractPdfTextLocal(OFFICIAL_GUIDE_PDF_PATH);
      if (guideText.length > 200) {
        sections.push(
          `=== FUENTE 1: FUNCIONAMIENTO DE LA APLICACIÓN CINE RETO ===\n${guideText}`
        );
      }
    }

    if (fs.existsSync(CHRONOLOGY_DOSSIER_PDF_PATH)) {
      const dossierText = await extractPdfTextLocal(CHRONOLOGY_DOSSIER_PDF_PATH);
      if (dossierText.length > 200) {
        sections.push(
          `=== FUENTE 2: ENCICLOPEDIA DE PELÍCULAS, INTÉRPRETES, PREMIOS Y CRONOLOGÍA SOCIAL E HISTÓRICA DE ESPAÑA (1975–2026) ===\n${dossierText}`
        );
      }
    }

    const combined = sections.join('\n\n').trim();
    if (combined.length > 200) {
      cachedCombinedKnowledgeText = combined;
    }
    return combined;
  })();

  try {
    return await combinedKnowledgeInFlight;
  } finally {
    combinedKnowledgeInFlight = null;
  }
}

async function ensureOfficialGuideText(ai: GoogleGenAI): Promise<string> {
  const localText = await extractCombinedChatbotKnowledgeLocal();
  if (localText.length > 200) {
    return localText;
  }

  const fileRef = await ensureOfficialGuideFile(ai);
  const extraction = await withGeminiRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction:
        'Extrae todo el contenido legible del documento adjunto de forma fiel y ordenada en español, sin omitir datos ni inventar nada.',
      input: [
        {
          type: 'document',
          uri: fileRef.uri,
          mime_type: fileRef.mimeType,
        },
        {
          type: 'text',
          text: 'Transcribe todo el contenido útil de funcionamiento de la aplicación.',
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
    })
  );

  const rawText = (extraction.output_text ?? '').trim();
  if (!rawText) {
    throw new Error('No se pudo extraer el texto de funcionamiento.');
  }

  const sanitized = sanitizeGuideSourceText(rawText);
  cachedCombinedKnowledgeText = sanitized;
  return sanitized;
}

function handleAiError(res: Response, err: unknown) {
  console.error('Gemini API error:', err);
  const formatted = formatSpanishAiError(err);
  return res.status(formatted.status).json({
    code: formatted.code,
    error: formatted.error,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  // 1. Pista personalizada o nota didáctica sin spoilers
  app.post('/api/ai/clue', async (req: Request, res: Response) => {
    try {
      const { movieTitle, director, year, mode, usedCluesCount } = req.body as {
        movieTitle?: string;
        director?: string;
        year?: number;
        mode?: 'hint' | 'context';
        usedCluesCount?: number;
      };

      if (!movieTitle || !director || !year) {
        return res.status(400).json({ error: 'Faltan datos de la película.' });
      }

      const ai = getAiClient();
      const prompt =
        mode === 'context'
          ? `Explica brevemente (máximo 85 palabras, en español claro y divulgativo) la importancia cultural, histórica o cinematográfica de la película española "${movieTitle}" (${year}), dirigida por ${director}. Usa solo hechos históricos contrastados sobre el cine español.`
          : `Actúa como presentador de un concurso sobre cine español. El jugador intenta adivinar la película "${movieTitle}" (${year}), dirigida por ${director}. Lleva ${usedCluesCount ?? 1} pistas usadas. Genera UNA pista nueva y elegante en español (máximo 35 palabras) sobre su trama, atmósfera o relevancia histórica SIN mencionar el título de la película ni palabras exactas del título.`;

      const preferredModel =
        Date.now() < hydrogenCooldownUntilMs ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

      const callModel = (modelName: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite') =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'Eres un historiador y divulgador del cine español (1975-2026) para estudiantes de un curso de IA. Responde con rigor histórico, sin inventar premios ni datos.',
            thinkingConfig: {
              thinkingLevel:
                modelName === 'gemini-3.5-flash-lite'
                  ? ThinkingLevel.MINIMAL
                  : ThinkingLevel.LOW,
            },
            httpOptions: { timeout: 15000 },
          },
        });

      let response;
      try {
        response = await callModel(preferredModel);
      } catch (err) {
        if (preferredModel === 'gemini-4-hydrogen' && isRateLimitOrOverloadError(err)) {
          hydrogenCooldownUntilMs = Date.now() + 5 * 60 * 1000;
          response = await callModel('gemini-3.5-flash-lite');
        } else {
          throw err;
        }
      }

      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Enigma dinámico para Escape Room Cinematográfico
  app.post('/api/ai/escape-riddle', async (req: Request, res: Response) => {
    try {
      const { movieTitle, year, director, synopsis } = req.body as {
        movieTitle?: string;
        year?: number;
        director?: string;
        synopsis?: string;
      };

      if (!movieTitle || !director || !year) {
        return res.status(400).json({ error: 'Faltan datos de la película.' });
      }

      const ai = getAiClient();
      const preferredModel =
        Date.now() < hydrogenCooldownUntilMs ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

      const callModel = (modelName: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite') =>
        ai.models.generateContent({
          model: modelName,
          contents: `Crea un enigma breve de escape room ambientado en una cabina de proyección antigua cuya solución sea exactamente el título "${movieTitle}". Datos reales: año ${year}, dirección ${director}, sinopsis: ${synopsis ?? ''}.`,
          config: {
            systemInstruction:
              'Devuelve un JSON con un enigma atmosférico en español (sin escribir el título en el enunciado) y una pista breve.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                narrative: { type: Type.STRING },
                riddle: { type: Type.STRING },
                hint: { type: Type.STRING },
              },
            },
            thinkingConfig: {
              thinkingLevel:
                modelName === 'gemini-3.5-flash-lite'
                  ? ThinkingLevel.MINIMAL
                  : ThinkingLevel.LOW,
            },
            httpOptions: { timeout: 15000 },
          },
        });

      let response;
      try {
        response = await callModel(preferredModel);
      } catch (err) {
        if (preferredModel === 'gemini-4-hydrogen' && isRateLimitOrOverloadError(err)) {
          hydrogenCooldownUntilMs = Date.now() + 5 * 60 * 1000;
          response = await callModel('gemini-3.5-flash-lite');
        } else {
          throw err;
        }
      }

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. Asistente documental de la Biblioteca Cinematográfica
  app.post('/api/ai/cinema-assistant', async (req: Request, res: Response) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query || !query.trim()) {
        return res.status(400).json({ error: 'Escribe una consulta sobre cine español.' });
      }

      const ai = getAiClient();
      const preferredModel =
        Date.now() < hydrogenCooldownUntilMs ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';

      const callModel = (modelName: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite') =>
        ai.models.generateContent({
          model: modelName,
          contents: query.trim(),
          config: {
            systemInstruction: `Eres el asistente cultural de la Biblioteca Cinematográfica de CINE RETO (1975-2026).
Responde en español claro y didáctico (máximo 130 palabras) sobre historia del cine español, movimientos, directoras/es, Premios Goya o recomendaciones.
Si un dato concreto (cifra exacta o fecha) pudiera tener margen de duda, indícalo con honestidad y sugiere contrastarlo en fuentes oficiales como ICAA, Academia de Cine o Filmoteca Española.`,
            thinkingConfig: {
              thinkingLevel:
                modelName === 'gemini-3.5-flash-lite'
                  ? ThinkingLevel.MINIMAL
                  : ThinkingLevel.LOW,
            },
            httpOptions: { timeout: 15000 },
          },
        });

      let response;
      try {
        response = await callModel(preferredModel);
      } catch (err) {
        if (preferredModel === 'gemini-4-hydrogen' && isRateLimitOrOverloadError(err)) {
          hydrogenCooldownUntilMs = Date.now() + 5 * 60 * 1000;
          response = await callModel('gemini-3.5-flash-lite');
        } else {
          throw err;
        }
      }

      res.json({ answer: (response.text ?? '').trim() });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 4. Subida de PDF (hasta 50 MB) a Gemini Files API + resumen inicial y primera pregunta
  app.post(
    '/api/pdf-chat/upload',
    express.raw({ type: 'application/pdf', limit: '50mb' }),
    async (req: Request, res: Response) => {
      try {
        const ai = getAiClient();

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          return res.status(400).json({
            error: 'Adjunta un archivo PDF válido de hasta 50 MB.',
          });
        }

        if (req.body.length > 50 * 1024 * 1024) {
          return res.status(413).json({
            error: 'El archivo PDF supera el límite máximo de 50 MB.',
          });
        }

        // Verificar cabecera mágica %PDF- para aceptar solo PDFs reales
        if (req.body.subarray(0, 5).toString('ascii') !== '%PDF-') {
          return res.status(400).json({
            error: 'El archivo enviado no tiene formato PDF válido.',
          });
        }

        const rawHeaderName =
          typeof req.headers['x-file-name'] === 'string'
            ? decodeURIComponent(req.headers['x-file-name'])
            : 'documento.pdf';
        const safeDisplayName =
          rawHeaderName
            .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ._ -]/g, '_')
            .slice(0, 80) || 'documento.pdf';

        const pdfBlob = new Blob([new Uint8Array(req.body)], {
          type: 'application/pdf',
        });

        let uploaded = await withGeminiRetry(() =>
          ai.files.upload({
            file: pdfBlob,
            config: {
              mimeType: 'application/pdf',
              displayName: safeDisplayName,
            },
          })
        );

        const maxAttempts = 90;
        let attempts = 0;
        while (uploaded.state === 'PROCESSING' && attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          if (!uploaded.name) break;
          const currentName = uploaded.name;
          uploaded = await withGeminiRetry(() => ai.files.get({ name: currentName }));
          attempts += 1;
        }

        if (uploaded.state === 'FAILED' || !uploaded.uri) {
          return res.status(502).json({
            error: 'Gemini Files API no pudo procesar el PDF cargado.',
          });
        }

        if (uploaded.state === 'PROCESSING') {
          return res.status(504).json({
            error: 'El PDF es muy extenso y sigue procesándose. Inténtalo de nuevo en unos instantes.',
          });
        }

        const mimeType = uploaded.mimeType || 'application/pdf';
        const uploadedUri = uploaded.uri;

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction: `Eres un chatbot educativo en español especializado en el cine español de los últimos 50 años.
Trabajas EXCLUSIVAMENTE sobre el documento PDF adjunto. No inventes datos externos ni solicites ni guardes ningún dato personal del usuario.
Ahora el usuario acaba de subir el PDF. Debes:
1) Explicar en UNA sola frase clara y directa de qué trata el PDF (campo "summary").
2) Formular UNA sola pregunta concreta y clara sobre el contenido del PDF para evaluar la comprensión del usuario (campo "firstQuestion"). No des la respuesta todavía.`,
            input: [
              {
                type: 'document',
                uri: uploadedUri,
                mime_type: mimeType,
              },
              {
                type: 'text',
                text: 'Resume en una sola frase de qué trata este PDF y formula la primera pregunta sobre su contenido.',
              },
            ],
            generation_config: {
              thinking_level: 'low',
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: {
                    type: 'string',
                    description: 'Una única frase en español explicando de qué trata el PDF.',
                  },
                  firstQuestion: {
                    type: 'string',
                    description: 'Una única pregunta inicial sobre el contenido del PDF.',
                  },
                },
                required: ['summary', 'firstQuestion'],
              },
            },
          })
        );

        const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
          summary?: string;
          firstQuestion?: string;
        };

        if (!parsed.summary || !parsed.firstQuestion) {
          return res.status(502).json({
            error: 'No se pudo generar la introducción inicial a partir del PDF.',
          });
        }

        res.json({
          fileUri: uploaded.uri,
          fileName: uploaded.name ?? '',
          mimeType,
          summary: parsed.summary.trim(),
          firstQuestion: parsed.firstQuestion.trim(),
        });
      } catch (err) {
        handleAiError(res, err);
      }
    }
  );

  // 5. Turno de conversación del chatbot sobre el PDF (corrección + página + siguiente pregunta o "No lo sé")
  app.post('/api/pdf-chat/message', async (req: Request, res: Response) => {
    try {
      const { fileUri, mimeType, message, pendingQuestion, askedQuestions, history } = req.body as {
        fileUri?: string;
        mimeType?: string;
        message?: string;
        pendingQuestion?: string;
        askedQuestions?: string[];
        history?: Array<{ role?: string; text?: string }>;
      };

      if (
        !fileUri ||
        typeof fileUri !== 'string' ||
        !fileUri.startsWith('https://generativelanguage.googleapis.com/') ||
        /\s/.test(fileUri)
      ) {
        return res.status(400).json({
          error: 'Referencia de PDF no válida. Vuelve a subir el archivo.',
        });
      }

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Escribe una respuesta o consulta.' });
      }

      if (message.trim().length > 4000) {
        return res.status(400).json({
          error: 'El mensaje es demasiado largo (máximo 4000 caracteres).',
        });
      }

      const ai = getAiClient();
      const safeMime = mimeType === 'application/pdf' ? 'application/pdf' : 'application/pdf';
      const safePending = typeof pendingQuestion === 'string' ? pendingQuestion.trim().slice(0, 600) : '';
      const safeAsked = Array.isArray(askedQuestions)
        ? askedQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .slice(-50)
        : [];
      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (item): item is { role: 'user' | 'assistant'; text: string } =>
                (item?.role === 'user' || item?.role === 'assistant') &&
                typeof item?.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-8)
        : [];

      const contextLines = [
        `Pregunta actual pendiente que el usuario debía responder: "${safePending || 'Ninguna'}"`,
        safeAsked.length > 0
          ? `Preguntas ya formuladas anteriormente (PROHIBIDO repetirlas): ${safeAsked
              .map((q, idx) => `${idx + 1}. ${q}`)
              .join(' | ')}`
          : 'No hay preguntas previas adicionales.',
        safeHistory.length > 0
          ? `Últimos turnos de la sesión:\n${safeHistory
              .map((h) => `${h.role === 'user' ? 'Usuario' : 'Tutor'}: ${h.text.slice(0, 400)}`)
              .join('\n')}`
          : '',
        `Mensaje actual del usuario: "${message.trim()}"`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await withGeminiRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          store: false,
          system_instruction: `Eres un chatbot tutor en español sobre el cine español de los últimos 50 años, basado EXCLUSIVAMENTE en el documento PDF adjunto.
Reglas estrictas e inquebrantables:
1. Nunca solicites ni guardes datos personales del usuario.
2. Usa únicamente la información contenida en el PDF adjunto. No inventes ni completes con conocimiento externo.
3. Si el usuario hace una pregunta o consulta sobre algo que NO sale en el PDF:
   - Pon mode = "out_of_scope" y verdict = "no_aplica".
   - En replyText escribe exactamente: "No lo sé." (puedes añadir como máximo una breve aclaración de que ese dato no aparece en el PDF, sin inventar nada).
   - En pageReference escribe "No consta en el PDF".
   - En nextQuestion mantén o vuelve a plantear la pregunta pendiente para continuar (o una nueva del PDF si no había pendiente).
4. Si el usuario responde a la pregunta actual pendiente:
   - Pon mode = "correction".
   - En verdict indica exactamente si su respuesta es "correcta", "incorrecta" o "incompleta" según el PDF.
   - En replyText explica la respuesta correcta en exactamente 2 o 3 frases claras en español, basadas solo en el PDF.
   - En pageReference indica la página exacta del PDF donde se encuentra la información (por ejemplo: "Página 7" o "Páginas 12-13").
   - En nextQuestion formula UNA sola pregunta nueva sobre el contenido del PDF, completamente distinta a todas las de la lista de preguntas ya formuladas.
5. Si el usuario formula una pregunta directa cuya respuesta SÍ está en el PDF:
   - Pon mode = "answered_from_pdf", verdict = "no_aplica", responde brevemente en 2 o 3 frases en replyText citando pageReference del PDF, y en nextQuestion mantén o formula una única pregunta nueva sin repetir ninguna.`,
          input: [
            {
              type: 'document',
              uri: fileUri,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: contextLines,
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              mode: {
                type: 'string',
                enum: ['correction', 'out_of_scope', 'answered_from_pdf'],
              },
              verdict: {
                type: 'string',
                enum: ['correcta', 'incorrecta', 'incompleta', 'no_aplica'],
              },
              replyText: {
                type: 'string',
                description:
                  'Si mode=out_of_scope debe ser "No lo sé" (sin inventar datos). Si mode=correction debe explicar la respuesta correcta en 2 o 3 frases.',
              },
              pageReference: {
                type: 'string',
                description: 'Página del PDF donde se encuentra (ej. "Página 4") o "No consta en el PDF".',
              },
              nextQuestion: {
                type: 'string',
                description: 'Siguiente pregunta única sobre el PDF sin repetir ninguna anterior.',
              },
            },
            required: ['mode', 'verdict', 'replyText', 'pageReference', 'nextQuestion'],
          },
        },
        })
      );

      const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
        mode?: 'correction' | 'out_of_scope' | 'answered_from_pdf';
        verdict?: 'correcta' | 'incorrecta' | 'incompleta' | 'no_aplica';
        replyText?: string;
        pageReference?: string;
        nextQuestion?: string;
      };

      res.json({
        mode: parsed.mode ?? 'correction',
        verdict: parsed.verdict ?? 'no_aplica',
        replyText: (parsed.replyText ?? 'No lo sé.').trim(),
        pageReference: (parsed.pageReference ?? 'No consta en el PDF').trim(),
        nextQuestion: (parsed.nextQuestion ?? safePending).trim(),
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 6. Limpieza opcional del archivo temporal en Gemini Files API al reiniciar sesión
  app.post('/api/pdf-chat/cleanup', async (req: Request, res: Response) => {
    try {
      const { fileName } = req.body as { fileName?: string };
      if (!fileName || typeof fileName !== 'string' || !/^files\/[a-zA-Z0-9_-]+$/.test(fileName)) {
        return res.status(204).end();
      }
      const ai = getAiClient();
      await ai.files.delete({ name: fileName }).catch(() => undefined);
      res.status(204).end();
    } catch {
      res.status(204).end();
    }
  });

  // 7. Estado y precarga local (sin consumo de cuota Gemini)
  app.get('/api/guide-chat/status', async (_req: Request, res: Response) => {
    const pdfAvailable =
      fs.existsSync(OFFICIAL_GUIDE_PDF_PATH) || fs.existsSync(CHRONOLOGY_DOSSIER_PDF_PATH);
    const configured = isAiConfigured();
    if (pdfAvailable && !cachedCombinedKnowledgeText) {
      void extractCombinedChatbotKnowledgeLocal().catch(() => undefined);
    }
    res.json({
      aiConfigured: configured,
      pdfAvailable,
      cached: Boolean(cachedCombinedKnowledgeText || cachedGuidePdf),
      pdfTitle: 'Chatbot · CINE RETO (1975–2026)',
    });
  });

  // 8. Chat de dudas sobre la app, películas y cronología histórica basado en las fuentes oficiales (SSE streaming)
  app.post('/api/guide-chat/ask', async (req: Request, res: Response) => {
    try {
      const { question, history } = req.body as {
        question?: string;
        history?: Array<{ role?: string; text?: string }>;
      };

      if (!question || typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Escribe una duda sobre la aplicación o las películas.' });
      }

      if (question.trim().length > 2000) {
        return res.status(400).json({
          error: 'La consulta es demasiado larga (máximo 2000 caracteres).',
        });
      }

      if (!fs.existsSync(OFFICIAL_GUIDE_PDF_PATH) && !fs.existsSync(CHRONOLOGY_DOSSIER_PDF_PATH)) {
        return res.status(404).json({
          error: 'No se encuentra la información de consulta en el servidor.',
        });
      }

      const ai = getAiClient();
      const guideText = await ensureOfficialGuideText(ai).catch(() => null);
      const guideFile = guideText ? null : await ensureOfficialGuideFile(ai);

      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (item): item is { role: 'user' | 'assistant'; text: string } =>
                (item?.role === 'user' || item?.role === 'assistant') &&
                typeof item?.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-6)
        : [];

      const conversationBlock =
        safeHistory.length > 0
          ? `Historial reciente:\n${safeHistory
              .map((h) => `${h.role === 'user' ? 'Usuario' : 'Chatbot'}: ${h.text.trim().slice(0, 450)}`)
              .join('\n')}\n\n`
          : '';

      const userPrompt = guideText
        ? `Fuentes oficiales de CINE RETO:\n"""\n${guideText}\n"""\n\n${conversationBlock}Pregunta del usuario: "${question.trim()}"`
        : `${conversationBlock}Pregunta del usuario sobre la aplicación: "${question.trim()}"`;

      const systemInstruction = `Eres el Chatbot de ayuda de CINE RETO (1975–2026), en español.
Responde EXCLUSIVAMENTE con los datos presentes en las fuentes oficiales proporcionadas (funcionamiento de la plataforma y enciclopedia de las 34 películas, intérpretes, premios y cronología social e histórica de España).

Reglas estrictas e inquebrantables:
1. No utilices conocimiento externo ni inventes funciones, botones, reglas, películas, premios ni hechos históricos que no consten en las fuentes proporcionadas.
2. Si la respuesta NO aparece en las fuentes proporcionadas, responde única y literalmente: "Lo siento, no dispongo de esta información. ¿Tienes otra pregunta para hacerme?"
3. Si la respuesta SÍ aparece:
   - Responde de forma breve, clara y directa (1 a 3 frases en texto plano, SIN asteriscos * ni Markdown).
   - PROHIBIDO escribir las palabras "PDF", "Chatbot PDF", "Chat PDF", "guía en PDF", "documento adjunto" o números de página. Llama siempre a la sección de ayuda simplemente "Chatbot".
4. No hagas preguntas de examen ni pidas ni repitas datos personales del usuario.`;

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let closed = false;
      req.on('close', () => {
        closed = true;
      });

      const runStream = async (
        modelName: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
        fileRef: CachedOfficialPdf | null
      ) => {
        return ai.interactions.create(
          {
            model: modelName,
            store: false,
            stream: true,
            system_instruction: systemInstruction,
            input:
              fileRef && !guideText
                ? [
                    {
                      type: 'document',
                      uri: fileRef.uri,
                      mime_type: fileRef.mimeType,
                    },
                    {
                      type: 'text',
                      text: userPrompt,
                    },
                  ]
                : userPrompt,
            generation_config: {
              thinking_level: modelName === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
            },
          },
          { maxRetries: 0 }
        );
      };

      const modelsToTry: Array<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'> =
        Date.now() < hydrogenCooldownUntilMs
          ? ['gemini-3.5-flash-lite']
          : ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
      let currentFile = guideFile;
      let emittedAnyText = false;
      let refreshedMissingFile = false;
      let lastStreamErr: unknown = null;

      for (let i = 0; i < modelsToTry.length; i += 1) {
        if (closed) break;
        const modelName = modelsToTry[i];
        let rawBuffer = '';
        let sentCleanLength = 0;

        const flushStreamText = (flushAll: boolean) => {
          if (closed || !rawBuffer) return;
          if (!flushAll) {
            const lastSpace = Math.max(rawBuffer.lastIndexOf(' '), rawBuffer.lastIndexOf('\n'));
            if (lastSpace <= 0) return;
            const headClean = sanitizeChatbotStreamText(rawBuffer.slice(0, lastSpace + 1));
            if (headClean.length > sentCleanLength) {
              const delta = headClean.slice(sentCleanLength);
              sentCleanLength = headClean.length;
              emittedAnyText = true;
              res.write(`data: ${JSON.stringify({ type: 'delta', text: delta })}\n\n`);
            }
          } else {
            const fullClean = sanitizeChatbotStreamText(rawBuffer);
            if (fullClean.length > sentCleanLength) {
              const delta = fullClean.slice(sentCleanLength);
              sentCleanLength = fullClean.length;
              emittedAnyText = true;
              res.write(`data: ${JSON.stringify({ type: 'delta', text: delta })}\n\n`);
            }
          }
        };

        try {
          const stream = await runStream(modelName, currentFile);
          for await (const event of stream) {
            if (closed) break;
            if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
              rawBuffer += event.delta.text;
              flushStreamText(false);
            }
          }
          flushStreamText(true);
          lastStreamErr = null;
          break;
        } catch (streamErr) {
          lastStreamErr = streamErr;
          if (modelName === 'gemini-4-hydrogen' && isRateLimitOrOverloadError(streamErr)) {
            hydrogenCooldownUntilMs = Date.now() + 5 * 60 * 1000;
          }
          if (closed || emittedAnyText) {
            throw streamErr;
          }

          if (!guideText && !refreshedMissingFile && isMissingFileError(streamErr)) {
            refreshedMissingFile = true;
            currentFile = await ensureOfficialGuideFile(ai, true);
            i -= 1;
            continue;
          }

          if (isRateLimitOrOverloadError(streamErr) && i < modelsToTry.length - 1) {
            continue;
          }

          throw streamErr;
        }
      }

      if (lastStreamErr && !emittedAnyText && !closed) {
        throw lastStreamErr;
      }

      if (!closed) {
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      }
    } catch (err) {
      if (!res.headersSent) {
        handleAiError(res, err);
      } else {
        console.error('Gemini SSE error:', err);
        const formatted = formatSpanishAiError(err);
        res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.error })}\n\n`);
        res.end();
      }
    }
  });

  // Manejador de errores de tamaño de carga (PDF > 50 MB)
  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'El archivo PDF supera el límite máximo permitido de 50 MB.',
      });
    }
    return next(err);
  });

  // Mount Vite in dev or serve dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CINE RETO server listening on http://0.0.0.0:${PORT}`);
    if (fs.existsSync(OFFICIAL_GUIDE_PDF_PATH) || fs.existsSync(CHRONOLOGY_DOSSIER_PDF_PATH)) {
      void extractCombinedChatbotKnowledgeLocal().catch(() => undefined);
    }
  });
}

startServer();
