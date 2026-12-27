import React, { useState } from 'react';
import type { RailwayPhoto } from '../../utils/media';
import { cn } from '../../utils/format';

interface RailwayImageProps {
  photo: RailwayPhoto;
  className?: string;
  imgClassName?: string;
  alt?: string;
  showCaption?: boolean;
  priority?: boolean;
  overlayClassName?: string;
  children?: React.ReactNode;
}

export const RailwayImage: React.FC<RailwayImageProps> = ({
  photo,
  className,
  imgClassName,
  alt,
  showCaption = false,
  priority = false,
  overlayClassName,
  children,
}) => {
  const [src, setSrc] = useState(photo.url);
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (src !== photo.fallbackUrl) {
      setSrc(photo.fallbackUrl);
    } else {
      setFailed(true);
    }
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-gradient-to-br from-rail-navy via-[#0E2F5A] to-rail-blue',
        className
      )}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt || photo.title}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          onError={handleError}
          className={cn(
            'h-full w-full object-cover object-center transition-transform duration-700',
            imgClassName
          )}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rail-navy via-[#0E2F5A] to-rail-blue p-6 text-center text-white/70">
          <div className="max-w-xs space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-rail-cyan-light">
              {photo.category}
            </p>
            <p className="text-sm font-medium">{photo.title}</p>
            <p className="text-[11px] text-white/50">Photo unavailable</p>
          </div>
        </div>
      )}

      {overlayClassName && (
        <div className={cn('pointer-events-none absolute inset-0', overlayClassName)} />
      )}
      {children}

      {showCaption && (
        <a
          href={photo.sourcePage}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-2 right-2 z-20 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm transition hover:bg-black/75"
          title={`${photo.caption} — Wikimedia Commons (${photo.license})`}
        >
          {photo.title} • {photo.license}
        </a>
      )}
    </div>
  );
};
