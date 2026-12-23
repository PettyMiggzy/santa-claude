// Smoke test for a toy's code, run on the server before a build is saved: the real Elf Kit plus the toy, in a
// sandboxed VM with a fake browser. It plays a few simulated seconds (init, update, draw, taps, drags, swipes, keys)
// and returns the errors it hit, so the builder can ask the model to repair them. No DOM, no network, a hard timeout.
import vm from 'node:vm';
import { kitSource } from './index.js';

// a do-anything stand-in for the DOM and the canvas: every property is itself, calls return itself, numbers read as 0
function makeStub() {
  const fn = function () {};
  const stub = new Proxy(fn, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === Symbol.iterator) return function* () {};
      if (p === 'then') return undefined; // not a promise
      if (p === 'length' || p === 'width' || p === 'height') return 0;
      if (p === 'toString' || p === 'valueOf') return () => '';
      return stub;
    },
    set: () => true,
    apply: () => stub,
    construct: () => stub,
    has: () => true,
  });
  return stub;
}

const DRIVER = `
(function () {
  var errors = [];
  var cfg = null, calls = 0;
  var real = K.game;
  K.game = function (c) { calls++; cfg = c; try { real(c); } catch (e) { errors.push('K.game setup: ' + e.message); } };
  try { __run_toy(); } catch (e) { errors.push('top level: ' + (e && e.message)); }
  if (!calls) errors.push('K.game({...}) was never called');
  if (calls > 1) errors.push('K.game was called ' + calls + ' times; call it once');
  if (!cfg) return errors;
  if (typeof cfg.draw !== 'function') errors.push('no draw(s) function');
  var s = {};
  function run(name, f) { try { f(); } catch (e) { var m = name + ': ' + (e && e.name) + ': ' + (e && e.message); if (errors.indexOf(m) < 0) errors.push(m); } }
  run('init', function () { cfg.init && cfg.init(s); });
  var W = K.W, H = K.H;
  for (var i = 0; i < 360 && errors.length < 6; i++) {
    K.time += 1 / 60; K.runTime += 1 / 60;
    var x = (i * 37) % W, y = (i * 53) % H;
    K.ptr.x = x; K.ptr.y = y; K.ptr.down = i % 40 < 12;
    if (i % 40 === 0) run('tap', function () { cfg.tap && cfg.tap(s, x, y); });
    if (i % 40 > 0 && i % 40 < 12) run('drag', function () { cfg.drag && cfg.drag(s, x, y); });
    if (i % 40 === 12) run('release', function () { cfg.release && cfg.release(s, x, y); });
    if (i % 90 === 45) run('swipe', function () { cfg.swipe && cfg.swipe(s, ['left', 'right', 'up', 'down'][(i / 90) % 4 | 0]); });
    if (i % 30 === 15) run('key', function () { cfg.key && cfg.key(s, ['left', 'right', 'up', 'down', 'space'][(i / 30) % 5 | 0]); });
    run('update', function () { cfg.update && cfg.update(s, 1 / 60); });
    run('draw', function () { cfg.draw(s, K.ctx); });
  }
  return errors;
})()`;

export function smokeTest(code, { timeout = 2500 } = {}) {
  const stub = makeStub();
  const win = {
    innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
    setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, clearInterval() {},
    console: { log() {}, warn() {}, error() {}, info() {} },
    performance: { now: () => 0 },
    AudioContext: undefined, webkitAudioContext: undefined,
  };
  Object.assign(win, { document: stub, navigator: stub, MutationObserver: stub, Image: stub, Path2D: stub });
  const ctx = vm.createContext(win);
  vm.runInContext('var window = this, self = this;', ctx);
  try {
    vm.runInContext(kitSource(), ctx, { timeout, filename: 'elfkit.js' });
    vm.runInContext(`function __run_toy(){\n${code}\n}`, ctx, { timeout, filename: 'toy.js' });
    const errs = vm.runInContext(DRIVER, ctx, { timeout, filename: 'driver.js' });
    return Array.from(errs || []);
  } catch (e) {
    if (/timed out/i.test(e.message)) return ['the toy took too long to run: an endless loop?'];
    if (e instanceof SyntaxError || e.name === 'SyntaxError') return ['syntax error: ' + e.message];
    return ['crashed: ' + e.message];
  }
}

// Just "does it parse?": a cheap first gate.
export function syntaxError(code) {
  try {
    new vm.Script(`(function(){\n${code}\n})`, { filename: 'toy.js' });
    return null;
  } catch (e) {
    return e.message;
  }
}
