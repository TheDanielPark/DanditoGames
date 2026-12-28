/* Pace Notes: steering by turning the phone like a wheel. */
const D = Math.PI / 180, FULL = 42 * D; // this much turn is the whole wheel
/* How far the phone is turned, clockwise in radians, from the angles the browser reports.
   top is where the game's upper edge is, in degrees clockwise from the phone's own top */
export function turned(beta, gamma, top) {
  const b = beta * D, g = gamma * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), a = top * D; // which way is up, seen from the phone
  const up = x * Math.sin(a) + y * Math.cos(a), side = x * Math.cos(a) - y * Math.sin(a);
  return Math.atan2(-side, Math.max(up, 0.45)); // a phone held nearly flat still steers when it leans
}
export function Tilt(isSpun) {
  let angle = 0, zero = 0, seen = 0, listening = false, claude = null, state = '';
  // some hosts must be asked before the browser is; on the public site this step does nothing
  (async () => { try { claude = (await window.claude?.use?.('permissions')) || null; state = String((await claude?.state?.('motion')) || ''); } catch {} })();
  const hear = (e) => {
    if (e.beta === null || e.gamma === null) return;
    const now = performance.now(), dt = seen ? Math.min(0.1, (now - seen) / 1000) : 1; seen = now;
    angle += (turned(e.beta, e.gamma, (screen.orientation?.angle ?? window.orientation ?? 0) + (isSpun() ? 90 : 0)) - angle) * Math.min(1, dt * 22);
  };
  return {
    get live() { return seen > 0 && performance.now() - seen < 1500; },
    get want() { const a = angle - zero, m = Math.max(0, Math.abs(a) - 1.2 * D) / FULL; return Math.sign(a) * Math.min(1, m); },
    /* however the phone is held at the start counts as straight ahead */
    level() { zero = Math.max(-15 * D, Math.min(15 * D, angle)); },
    /* call this from a tap. True once the phone's motion is coming in */
    async start() {
      if (this.live) return true;
      const E = window.DeviceOrientationEvent; if (!E) return false;
      if (claude?.request && state !== 'granted' && state !== 'unavailable') try { await Promise.race([claude.request(['motion']), new Promise((r) => setTimeout(r, 20000))]); state = String((await claude.state?.('motion')) || ''); } catch {} // saying yes reloads the page
      if (E.requestPermission) try { await E.requestPermission(); } catch {} // whatever it says, the test below is whether motion arrives
      if (!listening) { listening = true; addEventListener('deviceorientation', hear); }
      for (let i = 0; i < 12 && !this.live; i++) await new Promise((r) => setTimeout(r, 100));
      return this.live;
    },
    stop() { listening = false; seen = 0; removeEventListener('deviceorientation', hear); },
  };
}
