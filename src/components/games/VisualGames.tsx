import { ArrowRight, Eye, HelpCircle, RefreshCw, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useMemo, useState } from 'react';
import { ACTORS } from '../../data/gameContent';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, Movie, ThemeMode } from '../../types';
import { playFeedbackTone } from '../../utils/audio';
import { matchesMovieTitle, shuffleArray } from '../../utils/text';
import { GameShell } from '../GameShell';
import { PosterArtwork } from '../PosterArtwork';
import { TitleAutocompleteInput } from '../TitleAutocompleteInput';

interface VisualGamesProps {
  mode: 'cartel' | 'actor' | 'puzle';
  difficulty: DifficultyLevel;
  eraFilter: EraId | 'todas';
  soundEnabled: boolean;
  theme: ThemeMode;
  playerTotalPoints: number;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onExit: () => void;
  onComplete: (result: {
    gameId: GameId;
    gameTitle: string;
    score: number;
    accuracy: number;
    usedAi: boolean;
    maxStreak: number;
  }) => { totalPoints: number; levelUpFrom: string | null };
}

export function VisualGames({
  mode,
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: VisualGamesProps) {
  if (mode === 'puzle') {
    return (
      <PosterPuzzleGame
        difficulty={difficulty}
        eraFilter={eraFilter}
        soundEnabled={soundEnabled}
        theme={theme}
        playerTotalPoints={playerTotalPoints}
        onToggleTheme={onToggleTheme}
        onToggleSound={onToggleSound}
        onExit={onExit}
        onComplete={onComplete}
      />
    );
  }

  if (mode === 'actor') {
    return (
      <ActorPixelGame
        difficulty={difficulty}
        eraFilter={eraFilter}
        soundEnabled={soundEnabled}
        theme={theme}
        playerTotalPoints={playerTotalPoints}
        onToggleTheme={onToggleTheme}
        onToggleSound={onToggleSound}
        onExit={onExit}
        onComplete={onComplete}
      />
    );
  }

  return (
    <GuessPosterGame
      difficulty={difficulty}
      eraFilter={eraFilter}
      soundEnabled={soundEnabled}
      theme={theme}
      playerTotalPoints={playerTotalPoints}
      onToggleTheme={onToggleTheme}
      onToggleSound={onToggleSound}
      onExit={onExit}
      onComplete={onComplete}
    />
  );
}

function GuessPosterGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: Omit<VisualGamesProps, 'mode'>) {
  const [seed, setSeed] = useState(0);

  const rounds = useMemo(() => {
    const featured = MOVIES.filter((m) => (eraFilter === 'todas' ? true : m.era === eraFilter));
    const pool = featured.length > 0 ? featured : MOVIES;
    const withImage = pool.filter((m) => Boolean(m.posterImage));
    const withoutImage = shuffleArray(pool.filter((m) => !m.posterImage));
    return [...shuffleArray(withImage), ...withoutImage].slice(0, 5);
  }, [eraFilter, seed]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [revealed, setRevealed] = useState<boolean[]>(() => {
    const arr = Array(9).fill(false);
    arr[4] = true;
    return arr;
  });
  const [guess, setGuess] = useState('');
  const [expertNoHelp, setExpertNoHelp] = useState(false);
  const [showChoices, setShowChoices] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won' | 'skipped'>('playing');
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const target: Movie = rounds[roundIdx];

  const options = useMemo(() => {
    const sameEraOthers = shuffleArray(
      MOVIES.filter((m) => m.id !== target.id && (eraFilter === 'todas' || m.era === eraFilter))
    );
    const fallbackOthers = shuffleArray(
      MOVIES.filter((m) => m.id !== target.id && m.era !== eraFilter)
    );
    const others = [...sameEraOthers, ...fallbackOthers].slice(0, 3);
    return shuffleArray([target, ...others]);
  }, [target, eraFilter]);

  const openCount = revealed.filter(Boolean).length;
  const potentialPrize = Math.max(
    60,
    260 - (openCount - 1) * 22 - (showChoices ? 60 : 0) + (expertNoHelp ? 40 : 0)
  );

  const handleRevealTile = (idx: number) => {
    if (status !== 'playing' || revealed[idx]) return;
    playFeedbackTone('flip', soundEnabled);
    setRevealed((prev) => prev.map((v, i) => (i === idx ? true : v)));
  };

  const resolveCorrect = () => {
    playFeedbackTone('correct', soundEnabled);
    const nextStreak = streak + 1;
    setScore((s) => s + potentialPrize);
    setCorrectCount((c) => c + 1);
    setStreak(nextStreak);
    setMaxStreak((m) => Math.max(m, nextStreak));
    setRevealed(Array(9).fill(true));
    setWrongMsg(null);
    setStatus('won');
  };

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (status !== 'playing' || !guess.trim()) return;
    if (matchesMovieTitle(guess, target.title, target.alternativeTitles)) {
      resolveCorrect();
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
      setWrongMsg('No coincide con este cartel. Abre otro fragmento o prueba con otro título.');
    }
  };

  const handleChoiceGuess = (movieId: string) => {
    if (status !== 'playing') return;
    if (movieId === target.id) {
      resolveCorrect();
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
      setRevealed(Array(9).fill(true));
      setStatus('skipped');
    }
  };

  const handleGiveUp = () => {
    playFeedbackTone('wrong', soundEnabled);
    setStreak(0);
    setRevealed(Array(9).fill(true));
    setWrongMsg(null);
    setStatus('skipped');
  };

  const handleNext = () => {
    if (roundIdx + 1 >= rounds.length) {
      const accuracy = Math.round((correctCount / rounds.length) * 100);
      const outcome = onComplete({
        gameId: 'cartel',
        gameTitle: 'Adivina el cartel',
        score,
        accuracy,
        usedAi: false,
        maxStreak,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    const nextTiles = Array(9).fill(false);
    nextTiles[4] = true;
    setRoundIdx((r) => r + 1);
    setRevealed(nextTiles);
    setGuess('');
    setShowChoices(false);
    setWrongMsg(null);
    setStatus('playing');
  };

  const reset = () => {
    const nextTiles = Array(9).fill(false);
    nextTiles[4] = true;
    setSeed((s) => s + 1);
    setRoundIdx(0);
    setRevealed(nextTiles);
    setGuess('');
    setShowChoices(false);
    setWrongMsg(null);
    setStatus('playing');
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Adivina el cartel"
      subtitle="Revela fragmentos progresivos para identificar la obra"
      score={score}
      streak={streak}
      roundLabel={`${roundIdx + 1}/${rounds.length}`}
      difficulty={difficulty}
      eraFilter={eraFilter}
      soundEnabled={soundEnabled}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onToggleSound={onToggleSound}
      onExit={onExit}
      finishedSummary={
        finished
          ? {
              totalScore: score,
              accuracy: Math.round((correctCount / rounds.length) * 100),
              message: `Identificaste ${correctCount} de ${rounds.length} carteles.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <motion.div
        key={target.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="grid gap-8 md:grid-cols-[300px_1fr] items-start rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm"
      >
        <div>
          <PosterArtwork
            movie={target}
            hideTitle={status === 'playing'}
            revealedTiles={revealed}
            onRevealTile={handleRevealTile}
          />
          <p className="mt-3 text-xs text-[var(--md-on-surface-muted)] text-center">
            Pulsa los números para descubrir más zona del cartel ({openCount}/9 abiertos).
          </p>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--md-gold-text)] font-semibold mb-2">
              <span>Año {target.year} · {target.genres[0]}</span>
              <span className="font-mono tabular-nums">
                Premio actual: {potentialPrize} pts
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
              ¿A qué película corresponde este cartel?
            </h2>
            <p className="mt-2 text-sm text-[var(--md-on-surface-muted)]">
              Cuantos menos fragmentos abras, mayor puntuación sumarás al acertar el título.
            </p>

            {status === 'playing' ? (
              <div className="mt-6 space-y-4">
                <form onSubmit={handleSubmitGuess} className="space-y-3">
                  <TitleAutocompleteInput
                    value={guess}
                    onChange={(val) => {
                      setGuess(val);
                      setWrongMsg(null);
                    }}
                    expertNoHelp={expertNoHelp}
                    onToggleExpertNoHelp={() => setExpertNoHelp((v) => !v)}
                    placeholder="Escribe el título de la película..."
                    ariaLabel="Adivinar cartel"
                  />

                  {wrongMsg && (
                    <p className="text-xs font-medium text-[var(--md-primary)]">{wrongMsg}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      className="rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)]"
                    >
                      Comprobar título
                    </button>
                    {!showChoices && (
                      <button
                        type="button"
                        onClick={() => {
                          playFeedbackTone('click', soundEnabled);
                          setShowChoices(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
                      >
                        <HelpCircle className="h-3.5 w-3.5 text-[var(--md-gold-text)]" />
                        <span>Ver 4 opciones (-60 pts)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleGiveUp}
                      className="ml-auto text-xs text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]"
                    >
                      Ver solución
                    </button>
                  </div>
                </form>

                {showChoices && (
                  <div className="grid gap-2.5 border-t border-[var(--md-outline)] pt-4">
                    {options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChoiceGuess(opt.id)}
                        className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-left text-sm font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)]"
                      >
                        <span className="font-semibold">{opt.title}</span>
                        <span className="ml-2 text-xs text-[var(--md-on-surface-muted)]">({opt.year})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5">
                <p className="text-sm font-bold text-[var(--md-gold-text)] mb-1">
                  {status === 'won' ? '¡Cartel identificado!' : 'Cartel revelado:'} {target.title} ({target.year})
                </p>
                <p className="text-sm text-[var(--md-on-surface-muted)] leading-relaxed">
                  Dirigida por <strong className="text-[var(--md-on-surface)]">{target.director}</strong>.{' '}
                  {target.historicalContext}
                </p>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
                  >
                    <span>{roundIdx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente cartel'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </GameShell>
  );
}

function ActorPixelGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: Omit<VisualGamesProps, 'mode'>) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => {
    const filtered = ACTORS.filter((a) =>
      eraFilter === 'todas' ? true : a.eras.includes(eraFilter)
    );
    const pool = filtered.length > 0 ? filtered : ACTORS;
    return shuffleArray(pool).slice(0, 5);
  }, [eraFilter, seed]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [clarityLevel, setClarityLevel] = useState(1);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const actor = rounds[roundIdx];
  const options = useMemo(() => {
    const others = shuffleArray(ACTORS.filter((a) => a.id !== actor.id)).slice(0, 3);
    return shuffleArray([actor, ...others]);
  }, [actor]);

  const blurPx = clarityLevel === 1 ? 16 : clarityLevel === 2 ? 6 : 0;

  const handleSharpen = () => {
    if (clarityLevel >= 3 || selectedName !== null) return;
    playFeedbackTone('click', soundEnabled);
    setClarityLevel((c) => c + 1);
  };

  const handleGuess = (name: string) => {
    if (selectedName !== null) return;
    setSelectedName(name);
    setClarityLevel(3);
    if (name === actor.name) {
      playFeedbackTone('correct', soundEnabled);
      const earned = clarityLevel === 1 ? 220 : clarityLevel === 2 ? 150 : 100;
      const nextStreak = streak + 1;
      setScore((s) => s + earned);
      setCorrectCount((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= rounds.length) {
      const accuracy = Math.round((correctCount / rounds.length) * 100);
      const outcome = onComplete({
        gameId: 'actor',
        gameTitle: '¿Quién es este actor o actriz?',
        score,
        accuracy,
        usedAi: false,
        maxStreak,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    setRoundIdx((r) => r + 1);
    setClarityLevel(1);
    setSelectedName(null);
    setImgFailed(false);
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setRoundIdx(0);
    setClarityLevel(1);
    setSelectedName(null);
    setImgFailed(false);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="¿Quién es este actor o actriz?"
      subtitle="Enfoca el retrato cinematográfico progresivamente"
      score={score}
      streak={streak}
      roundLabel={`${roundIdx + 1}/${rounds.length}`}
      difficulty={difficulty}
      eraFilter={eraFilter}
      soundEnabled={soundEnabled}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onToggleSound={onToggleSound}
      onExit={onExit}
      finishedSummary={
        finished
          ? {
              totalScore: score,
              accuracy: Math.round((correctCount / rounds.length) * 100),
              message: `Reconociste a ${correctCount} de ${rounds.length} intérpretes del cine español.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <motion.div
        key={actor.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="grid gap-8 md:grid-cols-[280px_1fr] items-start rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm"
      >
        <div>
          <div
            className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] flex flex-col items-center justify-center"
            style={{
              background: `linear-gradient(160deg, ${actor.palette[0]} 0%, #140D10 100%)`,
            }}
          >
            {!imgFailed ? (
              <img
                src={actor.photoUrl}
                alt={
                  selectedName !== null
                    ? actor.name
                    : 'Retrato difuminado de intérprete del cine español'
                }
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-top transition-all duration-300"
                style={{
                  filter: `blur(${blurPx}px)`,
                  transform:
                    clarityLevel === 1
                      ? 'scale(1.12)'
                      : clarityLevel === 2
                      ? 'scale(1.05)'
                      : 'scale(1)',
                }}
              />
            ) : (
              <div
                className="flex flex-col items-center p-6 transition-all duration-300"
                style={{ filter: `blur(${blurPx}px)` }}
              >
                <svg viewBox="0 0 120 140" className="h-44 w-40" aria-hidden="true">
                  <circle cx="60" cy="46" r="24" fill={actor.palette[1]} opacity="0.95" />
                  <path
                    d="M20 132 C20 92 40 78 60 78 C80 78 100 92 100 132 Z"
                    fill={actor.palette[1]}
                    opacity="0.78"
                  />
                </svg>
                <div className="mt-2 font-display text-3xl font-bold tracking-widest text-white">
                  {clarityLevel >= 3 || selectedName !== null ? actor.initials : '??'}
                </div>
              </div>
            )}

            {clarityLevel < 3 && selectedName === null && (
              <div
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)',
                  backgroundSize: clarityLevel === 1 ? '20px 20px' : '10px 10px',
                }}
              />
            )}

            {selectedName !== null && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2.5 text-center">
                <p className="font-display text-sm font-bold text-white">{actor.name}</p>
                <p className="text-[10px] text-white/75">{actor.photoAttribution}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={clarityLevel >= 3 || selectedName !== null}
            onClick={handleSharpen}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)] disabled:opacity-40"
          >
            <Eye className="h-4 w-4 text-[var(--md-gold-text)]" />
            <span>
              {clarityLevel >= 3 ? 'Nitidez máxima alcanzada' : `Mejorar nitidez (${clarityLevel}/3)`}
            </span>
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-gold-text)] mb-2">
            <span>Etapa {actor.eraFocus}</span>
            <span className="font-mono tabular-nums">
              Valor actual: {clarityLevel === 1 ? 220 : clarityLevel === 2 ? 150 : 100} pts
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
            Pistas de trayectoria
          </h2>

          <ul className="mt-4 space-y-2.5 text-sm text-[var(--md-on-surface)]">
            <li className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2.5">
              1. {actor.clue1}
            </li>
            {clarityLevel >= 2 && (
              <li className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2.5">
                2. {actor.clue2}
              </li>
            )}
            {clarityLevel >= 3 && (
              <li className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2.5">
                3. {actor.clue3}
              </li>
            )}
          </ul>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {options.map((opt) => {
              const isSelected = selectedName === opt.name;
              const isRight = opt.name === actor.name;
              let cls =
                'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)]';
              if (selectedName !== null) {
                if (isRight)
                  cls =
                    'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)]';
                else if (isSelected)
                  cls =
                    'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]';
                else
                  cls =
                    'border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] opacity-60';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={selectedName !== null}
                  onClick={() => handleGuess(opt.name)}
                  className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${cls}`}
                >
                  <UserCheck className="h-4 w-4 shrink-0 text-[var(--md-gold-text)]" />
                  <span>{opt.name}</span>
                </button>
              );
            })}
          </div>

          {selectedName !== null && (
            <div className="mt-6 border-t border-[var(--md-outline)] pt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[var(--md-on-surface-muted)]">
                Filmografía destacada:{' '}
                <strong className="text-[var(--md-on-surface)]">{actor.notableFilms.join(', ')}</strong> ({actor.goyaCount} Goya).
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                <span>{roundIdx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente intérprete'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </GameShell>
  );
}

function PosterPuzzleGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: Omit<VisualGamesProps, 'mode'>) {
  const puzzleMovies = useMemo(() => {
    const eraMovies = MOVIES.filter((m) => (eraFilter === 'todas' ? true : m.era === eraFilter));
    const withImages = eraMovies.filter((m) => Boolean(m.posterImage));
    if (withImages.length > 0) return withImages;
    const fallbackWithImages = MOVIES.filter((m) => Boolean(m.posterImage));
    return fallbackWithImages.length > 0 ? fallbackWithImages : MOVIES;
  }, [eraFilter]);
  const [movieIdx, setMovieIdx] = useState(0);
  const currentMovie = puzzleMovies[movieIdx % puzzleMovies.length];

  const createScrambled = () => {
    const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const scrambled = shuffleArray(arr);
    if (scrambled.every((v, i) => v === i)) {
      [scrambled[0], scrambled[8]] = [scrambled[8], scrambled[0]];
    }
    return scrambled;
  };

  const [tiles, setTiles] = useState<number[]>(createScrambled);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const isSolved = tiles.every((val, idx) => val === idx);

  const handleTileClick = (slotIdx: number) => {
    if (finished || isSolved) return;
    if (selectedSlot === null) {
      playFeedbackTone('click', soundEnabled);
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }

    const next = [...tiles];
    [next[selectedSlot], next[slotIdx]] = [next[slotIdx], next[selectedSlot]];
    const nextMoves = moves + 1;
    setTiles(next);
    setSelectedSlot(null);
    setMoves(nextMoves);
    playFeedbackTone('flip', soundEnabled);

    if (next.every((val, idx) => val === idx)) {
      const earned = Math.max(100, 340 - nextMoves * 12);
      setScore(earned);
      const outcome = onComplete({
        gameId: 'puzle',
        gameTitle: 'Puzle cinematográfico',
        score: earned,
        accuracy: 100,
        usedAi: false,
        maxStreak: 1,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
    }
  };

  const reset = (nextFilm = false) => {
    if (nextFilm) setMovieIdx((i) => i + 1);
    setTiles(createScrambled());
    setSelectedSlot(null);
    setMoves(0);
    setScore(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Puzle cinematográfico"
      subtitle="Intercambia dos piezas para recomponer el cartel original"
      score={score}
      roundLabel={`${moves} mov.`}
      difficulty={difficulty}
      eraFilter={eraFilter}
      soundEnabled={soundEnabled}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onToggleSound={onToggleSound}
      onExit={onExit}
      finishedSummary={
        finished
          ? {
              totalScore: score,
              accuracy: 100,
              message: `Reconstruiste el cartel de "${currentMovie.title}" en ${moves} intercambios.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: () => reset(true),
            }
          : null
      }
    >
      <div className="grid gap-8 md:grid-cols-[340px_1fr] items-center rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm">
        <div className="mx-auto w-full max-w-[320px]">
          <div className="grid grid-cols-3 grid-rows-3 gap-1.5 rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-high)] p-1.5 aspect-[3/4]">
            {tiles.map((pieceId, slotIdx) => {
              const row = Math.floor(pieceId / 3);
              const col = pieceId % 3;
              const isSelected = selectedSlot === slotIdx;
              const isCorrectSpot = pieceId === slotIdx;
              return (
                <motion.button
                  layout
                  key={pieceId}
                  type="button"
                  onClick={() => handleTileClick(slotIdx)}
                  aria-label={`Pieza ${pieceId + 1} en posición ${slotIdx + 1}`}
                  className={`relative overflow-hidden rounded-md transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)] ${
                    isSelected
                      ? 'ring-2 ring-[var(--md-gold-fill)] scale-95 z-10 shadow-lg'
                      : isCorrectSpot
                      ? 'ring-1 ring-[var(--md-emerald)]/70'
                      : 'hover:opacity-90'
                  }`}
                  style={{
                    backgroundImage: `url(${currentMovie.posterImage})`,
                    backgroundSize: '300% 300%',
                    backgroundPosition: `${col * 50}% ${row * 50}%`,
                  }}
                />
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-[var(--md-gold-text)] mb-2">
            {currentMovie.title} ({currentMovie.year}) · {currentMovie.director}
          </p>
          <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)]">
            Reconstruye el cartel
          </h2>
          <p className="mt-2 text-sm text-[var(--md-on-surface-muted)] leading-relaxed">
            Pulsa en una pieza del tablero y después en otra para intercambiar sus posiciones. Cuantos menos
            movimientos necesites, mayor será la puntuación.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-2.5">
              <div className="text-[11px] text-[var(--md-on-surface-muted)]">Movimientos realizados</div>
              <div className="font-mono text-lg font-bold text-[var(--md-on-surface)] tabular-nums">
                {moves}
              </div>
            </div>
            <button
              type="button"
              onClick={() => reset(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Cambiar de cartel</span>
            </button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
