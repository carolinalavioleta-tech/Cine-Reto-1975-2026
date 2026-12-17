import {
  ArrowLeft,
  Award,
  Flame,
  Moon,
  RotateCcw,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MouseEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useGuideHelp } from '../contexts/GuideHelpContext';
import { ERAS } from '../data/movies';
import { DifficultyLevel, EraId, ThemeMode } from '../types';
import { playApplauseClap } from '../utils/audio';
import { getPlayerRank } from '../utils/storage';
import { ChatbotAvatar } from './ChatbotAvatar';

interface GameShellProps {
  title: string;
  subtitle: string;
  score: number;
  streak?: number;
  multiplier?: number;
  roundLabel?: string;
  difficulty: DifficultyLevel;
  eraFilter?: EraId | 'todas';
  soundEnabled: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onToggleSound: () => void;
  onExit: () => void;
  finishedSummary?: {
    totalScore: number;
    accuracy: number;
    message: string;
    playerTotalPoints: number;
    levelUpFrom?: string | null;
    outcomeVariant?: 'default' | 'retry';
    retryHeadline?: string;
    onPlayAgain: () => void;
  } | null;
  children: ReactNode;
}

const DIFFICULTY_LABEL: Record<DifficultyLevel, string> = {
  principiante: 'Principiante',
  cinefilo: 'Cinéfilo',
  experto: 'Experto',
};

const FIREWORK_BURSTS = [
  { emoji: '🎆', top: '12%', left: '8%', delay: 0 },
  { emoji: '🎇', top: '16%', right: '10%', delay: 0.25 },
  { emoji: '✨', top: '65%', left: '12%', delay: 0.45 },
  { emoji: '🎉', top: '62%', right: '11%', delay: 0.15 },
];

export function GameShell({
  title,
  subtitle,
  score,
  streak,
  multiplier,
  roundLabel,
  difficulty,
  eraFilter = 'todas',
  soundEnabled,
  theme,
  onToggleTheme,
  onToggleSound,
  onExit,
  finishedSummary,
  children,
}: GameShellProps) {
  const { openGuideHelp } = useGuideHelp();
  const rank = finishedSummary ? getPlayerRank(finishedSummary.playerTotalPoints) : null;
  const activeEra = eraFilter === 'todas' ? null : ERAS.find((e) => e.id === eraFilter) ?? null;

  const isSummaryOpen = Boolean(finishedSummary);
  const summaryAccuracy = finishedSummary?.accuracy ?? 0;
  const summaryScore = finishedSummary?.totalScore ?? 0;
  const isRetryOutcome = isSummaryOpen && finishedSummary?.outcomeVariant === 'retry';
  const isPerfectScore = isSummaryOpen && !isRetryOutcome && summaryAccuracy === 100;
  const isHalfOrMore =
    isSummaryOpen && !isRetryOutcome && summaryAccuracy >= 50 && summaryAccuracy < 100;

  const [fireworksActive, setFireworksActive] = useState(false);
  const [applauseImgError, setApplauseImgError] = useState(false);
  const [clapCount, setClapCount] = useState(0);
  const [clapBursts, setClapBursts] = useState<{ id: number; xPct: number; emoji: string }[]>([]);
  const nextClapIdRef = useRef(0);

  useEffect(() => {
    setApplauseImgError(false);
    setClapCount(0);
    setClapBursts([]);
    if (isHalfOrMore) {
      playApplauseClap(soundEnabled, true);
    }
    if (!isPerfectScore) {
      setFireworksActive(false);
      return;
    }
    setFireworksActive(true);
    const timer = window.setTimeout(() => {
      setFireworksActive(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [isPerfectScore, isHalfOrMore, summaryAccuracy, summaryScore]);

  const handleInteractiveClap = (e: MouseEvent<HTMLButtonElement>) => {
    playApplauseClap(soundEnabled, false);
    setClapCount((c) => c + 1);

    const rect = e.currentTarget.getBoundingClientRect();
    const hasPointerPos = e.clientX > 0 && rect.width > 0;
    const baseXPct = hasPointerPos
      ? Math.min(88, Math.max(12, ((e.clientX - rect.left) / rect.width) * 100))
      : 25 + Math.random() * 50;

    const palette = ['👏', '🙌', '✨', '🌟'];
    const newId = ++nextClapIdRef.current;
    const newBurst = {
      id: newId,
      xPct: baseXPct,
      emoji: palette[newId % palette.length],
    };

    setClapBursts((prev) => [...prev.slice(-10), newBurst]);
    window.setTimeout(() => {
      setClapBursts((prev) => prev.filter((item) => item.id !== newId));
    }, 950);
  };

  return (
    <section className="mx-auto max-w-5xl px-6 py-8">
      {/* Compact HUD */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--md-outline)] pb-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3.5 py-2 text-sm font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-container)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al catálogo</span>
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--md-on-surface)] leading-tight">
              {title}
            </h1>
            <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                {subtitle} · Nivel {DIFFICULTY_LABEL[difficulty]}
              </span>
              {activeEra && (
                <span className="inline-flex items-center rounded-md bg-[var(--md-gold-container)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--md-gold-text)]">
                  Etapa {activeEra.label}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5">
          {roundLabel && (
            <div className="text-right">
              <div className="text-[11px] text-[var(--md-on-surface-muted)]">Progreso</div>
              <div className="font-mono text-sm font-semibold text-[var(--md-on-surface)] tabular-nums">
                {roundLabel}
              </div>
            </div>
          )}
          {typeof streak === 'number' && (
            <div className="text-right">
              <div className="text-[11px] text-[var(--md-on-surface-muted)]">Racha</div>
              <div className="flex items-center justify-end gap-1 font-mono text-sm font-semibold text-[var(--md-gold-text)] tabular-nums">
                {streak >= 2 && <Flame className="h-3.5 w-3.5 text-[var(--md-fuchsia)]" />}
                <span>{streak}</span>
                {multiplier && multiplier > 1 && (
                  <span className="text-[var(--md-fuchsia)] font-bold">· x{multiplier}</span>
                )}
              </div>
            </div>
          )}
          <div className="text-right">
            <div className="text-[11px] text-[var(--md-on-surface-muted)]">Puntuación</div>
            <div className="font-mono text-base font-bold text-[var(--md-on-surface)] tabular-nums">
              {score} pts
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openGuideHelp}
              aria-label="Abrir Chatbot de ayuda"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-cobalt-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-cobalt-container)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              <ChatbotAvatar size="xs" />
              <span>Chatbot</span>
            </button>
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  theme === 'pop-madrid' ? 'Cambiar a Sala Nocturna' : 'Cambiar a Edición Pop Madrid'
                }
                className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-2.5 text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-container)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
              >
                {theme === 'pop-madrid' ? (
                  <Moon className="h-4 w-4 text-[var(--md-cobalt)]" />
                ) : (
                  <Sun className="h-4 w-4 text-[var(--md-gold-text)]" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Silenciar efectos de sonido' : 'Activar efectos de sonido'}
              className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] p-2.5 text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-container)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[var(--md-primary)]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[var(--md-on-surface-muted)]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* End-of-game summary OR active game */}
      {finishedSummary && rank ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm text-center"
        >
          <div className="h-2 w-full bg-gradient-to-r from-[var(--md-primary)] via-[var(--md-gold-fill)] to-[var(--md-cobalt)]" />
          <div className="p-8">
            {finishedSummary.levelUpFrom && (
              <div className="mb-6 rounded-xl border border-[var(--md-gold-fill)] bg-[var(--md-gold-container)] px-4 py-3 text-left flex items-center gap-3">
                <Award className="h-6 w-6 text-[var(--md-gold-text)] shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[var(--md-fuchsia)]">
                    ¡Nuevo rango cinematográfico desbloqueado!
                  </p>
                  <p className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                    {finishedSummary.levelUpFrom} → {rank.label}
                  </p>
                </div>
              </div>
            )}

            {/* Celebración especial por 100% de aciertos: 5 segundos con fuegos artificiales, ícono del Chatbot y "¡Enhorabuena, lo lograste!!!!" */}
            {isPerfectScore && (
              <AnimatePresence mode="wait">
                {fireworksActive ? (
                  <motion.div
                    key="fireworks-stage"
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                    className="relative mb-6 overflow-hidden rounded-2xl border-2 border-[var(--md-gold-fill)] bg-gradient-to-br from-[var(--md-primary)] via-[#B31542] to-[var(--md-cobalt)] px-6 py-8 text-white shadow-lg pattern-lunares-subtle"
                  >
                    {FIREWORK_BURSTS.map((burst, idx) => (
                      <motion.span
                        key={idx}
                        aria-hidden="true"
                        className="pointer-events-none absolute text-3xl sm:text-4xl select-none"
                        style={{
                          top: burst.top,
                          left: burst.left,
                          right: burst.right,
                        }}
                        initial={{ opacity: 0.35, scale: 0.7 }}
                        animate={{
                          opacity: [0.45, 1, 0.45],
                          scale: [0.85, 1.3, 0.85],
                          y: [0, -8, 0],
                        }}
                        transition={{
                          duration: 1.15,
                          repeat: Infinity,
                          delay: burst.delay,
                          ease: 'easeInOut',
                        }}
                      >
                        {burst.emoji}
                      </motion.span>
                    ))}

                    <motion.div
                      initial={{ scale: 0.8 }}
                      animate={{ scale: [1, 1.08, 1] }}
                      transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                      className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 select-none"
                      aria-label="Fuegos artificiales e ícono del anfitrión del Chatbot"
                    >
                      <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
                        🎆 🥳
                      </span>
                      <div className="relative inline-flex items-center justify-center">
                        <ChatbotAvatar
                          size="lg"
                          className="ring-3 ring-[var(--md-gold-fill)] shadow-md"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[var(--md-gold-fill)] text-xs shadow-sm"
                        >
                          ✨
                        </span>
                      </div>
                      <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
                        🎇
                      </span>
                    </motion.div>

                    <h2 className="mt-4 font-display text-3xl sm:text-5xl font-extrabold italic tracking-tight text-white text-balance">
                      ¡Enhorabuena, lo lograste!!!!
                    </h2>
                    <p className="mt-2 text-sm font-medium text-white/95">
                      Pleno absoluto · Todas las respuestas acertadas
                    </p>

                    <motion.div
                      aria-hidden="true"
                      initial={{ scaleX: 1 }}
                      animate={{ scaleX: 0 }}
                      transition={{ duration: 5, ease: 'linear' }}
                      className="mt-5 h-1 w-full origin-left rounded-full bg-[var(--md-gold-fill)]"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="perfect-settled"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    className="mb-2 flex flex-col items-center"
                  >
                    <div className="mb-3 flex items-center justify-center gap-3 select-none">
                      <span className="text-4xl leading-none" aria-hidden="true">
                        🥳
                      </span>
                      <ChatbotAvatar
                        size="lg"
                        className="ring-3 ring-[var(--md-gold-fill)] shadow-sm"
                      />
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic text-[var(--md-primary)] text-balance">
                      ¡Enhorabuena, lo lograste!!!!
                    </h2>
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {/* Celebración por al menos la mitad de aciertos (50%–99%): imagen de aplausos interactivos, ícono del Chatbot y "¡Genial!, casi lo consigues..." */}
            {isHalfOrMore && (
              <div className="mb-4">
                <div className="mb-4 overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[#140D10] shadow-sm">
                  <motion.button
                    type="button"
                    onClick={handleInteractiveClap}
                    whileTap={{ scale: 0.985 }}
                    animate={clapCount > 0 ? { scale: [1, 1.018, 1] } : undefined}
                    transition={{ duration: 0.22 }}
                    aria-label="Pulsa para aplaudir al reparto y sumar aplausos"
                    className="group relative block h-56 sm:h-64 w-full cursor-pointer overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-gold-fill)]"
                  >
                    {!applauseImgError ? (
                      <img
                        src="/src/assets/images/celebration_applause_1797429316050.jpg"
                        alt="Aplausos del público en el cine"
                        referrerPolicy="no-referrer"
                        onError={() => setApplauseImgError(true)}
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--md-primary)] to-[#140D10] text-white pattern-lunares-subtle">
                        <span className="text-6xl leading-none" aria-hidden="true">
                          👏
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />

                    {/* Aplausos flotantes interactivos al pulsar */}
                    <AnimatePresence>
                      {clapBursts.map((burst) => (
                        <motion.span
                          key={burst.id}
                          aria-hidden="true"
                          initial={{ opacity: 0.95, y: 0, scale: 0.75 }}
                          animate={{ opacity: 0, y: -96, scale: 1.45 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.9, ease: 'easeOut' }}
                          style={{ left: `${burst.xPct}%` }}
                          className="pointer-events-none absolute bottom-20 -translate-x-1/2 text-3xl sm:text-4xl select-none drop-shadow"
                        >
                          {burst.emoji}
                        </motion.span>
                      ))}
                    </AnimatePresence>

                    {/* Indicador interactivo superior */}
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-xs border border-white/15">
                        <span aria-hidden="true">👏</span>
                        <span>Pulsa aquí para aplaudir</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-gold-fill)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--md-on-gold-fill)] shadow-sm tabular-nums">
                        {clapCount >= 5 ? `¡Ovación! (${clapCount})` : `${clapCount} aplausos`}
                      </span>
                    </div>

                    <div className="absolute inset-x-0 bottom-3.5 flex flex-col items-center px-4 text-center">
                      <motion.div
                        key={clapCount}
                        initial={clapCount > 0 ? { scale: 0.9 } : false}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 16 }}
                        className="relative mb-2 inline-flex items-center justify-center"
                      >
                        <ChatbotAvatar
                          size="lg"
                          className="ring-3 ring-[var(--md-gold-fill)] shadow-md"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-[var(--md-gold-fill)] text-sm shadow-sm"
                        >
                          👏
                        </span>
                      </motion.div>
                      <h2 className="font-display text-2xl sm:text-4xl font-extrabold italic tracking-tight text-white text-balance">
                        ¡Genial!, casi lo consigues...
                      </h2>
                    </div>
                  </motion.button>
                </div>
              </div>
            )}

            {/* Mensaje de ánimo con el ícono del Chatbot cuando se agotan los intentos sin completar el reto */}
            {isRetryOutcome && (
              <div className="mb-4 flex flex-col items-center">
                <div className="relative mb-4 inline-flex items-center justify-center">
                  <ChatbotAvatar
                    size="xl"
                    className="ring-4 ring-[var(--md-gold-fill)]/75 shadow-md"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--md-surface)] bg-[var(--md-gold-fill)] text-xl shadow-sm"
                  >
                    🎬
                  </span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight text-[var(--md-primary)]">
                  {finishedSummary?.retryHeadline ?? 'Ánimo, vuelve a probar!'}
                </h2>
              </div>
            )}

            {/* Estado estándar (< 50% de aciertos) */}
            {!isRetryOutcome && !isPerfectScore && !isHalfOrMore && (
              <>
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--md-gold-container)] text-[var(--md-gold-text)]">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="font-display text-3xl font-bold text-[var(--md-on-surface)]">
                  Partida completada
                </h2>
              </>
            )}

            <p className="mt-2 text-sm text-[var(--md-on-surface-muted)] max-w-md mx-auto">
              {finishedSummary.message}
            </p>

            <div className="mt-8 grid grid-cols-3 gap-4 border-y border-[var(--md-outline)] py-6">
              <div>
                <div className="text-xs text-[var(--md-on-surface-muted)]">Puntos ganados</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[var(--md-gold-text)] tabular-nums">
                  +{finishedSummary.totalScore}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--md-on-surface-muted)]">Precisión</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[var(--md-on-surface)] tabular-nums">
                  {finishedSummary.accuracy}%
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--md-on-surface-muted)]">Rango actual</div>
                <div className="mt-1 font-display text-xl font-semibold text-[var(--md-cobalt)]">
                  {rank.label}
                </div>
              </div>
            </div>

            <div className="mt-6 text-left">
              <div className="flex items-center justify-between text-xs text-[var(--md-on-surface-muted)] mb-2">
                <span>Progreso acumulado: {finishedSummary.playerTotalPoints} puntos</span>
                {rank.nextThreshold ? (
                  <span className="font-mono tabular-nums">Objetivo: {rank.nextThreshold}</span>
                ) : (
                  <span className="text-[var(--md-emerald)] font-semibold">Nivel máximo alcanzado</span>
                )}
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-high)]">
                <div
                  className="h-full bg-gradient-to-r from-[var(--md-primary)] to-[var(--md-gold-fill)] transition-all duration-300"
                  style={{ width: `${rank.progressPct}%` }}
                />
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={finishedSummary.onPlayAgain}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--md-on-primary)] transition-colors hover:bg-[var(--md-primary-hover)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Volver a jugar</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-5 py-2.5 text-sm font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
              >
                Explorar otros juegos
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.div>
      )}
    </section>
  );
}
