import { useEffect, useRef } from 'react';

/**
 * Sentinel scroll: panggil onLoadMore saat elemen sentinel mendekati
 * viewport (rootMargin 200px), dengan jeda selama `loading` agar tidak
 * ada fetch ganda.
 */
export function useInfiniteScroll({ hasMore, loading, onLoadMore }) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loading) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore]);

  return sentinelRef;
}
