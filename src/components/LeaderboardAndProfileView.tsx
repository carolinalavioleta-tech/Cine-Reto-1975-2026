import { Award, CheckCircle2, Info, Moon, Plus, RotateCcw, Sun, Trophy } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ACHIEVEMENTS, GAME_CATALOG } from '../data/gameContent';
import { LeaderboardEntry, PlayerProfile, ThemeMode } from '../types';
import { addClassmateEntry, getPlayerRank } from '../utils/storage';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  leaderboard: LeaderboardEntry[];
  onRefreshLeaderboard: () => void;
}

export function LeaderboardView({
  profile,
  leaderboard,
  onRefreshLeaderboard,
}: LeaderboardViewProps) {
  const [mateName, setMateName] = useState('');
  const [matePoints, setMatePoints] = useState('');

  const handleAddClassmate = (e: FormEvent) => {
    e.preventDefault();
    if (!mateName.trim()) return;
    addClassmateEntry(mateName, profile.cohort, Number(matePoints) || 0);
    setMateName('');
    setMatePoints('');
    onRefreshLeaderboard();
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-10">
      <div className="border-b border-[var(--md-outline)] pb-5">
        <h1 className="font-display text-3xl font-bold text-[var(--md-on-surface)]">
          Clasificación y récords
        </h1>
        <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
          Comparativa de puntuaciones del grupo CIFO La Violeta y tus marcas personales por modalidad.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_0.9fr] items-start">
        <section className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
              Tabla de posiciones
            </h2>
            <span className="text-xs text-[var(--md-on-surface-muted)]">
              Principiante · Cinéfilo · Experto
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--md-outline)] text-xs text-[var(--md-on-surface-muted)]">
                  <th className="py-2.5 pr-4">Posición</th>
                  <th className="py-2.5 pr-4">Participante</th>
                  <th className="py-2.5 pr-4">Nivel</th>
                  <th className="py-2.5 text-right">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline)]">
                {leaderboard.map((entry, idx) => {
                  const rank = getPlayerRank(entry.points);
                  return (
                    <tr
                      key={entry.id}
                      className={
                        entry.isCurrentUser
                          ? 'bg-[var(--md-gold-container)] font-semibold'
                          : ''
                      }
                    >
                      <td className="py-3 pr-4 font-mono tabular-nums text-[var(--md-gold-text)] font-bold">
                        #{idx + 1}
                      </td>
                      <td className="py-3 pr-4 text-[var(--md-on-surface)]">
                        {entry.name}
                        {entry.isCurrentUser && (
                          <span className="ml-2 text-xs text-[var(--md-primary)]">(Tú)</span>
                        )}
                        <div className="text-[11px] font-normal text-[var(--md-on-surface-muted)]">
                          {entry.cohort}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--md-cobalt)] font-medium">
                        {rank.label}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-[var(--md-on-surface)]">
                        {entry.points.toLocaleString('es-ES')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddClassmate}
            className="mt-6 border-t border-[var(--md-outline)] pt-5"
          >
            <p className="text-xs text-[var(--md-on-surface-muted)] mb-3">
              Registrar puntuación local de un compañero en esta sesión de clase:
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={mateName}
                onChange={(e) => setMateName(e.target.value)}
                placeholder="Nombre del compañero"
                aria-label="Nombre del compañero"
                className="flex-1 min-w-[160px] rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-cobalt)] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={matePoints}
                onChange={(e) => setMatePoints(e.target.value)}
                placeholder="Puntos"
                aria-label="Puntos del compañero"
                className="w-28 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3 py-2 text-xs font-mono text-[var(--md-on-surface)] focus:border-[var(--md-cobalt)] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--md-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Añadir</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="h-5 w-5 text-[var(--md-gold-text)]" />
            <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)]">
              Tus récords por juego
            </h2>
          </div>

          <ul className="divide-y divide-[var(--md-outline)] text-sm">
            {GAME_CATALOG.map((g) => {
              const best = profile.bestByGame[g.id] ?? 0;
              return (
                <li key={g.id} className="flex items-center justify-between py-2.5 gap-3">
                  <span className="text-[var(--md-on-surface)] truncate">{g.title}</span>
                  <span className="font-mono text-xs text-[var(--md-gold-text)] font-semibold tabular-nums shrink-0">
                    {best > 0 ? `${best} pts` : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

interface ProfileViewProps {
  profile: PlayerProfile;
  theme: ThemeMode;
  onChangeTheme: (t: ThemeMode) => void;
  onUpdateIdentity: (name: string, cohort: string) => void;
  onResetProfile: () => void;
}

export function ProfileView({
  profile,
  theme,
  onChangeTheme,
  onUpdateIdentity,
  onResetProfile,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [cohort, setCohort] = useState(profile.cohort);
  const [savedNotice, setSavedNotice] = useState(false);

  const rank = getPlayerRank(profile.totalPoints);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateIdentity(name.trim() || 'Jugador CIFO', cohort.trim() || 'CIFO La Violeta');
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 space-y-10">
      <div className="border-b border-[var(--md-outline)] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[var(--md-on-surface)]">
            Perfil del jugador
          </h1>
          <p className="mt-1 text-sm text-[var(--md-on-surface-muted)]">
            Progreso individual, logros desbloqueados, historial de partidas y atmósfera visual.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-1"
          role="group"
          aria-label="Cambiar atmósfera"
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

      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] items-start">
        {/* Identity & Rank */}
        <section className="space-y-6 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-6">
          <div>
            <div className="text-xs font-semibold text-[var(--md-gold-text)]">Nivel actual</div>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--md-on-surface)]">
              {rank.label}
            </h2>
            <p className="mt-1 font-mono text-sm text-[var(--md-on-surface-muted)] tabular-nums">
              {profile.totalPoints} puntos · Racha máxima: {profile.bestStreak}
            </p>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-high)]">
              <div
                className="h-full bg-gradient-to-r from-[var(--md-primary)] to-[var(--md-gold-fill)]"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--md-on-surface-muted)]">
              Niveles: Principiante (0–999) · Cinéfilo (1.000–2.499) · Experto (2.500+)
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-4 border-t border-[var(--md-outline)] pt-5">
            <div>
              <label
                htmlFor="player-name"
                className="block text-xs text-[var(--md-on-surface-muted)] mb-1.5"
              >
                Nombre del jugador
              </label>
              <input
                id="player-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-cobalt)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="player-cohort"
                className="block text-xs text-[var(--md-on-surface-muted)] mb-1.5"
              >
                Centro o grupo
              </label>
              <input
                id="player-cohort"
                type="text"
                value={cohort}
                onChange={(e) => setCohort(e.target.value)}
                className="w-full rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-cobalt)] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="rounded-xl bg-[var(--md-primary)] px-4 py-2 text-xs font-semibold text-[var(--md-on-primary)] hover:bg-[var(--md-primary-hover)]"
              >
                Guardar perfil
              </button>
              <button
                type="button"
                onClick={onResetProfile}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reiniciar progreso local</span>
              </button>
            </div>
            {savedNotice && (
              <p className="text-xs text-[var(--md-emerald)] font-medium">Perfil actualizado.</p>
            )}
          </form>
        </section>

        {/* Achievements */}
        <section className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Award className="h-5 w-5 text-[var(--md-gold-text)]" />
            <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)]">Logros</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = profile.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-3.5 ${
                    unlocked
                      ? 'border-[var(--md-gold-fill)] bg-[var(--md-gold-container)]'
                      : 'border-[var(--md-outline)] bg-[var(--md-surface-container)] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--md-on-surface)]">
                      {ach.title}
                    </span>
                    {unlocked && (
                      <CheckCircle2 className="h-4 w-4 text-[var(--md-emerald)] shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--md-on-surface-muted)]">{ach.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Match History */}
      <section className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-6">
        <h2 className="font-display text-xl font-bold text-[var(--md-on-surface)] mb-4">
          Historial de partidas
        </h2>
        {profile.history.length === 0 ? (
          <p className="text-sm text-[var(--md-on-surface-muted)]">
            Todavía no has completado ninguna partida. Elige cualquier modalidad en la pantalla de Juegos.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--md-outline)] text-xs text-[var(--md-on-surface-muted)]">
                  <th className="py-2 pr-4">Juego</th>
                  <th className="py-2 pr-4">Dificultad</th>
                  <th className="py-2 pr-4">Precisión</th>
                  <th className="py-2 pr-4">Modo</th>
                  <th className="py-2 text-right">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline)]">
                {profile.history.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-4 text-[var(--md-on-surface)] font-medium">
                      {rec.gameTitle}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[var(--md-on-surface-muted)] capitalize">
                      {rec.difficulty}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[var(--md-on-surface-muted)] tabular-nums">
                      {rec.accuracy}%
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[var(--md-on-surface-muted)]">
                      {rec.usedAi ? 'Con Gemini IA' : 'Base local'}
                    </td>
                    <td className="py-2.5 text-right font-mono text-[var(--md-gold-text)] font-semibold tabular-nums">
                      +{rec.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Info & Architecture transparency */}
      <section className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-6 space-y-3 text-sm text-[var(--md-on-surface-muted)]">
        <div className="flex items-center gap-2 font-display text-lg font-bold text-[var(--md-on-surface)]">
          <Info className="h-5 w-5 text-[var(--md-cobalt)]" />
          <span>Información, rigor documental y uso de Inteligencia Artificial</span>
        </div>
        <p className="leading-relaxed">
          <strong className="text-[var(--md-on-surface)]">Autoría:</strong> Aplicación ideada y desarrollada conjuntamente por{' '}
          <strong className="text-[var(--md-on-surface)]">Carlos y Carolina</strong> dentro del proyecto formativo CIFO La Violeta (Barcelona).
        </p>
        <p className="leading-relaxed">
          <strong className="text-[var(--md-on-surface)]">Base de datos local vs. Gemini IA:</strong> Los juegos de
          trivial, carteles, emojis, cronología, memory, crucigrama, citas míticas, Goya y bandas sonoras
          funcionan mediante lógica determinista y fichas verificadas localmente. El contexto histórico ampliado,
          las pistas personalizadas, los enigmas dinámicos del escape room y el asistente de la biblioteca se conectan
          con Gemini IA en el servidor y cuentan con respaldo documental local si la clave de IA no está configurada.
        </p>
        <p className="leading-relaxed">
          <strong className="text-[var(--md-on-surface)]">Propiedad intelectual:</strong> Todos los carteles ilustrados y
          motivos sonoros incluidos en esta aplicación son creaciones originales y síntesis Web Audio
          libres de derechos, complementadas con archivos verificados de Wikimedia Commons.
        </p>
      </section>
    </div>
  );
}
