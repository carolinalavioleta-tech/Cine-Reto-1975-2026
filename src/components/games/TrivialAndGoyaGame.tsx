import { AlertTriangle, ArrowRight, CheckCircle2, Flame, SkipForward, Sparkles, Timer, XCircle, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { GOYA_CHALLENGES, TRIVIA_QUESTIONS } from '../../data/gameContent';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, ThemeMode } from '../../types';
import { fetchAiClue } from '../../utils/aiClient';
import { playFeedbackTone } from '../../utils/audio';
import { shuffleArray } from '../../utils/text';
import { GameShell } from '../GameShell';

interface TrivialAndGoyaGameProps {
  mode: 'trivial' | 'gala-goya';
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

interface QuestionItem {
  id: string;
  movieId?: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const TIMED_SECONDS = 15;
const NORMAL_SECONDS = 25;
const TARGET_QUESTIONS = 6;

type TriviaMode = 'trivial' | 'gala-goya';

function getStorageKey(mode: TriviaMode) {
  return `cinereto-seen-questions-${mode}`;
}

function readSeenIds(mode: TriviaMode): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(getStorageKey(mode));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeenIds(mode: TriviaMode, ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(getStorageKey(mode), JSON.stringify(ids));
  } catch {
    // Ignorar errores de almacenamiento en modo privado
  }
}

function getEligibleIds(mode: TriviaMode, eraFilter: EraId | 'todas'): string[] {
  if (mode === 'gala-goya') {
    const filtered = GOYA_CHALLENGES.filter((q) => (eraFilter === 'todas' ? true : q.era === eraFilter));
    const pool = filtered.length > 0 ? filtered : GOYA_CHALLENGES;
    return pool.map((q) => q.id);
  }
  const filtered = TRIVIA_QUESTIONS.filter((q) => (eraFilter === 'todas' ? true : q.era === eraFilter));
  const pool = filtered.length > 0 ? filtered : TRIVIA_QUESTIONS;
  return pool.map((q) => q.id);
}

export function TrivialAndGoyaGame({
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
}: TrivialAndGoyaGameProps) {
  const [seed, setSeed] = useState(0);
  const [timedMode, setTimedMode] = useState(false);
  const [seenByMode, setSeenByMode] = useState<Record<TriviaMode, string[]>>(() => ({
    trivial: readSeenIds('trivial'),
    'gala-goya': readSeenIds('gala-goya'),
  }));

  const questionPool: QuestionItem[] = useMemo(() => {
    const seenSet = new Set(seenByMode[mode]);

    if (mode === 'gala-goya') {
      const goyaPool = GOYA_CHALLENGES.filter((q) =>
        eraFilter === 'todas' ? true : q.era === eraFilter
      );
      const effectivePool = goyaPool.length > 0 ? goyaPool : GOYA_CHALLENGES;
      const unseen = shuffleArray(effectivePool.filter((q) => !seenSet.has(q.id)));
      const seen = shuffleArray(effectivePool.filter((q) => seenSet.has(q.id)));
      return [...unseen, ...seen].slice(0, 8).map((q) => ({
        id: q.id,
        movieId: q.movieId,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.fact,
      }));
    }

    const filtered = TRIVIA_QUESTIONS.filter((q) =>
      eraFilter === 'todas' ? true : q.era === eraFilter
    );
    const pool = filtered.length > 0 ? filtered : TRIVIA_QUESTIONS;

    const unseen = pool.filter((q) => !seenSet.has(q.id));
    const seen = pool.filter((q) => seenSet.has(q.id));

    const unseenMatch = shuffleArray(unseen.filter((q) => q.difficulty === difficulty));
    const unseenRest = shuffleArray(unseen.filter((q) => q.difficulty !== difficulty));
    const seenMatch = shuffleArray(seen.filter((q) => q.difficulty === difficulty));
    const seenRest = shuffleArray(seen.filter((q) => q.difficulty !== difficulty));

    return [...unseenMatch, ...unseenRest, ...seenMatch, ...seenRest].slice(0, 8).map((q) => ({
      id: q.id,
      movieId: q.movieId,
      prompt: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    }));
  }, [mode, difficulty, eraFilter, seed, seenByMode]);

  const totalRounds = Math.min(TARGET_QUESTIONS, questionPool.length);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [askedCount, setAskedCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [usedSkip, setUsedSkip] = useState(false);

  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(NORMAL_SECONDS);

  const [aiContext, setAiContext] = useState<{ text: string; source: 'gemini' | 'local' } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [usedAi, setUsedAi] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);
  const [finished, setFinished] = useState(false);

  const currentQuestion = questionPool[currentIdx];
  const streakMultiplier = streak >= 4 ? 3 : streak >= 2 ? 2 : 1;
  const maxSeconds = timedMode ? TIMED_SECONDS : NORMAL_SECONDS;

  const isTimerEnforced = true;
  const isTimeExpired = isTimerEnforced && secondsLeft <= 0;

  useEffect(() => {
    if (finished || selectedOption !== null || timedOut) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, selectedOption, timedOut, currentIdx, timedMode]);

  // Audible cinema cue at 5 seconds left
  useEffect(() => {
    if (finished || selectedOption !== null || timedOut) return;
    if (secondsLeft === 5) {
      playFeedbackTone('clapper', soundEnabled);
    }
  }, [secondsLeft, finished, selectedOption, timedOut, soundEnabled]);

  // Auto-fail if enforced timer hits 0
  useEffect(() => {
    if (!isTimerEnforced || finished || selectedOption !== null || timedOut) return;
    if (secondsLeft === 0) {
      playFeedbackTone('wrong', soundEnabled);
      setTimedOut(true);
      setSelectedOption(-1);
      setStreak(0);
    }
  }, [isTimerEnforced, secondsLeft, finished, selectedOption, timedOut, soundEnabled]);

  const handleToggleTimedMode = () => {
    if (selectedOption !== null || timedOut || isTimeExpired) return;
    const nextTimed = !timedMode;
    setTimedMode(nextTimed);
    setSecondsLeft(nextTimed ? TIMED_SECONDS : NORMAL_SECONDS);
    playFeedbackTone('click', soundEnabled);
  };

  const handleUseFiftyFifty = () => {
    if (usedFiftyFifty || selectedOption !== null || timedOut || isTimeExpired || !currentQuestion) return;
    const wrongIndices = currentQuestion.options
      .map((_, i) => i)
      .filter((i) => i !== currentQuestion.correctIndex);
    const toEliminate = shuffleArray(wrongIndices).slice(0, 2);
    setEliminatedOptions(toEliminate);
    setUsedFiftyFifty(true);
    playFeedbackTone('click', soundEnabled);
  };

  const handleUseSkip = () => {
    if (usedSkip || selectedOption !== null || timedOut || isTimeExpired) return;
    // Only skip if there is a reserve question left in questionPool
    const nextPoolIdx = currentIdx + 1;
    if (nextPoolIdx >= questionPool.length) return;
    playFeedbackTone('flip', soundEnabled);
    setUsedSkip(true);
    setCurrentIdx(nextPoolIdx);
    setEliminatedOptions([]);
    setTimedOut(false);
    setSecondsLeft(timedMode ? TIMED_SECONDS : NORMAL_SECONDS);
    setAiContext(null);
    setAiError(null);
  };

  const handleAnswer = (index: number) => {
    if (selectedOption !== null || timedOut || finished || isTimeExpired || eliminatedOptions.includes(index)) return;
    setSelectedOption(index);
    const isCorrect = index === currentQuestion.correctIndex;

    if (isCorrect) {
      playFeedbackTone('correct', soundEnabled);
      const nextStreak = streak + 1;
      const nextMultiplier = nextStreak >= 4 ? 3 : nextStreak >= 2 ? 2 : 1;
      const diffFactor = difficulty === 'experto' ? 1.35 : difficulty === 'cinefilo' ? 1.15 : 1;
      const speedBonus = timedMode ? secondsLeft * 6 : Math.min(50, secondsLeft * 2);
      const earned = Math.round((110 + speedBonus) * nextMultiplier * diffFactor);
      setScore((s) => s + earned);
      setCorrectCount((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
    }
  };

  const computeNextSeenIds = () => {
    const shownIds = questionPool
      .slice(0, Math.min(questionPool.length, currentIdx + 1))
      .map((q) => q.id);
    const eligibleIds = getEligibleIds(mode, eraFilter);
    const mergedSeen = Array.from(new Set([...seenByMode[mode], ...shownIds]));
    const mergedSet = new Set(mergedSeen);
    const remainingUnseen = eligibleIds.filter((id) => !mergedSet.has(id)).length;
    return remainingUnseen < TARGET_QUESTIONS ? shownIds : mergedSeen;
  };

  const handleNext = () => {
    const nextAsked = askedCount + 1;
    if (nextAsked >= totalRounds || currentIdx + 1 >= questionPool.length) {
      writeSeenIds(mode, computeNextSeenIds());
      const accuracy = Math.round((correctCount / totalRounds) * 100);
      const outcome = onComplete({
        gameId: mode,
        gameTitle: mode === 'gala-goya' ? 'La gala de los Goya' : 'Trivial cinematográfico',
        score,
        accuracy,
        usedAi,
        maxStreak,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
      return;
    }
    setAskedCount(nextAsked);
    setCurrentIdx((i) => i + 1);
    setSelectedOption(null);
    setTimedOut(false);
    setEliminatedOptions([]);
    setSecondsLeft(timedMode ? TIMED_SECONDS : NORMAL_SECONDS);
    setAiContext(null);
    setAiError(null);
  };

  const handleAskAiContext = async () => {
    if (!currentQuestion.movieId) return;
    const movie = MOVIES.find((m) => m.id === currentQuestion.movieId);
    if (!movie) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await fetchAiClue({
        movieId: movie.id,
        movieTitle: movie.title,
        director: movie.director,
        year: movie.year,
        mode: 'context',
      });
      setAiContext(result);
      if (result.source === 'gemini') setUsedAi(true);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'No se pudo obtener la explicación contextual.');
    } finally {
      setAiLoading(false);
    }
  };

  const resetGame = () => {
    const nextSeen = computeNextSeenIds();
    writeSeenIds(mode, nextSeen);
    setSeenByMode((prev) => ({ ...prev, [mode]: nextSeen }));
    setSeed((s) => s + 1);
    setCurrentIdx(0);
    setAskedCount(0);
    setSelectedOption(null);
    setTimedOut(false);
    setEliminatedOptions([]);
    setUsedFiftyFifty(false);
    setUsedSkip(false);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setSecondsLeft(timedMode ? TIMED_SECONDS : NORMAL_SECONDS);
    setAiContext(null);
    setAiError(null);
    setUsedAi(false);
    setFinished(false);
    setCompletionInfo(null);
  };

  const isCorrectSelection = selectedOption === currentQuestion?.correctIndex;
  const canSkip = !usedSkip && selectedOption === null && !timedOut && !isTimeExpired && currentIdx + 1 < questionPool.length;
  const showFiveSecondWarning =
    !finished &&
    selectedOption === null &&
    !timedOut &&
    secondsLeft <= 5 &&
    secondsLeft > 0;
  const showTimeUpBanner = timedOut;

  return (
    <GameShell
      title={mode === 'gala-goya' ? 'La gala de los Goya' : 'Trivial cinematográfico'}
      subtitle={
        mode === 'gala-goya'
          ? 'Premios, récords e historia de la Academia'
          : 'Preguntas sobre cine español 1975–2026'
      }
      score={score}
      streak={streak}
      multiplier={streakMultiplier}
      roundLabel={`${Math.min(askedCount + 1, totalRounds)}/${totalRounds}`}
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
              accuracy: Math.round((correctCount / totalRounds) * 100),
              message: `Has acertado ${correctCount} de ${totalRounds} preguntas con una racha máxima de ${maxStreak}.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: resetGame,
            }
          : null
      }
    >
      {currentQuestion && (
        <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm">
          {/* Almodóvar top pattern strip + Contrarreloj & Wildcards */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-outline)] bg-[var(--md-surface-container)] px-6 py-3.5 pattern-vichy-subtle">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleTimedMode}
                disabled={selectedOption !== null || timedOut || isTimeExpired}
                aria-pressed={timedMode}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                  timedMode
                    ? 'border-[var(--md-primary)] bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'border-[var(--md-outline-strong)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>{timedMode ? 'Contrarreloj (15s) activo' : 'Activar Contrarreloj'}</span>
              </button>

              {streakMultiplier > 1 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--md-fuchsia-soft)] px-2.5 py-1 text-xs font-bold text-[var(--md-fuchsia)]">
                  <Flame className="h-3.5 w-3.5" />
                  Multiplicador x{streakMultiplier}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseFiftyFifty}
                disabled={usedFiftyFifty || selectedOption !== null || timedOut || isTimeExpired}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--md-cobalt)] transition-colors hover:bg-[var(--md-cobalt-container)] disabled:opacity-40"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>50/50</span>
              </button>
              <button
                type="button"
                onClick={handleUseSkip}
                disabled={!canSkip}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--md-gold-text)] transition-colors hover:bg-[var(--md-gold-container)] disabled:opacity-40"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Saltar</span>
              </button>
            </div>
          </div>

          {/* Animated timer bar */}
          <div className="h-1.5 w-full bg-[var(--md-surface-high)]">
            <div
              className={`h-full transition-all duration-500 ${
                isTimerEnforced && secondsLeft <= 5
                  ? 'bg-[var(--md-primary)]'
                  : 'bg-gradient-to-r from-[var(--md-cobalt)] to-[var(--md-gold-fill)]'
              }`}
              style={{ width: `${Math.max(0, (secondsLeft / maxSeconds) * 100)}%` }}
            />
          </div>

          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22 }}
            className="p-6 md:p-8"
          >
            <div className="mb-5 flex items-center justify-between text-xs text-[var(--md-on-surface-muted)]">
              <span>
                Pregunta {askedCount + 1} de {totalRounds}
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isTimerEnforced && secondsLeft <= 5 ? 'text-[var(--md-primary)]' : 'text-[var(--md-gold-text)]'
                }`}
              >
                {isTimerEnforced ? `Tiempo restante: ${secondsLeft}s` : `Bonificación por rapidez: ${secondsLeft}s`}
              </span>
            </div>

            <h2 className="font-display text-2xl font-bold text-[var(--md-on-surface)] leading-snug text-balance">
              {currentQuestion.prompt}
            </h2>

            {/* Avisos visuales de tiempo en estilo Almodovariano */}
            <AnimatePresence mode="wait">
              {showFiveSecondWarning && (
                <motion.div
                  key="warning-5s"
                  role="alert"
                  aria-live="assertive"
                  initial={{ opacity: 0, scale: 0.96, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[var(--md-primary)] bg-[var(--md-gold-fill)] px-5 py-4 text-[var(--md-on-gold-fill)] shadow-md pattern-lunares-subtle"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--md-primary)] text-[var(--md-on-primary)]">
                      <AlertTriangle className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-display text-2xl sm:text-4xl font-extrabold italic tracking-tight leading-none text-balance">
                        Quedan 5 segundos
                      </p>
                      <p className="mt-1 text-xs sm:text-sm font-semibold text-[var(--md-on-gold-fill)]/85">
                        Elige tu respuesta antes de que caiga el telón
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-[var(--md-primary)]">
                    {secondsLeft}s
                  </span>
                </motion.div>
              )}

              {showTimeUpBanner && (
                <motion.div
                  key="time-up"
                  role="alert"
                  aria-live="assertive"
                  initial={{ opacity: 0, scale: 0.95, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[var(--md-gold-fill)] bg-gradient-to-br from-[var(--md-primary)] via-[#B31542] to-[var(--md-fuchsia)] px-5 py-5 text-white shadow-lg pattern-lunares-subtle"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--md-gold-fill)] text-[var(--md-on-gold-fill)]">
                      <Timer className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight leading-none text-balance">
                        Se acabó el tiempo!
                      </p>
                      <p className="mt-1.5 text-xs sm:text-sm font-medium text-white/95">
                        Respuestas bloqueadas para esta escena · Pasa a la siguiente pregunta
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-6 grid gap-3">
              {currentQuestion.options.map((option, idx) => {
                const isEliminated = eliminatedOptions.includes(idx);
                const isSelected = selectedOption === idx;
                const isRight = idx === currentQuestion.correctIndex;
                const isLocked = selectedOption !== null || timedOut || isTimeExpired;

                let btnStyle =
                  'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)]';

                if (isEliminated && !isLocked) {
                  btnStyle =
                    'border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] opacity-35 line-through cursor-not-allowed';
                } else if (isLocked) {
                  if (isRight) {
                    btnStyle =
                      'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)] font-semibold cursor-not-allowed';
                  } else if (isSelected) {
                    btnStyle =
                      'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold cursor-not-allowed';
                  } else {
                    btnStyle =
                      'border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] opacity-55 cursor-not-allowed';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isLocked || isEliminated}
                    onClick={() => handleAnswer(idx)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm md:text-base font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)] ${btnStyle}`}
                  >
                    <span>
                      <span className="mr-3 font-mono text-xs font-bold text-[var(--md-gold-text)]">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {option}
                    </span>
                    {selectedOption !== null && isRight && (
                      <CheckCircle2 className="h-5 w-5 text-[var(--md-emerald)] shrink-0" />
                    )}
                    {selectedOption !== null && isSelected && !isRight && (
                      <XCircle className="h-5 w-5 text-[var(--md-primary)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {(selectedOption !== null || timedOut) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 border-t border-[var(--md-outline)] pt-6"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--md-on-surface)] mb-1">
                    {timedOut
                      ? 'Tiempo agotado · Respuesta bloqueada'
                      : isCorrectSelection
                      ? 'Respuesta correcta'
                      : 'Respuesta incorrecta'}
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                    {currentQuestion.explanation}
                  </p>
                </div>

                {currentQuestion.movieId && (
                  <div className="mt-4">
                    {!aiContext && (
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleAskAiContext}
                        className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-cobalt-container)] transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {aiLoading ? 'Consultando a Gemini...' : 'Ampliar contexto histórico con Gemini IA'}
                        </span>
                      </button>
                    )}
                    {aiError && <p className="mt-2 text-xs text-[var(--md-primary)]">{aiError}</p>}
                    {aiContext && (
                      <div className="mt-3 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4">
                        <p className="text-[11px] font-semibold text-[var(--md-gold-text)] mb-1">
                          {aiContext.source === 'gemini'
                            ? 'Nota contextual generada por Gemini IA'
                            : 'Contexto histórico del archivo documental (respaldo local · Gemini IA no configurada)'}
                        </p>
                        <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">{aiContext.text}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)]"
                  >
                    <span>
                      {askedCount + 1 >= totalRounds ? 'Ver resultados' : 'Siguiente pregunta'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      )}
    </GameShell>
  );
}
