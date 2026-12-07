import { useLayoutEffect, type RefObject } from 'react';

/** Keep a dialog's scroll viewport above the fixed player when they overlap. */
export function usePlayerOverlap(
  scrollArea: RefObject<HTMLElement | null>,
  playerElement: HTMLElement | null,
  enabled = true,
) {
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (!area || !enabled) return;
    const dialog = area.closest<HTMLElement>('[role="dialog"]');
    const measure = () => {
      const dialogBounds = dialog?.getBoundingClientRect();
      const playerBounds = playerElement?.getBoundingClientRect();
      const overlap =
        dialogBounds &&
        playerBounds &&
        playerBounds.left < dialogBounds.right &&
        playerBounds.right > dialogBounds.left
          ? Math.max(0, dialogBounds.bottom - playerBounds.top)
          : 0;
      area.style.setProperty('margin-bottom', `${Math.ceil(overlap)}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (playerElement) observer?.observe(playerElement);
    if (dialog) observer?.observe(dialog);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [scrollArea, playerElement, enabled]);
}
