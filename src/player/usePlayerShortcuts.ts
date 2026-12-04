import { useEffect } from 'react';
import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS, type Player } from './player';
import { usePlayer } from './usePlayer';

// Focused controls that need the keys for themselves.
const TEXT_ENTRY =
  'input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])';
const OPEN_MENU = '[role="menu"], [role="listbox"]';
const TAB = '[role="tab"]';

function isWithin(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

/** What a key press should do to the player, or null when it is not a shortcut right now. */
function shortcutFor(event: KeyboardEvent, player: Player): (() => void) | null {
  // With a modifier the key means something else, such as Alt+Left for "back".
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  const { track } = player.getState();
  // With nothing loaded there is nothing to control, so every key keeps its usual job.
  if (!track || isWithin(event.target, `${TEXT_ENTRY}, ${OPEN_MENU}`)) return null;

  switch (event.key) {
    case ' ':
      return player.toggle;
    case 'ArrowRight':
    case 'ArrowLeft': {
      // Live cannot be seeked, and a tab list moves between its tabs with these keys.
      if (track.kind !== 'episode' || isWithin(event.target, TAB)) return null;
      const seconds = event.key === 'ArrowRight' ? SKIP_FORWARD_SECONDS : -SKIP_BACK_SECONDS;
      return () => player.skip(seconds);
    }
    default:
      return null;
  }
}

function consume(event: KeyboardEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Keyboard control of the player from anywhere on the page: Space pauses and resumes,
 * Right skips ahead and Left skips back.
 *
 * The keys are taken in the capture phase and stopped there. Otherwise whatever has focus
 * would act on them as well: Space would "click" the focused button, and the seek slider
 * would step by a second on an arrow. Enter still activates the focused control.
 */
export function usePlayerShortcuts(): void {
  const player = usePlayer();

  useEffect(() => {
    let spaceIsOurs = false;

    const onKeyDown = (event: KeyboardEvent) => {
      const action = shortcutFor(event, player);
      if (!action) return;
      consume(event);
      if (event.key === ' ') {
        spaceIsOurs = true;
        // Holding Space down must not flip playback on every repeat.
        if (event.repeat) return;
      }
      action();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      // Buttons act on Space when it is released, so the release is taken too.
      if (event.key !== ' ' || !spaceIsOurs) return;
      spaceIsOurs = false;
      consume(event);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [player]);
}
