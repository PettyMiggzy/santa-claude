// Santa talks first. Free, pre-written lines (no AI call): while you sit idle on
// the hero he swaps his greeting for a nudge, and as you scroll the page he
// whispers about what you're looking at from a little bubble in the corner.
// The star reacts every time (santa:talk pulse + token kicks).

const IDLE = [
  "Still there? I can see you. Well, I can see your cursor. Close enough.",
  "Go on, tell me one nice thing you did today. I'll check it twice.",
  "The reindeer says you won't talk to me. Prove him wrong.",
  "Ask me for a gift idea. I've been doing this for a few centuries.",
  "Type your name and I'll look you up on the list. No pressure. Some pressure.",
  "Quiet types end up on the list too. Which side is up to you.",
  "I'm listening. I'm always listening. That came out creepier than I meant.",
];
const BACK = [
  "Welcome back. I kept your spot on the list warm.",
  "Oh, you're back! I told the elves you'd come back.",
  "There you are. The reindeer bet against you.",
];
const SECTIONS = {
  lore: ["That's my origin story. The elves did good work on the face, right?", "Yes, that's him. Ten feet of grudge in a robot suit."],
  clips: ["Want to see me surf? Type a scene and I'll film it.", "Clips are where I really shine. Literally, it's the star."],
  perks: ["Tap the tree, make a wish. I read every single one.", "Holders get more of my time. I'm not saying I have favorites. I have favorites."],
  token: ["$SCLAUDE lives here. Always check the contract address twice. Like a list.", "That's the coin. I don't give financial advice. I give coal."],
  pfp: ["Pick one and wear me with pride. The gold chain one is my favorite.", "Pick a background color first, then tap. I look good on everything."],
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pulse = (ms) => {
  dispatchEvent(new CustomEvent('santa:talk', { detail: true }));
  const n = Math.max(2, Math.round(ms / 220));
  for (let i = 0; i < n; i++) setTimeout(() => dispatchEvent(new CustomEvent('santa:token')), i * 220);
  setTimeout(() => dispatchEvent(new CustomEvent('santa:talk', { detail: false })), ms);
};

function typeInto(el, text, done) {
  el.textContent = '';
  let i = 0;
  const step = () => {
    i = Math.min(text.length, i + 2);
    el.textContent = text.slice(0, i);
    if (i < text.length) setTimeout(step, 24);
    else done?.();
  };
  step();
}

export function initWhisper({ hero, input, reduced = false } = {}) {
  if (!hero) return;
  let lastSaid = performance.now();
  let lastActive = performance.now();
  const said = new Set();
  const canSay = (gap = 25000) => performance.now() - lastSaid > gap && !document.hidden;

  // hero: swap the greeting for a nudge while idle
  const greetingP = () => (hero.classList.contains('chatting') ? null : hero.querySelector('[data-log] .msg.santa p'));
  const mark = () => (lastActive = performance.now());
  ['pointerdown', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, mark, { passive: true }));
  input?.addEventListener('focus', mark);
  let heroVisible = true;
  new IntersectionObserver((es) => (heroVisible = es[0].intersectionRatio > 0.5), { threshold: [0, 0.5, 1] }).observe(hero);

  const idleLines = [...IDLE].sort(() => Math.random() - 0.5);
  let idleI = 0;
  setInterval(() => {
    if (!heroVisible || document.documentElement.classList.contains('splashing')) return;
    if (document.activeElement === input || input?.value) return;
    if (performance.now() - lastActive < 16000 || !canSay(22000)) return;
    const p = greetingP();
    if (!p || idleI >= idleLines.length) return;
    const line = idleLines[idleI++];
    lastSaid = performance.now();
    if (reduced) p.textContent = line;
    else typeInto(p, line);
    pulse(Math.min(3200, line.length * 45));
  }, 2000);

  // the corner bubble, for when the chat is off screen
  const bub = document.createElement('button');
  bub.type = 'button';
  bub.className = 'whisper';
  bub.setAttribute('aria-live', 'polite');
  bub.innerHTML = '<span class="whisper-star" aria-hidden="true"></span><span class="whisper-txt"></span>';
  document.body.appendChild(bub);
  const txt = bub.querySelector('.whisper-txt');
  let hideT = 0;
  bub.addEventListener('click', () => {
    bub.classList.remove('on');
    hero.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => input?.focus({ preventScroll: true }), 600);
  });
  function whisper(line) {
    lastSaid = performance.now();
    clearTimeout(hideT);
    bub.classList.add('on');
    if (reduced) txt.textContent = line;
    else typeInto(txt, line);
    pulse(Math.min(3000, line.length * 40));
    hideT = setTimeout(() => bub.classList.remove('on'), 7000 + line.length * 30);
  }

  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      const id = e.target.id;
      if (!e.isIntersecting || said.has(id) || !canSay(14000)) continue;
      said.add(id);
      setTimeout(() => !heroVisible && whisper(pick(SECTIONS[id])), 900);
    }
  }, { threshold: 0.35 });
  Object.keys(SECTIONS).forEach((id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });

  // welcome back after a while away
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return void (hiddenAt = performance.now());
    if (hiddenAt && performance.now() - hiddenAt > 45000) {
      setTimeout(() => {
        const line = pick(BACK);
        const p = heroVisible && greetingP();
        if (p) {
          lastSaid = performance.now();
          typeInto(p, line);
          pulse(2400);
        } else whisper(line);
      }, 700);
    }
  });
  return { whisper };
}
