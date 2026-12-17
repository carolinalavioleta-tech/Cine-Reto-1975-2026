import { Clapperboard, Moon, Play, RotateCcw, Shuffle, Sun, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import { ThemeMode } from '../types';

interface IntroPresentationProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onEnterApp: () => void;
  onEnterSurprise: () => void;
}

const INTRO_VIDEO_SRC =
  '/assets/aistudio/Pon_a_prueba_cu_nto_sabes_de_cine_espa_ol_720p_013d2674.mp4';

export function IntroPresentation({
  theme,
  onToggleTheme,
  onEnterApp,
  onEnterSurprise,
}: IntroPresentationProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [hasEnded, setHasEnded] = useState(false);

  const handleEnableSoundFromStart = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = false;
    vid.currentTime = 0;
    setIsMuted(false);
    setHasEnded(false);
    void vid.play();
  };

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && vid.paused) {
      void vid.play();
    }
  };

  const handleReplay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    setHasEnded(false);
    void vid.play();
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--md-bg)] text-[var(--md-on-surface)] pattern-lunares-subtle">
      {/* Top Premiere Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[var(--md-primary)] via-[var(--md-gold-fill)] to-[var(--md-cobalt)]" />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-8 md:py-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="overflow-hidden rounded-3xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] shadow-xl"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--md-outline)] bg-[var(--md-surface-container)] px-6 py-4 pattern-vichy-subtle">
            <div className="flex items-center gap-3">
              <Clapperboard className="h-6 w-6 text-[var(--md-primary)]" aria-hidden="true" />
              <div>
                <span className="font-display text-xl font-extrabold tracking-tight text-[var(--md-on-surface)]">
                  CINE RETO
                </span>
                <span className="ml-2.5 font-mono text-xs font-semibold text-[var(--md-gold-text)]">
                  1975–2026
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  theme === 'pop-madrid' ? 'Cambiar a Sala Nocturna' : 'Cambiar a Edición Pop Madrid'
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)]"
              >
                {theme === 'pop-madrid' ? (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[var(--md-cobalt)]" />
                    <span>Sala Nocturna</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[var(--md-gold-text)]" />
                    <span>Pop Madrid</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onEnterApp}
                className="rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:bg-[var(--md-surface-high)]"
              >
                Saltar presentación
              </button>
            </div>
          </div>

          {/* Presentation Stage */}
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[var(--md-fuchsia)] mb-1">
                  Presentación inaugural · Edición Almodovariana
                </p>
                <h1 className="font-display text-2xl md:text-4xl font-extrabold text-[var(--md-on-surface)] leading-tight">
                  El cine español se vive, se recuerda y{' '}
                  <span className="italic text-[var(--md-primary)]">se juega</span>.
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isMuted ? (
                  <button
                    type="button"
                    onClick={handleEnableSoundFromStart}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-gold-fill)] px-4 py-2 text-xs font-bold text-[var(--md-on-gold-fill)] shadow-sm transition-opacity hover:opacity-90"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Escuchar presentación con voz</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
                  >
                    <VolumeX className="h-4 w-4 text-[var(--md-on-surface-muted)]" />
                    <span>Silenciar vídeo</span>
                  </button>
                )}

                {hasEnded && (
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-strong)] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-high)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Volver a ver</span>
                  </button>
                )}
              </div>
            </div>

            {/* 16:9 Video Frame */}
            <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--md-outline-strong)] bg-black shadow-lg">
              <video
                ref={videoRef}
                src={INTRO_VIDEO_SRC}
                autoPlay
                muted
                playsInline
                controls
                onEnded={() => setHasEnded(true)}
                onVolumeChange={() => {
                  if (videoRef.current) {
                    setIsMuted(videoRef.current.muted);
                  }
                }}
                className="aspect-video w-full object-contain bg-black"
              >
                Tu navegador no soporta la reproducción de vídeo HTML5.
              </video>
            </div>

            {/* Footer CTAs */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--md-outline)] pt-5">
              <p className="text-sm text-[var(--md-on-surface-muted)] max-w-xl">
                Pon a prueba tu memoria cinematográfica con 13 juegos interactivos, cartelería pop,
                cronología 1975–2026 y retos asistidos por Gemini IA.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onEnterSurprise}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--md-cobalt)]/40 bg-[var(--md-cobalt-container)] px-5 py-3 text-sm font-semibold text-[var(--md-on-cobalt-container)] transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <Shuffle className="h-4 w-4" />
                  <span>Ir al Reto sorpresa</span>
                </button>
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--md-primary)] px-6 py-3 text-sm font-semibold text-[var(--md-on-primary)] shadow-sm transition-colors hover:bg-[var(--md-primary-hover)] whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Entrar a Cine Reto</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
