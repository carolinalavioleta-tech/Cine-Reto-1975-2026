// Normalización tolerante para respuestas escritas (ignora tildes, signos y artículos opcionales)
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¡!¿?.,:;'"()-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesMovieTitle(guess: string, targetTitle: string, alternatives?: string[]): boolean {
  const cleanGuess = normalizeText(guess);
  if (!cleanGuess || cleanGuess.length < 2) return false;

  const candidates = [targetTitle, ...(alternatives ?? [])].map(normalizeText);
  for (const candidate of candidates) {
    if (cleanGuess === candidate) return true;
    const strippedCandidate = candidate.replace(/^(el|la|los|las|un|una)\s+/, '');
    const strippedGuess = cleanGuess.replace(/^(el|la|los|las|un|una)\s+/, '');
    if (strippedGuess === strippedCandidate && strippedCandidate.length >= 3) return true;
  }
  return false;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
