import { Film } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Movie } from '../types';
import { MoviePosterSvg } from './MoviePosterSvg';

interface PosterArtworkProps {
  movie: Movie;
  hideTitle?: boolean;
  preferWikimedia?: boolean;
  revealedTiles?: boolean[];
  onRevealTile?: (index: number) => void;
  className?: string;
}

export function PosterArtwork({
  movie,
  hideTitle = false,
  preferWikimedia = false,
  revealedTiles,
  onRevealTile,
  className = '',
}: PosterArtworkProps) {
  const [imgError, setImgError] = useState(false);
  const [commonsError, setCommonsError] = useState(false);
  const { posterImage, wikimediaCommons, title, year, director, genres } = movie;

  useEffect(() => {
    setImgError(false);
    setCommonsError(false);
  }, [movie.id]);

  const showWikimedia = Boolean(preferWikimedia && !hideTitle && wikimediaCommons && !commonsError);
  const isCommonsLogo = Boolean(showWikimedia && wikimediaCommons?.isLogo);

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[var(--md-outline-strong)] select-none ${
        isCommonsLogo ? 'bg-[#FFF6E9]' : 'bg-[#140D10]'
      } ${className}`}
    >
      {showWikimedia && wikimediaCommons ? (
        isCommonsLogo ? (
          <div className="flex h-full w-full flex-col justify-between p-4 pattern-lunares-subtle">
            <div className="flex items-center justify-between text-[11px] font-mono tracking-wide text-[#5C4045]">
              <span>{year}</span>
              <span>{genres[0]}</span>
            </div>
            <div className="flex flex-1 items-center justify-center px-2 py-3">
              <img
                src={wikimediaCommons.imageUrl}
                alt={wikimediaCommons.caption}
                referrerPolicy="no-referrer"
                onError={() => setCommonsError(true)}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="border-t border-[#701826]/20 pt-2.5">
              <p className="text-[11px] font-semibold text-[#C81D2B] mb-0.5 truncate">{director}</p>
              <h4 className="font-display text-base leading-tight font-bold text-[#1D1114] text-balance">
                {title}
              </h4>
            </div>
          </div>
        ) : (
          <img
            src={wikimediaCommons.imageUrl}
            alt={wikimediaCommons.caption}
            referrerPolicy="no-referrer"
            onError={() => setCommonsError(true)}
            className="h-full w-full object-cover object-top"
          />
        )
      ) : posterImage && !imgError ? (
        <img
          src={posterImage}
          alt={hideTitle ? 'Cartel de película oculta' : `Cartel representativo de ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <MoviePosterSvg movie={movie} />
      )}

      {/* Text overlay when title is visible (skipped on light logo card which renders its own dark typography) */}
      {!hideTitle && !isCommonsLogo && (
        <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/90 via-black/25 to-black/45 p-4">
          <div className="flex items-center justify-between text-[11px] font-mono tracking-wide text-[#FFF6E9]/90">
            <span>{year}</span>
            <span>{genres[0]}</span>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#F2B705] mb-1 truncate">{director}</p>
            <h4 className="font-display text-lg leading-tight font-semibold text-white text-balance">
              {title}
            </h4>
          </div>
        </div>
      )}

      {/* Hidden title badge when in poster game without tile mask */}
      {hideTitle && !revealedTiles && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3">
          <div className="flex items-center gap-2 text-xs text-[#F2B705]">
            <Film className="h-3.5 w-3.5 shrink-0" />
            <span>Título oculto · {genres[0]}</span>
          </div>
        </div>
      )}

      {/* 3x3 shutter grid for Adivina el cartel */}
      {revealedTiles && (
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
          {revealedTiles.map((isOpen, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isOpen || !onRevealTile}
              onClick={() => onRevealTile?.(idx)}
              aria-label={isOpen ? `Fragmento ${idx + 1} revelado` : `Revelar fragmento ${idx + 1}`}
              className={`border border-[#FFF6E9]/15 transition-opacity duration-200 flex items-center justify-center ${
                isOpen
                  ? 'opacity-0 pointer-events-none'
                  : 'bg-[#1D1114]/95 hover:bg-[#C81D2B]/90 cursor-pointer text-xs font-mono font-semibold text-[#F2B705] hover:text-white'
              }`}
            >
              {!isOpen && <span>{idx + 1}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
