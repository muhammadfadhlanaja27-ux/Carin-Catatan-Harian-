import React from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { DURATION, EASE } from '../../lib/motion';

export default function Toast({ message }) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {message && (
        <m.div
          key={message}
          role="status"
          aria-live="polite"
          className="fixed top-6 right-6 z-50 bg-light-primary text-light-on-primary px-gutter-md py-3 rounded-full shadow-lg font-label text-label-md flex items-center gap-2"
          initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reduceMotion
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  y: -6,
                  scale: 0.98,
                  transition: { duration: DURATION.surfaceExit, ease: EASE.exit },
                }
          }
          transition={{ duration: reduceMotion ? 0 : DURATION.surfaceEnter, ease: EASE.enter }}
        >
          <span className="material-symbols-outlined text-title-md">check_circle</span>
          <span>{message}</span>
        </m.div>
      )}
    </AnimatePresence>
  );
}
