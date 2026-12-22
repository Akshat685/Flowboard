import { useEffect } from 'react';

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Runs a scoped GSAP entrance animation with dynamic import, automatic React 19
 * StrictMode cleanup, and reduced-motion bypass so routes render immediately.
 */
export function useGsapEntrance(containerRef, selector, triggerKey, options = {}) {
  const { y = 14, duration = 0.42, stagger = 0.045, delay = 0, scale = 1 } = options;

  useEffect(() => {
    const root = containerRef?.current;
    if (!root || prefersReducedMotion()) return undefined;

    const targets = selector ? root.querySelectorAll(selector) : [root];
    if (!targets || targets.length === 0) return undefined;

    let cancelled = false;
    let ctx;

    void import('gsap').then(({ default: gsap }) => {
      if (cancelled || !containerRef.current) return;
      ctx = gsap.context(() => {
        gsap.fromTo(
          targets,
          { opacity: 0, y, scale },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration,
            stagger,
            delay,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      }, root);
    });

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [containerRef, selector, triggerKey, y, duration, stagger, delay, scale]);
}
