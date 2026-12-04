// Keyboard and mouse: thrust keys, the scan key, pause/mute/confirm actions, and clicking a
// world to set it as the navigation target. The game reads thrust every frame and takes the
// one-shot actions with takeActions().

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const THRUST_KEYS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

/**
 * `pickSiteAt(x, y)` answers the world under a click (or null). `onNavSite` receives a clicked
 * world to set as the nav target; `onCanvasClick` fires for any other click on the canvas
 * (used to launch from the title screen).
 */
export function createInput({ pickSiteAt, onNavSite, onCanvasClick }) {
  const down = new Set();
  let actions = 0;
  let scanHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      scanHeld = true;
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (THRUST_KEYS[event.code]) {
      down.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') scanHeld = false;
    down.delete(event.code);
  });

  const canvas = document.getElementById('game');
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    const site = pickSiteAt(x, y);
    if (site) onNavSite(site);
    else onCanvasClick();
  });

  return {
    /** The thrust vector this frame, each component in -1..1. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of down) {
        const direction = THRUST_KEYS[code];
        if (!direction) continue;
        x += direction.x;
        y += direction.y;
      }
      return { x, y };
    },
    scanning() {
      return scanHeld;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
