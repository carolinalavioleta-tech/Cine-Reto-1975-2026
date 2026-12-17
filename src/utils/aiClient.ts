import { ERAS, MOVIES } from '../data/movies';
import { Movie } from '../types';
import { normalizeText } from './text';

export interface AiTextResult {
  text: string;
  source: 'gemini' | 'local';
}

export function buildLocalHistoricalContext(movie: Movie): string {
  const eraInfo = ERAS.find((e) => e.id === movie.era);
  const eraLine = eraInfo ? `Etapa ${eraInfo.label} (${eraInfo.title}). ` : '';
  const awardsLine = movie.awards.length > 0 ? ` Reconocimientos: ${movie.awards.join(' · ')}.` : '';
  const themesLine =
    movie.socialThemes.length > 0 ? ` Ejes temáticos: ${movie.socialThemes.join(', ')}.` : '';
  return `${eraLine}${movie.historicalContext}${themesLine}${awardsLine}`;
}

export function buildLocalDetectiveHint(movie: Movie): string {
  const eraInfo = ERAS.find((e) => e.id === movie.era);
  const themes = movie.socialThemes.slice(0, 2).join(' y ');
  return `Estrenada en ${movie.year} (${eraInfo?.title ?? movie.era}), dirigida por ${movie.director}. Género: ${movie.genres.join(' / ')}. Temas clave: ${themes}.`;
}

export async function fetchAiClue(payload: {
  movieId?: string;
  movieTitle: string;
  director: string;
  year: number;
  mode: 'hint' | 'context';
  usedCluesCount?: number;
}): Promise<AiTextResult> {
  const matchedMovie =
    (payload.movieId ? MOVIES.find((m) => m.id === payload.movieId) : undefined) ??
    MOVIES.find((m) => m.title === payload.movieTitle && m.year === payload.year);

  try {
    const res = await fetch('/api/ai/clue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data?.text) {
      return { text: data.text, source: 'gemini' };
    }
  } catch {
    // Fallback al archivo documental verificado
  }

  if (matchedMovie) {
    return {
      text:
        payload.mode === 'context'
          ? buildLocalHistoricalContext(matchedMovie)
          : buildLocalDetectiveHint(matchedMovie),
      source: 'local',
    };
  }

  throw new Error('No se pudo obtener información contextual para esta película.');
}

export async function fetchEscapeRiddle(payload: {
  movieId?: string;
  movieTitle: string;
  year: number;
  director: string;
  synopsis: string;
}): Promise<{ narrative: string; riddle: string; hint: string; source: 'gemini' | 'local' }> {
  try {
    const res = await fetch('/api/ai/escape-riddle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data?.riddle) {
      return { ...data, source: 'gemini' };
    }
  } catch {
    // Fallback al archivo documental verificado
  }

  const matched =
    (payload.movieId ? MOVIES.find((m) => m.id === payload.movieId) : undefined) ??
    MOVIES.find((m) => m.title === payload.movieTitle);
  const eraInfo = matched ? ERAS.find((e) => e.id === matched.era) : undefined;

  return {
    narrative: `En la cabina secreta aparece una lata de 35 mm etiquetada con el año ${payload.year} y los símbolos ${matched?.emojis ?? '🎬'}. ${eraInfo ? `Pertenece al periodo "${eraInfo.title}".` : ''}`,
    riddle: `Escribe el título de la película dirigida por ${payload.director} en ${payload.year}: ${payload.synopsis}`,
    hint: `Intérpretes principales: ${matched?.cast.slice(0, 2).join(' y ') ?? 'reparto español'}.`,
    source: 'local',
  };
}

export async function fetchCinemaAssistant(query: string): Promise<AiTextResult> {
  try {
    const res = await fetch('/api/ai/cinema-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    if (res.ok && data?.answer) {
      return { text: data.answer, source: 'gemini' };
    }
  } catch {
    // Fallback al archivo documental verificado
  }

  const q = normalizeText(query);
  const terms = q.split(' ').filter((w) => w.length > 2);
  const scored = MOVIES.map((m) => {
    const hay = normalizeText(
      `${m.title} ${m.director} ${m.year} ${m.era} ${m.historicalContext} ${m.synopsis} ${m.socialThemes.join(' ')} ${m.awards.join(' ')} ${m.cast.join(' ')}`
    );
    const hits = terms.reduce((acc, term) => (hay.includes(term) ? acc + 1 : acc), 0);
    return { movie: m, hits };
  })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2);

  if (scored.length > 0) {
    const summary = scored
      .map(
        ({ movie }) =>
          `• ${movie.title} (${movie.year}, dir. ${movie.director}): ${movie.historicalContext}`
      )
      .join(' ');
    return {
      text: `Referencias del archivo documental de CINE RETO relacionadas con tu consulta: ${summary}`,
      source: 'local',
    };
  }

  const eraSummary = ERAS.map((e) => `${e.label} (${e.title})`).join(', ');
  return {
    text: `El archivo verificado de CINE RETO abarca 34 películas clave entre 1975 y 2026 divididas en seis etapas: ${eraSummary}. Puedes buscar cualquier título, dirección o temática en el buscador superior.`,
    source: 'local',
  };
}
