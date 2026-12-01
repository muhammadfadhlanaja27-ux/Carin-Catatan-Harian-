import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { DURATION, EASE } from '../../lib/motion';

let openModalCount = 0;
let previousBodyOverflow = '';

export default function ModalShell({
  isOpen,
  onClose,
  children,
  className = 'max-w-lg',
  labelledBy,
  closeOnEscape = true,
}) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef(null);
  const previouslyFocusedRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    previouslyFocusedRef.current = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });

    openModalCount += 1;
    if (openModalCount === 1) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount > 0) return;

      document.body.style.overflow = previousBodyOverflow;
      const previous = previouslyFocusedRef.current;
      if (previous && previous.isConnected && typeof previous.focus === 'function') {
        previous.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !closeOnEscape) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduceMotion ? 0 : DURATION.state,
            ease: EASE.state,
          }}
          onClick={onClose}
          role="presentation"
        >
          <m.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            className={`bg-light-surface rounded-xl w-full p-gutter-lg border border-light-outline-variant shadow-2xl flex flex-col gap-gutter-md outline-none ${className}`}
            {...(labelledBy && { 'aria-labelledby': labelledBy })}
            initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 4, scale: 0.98, transition: { duration: DURATION.surfaceExit, ease: EASE.exit } }
            }
            transition={{ duration: reduceMotion ? 0 : DURATION.surfaceEnter, ease: EASE.enter }}
            onClick={(event) => event.stopPropagation()}
          >
            {children}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
