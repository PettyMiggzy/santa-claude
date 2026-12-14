// The Elf Kit reference the workshop model reads before it writes a toy. Keep it in step with elfkit.js.
export const KIT_API = `ELF KIT: the engine your toy runs on. It is already loaded as the global K. You write ONLY the toy's JavaScript.

CALL K.game({...}) EXACTLY ONCE with:
  title: 'Short Fun Name'        (max 40 chars, original)
  icon: '🎁'                     one emoji for the title screen
  how: 'one or two short sentences: the goal and the controls (tap / drag / swipe / arrows / space)'
  view: 'portrait' (540x960) | 'landscape' (960x540) | 'square' (720x720). Your coordinates are ALWAYS this fixed size;
        the kit scales and letterboxes it to any screen and maps touches/mouse into it. K.W, K.H are the view size.
        K.left/K.right/K.top/K.bottom are the visible edges (wider than the view on letterboxed screens): paint backgrounds edge to edge with them.
  kind: 'game' (default) | 'card' (no score, no lives; the button says "Open"; end with K.win('Merry Christmas!') when the card is done)
  lives: 3                       optional: hearts in the HUD; K.hurt() takes one, the last one ends the game
  time: 60                       optional: a countdown in seconds; when it ends the run ends as a win (or define timeUp(s))
  scoreIcon: '❄️'  lifeIcon: '❤️'  winIcon: '🏆'  loseIcon: '☃️'  winText / loseText: end-screen headlines
  music: 'jolly' | 'bright' | 'calm' | 'mystery' | 'none'   (looping music-box carol, starts on Play)
  snow: true | false | 80        ambient snowfall drawn over the scene (default 50 flakes)
  init(s)                        fresh state object s for each run: build the level here (also called once for the scene behind the title screen)
  update(s, dt)                  game logic; dt in seconds (already 0 while paused / in hit-stop)
  draw(s, ctx)                   draw EVERYTHING each frame, back to front, in view coordinates (start with K.backdrop or your own sky)
  tap(s, x, y)   drag(s, x, y)   release(s, x, y)   swipe(s, 'left'|'right'|'up'|'down')   key(s, name)   optional input events
                                 key names: 'left' 'right' 'up' 'down' 'space' 'enter' or the raw key ('z', 'x', ...)
  Note: one gesture can fire tap (on press), then swipe and release (on lift). For "tap vs swipe" decide in release().
The kit draws the title screen, Play button, HUD (score, timer, hearts, mute), pause on blur/Esc, the game-over screen with best score and Play again. Never build those yourself.

INPUT (poll in update): K.ptr {x, y, down} in view coords · K.tapped() this frame · K.swiped() · K.key('left') held · K.pressed('space') this frame
  K.dirX() -1/0/1 from arrows/A-D or a finger held on the left/right half · K.dirY()
FLOW: K.score (number) · K.addScore(n, x, y) adds and pops "+n" at x,y · K.hurt(x, y) · K.over('msg') lose · K.win('msg') win
  K.combo (free number for your combos) · K.level · K.levelUp('subtitle') shows a "Level N" banner with a sound · K.banner('Big', 'small')
  K.ramp(a, b, secs) grows from a to b over secs of play (use it for difficulty) · K.runTime seconds played · K.time clock for animation · K.playing
JUICE (use a lot!): K.burst(x, y, {n, color: '#hex' or [..], speed, size, life, gravity, angle, spread, shape: 'circle'|'rect'|'star', emoji: '✨'})
  K.confetti(n) · K.float(text, x, y, color, size) · K.shake(px) · K.flash(color, alpha) · K.hitstop(sec) · K.slowmo(sec, factor)
  K.tween(obj, {x: 10, scale: 1}, secs, 'out'|'in'|'inOut'|'back'|'elastic'|'bounce', done) · K.after(secs, fn) · K.every(secs, fn) (timers belong to the run)
SOUND: K.sfx(name): coin pop jump hit lose win power whoosh bell click tick combo(n) boom shoot sparkle · K.tone(freq, secs, wave, vol, slideTo)
  K.audioOut() {ctx, out} (or null): build your own Web Audio nodes and connect them to out, so the mute button still works · K.muted
DRAW (ctx is K.ctx, a normal 2D context already scaled to the view):
  K.backdrop('night'|'dusk'|'day'|'aurora'|'cosy'|'candy'|'ice' or ['#top','#mid','#bottom']) fills the whole screen with sky (stars, moon, aurora)
  K.ground(y, color) snowy rolling ground from y to the bottom · K.emoji(ch, x, y, size, rot, alpha, flipX) crisp cached emoji sprite, centred
  K.text(str, x, y, {size, color, align, weight, stroke, alpha}) · K.rr(x, y, w, h, radius, fill, stroke, lineWidth) rounded rect
  K.circle(x, y, r, fill, stroke, lw) · K.star(x, y, r, points, fill, rot) · K.line(x0, y0, x1, y1, color, width) · K.glow(x, y, r, color, alpha) additive light
  K.grad(x0, y0, x1, y1, ['#a', '#b', ...]) returns a gradient for fillStyle
MATH: K.rand(a, b) K.randi(a, b) K.pick(arr) K.shuffle(arr) K.chance(p) K.clamp K.lerp K.dist(a, b) K.hit(a, b) circles {x,y,r} · K.rectHit(a, b) {x,y,w,h} · K.ease.out(t) etc.`;

// A complete, short example of the quality bar (the real starter toys are longer).
export const KIT_EXAMPLE = `// TITLE: Cocoa Catch
K.game({
  title: 'Cocoa Catch', icon: '☕', view: 'portrait', lives: 3, scoreIcon: '🍫', music: 'jolly',
  how: 'Drag the mug to catch marshmallows. Dodge the ice cubes! Gold ones start a sugar rush.',
  init(s) { s.mug = { x: K.W / 2, y: 820, w: 110, squash: 1 }; s.items = []; s.rush = 0; s.spawn = 0; },
  drag(s, x) { s.mug.tx = x; },
  update(s, dt) {
    const m = s.mug;
    if (K.dirX()) m.tx = m.x + K.dirX() * 600 * dt;
    if (m.tx != null) m.x = K.lerp(m.x, K.clamp(m.tx, 60, K.W - 60), 1 - Math.pow(0.0005, dt));
    m.squash = K.lerp(m.squash, 1, dt * 10);
    s.rush = Math.max(0, s.rush - dt);
    s.spawn -= dt;
    if (s.spawn <= 0) {
      s.spawn = K.ramp(0.9, 0.35, 90) * (s.rush ? 0.4 : 1);
      const kind = s.rush ? 'mallow' : K.chance(K.ramp(0.15, 0.4, 90)) ? 'ice' : K.chance(0.08) ? 'gold' : 'mallow';
      s.items.push({ x: K.rand(50, K.W - 50), y: -40, r: 26, vy: K.ramp(220, 480, 90) * K.rand(0.85, 1.2), kind, rot: K.rand(0, 6) });
    }
    for (const it of s.items) {
      it.y += it.vy * dt; it.rot += dt * 2;
      if (!it.gone && Math.abs(it.x - m.x) < m.w / 2 && Math.abs(it.y - m.y + 30) < 28) {
        it.gone = true; m.squash = 1.35;
        if (it.kind === 'ice') { K.hurt(it.x, it.y); K.combo = 0; }
        else {
          K.combo++; K.addScore(it.kind === 'gold' ? 10 : 1 + Math.floor(K.combo / 5), it.x, it.y - 20);
          K.sfx(it.kind === 'gold' ? 'power' : 'combo', K.combo);
          K.burst(it.x, it.y, { n: 14, color: ['#fff', '#ffd9b3'], speed: 200 });
          if (it.kind === 'gold') { s.rush = 5; K.banner('Sugar rush!'); K.flash('#ffd27a', 0.3); }
          if (K.combo % 10 === 0) K.levelUp(K.combo + ' in a row!');
        }
      } else if (!it.gone && it.y > K.H + 40) { it.gone = true; if (it.kind !== 'ice') K.combo = 0; }
    }
    s.items = s.items.filter((it) => !it.gone);
  },
  draw(s) {
    K.backdrop('cosy');
    K.glow(K.W / 2, 300, 380, 'rgba(255,170,90,.35)');
    for (const it of s.items) K.emoji(it.kind === 'ice' ? '🧊' : it.kind === 'gold' ? '🌟' : '🍡', it.x, it.y, 52, it.rot);
    const m = s.mug;
    K.ctx.save(); K.ctx.translate(m.x, m.y); K.ctx.scale(1 / m.squash, m.squash);
    K.emoji('☕', 0, 0, 120); K.ctx.restore();
    if (s.rush) K.text('SUGAR RUSH ' + Math.ceil(s.rush), K.W / 2, 140, { size: 34, color: '#ffe08a', stroke: '#7a3b12' });
  },
});`;
