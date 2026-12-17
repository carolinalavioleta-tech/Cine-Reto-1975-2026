import { BookOpen, CheckCircle2, ExternalLink, Search, Sparkles, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { ERAS, MOVIES } from '../data/movies';
import { EraId, Movie } from '../types';
import { fetchCinemaAssistant } from '../utils/aiClient';
import { normalizeText } from '../utils/text';
import { PosterArtwork } from './PosterArtwork';

interface LibraryViewProps {
  selectedEra?: EraId | 'todas';
  onChangeEra?: (era: EraId | 'todas') => void;
}

export function LibraryView({ selectedEra: controlledEra, onChangeEra }: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [localEra, setLocalEra] = useState<EraId | 'todas'>('todas');
  const selectedEra = controlledEra ?? localEra;
  const setSelectedEra = (era: EraId | 'todas') => {
    if (onChangeEra) onChangeEra(era);
    else setLocalEra(era);
  };
  const [visualMode, setVisualMode] = useState<'commons' | 'cartel'>('commons');
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);

  const [aiQuery, setAiQuery] = useState('');
  const [aiAnswer, setAiAnswer] = useState<{ text: string; source: 'gemini' | 'local' } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const filteredMovies = useMemo(() => {
    const q = normalizeText(search);
    return MOVIES.filter((m) => {
      if (selectedEra !== 'todas' && m.era !== selectedEra) return false;
      if (!q) return true;
      const haystack = normalizeText(
        `${m.title} ${m.director} ${m.year} ${m.cast.join(' ')} ${m.genres.join(' ')} ${m.socialThemes.join(' ')}`
      );
      return haystack.includes(q);
    }).sort((a, b) => a.year - b.year);
  }, [search, selectedEra]);

  const activeEraInfo = selectedEra === 'todas' ? null : ERAS.find((e) => e.id === selectedEra);

  const handleAskAssistant = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim() || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const answer = await fetchCinemaAssistant(aiQuery);
      setAiAnswer(answer);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'No se pudo consultar al asistente.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--md-outline)] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[var(--md-on-surface)]">
            Biblioteca cinematográfica
          </h1>
          <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
            Archivo histórico y fichas verificadas del cine español desde la Transición hasta la actualidad.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar título, dirección, reparto o tema..."
            aria-label="Buscar en la biblioteca cinematográfica"
            className="w-full rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] pl-10 pr-4 py-2.5 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none"
          />
        </div>
      </div>

      {/* Era timeline tabs & visual source switcher */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedEra('todas')}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedEra === 'todas'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                  : 'border border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              Todas ({MOVIES.length})
            </button>
            {ERAS.map((era) => (
              <button
                key={era.id}
                type="button"
                onClick={() => setSelectedEra(era.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap ${
                  selectedEra === era.id
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                    : 'border border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {era.label}
              </button>
            ))}
          </div>

          <div
            className="inline-flex self-start rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-1"
            role="group"
            aria-label="Modo de imagen de las películas"
          >
            <button
              type="button"
              onClick={() => setVisualMode('commons')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                visualMode === 'commons'
                  ? 'bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)] font-semibold'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              Imágenes Wikimedia Commons
            </button>
            <button
              type="button"
              onClick={() => setVisualMode('cartel')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                visualMode === 'cartel'
                  ? 'bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)] font-semibold'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              Carteles ilustrados
            </button>
          </div>
        </div>

        {visualMode === 'commons' && (
          <p className="text-xs text-[var(--md-on-surface-muted)]">
            Cada película está vinculada a su archivo verificado en Wikimedia Commons bajo licencia libre o dominio público
            (logotipos oficiales, localizaciones, claqueta de rodaje o retratos de dirección y reparto).
          </p>
        )}

        {activeEraInfo && (
          <div className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-5 py-4">
            <h2 className="font-display text-lg font-semibold text-[var(--md-gold-text)]">
              {activeEraInfo.label} · {activeEraInfo.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">{activeEraInfo.summary}</p>
          </div>
        )}
      </div>

      {/* Movie Grid */}
      {filteredMovies.length === 0 ? (
        <div className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-10 text-center">
          <p className="text-sm text-[var(--md-on-surface-muted)]">
            No se encontraron películas para tu búsqueda. Prueba con otro título, década o cineasta.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredMovies.map((movie) => (
            <button
              key={movie.id}
              type="button"
              onClick={() => setSelectedMovie(movie)}
              className="group text-left rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-3.5 transition-transform duration-150 hover:-translate-y-0.5 hover:border-[var(--md-primary)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              <PosterArtwork movie={movie} preferWikimedia={visualMode === 'commons'} />
              <div className="mt-3 space-y-1">
                <div className="text-xs text-[var(--md-on-surface-muted)]">
                  <span className="font-mono tabular-nums">{movie.year}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{movie.director}</span>
                </div>
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)] group-hover:text-[var(--md-primary)] transition-colors">
                  {movie.title}
                </h3>
                <p className="text-xs text-[var(--md-on-surface-muted)] line-clamp-2">
                  {visualMode === 'commons' && movie.wikimediaCommons
                    ? `${movie.wikimediaCommons.caption} · ${movie.wikimediaCommons.license}`
                    : movie.synopsis}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Gemini Cinema Assistant */}
      <section className="overflow-hidden rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)]">
        <div className="h-1.5 w-full pattern-vichy-subtle border-b border-[var(--md-outline)]" />
        <div className="p-6 md:p-8">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-fuchsia)] mb-1">
                <Sparkles className="h-4 w-4" />
                <span>Asistente cultural con Gemini IA</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
                Consulta historia, directoras o recomendaciones
              </h2>
              <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
                Pregunta sobre movimientos del cine español, contexto social o qué película ver según tus gustos.
              </p>
            </div>
          </div>

          <form onSubmit={handleAskAssistant} className="mt-5 flex flex-wrap gap-3">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="Ej. ¿Qué supuso El crimen de Cuenca para la libertad de expresión?"
              aria-label="Consulta para el asistente de cine español"
              className="flex-1 min-w-[260px] rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-4 py-3 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="rounded-xl bg-[var(--md-primary)] px-5 py-3 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)] disabled:opacity-50 whitespace-nowrap"
            >
              {aiLoading ? 'Consultando...' : 'Preguntar a la IA'}
            </button>
          </form>

          {aiError && <p className="mt-3 text-xs text-[var(--md-primary)] font-medium">{aiError}</p>}
          {aiAnswer && (
            <div className="mt-4 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-5">
              <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">{aiAnswer.text}</p>
              <p className="mt-3 text-[11px] text-[var(--md-on-surface-muted)]">
                {aiAnswer.source === 'gemini'
                  ? 'Respuesta generada mediante Gemini IA. Contrasta datos oficiales en ICAA, Academia de Cine o Filmoteca Española.'
                  : 'Consulta resuelta sobre el archivo documental local (Gemini IA no disponible en este entorno).'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Reference Sources */}
      <section className="border-t border-[var(--md-outline)] pt-6 text-xs text-[var(--md-on-surface-muted)]">
        <div className="flex items-center gap-2 font-semibold text-[var(--md-on-surface)] mb-2">
          <BookOpen className="h-4 w-4 text-[var(--md-gold-text)]" />
          <span>Fuentes de referencia y verificación documental</span>
        </div>
        <p className="leading-relaxed">
          Ministerio de Cultura (ICAA) · Academia de las Artes y las Ciencias Cinematográficas de España ·
          Premios Goya · Filmoteca Española · Wikimedia Commons · FilmAffinity · TMDB.
        </p>
      </section>

      {/* Movie Detail Modal */}
      {selectedMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-scrim)] p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-movie-title"
        >
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedMovie(null)}
              aria-label="Cerrar ficha de película"
              className="absolute right-4 top-4 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-2 text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid gap-6 md:grid-cols-[220px_1fr]">
              <PosterArtwork movie={selectedMovie} preferWikimedia={visualMode === 'commons'} />

              <div className="space-y-4">
                <div>
                  <div className="text-xs font-medium text-[var(--md-gold-text)]">
                    {selectedMovie.year}
                    {selectedMovie.productionYear ? ` (rodada en ${selectedMovie.productionYear})` : ''}
                    {' · '}
                    {selectedMovie.genres.join(' / ')}
                  </div>
                  <h2
                    id="modal-movie-title"
                    className="mt-1 font-display text-2xl font-bold text-[var(--md-on-surface)]"
                  >
                    {selectedMovie.title}
                  </h2>
                  <p className="text-sm text-[var(--md-on-surface-muted)] mt-0.5">
                    Dirección: {selectedMovie.director}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">
                  {selectedMovie.synopsis}
                </p>

                <div className="space-y-2 border-t border-[var(--md-outline)] pt-3 text-xs text-[var(--md-on-surface-muted)]">
                  <p>
                    <strong className="text-[var(--md-on-surface)]">Reparto principal:</strong>{' '}
                    {selectedMovie.cast.join(', ')}
                  </p>
                  <p>
                    <strong className="text-[var(--md-on-surface)]">Contexto histórico:</strong>{' '}
                    {selectedMovie.historicalContext}
                  </p>
                  <p>
                    <strong className="text-[var(--md-on-surface)]">Temáticas sociales:</strong>{' '}
                    {selectedMovie.socialThemes.join(' · ')}
                  </p>
                  <p>
                    <strong className="text-[var(--md-on-surface)]">Reconocimientos:</strong>{' '}
                    {selectedMovie.awards.join(' · ')}
                  </p>
                  {selectedMovie.posterDescription && (
                    <p>
                      <strong className="text-[var(--md-on-surface)]">Cartelería representativa:</strong>{' '}
                      {selectedMovie.posterDescription}
                    </p>
                  )}
                  {selectedMovie.wikimediaCommons && (
                    <p>
                      <strong className="text-[var(--md-on-surface)]">Archivo Wikimedia Commons:</strong>{' '}
                      {selectedMovie.wikimediaCommons.caption} · Licencia{' '}
                      {selectedMovie.wikimediaCommons.license} ·{' '}
                      <a
                        href={selectedMovie.wikimediaCommons.commonsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--md-cobalt)] underline underline-offset-2 hover:opacity-80"
                      >
                        <span>{selectedMovie.wikimediaCommons.fileTitle}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--md-outline)] pt-3 text-[11px] text-[var(--md-on-surface-muted)]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--md-emerald)] font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Ficha verificada</span>
                  </span>
                  <span>Fuentes: {selectedMovie.sources.join(', ')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
