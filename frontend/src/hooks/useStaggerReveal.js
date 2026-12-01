import { useEffect, useRef } from 'react';
import { STAGGER } from '../lib/motion';

export function useStaggerReveal(revealKey) {
  const scopeRef = useRef(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return undefined;
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const targets = Array.from(scope.children).slice(0, STAGGER.maxItems);
    if (targets.length === 0) return undefined;

    targets.forEach((element) => {
      element.style.opacity = '0';
      element.style.transform = `translateY(${STAGGER.offsetY}px)`;
    });

    let cancelled = false;
    let context;

    import('gsap')
      .then(({ gsap }) => {
        if (cancelled) return;

        const connectedTargets = targets.filter((element) => element.isConnected);
        if (connectedTargets.length === 0) return;

        context = gsap.context(() => {
          gsap.to(connectedTargets, {
            opacity: 1,
            y: 0,
            duration: STAGGER.duration,
            ease: 'power2.out',
            stagger: STAGGER.delay,
            overwrite: 'auto',
            clearProps: 'opacity,transform',
          });
        }, scope);
      })
      .catch(() => {
        targets.forEach((element) => {
          element.style.opacity = '';
          element.style.transform = '';
        });
      });

    return () => {
      cancelled = true;
      if (context) context.revert();
      targets.forEach((element) => {
        element.style.opacity = '';
        element.style.transform = '';
      });
    };
  }, [revealKey]);

  return scopeRef;
}
