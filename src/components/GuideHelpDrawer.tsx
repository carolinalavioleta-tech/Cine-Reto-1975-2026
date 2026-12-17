import { X } from 'lucide-react';
import { useEffect } from 'react';
import { ChatbotAvatar } from './ChatbotAvatar';
import { GuideChatBox } from './GuideChatBox';

interface GuideHelpDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GuideHelpDrawer({ open, onClose }: GuideHelpDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[var(--md-outline-strong)] bg-[var(--md-bg)] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--md-outline)] bg-[var(--md-surface)] px-5 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ChatbotAvatar size="md" />
            <div>
              <p className="text-xs font-medium text-[var(--md-gold-text)]">
                Ayuda durante la partida
              </p>
              <h2
                id="guide-drawer-title"
                className="font-display text-lg font-bold text-[var(--md-on-surface)]"
              >
                Chatbot
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de ayuda"
            className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] p-2 text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-cobalt)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-4">
          <GuideChatBox compact />
        </div>
      </div>
    </div>
  );
}
