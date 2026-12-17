import { Clapperboard, Shuffle } from 'lucide-react';
import { AppView } from '../types';
import { ChatbotAvatar } from './ChatbotAvatar';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onQuickChallenge: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'catalogo', label: 'Juegos' },
  { id: 'biblioteca', label: 'Biblioteca' },
  { id: 'chat-pdf', label: 'Chatbot' },
  { id: 'clasificacion', label: 'Clasificación' },
  { id: 'perfil', label: 'Perfil' },
];

export function TopBar({ activeView, onNavigate, onQuickChallenge }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--md-outline)] bg-[var(--md-bg)]/95 backdrop-blur-md">
      <div className="h-1 w-full bg-gradient-to-r from-[var(--md-primary)] via-[var(--md-gold-fill)] to-[var(--md-cobalt)]" />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('catalogo')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)] rounded-md"
        >
          <Clapperboard className="h-5 w-5 text-[var(--md-primary)]" aria-hidden="true" />
          <span className="font-display text-xl font-extrabold tracking-tight text-[var(--md-on-surface)]">
            CINE RETO
          </span>
        </button>

        {/* Zone 2: 4 single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'jugar' && item.id === 'catalogo');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)] rounded-sm ${
                  isActive
                    ? 'text-[var(--md-on-surface)] font-semibold'
                    : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {item.id === 'chat-pdf' && <ChatbotAvatar size="xs" />}
                <span>{item.label}</span>
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-1 h-0.5 bg-[var(--md-primary)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickChallenge}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-4 py-2 text-sm font-semibold text-[var(--md-on-primary)] shadow-sm transition-colors duration-150 hover:bg-[var(--md-primary-hover)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-gold-fill)]"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reto sorpresa</span>
          </button>
        </div>
      </div>

      {/* Mobile secondary nav bar (kept compact within 15% mobile height budget) */}
      <nav
        className="flex md:hidden items-center justify-around border-t border-[var(--md-outline)] px-4 py-2 text-xs font-medium"
        aria-label="Navegación móvil"
      >
        {NAV_ITEMS.map((item) => {
          const isActive =
            activeView === item.id || (activeView === 'jugar' && item.id === 'catalogo');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`inline-flex items-center gap-1 px-2 py-1 whitespace-nowrap shrink-0 ${
                isActive ? 'text-[var(--md-primary)] font-semibold' : 'text-[var(--md-on-surface-muted)]'
              }`}
            >
              {item.id === 'chat-pdf' && <ChatbotAvatar size="xs" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
