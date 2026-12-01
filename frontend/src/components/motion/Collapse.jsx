import React from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { DURATION, EASE } from '../../lib/motion';

export default function Collapse({ open, children }) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          key="collapse-content"
          className="overflow-hidden"
          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={
            reduceMotion
              ? { opacity: 0 }
              : {
                  height: 0,
                  opacity: 0,
                  transition: { duration: DURATION.surfaceExit, ease: EASE.exit },
                }
          }
          transition={{ duration: reduceMotion ? 0 : DURATION.surfaceEnter, ease: EASE.enter }}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
