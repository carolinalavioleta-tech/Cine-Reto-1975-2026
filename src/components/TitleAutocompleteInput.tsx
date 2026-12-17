import { Search, ShieldOff, Sparkles } from 'lucide-react';
import { KeyboardEvent, useMemo, useState } from 'react';
import { MOVIES } from '../data/movies';
import { Movie } from '../types';
import { normalizeText } from '../utils/text';

interface TitleAutocompleteInputProps {
  value: string;
  onChange: (val: string) => void;
  onSelectMovie?: (movie: Movie) => void;
  expertNoHelp: boolean;
  onToggleExpertNoHelp: () => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function TitleAutocompleteInput({
  value,
  onChange,
  onSelectMovie,
  expertNoHelp,
  onToggleExpertNoHelp,
  placeholder = 'Escribe el título de la película...',
  ariaLabel = 'Título de la película',
  disabled = false,
}: TitleAutocompleteInputProps) {
  const [focused, setFocused] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);

  const suggestions = useMemo(() => {
    if (expertNoHelp) return [];
    const q = normalizeText(value);
    if (q.length < 1) return [];
    return MOVIES.filter((m) => {
      const hay = normalizeText(`${m.title} ${(m.alternativeTitles ?? []).join(' ')}`);
      return hay.includes(q);
    }).slice(0, 6);
  }, [value, expertNoHelp]);

  const showDropdown = focused && !disabled && !expertNoHelp && suggestions.length > 0;

  const chooseMovie = (movie: Movie) => {
    onChange(movie.title);
    onSelectMovie?.(movie);
    setFocused(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter' && suggestions[highlightIdx]) {
      // Allow Enter to complete & submit seamlessly if user navigated dropdown
      const picked = suggestions[highlightIdx];
      if (normalizeText(value) !== normalizeText(picked.title)) {
        e.preventDefault();
        chooseMovie(picked);
      }
    } else if (e.key === 'Escape') {
      setFocused(false);
    }
  };

  return (
    <div className="space-y-2 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--md-on-surface-muted)]">
          {expertNoHelp
            ? 'Modo experto activo: escribe sin sugerencias (+40 pts extra al acertar).'
            : 'Sugerencias del catálogo activas mientras escribes.'}
        </span>
        <button
          type="button"
          onClick={onToggleExpertNoHelp}
          aria-pressed={expertNoHelp}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
            expertNoHelp
              ? 'border-[var(--md-cobalt)] bg-[var(--md-cobalt-container)] text-[var(--md-on-cobalt-container)] font-semibold'
              : 'border-[var(--md-outline)] bg-[var(--md-surface-container)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
          }`}
        >
          {expertNoHelp ? (
            <ShieldOff className="h-3.5 w-3.5" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-[var(--md-gold-text)]" />
          )}
          <span>Experto sin ayudas</span>
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-muted)]" />
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            onChange(e.target.value);
            setHighlightIdx(0);
            setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            // Delay close so mouse/tap on suggestion fires first
            window.setTimeout(() => setFocused(false), 140);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          className="w-full rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] pl-10 pr-4 py-3 text-sm md:text-base text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-cobalt)] focus:outline-none focus:ring-2 focus:ring-[var(--md-cobalt)]/30"
        />

        {showDropdown && (
          <ul
            role="listbox"
            aria-label="Sugerencias de películas"
            className="absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-xl divide-y divide-[var(--md-outline)]"
          >
            {suggestions.map((m, idx) => (
              <li key={m.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseMovie(m);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors ${
                    idx === highlightIdx
                      ? 'bg-[var(--md-cobalt-container)] text-[var(--md-on-cobalt-container)] font-semibold'
                      : 'text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container)]'
                  }`}
                >
                  <span className="truncate">{m.title}</span>
                  <span className="font-mono text-xs opacity-75 shrink-0 tabular-nums">
                    {m.year} · {m.director}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
