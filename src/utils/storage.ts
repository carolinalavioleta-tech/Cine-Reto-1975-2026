import { ACHIEVEMENTS, INITIAL_LEADERBOARD } from '../data/gameContent';
import { GameId, GameRecord, LeaderboardEntry, PlayerProfile, ThemeMode } from '../types';

const PROFILE_KEY = 'cine_reto_profile_v1';
const CLASSMATES_KEY = 'cine_reto_classmates_v1';
const THEME_KEY = 'cine_reto_theme_v1';

export function loadTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === 'pop-madrid' ? 'pop-madrid' : 'nocturna';
  } catch {
    return 'nocturna';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'Jugador CIFO',
  cohort: 'CIFO La Violeta · Barcelona',
  totalPoints: 0,
  bestStreak: 0,
  gamesPlayed: 0,
  soundEnabled: true,
  unlockedAchievements: [],
  history: [],
  bestByGame: {},
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLeaderboard(currentUser: PlayerProfile): LeaderboardEntry[] {
  let classmates = INITIAL_LEADERBOARD;
  try {
    const raw = localStorage.getItem(CLASSMATES_KEY);
    if (raw) {
      classmates = JSON.parse(raw);
    }
  } catch {
    // keep default
  }

  const combined: LeaderboardEntry[] = [
    ...classmates.filter((c) => c.id !== 'current-user'),
    {
      id: 'current-user',
      name: currentUser.name.trim() || 'Jugador CIFO',
      cohort: currentUser.cohort.trim() || 'CIFO La Violeta',
      points: currentUser.totalPoints,
      isCurrentUser: true,
    },
  ];

  return combined.sort((a, b) => b.points - a.points);
}

export function addClassmateEntry(name: string, cohort: string, points: number): LeaderboardEntry[] {
  let existing = INITIAL_LEADERBOARD;
  try {
    const raw = localStorage.getItem(CLASSMATES_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch {
    existing = INITIAL_LEADERBOARD;
  }
  const updated = [
    ...existing,
    {
      id: `mate-${Date.now()}`,
      name: name.trim(),
      cohort: cohort.trim() || 'CIFO La Violeta',
      points: Math.max(0, points),
    },
  ];
  try {
    localStorage.setItem(CLASSMATES_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function getPlayerRank(points: number): { label: string; nextThreshold: number | null; progressPct: number } {
  if (points >= 2500) {
    return { label: 'Experto', nextThreshold: null, progressPct: 100 };
  }
  if (points >= 1000) {
    return {
      label: 'Cinéfilo',
      nextThreshold: 2500,
      progressPct: Math.min(100, Math.round(((points - 1000) / 1500) * 100)),
    };
  }
  return {
    label: 'Principiante',
    nextThreshold: 1000,
    progressPct: Math.min(100, Math.round((points / 1000) * 100)),
  };
}

export function recordGameOutcome(
  profile: PlayerProfile,
  params: {
    gameId: GameId;
    gameTitle: string;
    score: number;
    accuracy: number;
    difficulty: PlayerProfile['history'][number]['difficulty'];
    usedAi: boolean;
    maxStreak?: number;
    specialAchievements?: string[];
  }
): PlayerProfile {
  const newTotalPoints = profile.totalPoints + Math.max(0, params.score);
  const newBestStreak = Math.max(profile.bestStreak, params.maxStreak ?? 0);
  const prevBest = profile.bestByGame[params.gameId] ?? 0;

  const entry: GameRecord = {
    id: `rec-${Date.now()}`,
    gameId: params.gameId,
    gameTitle: params.gameTitle,
    score: params.score,
    accuracy: params.accuracy,
    difficulty: params.difficulty,
    usedAi: params.usedAi,
    dateIso: new Date().toISOString(),
  };

  const unlocked = new Set(profile.unlockedAchievements);
  if (newTotalPoints >= 1) unlocked.add('primer-estreno');
  if (newTotalPoints >= 1000) unlocked.add('nivel-cinefilo');
  if (newTotalPoints >= 2500) unlocked.add('nivel-experto');
  if (newBestStreak >= 4) unlocked.add('racha-imparable');
  if (params.usedAi) unlocked.add('explorador-ia');
  for (const badge of params.specialAchievements ?? []) {
    if (ACHIEVEMENTS.some((a) => a.id === badge)) {
      unlocked.add(badge);
    }
  }

  const next: PlayerProfile = {
    ...profile,
    totalPoints: newTotalPoints,
    bestStreak: newBestStreak,
    gamesPlayed: profile.gamesPlayed + 1,
    unlockedAchievements: Array.from(unlocked),
    history: [entry, ...profile.history].slice(0, 30),
    bestByGame: {
      ...profile.bestByGame,
      [params.gameId]: Math.max(prevBest, params.score),
    },
  };

  saveProfile(next);
  return next;
}
