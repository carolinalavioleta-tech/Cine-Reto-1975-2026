/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Award, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CatalogView } from './components/CatalogView';
import { GuideHelpDrawer } from './components/GuideHelpDrawer';
import { IntroPresentation } from './components/IntroPresentation';
import { LeaderboardView, ProfileView } from './components/LeaderboardAndProfileView';
import { LibraryView } from './components/LibraryView';
import { PdfChatView } from './components/PdfChatView';
import { TopBar } from './components/TopBar';
import { GuideHelpContext } from './contexts/GuideHelpContext';
import { AiAndEscapeGames } from './components/games/AiAndEscapeGames';
import { DeductionAndOrderGames } from './components/games/DeductionAndOrderGames';
import { MemoryAndWordGames } from './components/games/MemoryAndWordGames';
import { QuotesGame } from './components/games/QuotesGame';
import { TrivialAndGoyaGame } from './components/games/TrivialAndGoyaGame';
import { VisualGames } from './components/games/VisualGames';
import {
  AppView,
  DifficultyLevel,
  EraId,
  GameId,
  LeaderboardEntry,
  PlayerProfile,
  ThemeMode,
} from './types';
import { playFeedbackTone } from './utils/audio';
import {
  DEFAULT_PROFILE,
  getPlayerRank,
  loadLeaderboard,
  loadProfile,
  loadTheme,
  recordGameOutcome,
  saveProfile,
  saveTheme,
} from './utils/storage';

const SURPRISE_GAMES: GameId[] = ['trivial', 'emojis', 'cartel', 'detective', 'citas-miticas'];

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard(loadProfile())
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [showIntro, setShowIntro] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('catalogo');
  const [activeGame, setActiveGame] = useState<GameId>('trivial');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('cinefilo');
  const [eraFilter, setEraFilter] = useState<EraId | 'todas'>('todas');
  const [rankUpToast, setRankUpToast] = useState<{ from: string; to: string } | null>(null);
  const [guideDrawerOpen, setGuideDrawerOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'nocturna');
    saveTheme(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'nocturna' ? 'pop-madrid' : 'nocturna'));
  };

  const handleToggleSound = () => {
    setProfile((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveProfile(next);
      return next;
    });
  };

  const handleSelectGame = (gameId: GameId) => {
    playFeedbackTone('clapper', profile.soundEnabled);
    setActiveGame(gameId);
    setActiveView('jugar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pendingSurpriseGames = SURPRISE_GAMES.filter((id) => !profile.bestByGame[id]);

  const handleSurpriseChallenge = () => {
    const pool =
      pendingSurpriseGames.length > 0
        ? pendingSurpriseGames
        : SURPRISE_GAMES.filter((id) => id !== activeGame);
    const candidates = pool.length > 0 ? pool : SURPRISE_GAMES;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    handleSelectGame(pick);
  };

  const handleGameComplete = (result: {
    gameId: GameId;
    gameTitle: string;
    score: number;
    accuracy: number;
    usedAi: boolean;
    maxStreak: number;
    specialAchievements?: string[];
  }): { totalPoints: number; levelUpFrom: string | null } => {
    const prevRank = getPlayerRank(profile.totalPoints);
    const updated = recordGameOutcome(profile, {
      ...result,
      difficulty,
    });
    const nextRank = getPlayerRank(updated.totalPoints);
    const levelUpFrom = prevRank.label !== nextRank.label ? prevRank.label : null;

    if (levelUpFrom) {
      setRankUpToast({ from: levelUpFrom, to: nextRank.label });
    }

    setProfile(updated);
    setLeaderboard(loadLeaderboard(updated));
    return { totalPoints: updated.totalPoints, levelUpFrom };
  };

  const handleUpdateIdentity = (name: string, cohort: string) => {
    const updated = { ...profile, name, cohort };
    saveProfile(updated);
    setProfile(updated);
    setLeaderboard(loadLeaderboard(updated));
  };

  const handleResetProfile = () => {
    saveProfile(DEFAULT_PROFILE);
    setProfile(DEFAULT_PROFILE);
    setLeaderboard(loadLeaderboard(DEFAULT_PROFILE));
    setRankUpToast(null);
  };

  const renderActiveGame = () => {
    switch (activeGame) {
      case 'trivial':
      case 'gala-goya':
        return (
          <TrivialAndGoyaGame
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            mode={activeGame}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
      case 'cartel':
      case 'actor':
      case 'puzle':
        return (
          <VisualGames
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            mode={activeGame}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
      case 'emojis':
      case 'detective':
      case 'maquina-tiempo':
        return (
          <DeductionAndOrderGames
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            mode={activeGame}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
      case 'memory':
      case 'crucigrama':
      case 'banda-sonora':
        return (
          <MemoryAndWordGames
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            mode={activeGame}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
      case 'citas-miticas':
        return (
          <QuotesGame
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
      case 'escape-room':
        return (
          <AiAndEscapeGames
            key={`${activeGame}-${difficulty}-${eraFilter}`}
            mode={activeGame}
            difficulty={difficulty}
            eraFilter={eraFilter}
            soundEnabled={profile.soundEnabled}
            theme={theme}
            playerTotalPoints={profile.totalPoints}
            onToggleTheme={handleToggleTheme}
            onToggleSound={handleToggleSound}
            onExit={() => setActiveView('catalogo')}
            onComplete={handleGameComplete}
          />
        );
    }
  };

  if (showIntro) {
    return (
      <IntroPresentation
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onEnterApp={() => {
          playFeedbackTone('clapper', profile.soundEnabled);
          setShowIntro(false);
          setActiveView('catalogo');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onEnterSurprise={() => {
          setShowIntro(false);
          handleSurpriseChallenge();
        }}
      />
    );
  }

  return (
    <GuideHelpContext.Provider value={{ openGuideHelp: () => setGuideDrawerOpen(true) }}>
      <div className="min-h-screen flex flex-col bg-[var(--md-bg)] text-[var(--md-on-surface)]">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onQuickChallenge={handleSurpriseChallenge}
      />

      {rankUpToast && (
        <div
          role="status"
          className="border-b border-[var(--md-gold-fill)] bg-[var(--md-gold-container)] px-6 py-3"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 text-[var(--md-gold-text)] shrink-0" />
              <p className="text-sm font-medium text-[var(--md-on-surface)]">
                <strong className="text-[var(--md-fuchsia)]">¡Enhorabuena!</strong> Has ascendido de nivel:{' '}
                <span className="font-display font-bold">
                  {rankUpToast.from} → {rankUpToast.to}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRankUpToast(null)}
              aria-label="Cerrar aviso de nivel"
              className="rounded-lg p-1 text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'catalogo' && (
          <CatalogView
            profile={profile}
            difficulty={difficulty}
            eraFilter={eraFilter}
            theme={theme}
            pendingSurpriseCount={pendingSurpriseGames.length}
            onChangeTheme={setTheme}
            onChangeDifficulty={setDifficulty}
            onChangeEraFilter={setEraFilter}
            onSelectGame={handleSelectGame}
            onSurpriseChallenge={handleSurpriseChallenge}
            onOpenLibrary={() => setActiveView('biblioteca')}
            onOpenPdfChat={() => setActiveView('chat-pdf')}
            onOpenIntro={() => {
              setShowIntro(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'jugar' && renderActiveGame()}

        {activeView === 'biblioteca' && (
          <LibraryView selectedEra={eraFilter} onChangeEra={setEraFilter} />
        )}

        {activeView === 'chat-pdf' && <PdfChatView />}

        {activeView === 'clasificacion' && (
          <LeaderboardView
            profile={profile}
            leaderboard={leaderboard}
            onRefreshLeaderboard={() => setLeaderboard(loadLeaderboard(profile))}
          />
        )}

        {activeView === 'perfil' && (
          <ProfileView
            profile={profile}
            theme={theme}
            onChangeTheme={setTheme}
            onUpdateIdentity={handleUpdateIdentity}
            onResetProfile={handleResetProfile}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[var(--md-outline)] bg-[var(--md-surface-container)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[var(--md-on-surface-muted)]">
          <span>
            CINE RETO — 1975–2026 · Proyecto formativo CIFO La Violeta (Barcelona) · Creado por Carlos y Carolina
          </span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setShowIntro(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[var(--md-on-surface)] transition-colors"
            >
              Ver presentación
            </button>
            <button
              type="button"
              onClick={() => setActiveView('biblioteca')}
              className="hover:text-[var(--md-on-surface)] transition-colors"
            >
              Fuentes y biblioteca
            </button>
            <button
              type="button"
              onClick={() => setActiveView('perfil')}
              className="hover:text-[var(--md-on-surface)] transition-colors"
            >
              Información e IA
            </button>
          </div>
        </div>
      </footer>

      <GuideHelpDrawer
        open={guideDrawerOpen}
        onClose={() => setGuideDrawerOpen(false)}
      />
    </div>
    </GuideHelpContext.Provider>
  );
}
