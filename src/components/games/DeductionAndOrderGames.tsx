import { ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, Check, HelpCircle, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useMemo, useState } from 'react';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, Movie, ThemeMode } from '../../types';
import { fetchAiClue } from '../../utils/aiClient';
import { playFeedbackTone } from '../../utils/audio';
import { matchesMovieTitle, shuffleArray } from '../../utils/text';
import { GameShell } from '../GameShell';
import { TitleAutocompleteInput } from '../TitleAutocompleteInput';

interface DeductionProps {
  mode: 'emojis' | 'detective' | 'maquina-tiempo';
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
    specialAchievements?: string[];
  }) => { totalPoints: number; levelUpFrom: string | null };
}

export function DeductionAndOrderGames(props: DeductionProps) {
  if (props.mode === 'maquina-tiempo') {
    return <TimeMachineGame {...props} />;
  }
  if (props.mode === 'detective') {
    return <DetectiveGame {...props} />;
  }
  return <EmojiGame {...props} />;
}

function EmojiGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: DeductionProps) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => {
    const filtered = MOVIES.filter((m) => (eraFilter === 'todas' ? true : m.era === eraFilter));
    const pool = filtered.length > 0 ? filtered : MOVIES;
    const priorityIds = ['mar-adentro', 'la-sociedad-de-la-nieve', 'el-orfanato', 'mujeres-al-borde'];
    const prioritized = pool.filter((m) => priorityIds.includes(m.id));
    const rest = shuffleArray(pool.filter((m) => !priorityIds.includes(m.id)));
    return [...shuffleArray(prioritized), ...rest].slice(0, 5);
  }, [eraFilter, seed]);

  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState('');
  const [expertNoHelp, setExpertNoHelp] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<'playing' | 'won' | 'skipped'>('playing');
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const movie = rounds[idx];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (status !== 'playing' || !guess.trim()) return;
    if (matchesMovieTitle(guess, movie.title, movie.alternativeTitles)) {
      playFeedbackTone('correct', soundEnabled);
      const earned = (showHint ? 130 : 180) + (expertNoHelp ? 40 : 0);
      const nextStreak = streak + 1;
      setScore((s) => s + earned);
      setCorrectCount((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setWrongMsg(null);
      setStatus('won');
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
      setWrongMsg('No coincide con el título de estos emojis. Prueba de nuevo o pide una pista.');
    }
  };

  const handleGiveUp = () => {
    playFeedbackTone('wrong', soundEnabled);
    setStreak(0);
    setWrongMsg(null);
    setStatus('skipped');
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      const outcome = onComplete({
        gameId: 'emojis',
        gameTitle: 'Adivina con emojis',
        score,
        accuracy: Math.round((correctCount / rounds.length) * 100),
        usedAi: false,
        maxStreak,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setGuess('');
    setShowHint(false);
    setWrongMsg(null);
    setStatus('playing');
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setGuess('');
    setShowHint(false);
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
      title="Adivina con emojis"
      subtitle="Descifra el título español oculto tras los símbolos"
      score={score}
      streak={streak}
      roundLabel={`${idx + 1}/${rounds.length}`}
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
              message: `Adivinaste ${correctCount} de ${rounds.length} películas mediante símbolos.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <motion.div
        key={movie.id}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
        className="mx-auto max-w-2xl rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 text-center shadow-sm"
      >
        <p className="text-xs font-medium text-[var(--md-on-surface-muted)]">
          Película {idx + 1} de {rounds.length} · Periodo {movie.era}
        </p>
        <div
          className="my-6 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] py-8 px-4 text-5xl md:text-6xl tracking-[0.25em] pattern-lunares-subtle"
          aria-label={`Símbolos: ${movie.emojiDescription}`}
        >
          {movie.emojis}
        </div>
        <p className="text-xs text-[var(--md-on-surface-muted)] mb-6">
          Descripción accesible: {movie.emojiDescription}
        </p>

        {showHint && (
          <div className="mb-6 rounded-xl border border-[var(--md-gold-fill)]/50 bg-[var(--md-gold-container)] px-4 py-3 text-sm text-[var(--md-on-surface)]">
            Pista: Dirigida por <strong>{movie.director}</strong> ({movie.year}) · {movie.genres[0]}
          </div>
        )}

        {status === 'playing' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <TitleAutocompleteInput
              value={guess}
              onChange={(val) => {
                setGuess(val);
                setWrongMsg(null);
              }}
              expertNoHelp={expertNoHelp}
              onToggleExpertNoHelp={() => setExpertNoHelp((v) => !v)}
              placeholder="Escribe el título de la película..."
              ariaLabel="Título de la película"
            />
            {wrongMsg && (
              <p className="text-xs font-medium text-[var(--md-primary)] text-left">{wrongMsg}</p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="submit"
                className="rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                Comprobar título
              </button>
              {!showHint && (
                <button
                  type="button"
                  onClick={() => {
                    playFeedbackTone('click', soundEnabled);
                    setShowHint(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
                >
                  <HelpCircle className="h-4 w-4 text-[var(--md-gold-text)]" />
                  <span>Pedir pista (-50 pts)</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleGiveUp}
                className="rounded-xl border border-[var(--md-outline)] px-4 py-2.5 text-sm text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]"
              >
                Ver solución
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5 text-left">
            <p className="text-sm font-bold text-[var(--md-gold-text)]">
              {status === 'won' ? '¡Correcto!' : 'Solución:'} {movie.title} ({movie.year})
            </p>
            <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">{movie.synopsis}</p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                <span>{idx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente película'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </GameShell>
  );
}

function DetectiveGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: DeductionProps) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => {
    const filtered = MOVIES.filter((m) => (eraFilter === 'todas' ? true : m.era === eraFilter));
    return shuffleArray(filtered.length > 0 ? filtered : MOVIES).slice(0, 4);
  }, [eraFilter, seed]);

  const [idx, setIdx] = useState(0);
  const [cluesShown, setCluesShown] = useState(1);
  const [guess, setGuess] = useState('');
  const [expertNoHelp, setExpertNoHelp] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [aiExtraClue, setAiExtraClue] = useState<{ text: string; source: 'gemini' | 'local' } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [usedAi, setUsedAi] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [fastSolveBadge, setFastSolveBadge] = useState(false);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const movie: Movie = rounds[idx];
  const currentValue = Math.max(100, 500 - (cluesShown - 1) * 100) + (expertNoHelp ? 40 : 0);

  const handleRevealClue = () => {
    if (cluesShown >= 5 || status !== 'playing') return;
    playFeedbackTone('click', soundEnabled);
    setCluesShown((c) => c + 1);
  };

  const handleAskAiClue = async () => {
    if (aiExtraClue || status !== 'playing') return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await fetchAiClue({
        movieId: movie.id,
        movieTitle: movie.title,
        director: movie.director,
        year: movie.year,
        mode: 'hint',
        usedCluesCount: cluesShown,
      });
      setAiExtraClue(result);
      if (result.source === 'gemini') setUsedAi(true);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'No se pudo obtener la pista adicional.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (status !== 'playing' || !guess.trim()) return;
    if (matchesMovieTitle(guess, movie.title, movie.alternativeTitles)) {
      playFeedbackTone('correct', soundEnabled);
      setScore((s) => s + currentValue);
      setCorrectCount((c) => c + 1);
      if (cluesShown <= 2) setFastSolveBadge(true);
      setStatus('won');
    } else {
      playFeedbackTone('wrong', soundEnabled);
      if (cluesShown < 5) {
        setCluesShown((c) => c + 1);
      } else {
        setStatus('lost');
      }
    }
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      const outcome = onComplete({
        gameId: 'detective',
        gameTitle: 'El detective del cine',
        score,
        accuracy: Math.round((correctCount / rounds.length) * 100),
        usedAi,
        maxStreak: correctCount,
        specialAchievements: fastSolveBadge ? ['detective-puro'] : undefined,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setCluesShown(1);
    setGuess('');
    setStatus('playing');
    setAiExtraClue(null);
    setAiError(null);
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setCluesShown(1);
    setGuess('');
    setStatus('playing');
    setAiExtraClue(null);
    setAiError(null);
    setUsedAi(false);
    setScore(0);
    setCorrectCount(0);
    setFastSolveBadge(false);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="El detective del cine"
      subtitle="Cinco pistas progresivas; cuantas menos uses, mayor recompensa"
      score={score}
      roundLabel={`${idx + 1}/${rounds.length}`}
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
              message: `Resolviste ${correctCount} de ${rounds.length} expedientes cinematográficos.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <motion.div
        key={movie.id}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
        className="mx-auto max-w-3xl rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <span className="text-xs font-medium text-[var(--md-on-surface-muted)]">
            Expediente {idx + 1} de {rounds.length} · Pistas abiertas: {cluesShown}/5
          </span>
          <span className="font-mono text-sm font-bold text-[var(--md-gold-text)] tabular-nums">
            Recompensa actual: {currentValue} pts
          </span>
        </div>

        <ol className="space-y-3">
          {movie.detectiveClues.slice(0, cluesShown).map((clue, cIdx) => (
            <motion.li
              key={cIdx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-4 py-3 text-sm text-[var(--md-on-surface)]"
            >
              <span className="mr-2 font-mono text-xs font-bold text-[var(--md-gold-text)]">
                Pista {cIdx + 1}:
              </span>
              {clue}
            </motion.li>
          ))}
        </ol>

        {aiExtraClue && (
          <div className="mt-3 rounded-xl border border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] px-4 py-3 text-sm text-[var(--md-on-cobalt-container)]">
            <span className="mr-2 font-mono text-xs font-bold">
              {aiExtraClue.source === 'gemini' ? 'Pista Gemini IA:' : 'Pista documental (archivo local):'}
            </span>
            {aiExtraClue.text}
          </div>
        )}
        {aiError && <p className="mt-2 text-xs text-[var(--md-primary)]">{aiError}</p>}

        {status === 'playing' ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <TitleAutocompleteInput
              value={guess}
              onChange={setGuess}
              expertNoHelp={expertNoHelp}
              onToggleExpertNoHelp={() => setExpertNoHelp((v) => !v)}
              placeholder="Escribe el título exacto o aproximado..."
              ariaLabel="Respuesta del detective"
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)] whitespace-nowrap"
              >
                Resolver expediente
              </button>
              {cluesShown < 5 && (
                <button
                  type="button"
                  onClick={handleRevealClue}
                  className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
                >
                  Abrir pista {cluesShown + 1} (-100 pts)
                </button>
              )}
              {!aiExtraClue && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAskAiClue}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-cobalt-container)] hover:opacity-90 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{aiLoading ? 'Generando pista...' : 'Pista adicional con Gemini IA'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatus('lost')}
                className="text-xs text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)] ml-auto"
              >
                Rendirse y ver título
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 border-t border-[var(--md-outline)] pt-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[var(--md-gold-text)]">
                {status === 'won' ? '¡Caso resuelto!' : 'Caso cerrado:'} {movie.title} ({movie.year})
              </p>
              <p className="mt-1 text-xs text-[var(--md-on-surface-muted)]">
                Dirección: {movie.director} · Reparto: {movie.cast.slice(0, 3).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
            >
              <span>{idx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente caso'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </motion.div>
    </GameShell>
  );
}

const DECADE_TICKS = [1975, 1980, 1990, 2000, 2010, 2020, 2026];

function TimeMachineGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: DeductionProps) {
  const [roundSeed, setRoundSeed] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);

  const rounds = useMemo(() => {
    if (eraFilter !== 'todas') {
      const eraMovies = shuffleArray(MOVIES.filter((m) => m.era === eraFilter));
      const usedYears = new Set<number>();
      const uniqueYearEraMovies = eraMovies.filter((m) => {
        if (usedYears.has(m.year)) return false;
        usedYears.add(m.year);
        return true;
      });
      const round1 = uniqueYearEraMovies.slice(0, 5);
      return round1.length > 0 ? [round1] : [shuffleArray(MOVIES).slice(0, 5)];
    }

    const firstSetIds = ['tesis', 'mar-adentro', 'volver', 'la-isla-minima', 'la-sociedad-de-la-nieve'];
    const round1 = shuffleArray(MOVIES.filter((m) => firstSetIds.includes(m.id)));
    const usedYears = new Set<number>();
    const uniqueYearMovies = shuffleArray(MOVIES).filter((m) => {
      if (usedYears.has(m.year)) return false;
      usedYears.add(m.year);
      return true;
    });
    const round2 = uniqueYearMovies.slice(0, 5);
    return [round1, round2];
  }, [eraFilter, roundSeed]);

  const [ordered, setOrdered] = useState<Movie[]>(() => rounds[0]);
  const [swapPickIdx, setSwapPickIdx] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const moveItem = (index: number, delta: -1 | 1) => {
    if (checked) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= ordered.length) return;
    playFeedbackTone('flip', soundEnabled);
    const next = [...ordered];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    setOrdered(next);
    setSwapPickIdx(null);
  };

  const handleQuickSwap = (index: number) => {
    if (checked) return;
    if (swapPickIdx === null) {
      playFeedbackTone('click', soundEnabled);
      setSwapPickIdx(index);
      return;
    }
    if (swapPickIdx === index) {
      setSwapPickIdx(null);
      return;
    }
    playFeedbackTone('flip', soundEnabled);
    const next = [...ordered];
    [next[swapPickIdx], next[index]] = [next[index], next[swapPickIdx]];
    setOrdered(next);
    setSwapPickIdx(null);
  };

  const sortedReference = useMemo(
    () => [...ordered].sort((a, b) => a.year - b.year),
    [ordered]
  );

  const exactPositions = ordered.filter((m, idx) => m.id === sortedReference[idx].id).length;

  const handleCheck = () => {
    if (checked) return;
    setChecked(true);
    setSwapPickIdx(null);
    const earned = exactPositions * 50 + (exactPositions === ordered.length ? 100 : 0);
    if (exactPositions === ordered.length) {
      playFeedbackTone('correct', soundEnabled);
      setCorrectRounds((c) => c + 1);
    } else {
      playFeedbackTone('wrong', soundEnabled);
    }
    setScore((s) => s + earned);
  };

  const maxPossibleScore = rounds.reduce((acc, r) => acc + r.length * 50 + 100, 0);

  const handleNext = () => {
    if (roundIdx + 1 >= rounds.length) {
      const accuracy = Math.min(100, Math.round((score / Math.max(1, maxPossibleScore)) * 100));
      const outcome = onComplete({
        gameId: 'maquina-tiempo',
        gameTitle: 'La máquina del tiempo',
        score,
        accuracy,
        usedAi: false,
        maxStreak: correctRounds,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    setOrdered(rounds[nextIdx]);
    setSwapPickIdx(null);
    setChecked(false);
  };

  const reset = () => {
    setRoundSeed((s) => s + 1);
    setRoundIdx(0);
    setOrdered(shuffleArray(rounds[0]));
    setSwapPickIdx(null);
    setChecked(false);
    setScore(0);
    setCorrectRounds(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="La máquina del tiempo"
      subtitle="Ordena de la película más antigua (arriba) a la más reciente (abajo)"
      score={score}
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
              accuracy: Math.min(100, Math.round((score / Math.max(1, maxPossibleScore)) * 100)),
              message: `Completaste las líneas temporales de la historia del cine español.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm">
        {/* Illuminated 1975-2026 Decade Ruler */}
        <div className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4 pattern-vichy-subtle">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-on-surface)]">
              Regla temporal iluminada · {eraFilter === 'todas' ? '1975–2026' : eraFilter}
            </span>
            <span className="font-mono text-[var(--md-gold-text)]">
              Ronda {roundIdx + 1} de {rounds.length}
            </span>
          </div>

          <div className="relative pt-4 pb-6 px-2">
            <div className="h-2 w-full rounded-full bg-[var(--md-surface-highest)] overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  checked
                    ? 'w-full bg-gradient-to-r from-[var(--md-cobalt)] via-[var(--md-gold-fill)] to-[var(--md-primary)]'
                    : 'w-full bg-gradient-to-r from-[var(--md-cobalt)]/40 via-[var(--md-gold-fill)]/40 to-[var(--md-primary)]/40'
                }`}
              />
            </div>

            {DECADE_TICKS.map((year) => {
              const leftPct = ((year - 1975) / (2026 - 1975)) * 100;
              return (
                <div
                  key={year}
                  className="absolute top-6 -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `${leftPct}%` }}
                >
                  <div className="h-2 w-0.5 bg-[var(--md-outline-strong)]" />
                  <span className="mt-1 font-mono text-[10px] text-[var(--md-on-surface-muted)] tabular-nums">
                    {year}
                  </span>
                </div>
              );
            })}

            {checked &&
              sortedReference.map((movie, i) => {
                const leftPct = ((movie.year - 1975) / (2026 - 1975)) * 100;
                const matchesSpot = ordered[i]?.id === movie.id;
                return (
                  <div
                    key={movie.id}
                    title={`${movie.title} (${movie.year})`}
                    className="absolute top-2.5 -translate-x-1/2 flex flex-col items-center"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded-full border-2 border-[var(--md-surface)] shadow-md ${
                        matchesSpot ? 'bg-[var(--md-emerald)]' : 'bg-[var(--md-primary)]'
                      }`}
                    />
                  </div>
                );
              })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-on-surface-muted)]">
          <span>Más antigua arriba · Más reciente abajo</span>
          <span>
            {swapPickIdx !== null
              ? 'Selecciona otra película para intercambiar sus posiciones'
              : 'Usa las flechas o pulsa «Intercambiar» en dos tarjetas'}
          </span>
        </div>

        <div className="space-y-2.5">
          {ordered.map((movie, idx) => {
            const isCorrectSpot = checked && sortedReference[idx].id === movie.id;
            const isSwapSelected = swapPickIdx === idx;
            const prevMovie = idx > 0 ? ordered[idx - 1] : null;
            const yearDiff = prevMovie ? movie.year - prevMovie.year : null;

            return (
              <motion.div
                layout
                key={movie.id}
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-colors ${
                  checked
                    ? isCorrectSpot
                      ? 'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)]'
                      : 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                    : isSwapSelected
                    ? 'border-[var(--md-gold-fill)] bg-[var(--md-gold-container)] text-[var(--md-on-surface)]'
                    : 'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-sm font-bold text-[var(--md-gold-text)] tabular-nums w-5">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-bold truncate">{movie.title}</div>
                    <div className="text-xs opacity-80">
                      {movie.director}
                      {checked && yearDiff !== null && (
                        <span className="ml-2 font-mono">
                          · {yearDiff >= 0 ? `+${yearDiff} años respecto a la anterior` : `${yearDiff} años respecto a la anterior`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!checked ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickSwap(idx)}
                      aria-label={`Intercambiar ${movie.title}`}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isSwapSelected
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                          : 'border-[var(--md-outline-strong)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {isSwapSelected ? 'Elegida' : 'Cambiar'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label={`Subir ${movie.title}`}
                      className="rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-2 text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === ordered.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label={`Bajar ${movie.title}`}
                      className="rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-2 text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <span className="font-mono text-sm font-bold tabular-nums shrink-0">
                    {movie.year}
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--md-outline)] pt-5">
          {!checked ? (
            <button
              type="button"
              onClick={handleCheck}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)] ml-auto"
            >
              <Check className="h-4 w-4" />
              <span>Comprobar orden cronológico</span>
            </button>
          ) : (
            <>
              <p className="text-sm text-[var(--md-on-surface-muted)]">
                Acertaste <strong className="text-[var(--md-on-surface)]">{exactPositions} de {ordered.length}</strong> posiciones exactas.
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                <span>{roundIdx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente secuencia'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </GameShell>
  );
}
