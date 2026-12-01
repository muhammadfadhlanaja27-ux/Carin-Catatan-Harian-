import React, { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import ModalShell from '../motion/ModalShell';
import Lens from './Lens';
import { useMediaQuery } from '../../hooks/useMediaQuery';

export default function ImageLightbox({ image, onClose }) {
  const [activeImage, setActiveImage] = useState(image);
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const reduceMotion = useReducedMotion();
  const useLens = finePointer && !reduceMotion;

  if (image && image !== activeImage) {
    setActiveImage(image);
  }

  const displayedImage = image || activeImage;
  const imageClassName =
    'max-h-96 w-full object-contain rounded-lg bg-light-surface-container-low';

  return (
    <ModalShell
      isOpen={Boolean(image)}
      onClose={onClose}
      className="max-w-lg"
      labelledBy="journal-image-title"
    >
      {displayedImage && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p
              id="journal-image-title"
              className="font-headline text-title-md text-light-on-surface truncate"
            >
              {displayedImage.caption || 'Bukti Dokumentasi'}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau gambar"
              className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {useLens ? (
            <Lens
              zoomFactor={2.2}
              lensSize={140}
              ariaLabel="Perbesar bukti dokumentasi"
              className="rounded-lg"
            >
              <img
                src={displayedImage.file_url}
                alt={displayedImage.caption || 'Preview'}
                loading="lazy"
                decoding="async"
                className={imageClassName}
              />
            </Lens>
          ) : (
            <img
              src={displayedImage.file_url}
              alt={displayedImage.caption || 'Preview'}
              loading="lazy"
              decoding="async"
              className={imageClassName}
            />
          )}

          {displayedImage.caption && (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {displayedImage.caption}
            </p>
          )}
        </div>
      )}
    </ModalShell>
  );
}
