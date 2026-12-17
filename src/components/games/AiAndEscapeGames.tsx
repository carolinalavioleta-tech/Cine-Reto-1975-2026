import { HelpCircle, KeyRound, Sparkles } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { ESCAPE_STAGES, ESCAPE_STAGES_BY_ERA } from '../../data/gameContent';
import { MOVIES } from '../../data/movies';
import { DifficultyLevel, EraId, GameId, Movie, ThemeMode } from '../../types';
import { fetchEscapeRiddle } from '../../utils/aiClient';
import { playFeedbackTone } from '../../utils/audio';
import { matchesMovieTitle, normalizeText, shuffleArray } from '../../utils/text';
import { GameShell } from '../GameShell';

interface AiAndEscapeProps {
  mode: 'escape-room';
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

export function AiAndEscapeGames(props: AiAndEscapeProps) {
  return <EscapeRoomGame {...props} />;
}

function EscapeRoomGame({
  difficulty,
  eraFilter,
  soundEnabled,
  theme,
  playerTotalPoints,
  onToggleTheme,
  onToggleSound,
  onExit,
  onComplete,
}: AiAndEscapeProps) {
  const stages = useMemo(
    () => (eraFilter === 'todas' ? ESCAPE_STAGES : ESCAPE_STAGES_BY_ERA[eraFilter]),
    [eraFilter]
  );
  const [stageIdx, setStageIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [usedAi, setUsedAi] = useState(false);
  const [aiBonusStage, setAiBonusStage] = useState<{
    movie: Movie;
    narrative: string;
    riddle: string;
    hint: string;
    source: 'gemini' | 'local';
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [finished, setFinished] = useState(false);
  const [completionInfo, setCompletionInfo] = useState<{
    totalPoints: number;
    levelUpFrom: string | null;
  } | null>(null);

  const inBonus = stageIdx >= stages.length && aiBonusStage !== null;
  const currentStage = !inBonus ? stages[stageIdx] : null;

  const handleSolve = (e: FormEvent) => {
    e.preventDefault();
    if (!answer.trim()) return;

    if (inBonus && aiBonusStage) {
      if (matchesMovieTitle(answer, aiBonusStage.movie.title, aiBonusStage.movie.alternativeTitles)) {
        const earned = showHint ? 160 : 240;
        const totalScore = score + earned;
        setScore(totalScore);
        const outcome = onComplete({
          gameId: 'escape-room',
          gameTitle: 'Escape room cinematográfico',
          score: totalScore,
          accuracy: 100,
          usedAi: aiBonusStage.source === 'gemini',
          maxStreak: 4,
        });
        playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
        setCompletionInfo(outcome);
        setFinished(true);
      } else {
        playFeedbackTone('wrong', soundEnabled);
        setFeedback('La cerradura sigue bloqueada. Revisa el enigma o pide una pista.');
      }
      return;
    }

    if (!currentStage) return;
    const clean = normalizeText(answer);
    const isRight = currentStage.acceptedAnswers.some((acc) => normalizeText(acc) === clean);

    if (isRight) {
      playFeedbackTone('correct', soundEnabled);
      const earned = showHint ? 110 : 160;
      const nextScore = score + earned;
      setScore(nextScore);
      setAnswer('');
      setShowHint(false);
      setFeedback(currentStage.rewardNote);

      if (stageIdx + 1 >= stages.length) {
        const outcome = onComplete({
          gameId: 'escape-room',
          gameTitle: 'Escape room cinematográfico',
          score: nextScore,
          accuracy: 100,
          usedAi,
          maxStreak: stages.length,
        });
        playFeedbackTone(outcome.levelUpFrom ? 'levelup' : 'win', soundEnabled);
        setCompletionInfo(outcome);
        setFinished(true);
      } else {
        setStageIdx((s) => s + 1);
      }
    } else {
      playFeedbackTone('wrong', soundEnabled);
      setFeedback('Código incorrecto. Vuelve a examinar las pistas de la sala.');
    }
  };

  const handleGenerateAiStage = async () => {
    setLoadingAi(true);
    setFeedback(null);
    const eraPool = eraFilter === 'todas' ? MOVIES : MOVIES.filter((m) => m.era === eraFilter);
    const pick = shuffleArray(eraPool.length > 0 ? eraPool : MOVIES)[0];
    try {
      const generated = await fetchEscapeRiddle({
        movieId: pick.id,
        movieTitle: pick.title,
        year: pick.year,
        director: pick.director,
        synopsis: pick.synopsis,
      });
      if (generated.source === 'gemini') setUsedAi(true);
      setAiBonusStage({
        movie: pick,
        narrative: generated.narrative,
        riddle: generated.riddle,
        hint: generated.hint,
        source: generated.source,
      });
      setStageIdx(stages.length);
      setFinished(false);
      setAnswer('');
      setShowHint(false);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo generar la sala extra.');
    } finally {
      setLoadingAi(false);
    }
  };

  const reset = () => {
    setStageIdx(0);
    setAnswer('');
    setShowHint(false);
    setFeedback(null);
    setScore(0);
    setUsedAi(false);
    setAiBonusStage(null);
    setFinished(false);
    setCompletionInfo(null);
  };

  return (
    <GameShell
      title="Escape room cinematográfico"
      subtitle="Escapa del antiguo cine descifrando enigmas de sala en sala"
      score={score}
      roundLabel={inBonus ? 'Sala extra' : `Sala ${Math.min(stageIdx + 1, stages.length)}/${stages.length}`}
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
              message: 'Has desbloqueado la cabina del proyeccionista y salido al bulevar.',
              playerTotalPoints: completionInfo?.totalPoints ?? playerTotalPoints,
              levelUpFrom: completionInfo?.levelUpFrom ?? null,
              onPlayAgain: reset,
            }
          : null
      }
    >
      <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-sm">
        <div className="relative h-52 w-full overflow-hidden">
          <img
            src="/src/assets/images/vintage_projection_booth_1796963209321.jpg"
            alt="Cabina antigua de proyección cinematográfica"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#F2B705]">
                {inBonus
                  ? aiBonusStage?.source === 'gemini'
                    ? 'Sala adicional generada por Gemini IA'
                    : 'Sala adicional del archivo documental (modo local)'
                  : `Sala ${stageIdx + 1} de ${stages.length}`}
              </p>
              <h2 className="font-display text-2xl font-bold text-white">
                {inBonus ? 'Cabina Secreta de los Archivos' : currentStage?.roomName}
              </h2>
            </div>
            <button
              type="button"
              disabled={loadingAi}
              onClick={handleGenerateAiStage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/75 px-3.5 py-2 text-xs font-semibold text-[#F6C945] hover:bg-black/90 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{loadingAi ? 'Creando enigma...' : 'Enigma nuevo con IA'}</span>
            </button>
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-5">
          <p className="text-sm leading-relaxed text-[var(--md-on-surface-muted)]">
            {inBonus ? aiBonusStage?.narrative : currentStage?.narrative}
          </p>

          <div className="rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-gold-text)] mb-2">
              <KeyRound className="h-4 w-4" />
              <span>Enigma de la cerradura</span>
            </div>
            <p className="text-base font-medium text-[var(--md-on-surface)] leading-relaxed">
              {inBonus ? aiBonusStage?.riddle : currentStage?.riddle}
            </p>
          </div>

          {showHint && (
            <div className="rounded-xl border border-[var(--md-gold-fill)]/50 bg-[var(--md-gold-container)] px-4 py-3 text-sm text-[var(--md-on-surface)]">
              Pista: {inBonus ? aiBonusStage?.hint : currentStage?.hint}
            </div>
          )}

          {feedback && (
            <p className="text-sm font-medium text-[var(--md-gold-text)]">{feedback}</p>
          )}

          <form onSubmit={handleSolve} className="flex flex-wrap gap-3">
            <input
              type="text"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Introduce la clave o título..."
              aria-label="Respuesta del enigma"
              className="flex-1 min-w-[220px] rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-3 text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--md-primary)] px-5 py-3 text-sm font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
            >
              Abrir cerradura
            </button>
            {!showHint && (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-4 py-3 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
              >
                <HelpCircle className="h-4 w-4 text-[var(--md-gold-text)]" />
                <span>Pista</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </GameShell>
  );
}
