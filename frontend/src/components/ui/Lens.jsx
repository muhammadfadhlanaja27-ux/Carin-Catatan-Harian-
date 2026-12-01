import React, { useCallback, useState } from 'react';
import {
  AnimatePresence,
  m,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

export default function Lens({
  children,
  zoomFactor = 2.2,
  lensSize = 140,
  className = '',
  ariaLabel = 'Perbesar gambar',
  lensColor = '#1A2421',
  duration = 0.1,
}) {
  const reduceMotion = useReducedMotion();
  const [isHovering, setIsHovering] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const handlePointerMove = useCallback(
    (event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      pointerX.set(event.clientX - rect.left);
      pointerY.set(event.clientY - rect.top);
    },
    [pointerX, pointerY]
  );

  const handlePointerEnter = useCallback(
    (event) => {
      handlePointerMove(event);
      setIsHovering(true);
    },
    [handlePointerMove]
  );

  const handleKeyDown = useCallback((event) => {
    if (event.key === 'Escape') setIsHovering(false);
  }, []);

  const maskImage = useMotionTemplate`radial-gradient(circle ${lensSize / 2}px at ${pointerX}px ${pointerY}px, ${lensColor} 100%, transparent 100%)`;
  const transformOrigin = useMotionTemplate`${pointerX}px ${pointerY}px`;

  return (
    <div
      className={`relative z-0 overflow-hidden select-none ${className}`}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={() => setIsHovering(false)}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label={ariaLabel}
      tabIndex={0}
    >
      {children}
      <AnimatePresence initial={false}>
        {isHovering && (
          <m.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.58 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            transition={{ duration: reduceMotion ? 0 : duration }}
            style={{
              maskImage,
              WebkitMaskImage: maskImage,
              transformOrigin,
              zIndex: 10,
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                transform: `scale(${zoomFactor})`,
                transformOrigin,
              }}
            >
              {children}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
