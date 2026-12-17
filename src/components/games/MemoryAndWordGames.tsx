import { ArrowRight, Check, Eye, Music, RotateCcw, Sparkles, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CROSSWORDS } from '../../data/gameContent';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, Movie, ThemeMode } from '../../types';
import {
  playFeedbackTone,
  playMovieSoundtrackTheme,
  SOUNDTRACK_DURATION_MS,
} from '../../utils/audio';
import { shuffleArray } from '../../utils/text';
import { ChatbotAvatar } from '../ChatbotAvatar';
import { GameShell } from '../GameShell';

interface MemoryAndWordProps {
  mode: 'memory' | 'crucigrama' | 'banda-sonora';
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

export function MemoryAndWordGames(props: MemoryAndWordProps) {
  if (props.mode === 'crucigrama') return <CrosswordGame {...props} />;
  if (props.mode === 'banda-sonora') return <SoundtrackGame {...props} />;
  return <MemoryGame {...props} />;
}

interface MemoryCard {
  uid: string;
  pairId: string;
  label: string;
  role: 'Dirección' | 'Película';
}

const MAX_MEMORY_ATTEMPTS = 6;

function MemoryGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: MemoryAndWordProps) {
  const [seed, setSeed] = useState(0);

  const cards = useMemo(() => {
    const pairCount = difficulty === 'experto' ? 6 : 4;
    const baseIds = ['volver', 'tesis', 'la-sociedad-de-la-nieve', 'la-isla-minima', 'cria-cuervos', 'campeones'];
    const eraPool =
      eraFilter === 'todas'
        ? MOVIES.filter((m) => baseIds.includes(m.id))
        : shuffleArray(MOVIES.filter((m) => m.era === eraFilter));
    const source = eraPool.length > 0 ? eraPool : MOVIES;

    const uniqueByDirector: Movie[] = [];
    const seen = new Set<string>();
    for (const m of source) {
      if (!seen.has(m.director)) {
        seen.add(m.director);
        uniqueByDirector.push(m);
      }
      if (uniqueByDirector.length >= pairCount) break;
    }

    const deck: MemoryCard[] = [];
    uniqueByDirector.forEach((m) => {
      deck.push({ uid: `${m.id}-dir`, pairId: m.id, label: m.director, role: 'Dirección' });
      deck.push({ uid: `${m.id}-mov`, pairId: m.id, label: m.title, role: 'Película' });
    });
    return shuffleArray(deck);
  }, [difficulty, eraFilter, seed]);

  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [sparkPairId, setSparkPairId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [locked, setLocked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [won, setWon] = useState(false);
  const [turnMismatch, setTurnMismatch] = useState(false);
  const [score, setScore] = useState(0);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  const totalPairs = cards.length / 2;

  const handleCardClick = (card: MemoryCard) => {
    if (locked || finished || attempts >= MAX_MEMORY_ATTEMPTS) return;
    if (flippedIds.includes(card.uid) || matchedPairs.includes(card.pairId)) return;

    playFeedbackTone('flip', soundEnabled);
    if (flippedIds.length === 0) {
      setTurnMismatch(false);
    }
    const nextFlipped = [...flippedIds, card.uid];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      const activeRun = runIdRef.current;
      setLocked(true);
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      const first = cards.find((c) => c.uid === nextFlipped[0])!;
      const second = card;

      if (first.pairId === second.pairId) {
        setTurnMismatch(false);
        const nextMatched = [...matchedPairs, first.pairId];
        window.setTimeout(() => {
          if (runIdRef.current !== activeRun) return;
          playFeedbackTone('correct', soundEnabled);
          setMatchedPairs(nextMatched);
          setSparkPairId(first.pairId);
          setFlippedIds([]);

          window.setTimeout(() => {
            if (runIdRef.current === activeRun) setSparkPairId(null);
          }, 550);

          if (nextMatched.length === totalPairs) {
            const accuracy = Math.min(100, Math.round((totalPairs / nextAttempts) * 100));
            const earned = Math.max(120, totalPairs * 80 - (nextAttempts - totalPairs) * 15);
            setScore(earned);
            const outcome = onComplete({
              gameId: 'memory',
              gameTitle: 'Memory cinematográfico',
              score: earned,
              accuracy,
              usedAi: false,
              maxStreak: totalPairs,
            });
            playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
            setCompletionInfo(outcome);
            setWon(true);
            setFinished(true);
            setLocked(false);
          } else if (nextAttempts >= MAX_MEMORY_ATTEMPTS) {
            const accuracy = Math.round((nextMatched.length / totalPairs) * 100);
            const earned = nextMatched.length * 45;
            setScore(earned);
            const outcome = onComplete({
              gameId: 'memory',
              gameTitle: 'Memory cinematográfico',
              score: earned,
              accuracy,
              usedAi: false,
              maxStreak: nextMatched.length,
            });
            playFeedbackTone('wrong', soundEnabled);
            setCompletionInfo(outcome);
            setWon(false);
            setFinished(true);
            setLocked(false);
          } else {
            setLocked(false);
          }
        }, 420);
      } else {
        setTurnMismatch(true);
        window.setTimeout(() => {
          if (runIdRef.current !== activeRun) return;
          playFeedbackTone('wrong', soundEnabled);
          setFlippedIds([]);

          if (nextAttempts >= MAX_MEMORY_ATTEMPTS) {
            const accuracy = Math.round((matchedPairs.length / totalPairs) * 100);
            const earned = matchedPairs.length * 45;
            setScore(earned);
            const outcome = onComplete({
              gameId: 'memory',
              gameTitle: 'Memory cinematográfico',
              score: earned,
              accuracy,
              usedAi: false,
              maxStreak: matchedPairs.length,
            });
            setCompletionInfo(outcome);
            setWon(false);
            setFinished(true);
            setLocked(false);
          } else {
            setLocked(false);
          }
        }, 820);
      }
    }
  };

  const reset = () => {
    runIdRef.current += 1;
    setSeed((s) => s + 1);
    setFlippedIds([]);
    setMatchedPairs([]);
    setSparkPairId(null);
    setAttempts(0);
    setLocked(false);
    setFinished(false);
    setWon(false);
    setTurnMismatch(false);
    setScore(0);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Memory cinematográfico"
      subtitle="Empareja cada cineasta con su película representativa"
      score={matchedPairs.length * 75}
      roundLabel={`${matchedPairs.length}/${totalPairs} parejas`}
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
              accuracy: won
                ? Math.min(100, Math.round((totalPairs / Math.max(1, attempts)) * 100))
                : Math.round((matchedPairs.length / Math.max(1, totalPairs)) * 100),
              message: won
                ? `Encontraste las ${totalPairs} parejas en ${attempts} de ${MAX_MEMORY_ATTEMPTS} intentos.`
                : `Agotaste los ${MAX_MEMORY_ATTEMPTS} intentos (${matchedPairs.length} de ${totalPairs} parejas encontradas).`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              outcomeVariant: won ? 'default' : 'retry',
              retryHeadline: won ? undefined : 'Ánimo, vuelve a probar!',
              onPlayAgain: reset,
            }
          : null
      }
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-on-surface-muted)]">
          <span>
            Voltea dos tarjetas por turno para unir dirección y película (máximo {MAX_MEMORY_ATTEMPTS}{' '}
            intentos).
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              attempts >= MAX_MEMORY_ATTEMPTS - 1
                ? 'text-[var(--md-primary)]'
                : 'text-[var(--md-on-surface)]'
            }`}
          >
            Intentos: {attempts}/{MAX_MEMORY_ATTEMPTS}
          </span>
        </div>

        {turnMismatch && !finished && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            role="status"
            aria-live="polite"
            className="mb-4 flex items-center justify-center gap-3 rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)] px-4 py-2.5 text-sm font-semibold text-[var(--md-on-primary-container)]"
          >
            <ChatbotAvatar size="sm" />
            <span aria-hidden="true" className="text-base leading-none">
              🎬
            </span>
            <span>No coinciden · Ánimo, vuelve a probar!</span>
          </motion.div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {cards.map((card) => {
            const isMatched = matchedPairs.includes(card.pairId);
            const isRevealed = flippedIds.includes(card.uid) || isMatched;
            const isSparking = sparkPairId === card.pairId;

            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(card)}
                aria-label={isRevealed ? `${card.role}: ${card.label}` : 'Tarjeta oculta, pulsa para girar'}
                className={`group perspective-1000 h-36 w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)] rounded-2xl ${
                  isSparking ? 'animate-match-spark' : ''
                }`}
              >
                <div
                  className={`relative h-full w-full preserve-3d transition-transform duration-500 ${
                    isRevealed ? 'rotate-y-180' : 'group-hover:-translate-y-0.5'
                  }`}
                >
                  <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-4 text-center pattern-vichy-subtle shadow-sm">
                    <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-[var(--md-primary)]/30 bg-[var(--md-surface)]/85 px-2">
                      <span className="font-display text-lg font-extrabold tracking-tight text-[var(--md-primary)]">
                        CINE RETO
                      </span>
                      <span className="mt-1 text-[11px] font-medium text-[var(--md-on-surface-muted)]">
                        Pulsa para girar
                      </span>
                    </div>
                  </div>

                  <div
                    className={`backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
                      isMatched
                        ? 'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)]'
                        : 'border-[var(--md-cobalt)] bg-[var(--md-cobalt-container)] text-[var(--md-on-cobalt-container)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                        {card.role}
                      </span>
                      {isMatched && <Sparkles className="h-4 w-4 text-[var(--md-emerald)]" />}
                    </div>
                    <span className="font-display text-base font-bold leading-snug line-clamp-3">
                      {card.label}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}

// Normaliza tildes (Á->A, Í->I, Ó->O...) conservando Ñ
function normalizeCrosswordLetter(raw: string): string {
  const cleaned = raw.trim().slice(-1).toUpperCase();
  if (!cleaned) return '';
  if (cleaned === 'Ñ') return 'Ñ';
  const base = cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z]/g, '');
  return base;
}

function getWordCellKeys(word: {
  answer: string;
  direction: 'across' | 'down';
  row: number;
  col: number;
}): string[] {
  const keys: string[] = [];
  for (let i = 0; i < word.answer.length; i++) {
    const r = word.direction === 'across' ? word.row : word.row + i;
    const c = word.direction === 'across' ? word.col + i : word.col;
    keys.push(`${r},${c}`);
  }
  return keys;
}

function CrosswordGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: MemoryAndWordProps) {
  const [boardIdx, setBoardIdx] = useState(0);
  const availableBoards = useMemo(() => {
    if (eraFilter === 'todas') return CROSSWORDS;
    const matched = CROSSWORDS.filter((c) => c.era === eraFilter);
    return matched.length > 0 ? matched : CROSSWORDS;
  }, [eraFilter]);
  const puzzle = availableBoards[boardIdx % availableBoards.length];

  const activeCells = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of puzzle.words) {
      for (let i = 0; i < w.answer.length; i++) {
        const r = w.direction === 'across' ? w.row : w.row + i;
        const c = w.direction === 'across' ? w.col + i : w.col;
        map.set(`${r},${c}`, w.answer[i]);
      }
    }
    return map;
  }, [puzzle]);

  const cellWordsMap = useMemo(() => {
    const map = new Map<string, typeof puzzle.words>();
    for (const w of puzzle.words) {
      for (const k of getWordCellKeys(w)) {
        const list = map.get(k) ?? [];
        list.push(w);
        map.set(k, list);
      }
    }
    return map;
  }, [puzzle]);

  const startNumbers = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of puzzle.words) {
      const key = `${w.row},${w.col}`;
      const existing = map.get(key);
      map.set(key, existing ? `${existing}·${w.id}` : w.id);
    }
    return map;
  }, [puzzle]);

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [activeWordId, setActiveWordId] = useState<string>(puzzle.words[0]?.id ?? '');
  const [focusedCell, setFocusedCell] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setActiveWordId(puzzle.words[0]?.id ?? '');
    setFocusedCell(null);
    setInputs({});
    setChecked(false);
  }, [puzzle.id]);

  const activeWord =
    puzzle.words.find((w) => w.id === activeWordId) ?? puzzle.words[0];
  const activeWordKeys = useMemo(
    () => (activeWord ? new Set(getWordCellKeys(activeWord)) : new Set<string>()),
    [activeWord]
  );

  const focusKey = (key: string) => {
    setFocusedCell(key);
    window.setTimeout(() => {
      const el = inputRefs.current[key];
      el?.focus();
      el?.select();
    }, 0);
  };

  const handleSelectClue = (wordId: string) => {
    const word = puzzle.words.find((w) => w.id === wordId);
    if (!word) return;
    setActiveWordId(wordId);
    const keys = getWordCellKeys(word);
    const firstEmpty = keys.find((k) => !inputs[k]) ?? keys[0];
    if (firstEmpty) focusKey(firstEmpty);
  };

  const handleCellClick = (key: string) => {
    const wordsHere = cellWordsMap.get(key) ?? [];
    if (wordsHere.length === 0) return;

    if (focusedCell === key && wordsHere.length > 1) {
      // Al pulsar de nuevo en un cruce, alterna entre horizontal y vertical
      const other = wordsHere.find((w) => w.id !== activeWordId) ?? wordsHere[0];
      setActiveWordId(other.id);
      return;
    }

    if (!wordsHere.some((w) => w.id === activeWordId)) {
      setActiveWordId(wordsHere[0].id);
    }
    setFocusedCell(key);
  };

  const handleCellChange = (key: string, val: string) => {
    const letter = normalizeCrosswordLetter(val);
    setInputs((prev) => ({ ...prev, [key]: letter }));
    setChecked(false);

    if (letter && activeWord) {
      const keys = getWordCellKeys(activeWord);
      const pos = keys.indexOf(key);
      if (pos >= 0 && pos + 1 < keys.length) {
        focusKey(keys[pos + 1]);
      }
    }
  };

  const handleCellKeyDown = (key: string, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      const currentVal = inputs[key] ?? '';
      if (!currentVal && activeWord) {
        e.preventDefault();
        const keys = getWordCellKeys(activeWord);
        const pos = keys.indexOf(key);
        if (pos > 0) {
          const prevKey = keys[pos - 1];
          setInputs((prev) => ({ ...prev, [prevKey]: '' }));
          focusKey(prevKey);
        }
      }
      return;
    }

    const [r, c] = key.split(',').map(Number);
    let nextR = r;
    let nextC = c;
    if (e.key === 'ArrowRight') nextC++;
    else if (e.key === 'ArrowLeft') nextC--;
    else if (e.key === 'ArrowDown') nextR++;
    else if (e.key === 'ArrowUp') nextR--;
    else return;

    const candidate = `${nextR},${nextC}`;
    if (activeCells.has(candidate)) {
      e.preventDefault();
      const wordsHere = cellWordsMap.get(candidate) ?? [];
      if (wordsHere.length > 0 && !wordsHere.some((w) => w.id === activeWordId)) {
        setActiveWordId(wordsHere[0].id);
      }
      focusKey(candidate);
    }
  };

  const handleRevealHint = () => {
    const wordKeys = activeWord ? getWordCellKeys(activeWord) : [];
    const targetKey =
      wordKeys.find((k) => inputs[k] !== activeCells.get(k)) ??
      Array.from(activeCells.keys()).find((k) => inputs[k] !== activeCells.get(k));
    if (!targetKey) return;
    setInputs((prev) => ({ ...prev, [targetKey]: activeCells.get(targetKey)! }));
    setChecked(false);
    playFeedbackTone('click', soundEnabled);
  };

  const handleCheck = () => {
    let correct = 0;
    activeCells.forEach((expected, key) => {
      if ((inputs[key] ?? '') === expected) correct++;
    });
    setChecked(true);
    const totalCells = activeCells.size;
    const accuracy = Math.round((correct / totalCells) * 100);
    if (correct === totalCells) {
      const earned = 300;
      setScore(earned);
      const outcome = onComplete({
        gameId: 'crucigrama',
        gameTitle: 'Crucigrama cinematográfico',
        score: earned,
        accuracy: 100,
        usedAi: false,
        maxStreak: puzzle.words.length,
      });
      playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
      setCompletionInfo(outcome);
      setFinished(true);
    } else {
      setScore(Math.round(accuracy * 2));
      playFeedbackTone('wrong', soundEnabled);
    }
  };

  const reset = (nextBoard = false) => {
    if (nextBoard) setBoardIdx((b) => b + 1);
    setInputs({});
    setFocusedCell(null);
    setChecked(false);
    setScore(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Crucigrama cinematográfico"
      subtitle={puzzle.title}
      score={score}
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
              message: `Completaste íntegramente el tablero "${puzzle.title}".`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: () => reset(true),
            }
          : null
      }
    >
      <div className="space-y-6 rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm">
        {activeWord && (
          <div className="rounded-xl border border-[var(--md-cobalt)]/35 bg-[var(--md-cobalt-container)] px-4 py-3 text-xs md:text-sm text-[var(--md-on-cobalt-container)]">
            <span className="font-mono font-bold mr-2">
              {activeWord.id} ({activeWord.direction === 'across' ? 'Horizontal' : 'Vertical'} ·{' '}
              {activeWord.answer.length} letras):
            </span>
            <span>{activeWord.clue}</span>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[auto_1fr] items-start">
          <div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(38px, 46px))` }}
            >
              {Array.from({ length: puzzle.size * puzzle.size }).map((_, i) => {
                const r = Math.floor(i / puzzle.size);
                const c = i % puzzle.size;
                const key = `${r},${c}`;
                const expected = activeCells.get(key);
                if (!expected) {
                  return (
                    <div
                      key={key}
                      className="h-10 w-10 md:h-11 md:w-11 rounded-md bg-[var(--md-surface-high)] opacity-40"
                    />
                  );
                }
                const val = inputs[key] ?? '';
                const isRight = checked && val === expected;
                const isWrong = checked && val !== expected;
                const isInActiveWord = activeWordKeys.has(key);
                const isFocused = focusedCell === key;

                return (
                  <div key={key} className="relative h-10 w-10 md:h-11 md:w-11">
                    {startNumbers.has(key) && (
                      <span className="pointer-events-none absolute left-1 top-0.5 z-10 text-[8px] leading-none font-mono font-bold text-[var(--md-gold-text)]">
                        {startNumbers.get(key)}
                      </span>
                    )}
                    <input
                      ref={(el) => {
                        inputRefs.current[key] = el;
                      }}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      value={val}
                      onClick={() => handleCellClick(key)}
                      onFocus={() => {
                        setFocusedCell(key);
                        const wordsHere = cellWordsMap.get(key) ?? [];
                        if (wordsHere.length > 0 && !wordsHere.some((w) => w.id === activeWordId)) {
                          setActiveWordId(wordsHere[0].id);
                        }
                      }}
                      onChange={(e) => handleCellChange(key, e.target.value)}
                      onKeyDown={(e) => handleCellKeyDown(key, e)}
                      aria-label={`Fila ${r + 1}, columna ${c + 1}`}
                      className={`h-full w-full rounded-md border pt-1.5 text-center font-mono text-base font-bold uppercase focus:outline-none ${
                        isRight
                          ? 'border-[var(--md-emerald)] bg-[var(--md-emerald-container)] text-[var(--md-on-emerald-container)]'
                          : isWrong
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                          : isFocused
                          ? 'border-[var(--md-primary)] bg-[var(--md-gold-container)] text-[var(--md-on-surface)] ring-2 ring-[var(--md-cobalt)]'
                          : isInActiveWord
                          ? 'border-[var(--md-cobalt)] bg-[var(--md-cobalt-container)]/50 text-[var(--md-on-surface)]'
                          : 'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-[11px] text-[var(--md-on-surface-muted)]">
              Consejo: pulsa dos veces en un cruce para cambiar entre horizontal y vertical. No hace falta escribir tildes.
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleCheck}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--md-primary)] px-4 py-2 text-xs font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Comprobar tablero</span>
              </button>
              <button
                type="button"
                onClick={handleRevealHint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--md-gold-text)]" />
                <span>Revelar letra</span>
              </button>
              <button
                type="button"
                onClick={() => reset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{availableBoards.length > 1 ? 'Otro tablero' : 'Reiniciar tablero'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)]">Definiciones</h2>
            <ul className="space-y-2 text-sm text-[var(--md-on-surface)]">
              {puzzle.words.map((w) => {
                const isSelected = activeWord?.id === w.id;
                const keys = getWordCellKeys(w);
                const isWordComplete = keys.every((k) => (inputs[k] ?? '').length === 1);
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectClue(w.id)}
                      className={`w-full rounded-xl border px-4 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-[var(--md-cobalt)] bg-[var(--md-cobalt-container)]/50'
                          : 'border-[var(--md-outline)] bg-[var(--md-surface-container)] hover:border-[var(--md-outline-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-mono text-xs font-bold text-[var(--md-gold-text)]">
                          {w.id} · {w.direction === 'across' ? 'Horizontal' : 'Vertical'} ({w.answer.length} letras)
                        </span>
                        {isWordComplete && (
                          <span className="text-[11px] font-medium text-[var(--md-emerald)]">Completa</span>
                        )}
                      </div>
                      <span>{w.clue}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </GameShell>
  );
}

function SoundtrackGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: MemoryAndWordProps) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => {
    const filtered = MOVIES.filter((m) => (eraFilter === 'todas' ? true : m.era === eraFilter));
    const pool = filtered.length > 0 ? filtered : MOVIES;
    return shuffleArray(pool).slice(0, 5);
  }, [eraFilter, seed]);
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | null>(null);

  const movie = rounds[idx];
  const options = useMemo(() => {
    const sameEraOthers = shuffleArray(
      MOVIES.filter((m) => m.id !== movie.id && (eraFilter === 'todas' || m.era === eraFilter))
    );
    const fallbackOthers = shuffleArray(
      MOVIES.filter((m) => m.id !== movie.id && m.era !== eraFilter)
    );
    const others = [...sameEraOthers, ...fallbackOthers].slice(0, 3);
    return shuffleArray([movie, ...others]);
  }, [movie, eraFilter]);

  const stopPlayback = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopAudioRef.current?.();
    stopAudioRef.current = null;
    setIsPlaying(false);
    setElapsedMs(0);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [idx]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setIsPlaying(true);
    setElapsedMs(0);
    const startedAt = Date.now();
    const handle = playMovieSoundtrackTheme(movie.id, movie.soundtrackMood.style);
    stopAudioRef.current = handle.stop;

    timerRef.current = window.setInterval(() => {
      const next = Date.now() - startedAt;
      if (next >= SOUNDTRACK_DURATION_MS) {
        stopPlayback();
      } else {
        setElapsedMs(next);
      }
    }, 100);
  };

  const handleGuess = (id: string) => {
    if (selectedId !== null) return;
    stopPlayback();
    setSelectedId(id);
    if (id === movie.id) {
      playFeedbackTone('correct', soundEnabled);
      const nextStreak = streak + 1;
      setScore((s) => s + 160);
      setCorrectCount((c) => c + 1);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setStreak(0);
    }
  };

  const handleNext = () => {
    stopPlayback();
    if (idx + 1 >= rounds.length) {
      const outcome = onComplete({
        gameId: 'banda-sonora',
        gameTitle: 'Adivina la banda sonora',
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
    setSelectedId(null);
  };

  const reset = () => {
    stopPlayback();
    setSeed((s) => s + 1);
    setIdx(0);
    setSelectedId(null);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    setFinished(false);
    setCompletionInfo(null);
  };

  const progressPct = isPlaying ? Math.min(100, (elapsedMs / SOUNDTRACK_DURATION_MS) * 100) : 0;
  const elapsedSec = Math.min(12, Math.floor(elapsedMs / 1000));

  return (
    <GameShell
      title="Adivina la banda sonora"
      subtitle="Melodías principales de 12 segundos y autoría musical"
      score={score}
      streak={streak}
      roundLabel={`${idx + 1}/${rounds.length}`}
      difficulty={difficulty}
      eraFilter={eraFilter}
      soundEnabled={soundEnabled}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onToggleSound={onToggleSound}
      onExit={() => {
        stopPlayback();
        onExit();
      }}
      finishedSummary={
        finished
          ? {
              totalScore: score,
              accuracy: Math.round((correctCount / rounds.length) * 100),
              message: `Relacionaste ${correctCount} de ${rounds.length} melodías principales con su película.`,
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <motion.div
        key={movie.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-3xl rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-6 md:p-8 shadow-sm"
      >
        <div className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5 space-y-4 pattern-lunares-subtle">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-lg">
              <p className="text-xs font-bold text-[var(--md-gold-text)]">
                Composición musical: {movie.soundtrackMood.composer}
              </p>
              <p className="mt-1 text-sm text-[var(--md-on-surface)]">{movie.soundtrackMood.description}</p>
              <p className="mt-1 text-[11px] text-[var(--md-on-surface-muted)]">
                Melodía principal de la película (12 segundos) sintetizada con Web Audio API libre de derechos.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                isPlaying
                  ? 'border border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]'
              }`}
            >
              {isPlaying ? <Square className="h-4 w-4 fill-current" /> : <Music className="h-4 w-4" />}
              <span>{isPlaying ? 'Detener melodía' : 'Escuchar tema principal (12s)'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--md-surface-high)]">
              <div
                className="h-full bg-gradient-to-r from-[var(--md-cobalt)] to-[var(--md-gold-fill)] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono text-[11px] text-[var(--md-on-surface-muted)] tabular-nums">
              <span>{isPlaying ? 'Reproduciendo tema principal...' : 'Listo para reproducir'}</span>
              <span>
                00:{String(elapsedSec).padStart(2, '0')} / 00:12
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-3">
          {options.map((opt) => {
            const isSelected = selectedId === opt.id;
            const isRight = opt.id === movie.id;
            let cls =
              'border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:border-[var(--md-cobalt)] hover:bg-[var(--md-surface-high)]';
            if (selectedId !== null) {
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
                disabled={selectedId !== null}
                onClick={() => handleGuess(opt.id)}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${cls}`}
              >
                <span className="font-semibold">{opt.title}</span>
                <span className="ml-2 text-xs opacity-75">
                  ({opt.year}) · {opt.director}
                </span>
              </button>
            );
          })}
        </div>

        {selectedId !== null && (
          <div className="mt-6 flex justify-end border-t border-[var(--md-outline)] pt-5">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
            >
              <span>{idx + 1 >= rounds.length ? 'Ver resultados' : 'Siguiente banda sonora'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </motion.div>
    </GameShell>
  );
}
