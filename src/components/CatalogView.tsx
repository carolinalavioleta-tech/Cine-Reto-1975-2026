import { Film, Moon, Play, Shuffle, Sparkles, Sun } from 'lucide-react';
import { GAME_CATALOG } from '../data/gameContent';
import { ERAS, MOVIES } from '../data/movies';
import { DifficultyLevel, EraId, GameId, PlayerProfile, ThemeMode } from '../types';
import { getPlayerRank } from '../utils/storage';
import { ChatbotAvatar } from './ChatbotAvatar';

interface CatalogViewProps {
  profile: PlayerProfile;
  difficulty: DifficultyLevel;
  eraFilter: EraId | 'todas';
  theme: ThemeMode;
  pendingSurpriseCount: number;
  onChangeTheme: (t: ThemeMode) => void;
  onChangeDifficulty: (d: DifficultyLevel) => void;
  onChangeEraFilter: (e: EraId | 'todas') => void;
  onSelectGame: (gameId: GameId) => void;
  onSurpriseChallenge: () => void;
  onOpenLibrary: () => void;
  onOpenPdfChat: () => void;
  onOpenIntro: () => void;
}

const DIFFICULTIES: { id: DifficultyLevel; label: string }[] = [
  { id: 'principiante', label: 'Principiante' },
  { id: 'cinefilo', label: 'Cinéfilo' },
  { id: 'experto', label: 'Experto' },
];

export function CatalogView({
  profile,
  difficulty,
  eraFilter,
  theme,
  pendingSurpriseCount,
  onChangeTheme,
  onChangeDifficulty,
  onChangeEraFilter,
  onSelectGame,
  onSurpriseChallenge,
  onOpenLibrary,
  onOpenPdfChat,
  onOpenIntro,
}: CatalogViewProps) {
  const rank = getPlayerRank(profile.totalPoints);
  const mvpGames = GAME_CATALOG.filter((g) => g.category === 'mvp');
  const extendedGames = GAME_CATALOG.filter((g) => g.category !== 'mvp');
  const activeEraInfo = eraFilter === 'todas' ? null : ERAS.find((e) => e.id === eraFilter) ?? null;
  const eraMovies =
    eraFilter === 'todas'
      ? MOVIES
      : MOVIES.filter((m) => m.era === eraFilter).sort((a, b) => a.year - b.year);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-10">
      {/* Hero section with Almodóvar M3 theatrical framing */}
      <section className="relative grid gap-0 lg:grid-cols-[1.15fr_0.85fr] items-stretch overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm">
        <div className="flex flex-col justify-between p-7 md:p-10 pattern-lunares-subtle">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--md-gold-text)] mb-3">
              <span>Cine español</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">1975–2026</span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--md-fuchsia)] font-semibold">Edición Almodovariana</span>
            </div>
            <h1 className="font-display text-3xl md:text-5xl font-extrabold leading-[1.08] text-[var(--md-on-surface)] text-balance">
              Más de 50 años de cine español.{' '}
              <span className="italic text-[var(--md-primary)]">¿Cuánto sabes?</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--md-on-surface-muted)]">
              Del Madrid de la Movida a las salas contemporáneas: juega con cartelería pop, memoria en 3D,
              cronología histórica, bandasonoras e inteligencia artificial en directo.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectGame('trivial')}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-3 text-sm font-semibold text-[var(--md-on-primary)] shadow-sm transition-colors hover:bg-[var(--md-primary-hover)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Empezar a jugar</span>
            </button>
            <button
              type="button"
              onClick={onSurpriseChallenge}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-cobalt-container)] border border-[var(--md-cobalt)]/35 px-5 py-3 text-sm font-semibold text-[var(--md-on-cobalt-container)] transition-colors hover:opacity-90 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              <Shuffle className="h-4 w-4" />
              <span>
                Reto sorpresa{pendingSurpriseCount > 0 ? ` (${pendingSurpriseCount} pendientes)` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-5 py-3 text-sm font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              Explorar biblioteca
            </button>
          </div>
        </div>

        <div className="relative min-h-[260px] lg:h-full border-t lg:border-t-0 lg:border-l border-[var(--md-outline)]">
          <img
            src="/src/assets/images/hero_cinema_marquee_1796963213372.jpg"
            alt="Interior de sala clásica de cine español con haz de proyector"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onOpenIntro}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/70 px-3.5 py-2 text-xs font-semibold text-[#FFF6E9] backdrop-blur-sm transition-colors hover:bg-black/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-gold-fill)]"
          >
            <Film className="h-3.5 w-3.5 text-[#F2B705]" />
            <span>Ver presentación</span>
          </button>
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-[#FFF6E9]">
            <span className="font-display italic">Carlos y Carolina · CIFO La Violeta</span>
            <span className="font-mono text-[#F2B705] tabular-nums">{MOVIES.length} obras</span>
          </div>
        </div>
      </section>

      {/* 4-column summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5">
        <div>
          <div className="text-xs text-[var(--md-on-surface-muted)]">Puntuación global</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[var(--md-gold-text)] tabular-nums">
            {profile.totalPoints} pts
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--md-on-surface-muted)]">Nivel de experiencia</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-[var(--md-on-surface)]">{rank.label}</span>
            <span className="font-mono text-xs text-[var(--md-cobalt)] tabular-nums">
              {rank.progressPct}%
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--md-on-surface-muted)]">Partidas completadas</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[var(--md-on-surface)] tabular-nums">
            {profile.gamesPlayed}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--md-on-surface-muted)]">Catálogo verificado</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[var(--md-on-surface)] tabular-nums">
            {MOVIES.length} películas
          </div>
        </div>
      </section>

      {/* Atmosphere, Difficulty & Era selector toolbar */}
      <section className="space-y-4 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-4 md:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Atmosphere M3 Switcher */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[var(--md-on-surface-muted)]">Atmósfera:</span>
            <div
              className="inline-flex rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-1"
              role="group"
              aria-label="Seleccionar atmósfera visual"
            >
              <button
                type="button"
                onClick={() => onChangeTheme('nocturna')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'nocturna'
                    ? 'bg-[var(--md-cobalt-container)] text-[var(--md-on-cobalt-container)] font-semibold'
                    : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Sala Nocturna</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('pop-madrid')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'pop-madrid'
                    ? 'bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)] font-semibold'
                    : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Edición Pop Madrid</span>
              </button>
            </div>
          </div>

          {/* Difficulty */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[var(--md-on-surface-muted)]">Dificultad:</span>
            <div className="inline-flex rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-1">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChangeDifficulty(d.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    difficulty === d.id
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold'
                      : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--md-outline)] pt-4">
          <span className="text-xs font-medium text-[var(--md-on-surface-muted)] mr-1">Etapa histórica:</span>
          <button
            type="button"
            onClick={() => onChangeEraFilter('todas')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              eraFilter === 'todas'
                ? 'bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)] font-semibold'
                : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            Todas (1975–2026)
          </button>
          {ERAS.map((era) => (
            <button
              key={era.id}
              type="button"
              onClick={() => onChangeEraFilter(era.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-mono transition-colors whitespace-nowrap ${
                eraFilter === era.id
                  ? 'bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)] font-semibold'
                  : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              {era.label}
            </button>
          ))}
        </div>

        {activeEraInfo && (
          <div className="rounded-xl border border-[var(--md-gold-fill)]/45 bg-[var(--md-surface-container)] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--md-gold-text)]">
                  Etapa activa en todos los juegos · {activeEraInfo.label}
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                  {activeEraInfo.title}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--md-on-surface-muted)]">
                  {activeEraInfo.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-medium text-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)] whitespace-nowrap"
              >
                Ver fichas en biblioteca ({eraMovies.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--md-outline)]">
              <span className="text-[11px] font-medium text-[var(--md-on-surface-muted)] mr-1">
                Películas asociadas:
              </span>
              {eraMovies.map((movie) => (
                <span
                  key={movie.id}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--md-outline)] bg-[var(--md-surface)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface)]"
                >
                  <span className="font-medium">{movie.title}</span>
                  <span className="font-mono text-[10px] text-[var(--md-on-surface-muted)]">
                    ({movie.year})
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Primary MVP games */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
            Modalidades principales
          </h2>
          <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
            Partidas dinámicas con comodines, autocompletado inteligente, volteo 3D y línea temporal interactiva.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mvpGames.map((game) => {
            const best = profile.bestByGame[game.id];
            return (
              <article
                key={game.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[var(--md-primary)]/60"
              >
                <div className="h-2 w-full pattern-vichy-subtle border-b border-[var(--md-outline)]" />
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="text-xs text-[var(--md-on-surface-muted)] mb-2">
                      <span>{game.difficultyLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{game.estimatedMinutes}</span>
                      {game.usesAi && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[var(--md-cobalt)] font-medium">Apoyo Gemini IA</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
                      {game.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                      {game.shortDescription}
                    </p>
                    {activeEraInfo && (
                      <p className="mt-2.5 text-[11px] font-medium text-[var(--md-cobalt)]">
                        Asociado a {activeEraInfo.label} · {eraMovies.length} películas
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--md-outline)] pt-4">
                    <span className="font-mono text-xs text-[var(--md-gold-text)] tabular-nums font-medium">
                      {best ? `Récord: ${best} pts` : 'Sin partidas'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectGame(game.id)}
                      className="rounded-xl bg-[var(--md-primary)] px-4 py-2 text-xs font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)] whitespace-nowrap"
                    >
                      Jugar
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Extended & AI games */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
            Experiencias con IA y catálogo ampliado
          </h2>
          <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
            Citas y frases míticas, Gala de los Goya, bandas sonoras de 12 s, crucigrama, puzle y escape room con IA.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {extendedGames.map((game) => {
            const best = profile.bestByGame[game.id];
            return (
              <article
                key={game.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[var(--md-cobalt)]/60"
              >
                <div className="h-1.5 w-full pattern-lunares-subtle border-b border-[var(--md-outline)]" />
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)] mb-2">
                      {game.usesAi && <Sparkles className="h-3.5 w-3.5 text-[var(--md-fuchsia)]" />}
                      <span className={game.usesAi ? 'text-[var(--md-fuchsia)] font-semibold' : ''}>
                        {game.usesAi ? 'Impulsado por Gemini IA' : game.difficultyLabel}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{game.estimatedMinutes}</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
                      {game.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                      {game.shortDescription}
                    </p>
                    {activeEraInfo && (
                      <p className="mt-2.5 text-[11px] font-medium text-[var(--md-cobalt)]">
                        Asociado a {activeEraInfo.label} · {eraMovies.length} películas
                      </p>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--md-outline)] pt-4">
                    <span className="font-mono text-xs text-[var(--md-gold-text)] tabular-nums font-medium">
                      {best ? `Récord: ${best} pts` : 'Sin partidas'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectGame(game.id)}
                      className="rounded-xl bg-[var(--md-cobalt-container)] border border-[var(--md-cobalt)]/30 px-4 py-2 text-xs font-semibold text-[var(--md-on-cobalt-container)] transition-colors hover:opacity-90 whitespace-nowrap"
                    >
                      Abrir juego
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[var(--md-cobalt)]/60">
            <div className="h-1.5 w-full pattern-lunares-subtle border-b border-[var(--md-outline)]" />
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)] mb-2">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--md-fuchsia)]" />
                  <span className="text-[var(--md-fuchsia)] font-semibold">
                    Asistente de ayuda
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>Respuestas al instante</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ChatbotAvatar size="md" />
                  <h3 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
                    Chatbot
                  </h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                  Resuelve dudas sobre cómo jugar, las etapas históricas o el funcionamiento de la plataforma en cualquier momento.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--md-outline)] pt-4">
                <span className="font-mono text-xs text-[var(--md-on-surface-muted)] font-medium">
                  Sin guardado de datos
                </span>
                <button
                  type="button"
                  onClick={onOpenPdfChat}
                  className="rounded-xl bg-[var(--md-cobalt-container)] border border-[var(--md-cobalt)]/30 px-4 py-2 text-xs font-semibold text-[var(--md-on-cobalt-container)] transition-colors hover:opacity-90 whitespace-nowrap"
                >
                  Abrir Chatbot
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
