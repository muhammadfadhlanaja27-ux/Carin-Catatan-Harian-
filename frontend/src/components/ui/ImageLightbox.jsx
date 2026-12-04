import React, { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import ModalShell from '../motion/ModalShell';
import Lens from './Lens';
import { useMediaQuery } from '../../hooks/useMediaQuery';

export default function ImageLightbox({ image, onClose, onDownload }) {
  const [activeImage, setActiveImage] = useState(image);
  const [failedUrl, setFailedUrl] = useState(null);
  const finePointer = useMediaQuery('(hover: hover) and (pointer: fine)');
  const reduceMotion = useReducedMotion();
  const useLens = finePointer && !reduceMotion;

  if (image && image !== activeImage) {
    setActiveImage(image);
  }

  const displayedImage = image || activeImage;
  const imageFailed = Boolean(displayedImage) && failedUrl === displayedImage.file_url;
  const imageClassName =
    'max-h-[70vh] w-full object-contain rounded-md bg-light-surface-container-low';

  return (
    <ModalShell
      isOpen={Boolean(image)}
      onClose={onClose}
      className="max-w-lg"
      labelledBy="image-lightbox-title"
    >
      {displayedImage && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p
              id="image-lightbox-title"
              className="font-headline text-title-md text-light-on-surface truncate"
            >
              {displayedImage.caption || 'Bukti Dokumentasi'}
            </p>
            <div className="flex items-center gap-1 shrink-0">
              {onDownload && !imageFailed && (
                <button
                  type="button"
                  onClick={onDownload}
                  aria-label="Unduh foto"
                  title="Unduh foto"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined">download</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pratinjau gambar"
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
          </div>

          {imageFailed ? (
            <div
              role="alert"
              className="w-full min-h-48 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center justify-center gap-2 p-gutter-md text-light-on-surface-variant"
            >
              <span className="material-symbols-outlined text-headline-md">broken_image</span>
              <p className="font-body text-body-sm">Foto gagal dimuat.</p>
            </div>
          ) : useLens ? (
            <Lens
              zoomFactor={2.2}
              lensSize={140}
              ariaLabel="Perbesar bukti dokumentasi"
              className="rounded-md"
            >
              <img
                src={displayedImage.file_url}
                alt={displayedImage.caption || 'Preview'}
                loading="lazy"
                decoding="async"
                onError={() => setFailedUrl(displayedImage.file_url)}
                className={imageClassName}
              />
            </Lens>
          ) : (
            <img
              src={displayedImage.file_url}
              alt={displayedImage.caption || 'Preview'}
              loading="lazy"
              decoding="async"
              onError={() => setFailedUrl(displayedImage.file_url)}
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
