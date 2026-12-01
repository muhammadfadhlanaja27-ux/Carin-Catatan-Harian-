import { useEffect, useState } from 'react';

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;

    const mql = window.matchMedia(query);
    const handleChange = (event) => setMatches(event.matches);

    mql.addEventListener('change', handleChange);

    return () => mql.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
}
