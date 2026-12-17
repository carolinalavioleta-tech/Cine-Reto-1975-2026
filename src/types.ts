export type EraId =
  | '1975-1979'
  | '1980-1989'
  | '1990-1999'
  | '2000-2009'
  | '2010-2019'
  | '2020-2026';

export type DifficultyLevel = 'principiante' | 'cinefilo' | 'experto';

export type GameId =
  | 'trivial'
  | 'cartel'
  | 'emojis'
  | 'maquina-tiempo'
  | 'memory'
  | 'detective'
  | 'actor'
  | 'puzle'
  | 'banda-sonora'
  | 'crucigrama'
  | 'gala-goya'
  | 'citas-miticas'
  | 'escape-room';

export type AppView = 'catalogo' | 'jugar' | 'biblioteca' | 'chat-pdf' | 'clasificacion' | 'perfil';

export type ThemeMode = 'nocturna' | 'pop-madrid';

export interface Movie {
  id: string;
  title: string;
  alternativeTitles?: string[];
  year: number;
  productionYear?: number;
  era: EraId;
  director: string;
  cast: string[];
  characters: { actor: string; character: string }[];
  genres: string[];
  synopsis: string;
  socialThemes: string[];
  historicalContext: string;
  awards: string[];
  goyaWins: number;
  emojis: string;
  emojiDescription: string;
  detectiveClues: [string, string, string, string, string];
  soundtrackMood: {
    composer: string;
    style: 'suspense' | 'mediterraneo' | 'drama' | 'comedia' | 'epica';
    description: string;
  };
  posterImage?: string;
  posterDescription?: string;
  posterPalette: {
    bg: string;
    accent: string;
    text: string;
    motif: 'waves' | 'mountain' | 'marsh' | 'spotlight' | 'filmstrip' | 'arch' | 'horizon';
  };
  wikimediaCommons?: {
    imageUrl: string;
    fileTitle: string;
    commonsUrl: string;
    caption: string;
    license: string;
    isLogo?: boolean;
  };
  sources: string[];
  verified: boolean;
}

export interface TriviaQuestion {
  id: string;
  movieId: string;
  era: EraId;
  difficulty: DifficultyLevel;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface ActorChallenge {
  id: string;
  name: string;
  eraFocus: string;
  eras: EraId[];
  notableFilms: string[];
  goyaCount: number;
  clue1: string;
  clue2: string;
  clue3: string;
  palette: [string, string];
  initials: string;
  silhouetteType: 'classic' | 'modern' | 'noir' | 'comedic';
  photoUrl: string;
  photoAttribution: string;
}

export interface GoyaChallenge {
  id: string;
  era: EraId;
  movieId?: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  fact: string;
}

export interface EscapeStage {
  id: string;
  era: EraId;
  roomName: string;
  narrative: string;
  riddle: string;
  acceptedAnswers: string[];
  hint: string;
  rewardNote: string;
}

export interface QuoteChallenge {
  id: string;
  movieId: string;
  era: EraId;
  quote: string;
  speaker: string;
  contextHint: string;
  sceneNote: string;
}

export interface GameRecord {
  id: string;
  gameId: GameId;
  gameTitle: string;
  score: number;
  accuracy: number;
  difficulty: DifficultyLevel;
  usedAi: boolean;
  dateIso: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  minPoints?: number;
  unlockedAt?: string;
}

export interface PlayerProfile {
  name: string;
  cohort: string;
  totalPoints: number;
  bestStreak: number;
  gamesPlayed: number;
  soundEnabled: boolean;
  unlockedAchievements: string[];
  history: GameRecord[];
  bestByGame: Partial<Record<GameId, number>>;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  cohort: string;
  points: number;
  isCurrentUser?: boolean;
}

export interface GameMetadata {
  id: GameId;
  title: string;
  shortDescription: string;
  difficultyLabel: string;
  category: 'mvp' | 'ampliacion' | 'ia';
  usesAi: boolean;
  estimatedMinutes: string;
}
