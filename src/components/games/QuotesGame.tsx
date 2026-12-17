import { ArrowRight, CheckCircle2, Flame, HelpCircle, Quote, Sparkles, XCircle, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { MOVIE_QUOTES } from '../../data/gameContent';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, QuoteChallenge, ThemeMode } from '../../types';
import { fetchAiClue } from '../../utils/aiClient';
import { playFeedbackTone } from '../../utils/audio';
import { shuffleArray } from '../../utils/text';
import { GameShell } from '../GameShell';

interface QuotesGameProps {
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

export function QuotesGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: QuotesGameProps) {
  const [seed, setSeed] = useState(0);

  const rounds: QuoteChallenge[] = useMemo(() => {
    const filtered = MOVIE_QUOTES.filter((q) =>
      eraFilter === 'todas' ? true : q.era === eraFilter
    );
    const pool = filtered.length > 0 ? filtered : MOVIE_QUOTES;
    return shuffleArray(pool).slice(0, 6);
  }, [eraFilter, seed]);

  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSpeakerHint, setShowSpeakerHint] = useState(false);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);

  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [usedAi, setUsedAi] = useState(false);
  const [aiContext, setAiContext] = useState<{ text: string; source: 'gemini' | 'local' } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const current = rounds[idx];
  const targetMovie = useMemo(
    () => MOVIES.find((m) => m.id === current?.movieId) ?? MOVIES[0],
    [current]
  );

  const options = useMemo(() => {
    if (!current) return [];
    const sameEra = shuffleArray(
      MOVIES.filter((m) => m.id !== targetMovie.id && (eraFilter === 'todas' || m.era === eraFilter))
    );
    const fallback = shuffleArray(
      MOVIES.filter((m) => m.id !== targetMovie.id && m.era !== eraFilter)
    );
    const distractors = [...sameEra, ...fallback].slice(0, 3);
    return shuffleArray([targetMovie, ...distractors]);
  }, [current, targetMovie, eraFilter]);

  const streakMultiplier = streak >= 4 ? 3 : streak >= 2 ? 2 : 1;

  const handleUseFiftyFifty = () => {
    if (usedFiftyFifty || selectedId !== null) return;
    const wrong = options.filter((o) => o.id !== targetMovie.id).map((o) => o.id);
    setEliminatedIds(shuffleArray(wrong).slice(0, 2));
    setUsedFiftyFifty(true);
    playFeedbackTone('click', soundEnabled);
  };

  const handleSelectOption = (movieId: string) => {
    if (selectedId !== null || eliminatedIds.includes(movieId)) return;
    setSelectedId(movieId);
    if (movieId === targetMovie.id) {
      playFeedbackTone('correct', soundEnabled);
      const nextStreak = streak + 1;
      const mult = nextStreak >= 4 ? 3 : nextStreak >= 2 ? 2 : 1;
      const base = showSpeakerHint ? 110 : 150;
      setScore((s) => s + base * mult);
      setCorrectCount((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
    }
  };

  const handleAskContext = async () => {
    if (aiContext || aiLoading) return;
    setAiLoading(true);
    try {
      const result = await fetchAiClue({
        movieId: targetMovie.id,
        movieTitle: targetMovie.title,
        director: targetMovie.director,
        year: targetMovie.year,
        mode: 'context',
      });
      setAiContext(result);
      if (result.source === 'gemini') setUsedAi(true);
    } finally {
      setAiLoading(false);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      const accuracy = Math.round((correctCount / rounds.length) * 100);
      const outcome = onComplete({
        gameId: 'citas-miticas',
        gameTitle: 'Citas y frases míticas',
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
    setIdx((i) => i + 1);
    setSelectedId(null);
    setShowSpeakerHint(false);
    setEliminatedIds([]);
    setAiContext(null);
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setIdx(0);
    setSelectedId(null);
    setShowSpeakerHint(false);
    setEliminatedIds([]);
    setUsedFiftyFifty(false);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setUsedAi(false);
    setAiContext(null);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Citas y frases míticas"
      subtitle="Reconoce la película española tras sus diálogos y líneas más memorables"
      score={score}
      streak={streak}
      multiplier={streakMultiplier}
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
              message: `Identificaste ${correctCount} de ${rounds.length} citas míticas del cine español.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      {current && (
        <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-outline)] bg-[var(--md-surface-container)] px-6 py-3.5 pattern-vichy-subtle">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--md-on-surface-muted)]">
              <span>
                Cita {idx + 1} de {rounds.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[var(--md-gold-text)] font-semibold">{current.era}</span>
              {streakMultiplier > 1 && (
                <span className="ml-1 inline-flex items-center gap-1 rounded-lg bg-[var(--md-fuchsia-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--md-fuchsia)]">
                  <Flame className="h-3 w-3" />x{streakMultiplier}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!showSpeakerHint && selectedId === null && (
                <button
                  type="button"
                  onClick={() => {
                    playFeedbackTone('click', soundEnabled);
                    setShowSpeakerHint(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--md-gold-text)] hover:bg-[var(--md-gold-container)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Pista del personaje</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleUseFiftyFifty}
                disabled={usedFiftyFifty || selectedId !== null}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--md-cobalt)] hover:bg-[var(--md-cobalt-container)] disabled:opacity-40"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>50/50</span>
              </button>
            </div>
          </div>

          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="p-6 md:p-8"
          >
            <blockquote className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-6 pattern-lunares-subtle">
              <Quote className="h-6 w-6 text-[var(--md-primary)] mb-3" aria-hidden="true" />
              <p className="font-display text-xl md:text-2xl font-bold italic leading-relaxed text-[var(--md-on-surface)]">
                «{current.quote}»
              </p>
              {showSpeakerHint && (
                <p className="mt-3 border-t border-[var(--md-outline)] pt-3 text-xs text-[var(--md-gold-text)] font-medium">
                  Voz: {current.speaker} · {current.contextHint}
                </p>
              )}
            </blockquote>

            <div className="mt-6 grid gap-3">
              {options.map((opt) => {
                const isEliminated = eliminatedIds.includes(opt.id);
                const isSelected = selectedId === opt.id;
                const isRight = opt.id === targetMovie.id;

                let cls =
                  'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)]';
                if (isEliminated && selectedId === null) {
                  cls =
                    'border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] opacity-35 line-through cursor-not-allowed';
                } else if (selectedId !== null) {
                  if (isRight) {
                    cls =
                      'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)] font-semibold';
                  } else if (isSelected) {
                    cls =
                      'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold';
                  } else {
                    cls =
                      'border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface-muted)] opacity-60';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={selectedId !== null || isEliminated}
                    onClick={() => handleSelectOption(opt.id)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left text-sm md:text-base transition-all ${cls}`}
                  >
                    <span>
                      <span className="font-semibold">{opt.title}</span>
                      <span className="ml-2 text-xs opacity-75">
                        ({opt.year}) · {opt.director}
                      </span>
                    </span>
                    {selectedId !== null && isRight && (
                      <CheckCircle2 className="h-5 w-5 text-[var(--md-emerald)] shrink-0" />
                    )}
                    {selectedId !== null && isSelected && !isRight && (
                      <XCircle className="h-5 w-5 text-[var(--md-primary)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedId !== null && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 border-t border-[var(--md-outline)] pt-5 space-y-4"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--md-on-surface)] mb-1">
                    {selectedId === targetMovie.id
                      ? `¡Exacto! «${targetMovie.title}» (${targetMovie.year})`
                      : `La frase pertenece a «${targetMovie.title}» (${targetMovie.year})`}
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
                    {current.speaker}: {current.sceneNote}
                  </p>
                </div>

                {!aiContext && (
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleAskContext}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-cobalt-container)] hover:opacity-90 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {aiLoading ? 'Consultando contexto...' : 'Ampliar contexto histórico con Gemini IA'}
                    </span>
                  </button>
                )}

                {aiContext && (
                  <div className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4">
                    <p className="text-[11px] font-semibold text-[var(--md-gold-text)] mb-1">
                      {aiContext.source === 'gemini'
                        ? 'Nota contextual generada por Gemini IA'
                        : 'Contexto histórico del archivo documental (respaldo local · Gemini IA no configurada)'}
                    </p>
                    <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">{aiContext.text}</p>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
                  >
                    <span>{idx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente cita'}</span>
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
