import { useEffect } from 'react';
import { page } from '../lib/page';
import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS, type Player } from './player';
import { usePlayer } from './usePlayer';

// Focused controls that need the keys for themselves.
const TEXT_ENTRY =
  'input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])';
// Anything opened over the page (a menu, the search, the settings) has the keyboard to
// itself: there Space presses the focused button, as it does everywhere but in this app.
const OVERLAY = '[role="menu"], [role="listbox"], [role="dialog"]';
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
  if (!track || isWithin(event.target, `${TEXT_ENTRY}, ${OVERLAY}`)) return null;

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

/**
 * The plain reload key: Cmd+R on a Mac, Ctrl+R elsewhere, or F5. Not the cache-clearing
 * variants with Shift, which stay the browser's.
 */
function isReloadKey(event: KeyboardEvent): boolean {
  if (event.shiftKey || event.altKey) return false;
  if (event.key === 'F5') return !event.metaKey && !event.ctrlKey;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  const command = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return command && event.key.toLowerCase() === 'r';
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
 * would step by a second on an arrow. Enter still activates the focused control. Text
 * fields, and anything opened over the page, keep their keys.
 *
 * It also answers the reload key itself while something is playing. A reload the browser
 * performs lands on a page it will not let make sound until it is clicked, so playback
 * could not carry on. A reload the page asks for counts, in Chromium browsers at least,
 * as a continuation of the page the listener was using, and playback may start.
 */
export function usePlayerShortcuts(): void {
  const player = usePlayer();

  useEffect(() => {
    let spaceIsOurs = false;

    const onKeyDown = (event: KeyboardEvent) => {
      const { status } = player.getState();
      if (isReloadKey(event) && (status === 'playing' || status === 'loading')) {
        event.preventDefault();
        page.reload();
        return;
      }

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
