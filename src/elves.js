// Santa's workshop, animated: Santa Claude presides from his desk while six little robot elves build toys at their
// benches and a conveyor carries finished presents off to the Workshop Wall. Drawn in SVG (no images except Santa's
// own cut-out poses), animated with CSS transforms, paused when off screen and still for reduced motion.
//
// The scene follows a real wish through the real steps the server reports (see server/workshop.js):
//   reading  POST /api/wish in flight (the wish checker)      -> Santa reads it on his list
//   refused  the checker said no (or no builds left)          -> an elf shrugs, Santa says the server's kind line
//   building status 'building', stage 'writing' or none        -> an elf takes the job, the others join in
//   testing  stage 'testing' or 'fixing'                       -> the tester scans it (a fix: the builder bonks it again)
//   wrapping stage 'wrapping' (cover picture, saving)          -> the wrapper wraps it
//   done     status 'done'                                     -> Santa approves, the present rides to the Wall
//   failed   status 'failed' / took too long                   -> the builder shrugs, Santa says something kind
// Steps the 3-second poll didn't catch (the test is quick) are played back briefly before Santa approves: they did happen.
import './elves.css';

const SVGNS = 'http://www.w3.org/2000/svg';
const ART = {
  list: '/img/v2/cut/list-400.webp',
  laptop: '/img/v2/cut/laptop-400.webp',
  point: '/img/workshop/santa-point.webp',
  thumbs: '/img/v2/cut/thumbs-400.webp',
  gift: '/img/v2/cut/gift-400.webp',
  cocoa: '/img/v2/cut/cocoa-400.webp',
};
export const STEPS = ['Reading the wish', 'Building', 'Testing', 'Wrapping'];
export const stepOf = (stage) => (stage === 'testing' || stage === 'fixing' ? 2 : stage === 'wrapping' ? 3 : 1);

// ── the crew ─────────────────────────────────────────────
const CREW = {
  sprocket: {
    name: 'Sprocket', job: 'builder', hat: '#d7263d', tunic: '#1f8a4c', pom: '#fff6e0',
    lines: ['I have hit 4,812 nails today. Two of them were nails.', 'Measure once, bonk twice.', 'My hammer has a name. It is also Sprocket.', 'Every toy needs one good bonk. Minimum.', 'Safety goggles? I AM the goggles.'],
  },
  gumdrop: {
    name: 'Gumdrop', job: 'painter', hat: '#1f9d55', tunic: '#b5232f', pom: '#ffd27a',
    lines: ['Three coats of paint and one coat of happy.', 'This red is called "Cheeky Sleigh". I named it.', 'I only paint inside the lines. The lines are wherever I paint.', 'Glitter is a colour. Fight me. Gently.'],
  },
  widget: {
    name: 'Widget', job: 'tester', hat: '#7b5cff', tunic: '#2a5db0', pom: '#2ff5d4',
    lines: ["I'm not playing. I'm testing. Very seriously. For hours.", 'Bug found! Bug named Gerald. Bug fixed.', 'High score is part of quality control.', 'I pressed every button. Twice. Some of them three times.'],
  },
  toggle: {
    name: 'Toggle', job: 'wrapper', hat: '#ffb627', tunic: '#1f8a4c', pom: '#d7263d',
    lines: ["If the bow isn't symmetrical, it isn't Christmas.", 'I can wrap anything. I once wrapped a cloud.', 'Tape, paper, bow. The holy trinity.', 'Do not ask how I wrapped the round ones.'],
  },
  nutmeg: {
    name: 'Nutmeg', job: 'runner', hat: '#c8642a', tunic: '#6b3fa0', pom: '#fff6e0',
    lines: ["Can't talk. Carrying a very important bolt.", 'Ten thousand steps a day. Mostly in circles.', 'This gear is for you. No it isn’t. Yes it is. Busy!', 'I deliver parts faster than Santa delivers presents. Don’t tell him.'],
  },
  pipwick: {
    name: 'Pipwick', job: 'rider', hat: '#d7263d', tunic: '#2a5db0', pom: '#ffd27a',
    lines: ["I'm quality-checking the conveyor belt. From on top.", 'Riding the belt is not a job. It is a lifestyle.', 'Wheeee. I mean: inspection complete.', 'Next stop: the Workshop Wall!'],
  },
};
const SANTA_TAP = ['Back to work, elves. I’m checking it twice.', 'Ho ho ho! Make a wish below and watch them go.', 'Every toy here started as somebody’s wish.', 'My elves run on cocoa and good vibes.'];
const JOIN = {
  gumdrop: "I'll paint it!",
  widget: 'Test bench is warm!',
  toggle: 'Paper and bows ready!',
  nutmeg: 'Fetching parts!',
  pipwick: 'Belt is rolling!',
};
const FAIL_SANTA = [
  'That one fell apart on the bench. Shall we try it again, a little different?',
  'Even elves have off days. Try your wish again, friend.',
  'Hmm, the bolts wouldn’t hold. Tweak the wish and we’ll go again.',
];

// ── layouts: wide (desktop/tablet) and tall (phones) ─────
const LAYOUTS = {
  wide: {
    w: 1200, h: 420, benchW: 150,
    santa: { x: 600, y: 250, s: 1 }, holo: { x: 736, y: 44 }, win: { x: 470, y: 26, w: 260, h: 214 },
    belt: { y: 374, x0: 0, x1: 1110 }, chute: { x: 1160 }, floor: 330,
    st: { sprocket: { x: 112, y: 330 }, gumdrop: { x: 282, y: 330 }, widget: { x: 446, y: 330 }, toggle: { x: 788, y: 330 }, nutmeg: { x: 1004, y: 354, to: 884 } },
    santaBub: { x: 488, y: 70, side: 'l' }, gifts: 6,
  },
  tall: {
    w: 600, h: 560, benchW: 104,
    santa: { x: 288, y: 300, s: 0.94 }, holo: { x: 18, y: 84 }, win: { x: 190, y: 50, w: 196, h: 226 },
    belt: { y: 514, x0: 0, x1: 524 }, chute: { x: 566, s: 0.78 }, floor: 450,
    st: { sprocket: { x: 58, y: 458 }, gumdrop: { x: 166, y: 458 }, widget: { x: 434, y: 458 }, toggle: { x: 542, y: 458 } },
    santaBub: { x: 362, y: 112, side: 'r' }, gifts: 3,
  },
};

// ── drawing helpers ──────────────────────────────────────
const OL = '#14151c'; // outline, like the cartoon art
const cap = (d, w, fill) => `<path d="${d}" stroke="${OL}" stroke-width="${w + 5}" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const arm = (tool = '') => `${cap('M0,0 L0,22', 7, 'url(#ew-chrome-h)')}${tool}<circle cy="26" r="6.5" fill="#c9ced6" stroke="${OL}" stroke-width="2.4"/>`;
const TOOLS = {
  hammer: `<g>${cap('M0,24 L0,44', 3.5, '#a0662e')}<rect x="-11" y="40" width="22" height="10" rx="2.5" fill="#6b7280" stroke="${OL}" stroke-width="2.4"/></g>`,
  brush: `<g>${cap('M0,24 L0,31', 3, '#a0662e')}<rect x="-3.5" y="30" width="7" height="5" fill="#c9ced6" stroke="${OL}" stroke-width="1.6"/><path d="M-3.5,35 L3.5,35 L0,44 Z" class="ew-paint" stroke="${OL}" stroke-width="1.6"/></g>`,
  scanner: `<g><rect x="-7" y="22" width="14" height="18" rx="3.5" fill="#232838" stroke="${OL}" stroke-width="2.4"/><circle cy="35" r="2.6" fill="#2ff5d4" class="ew-led"/></g>`,
};

// part: 'all', 'body' (no arms) or 'arms' (only the arms, drawn above the bench and what's on it)
function elfSVG(id, part = 'all') {
  const c = CREW[id];
  const tool = c.job === 'builder' ? TOOLS.hammer : c.job === 'painter' ? TOOLS.brush : c.job === 'tester' ? TOOLS.scanner : '';
  const splats = c.job === 'painter' ? '<circle cx="-9" cy="-48" r="3" fill="#ffd27a"/><circle cx="8" cy="-34" r="2.4" fill="#2ff5d4"/><circle cx="12" cy="-55" r="2" fill="#7b5cff"/>' : '';
  const bow = c.job === 'wrapper' ? `<path d="M0,-64 L-9,-69 L-9,-59 Z M0,-64 L9,-69 L9,-59 Z" fill="#d7263d" stroke="${OL}" stroke-width="1.8"/>` : '';
  const pack = c.job === 'runner' ? `<rect x="-24" y="-66" width="10" height="26" rx="4" fill="#8a5a2b" stroke="${OL}" stroke-width="2"/>` : '';
  const antenna = c.job === 'tester' ? `<path d="M10,-18 L16,-34" stroke="${OL}" stroke-width="2.4"/><circle cx="16" cy="-35" r="3.4" fill="#2ff5d4" stroke="${OL}" stroke-width="1.8" class="ew-led"/>` : '';
  const arms = `<g transform="translate(-20,-62)"><g class="e-arm e-arm-l">${arm()}</g></g>
    <g transform="translate(20,-62)"><g class="e-arm e-arm-r">${arm(tool)}</g></g>`;
  if (part === 'arms') return `<g class="elf elf-${id}" data-elf="${id}"><g class="e-body">${arms}</g></g>`;
  return `<g class="elf elf-${id}" data-elf="${id}">
  <ellipse cx="0" cy="2" rx="26" ry="5" fill="#000" opacity=".28"/>
  <g class="e-body">
    <g transform="translate(-8,-24)"><g class="e-leg e-leg-l">${cap('M0,0 L0,16', 7, '#5b6170')}<ellipse cx="-1" cy="22" rx="9" ry="5" fill="#b5232f" stroke="${OL}" stroke-width="2.2"/><circle cx="-10" cy="18" r="2.6" fill="#ffd27a" stroke="${OL}" stroke-width="1.4"/></g></g>
    <g transform="translate(8,-24)"><g class="e-leg e-leg-r">${cap('M0,0 L0,16', 7, '#5b6170')}<ellipse cx="1" cy="22" rx="9" ry="5" fill="#b5232f" stroke="${OL}" stroke-width="2.2"/><circle cx="10" cy="18" r="2.6" fill="#ffd27a" stroke="${OL}" stroke-width="1.4"/></g></g>
    ${pack}
    <path d="M-16,-68 C-21,-52 -25,-38 -28,-22 L-21,-17 L-14,-22 L-7,-17 L0,-22 L7,-17 L14,-22 L21,-17 L28,-22 C25,-38 21,-52 16,-68 Z" fill="${c.tunic}" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M-12,-64 C-15,-50 -17,-40 -19,-28" stroke="#fff" stroke-opacity=".14" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${splats}
    <rect x="-25" y="-39" width="50" height="6" rx="2" fill="#22252f"/>
    <rect x="-5" y="-41" width="10" height="10" rx="1.5" fill="none" stroke="#ffd27a" stroke-width="2.4"/>
    <rect x="-7" y="-73" width="14" height="8" rx="2" fill="#5b6170" stroke="${OL}" stroke-width="2"/>
    ${bow}
    <g transform="translate(0,-88)"><g class="e-head">
      <path d="M-19,-3 L-41,-15 L-21,10 Z" fill="#b9bfc9" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-22,0 L-33,-8 L-22,5 Z" fill="#7d8592"/>
      <path d="M19,-3 L41,-15 L21,10 Z" fill="#b9bfc9" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/><path d="M22,0 L33,-8 L22,5 Z" fill="#7d8592"/>
      ${antenna}
      <circle r="22" fill="url(#ew-chrome)" stroke="${OL}" stroke-width="2.6"/>
      <path d="M-15,-14 Q0,-19 15,-14" stroke="#8a919c" stroke-width="1.6" fill="none"/>
      <circle cx="-17" cy="5" r="1.6" fill="#7d8592"/><circle cx="17" cy="5" r="1.6" fill="#7d8592"/>
      <circle cx="-13" cy="9" r="3.4" fill="#ff7aa2" opacity=".45"/><circle cx="13" cy="9" r="3.4" fill="#ff7aa2" opacity=".45"/>
      <rect x="-16" y="-9" width="32" height="14" rx="7" fill="#0c1020" stroke="${OL}" stroke-width="2"/>
      <g class="e-eyes"><circle cx="-7" cy="-2" r="6" fill="#2ff5d4" opacity=".22"/><circle cx="7" cy="-2" r="6" fill="#2ff5d4" opacity=".22"/><circle cx="-7" cy="-2" r="3.4" fill="#2ff5d4"/><circle cx="7" cy="-2" r="3.4" fill="#2ff5d4"/><circle cx="-6" cy="-3.2" r="1.1" fill="#fff"/><circle cx="8" cy="-3.2" r="1.1" fill="#fff"/></g>
      <path class="e-mouth" d="M-6,11 Q0,16 6,11" stroke="${OL}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M-24,-12 C-25,-38 -6,-58 27,-64 C14,-50 17,-32 24,-12 Z" fill="${c.hat}" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M-15,-20 C-14,-36 -2,-48 14,-55" stroke="#fff" stroke-opacity=".18" stroke-width="4" fill="none" stroke-linecap="round"/>
      <g transform="translate(27,-64)"><g class="e-pom"><circle r="6.5" fill="${c.pom}" stroke="${OL}" stroke-width="2.2"/></g></g>
      <rect x="-27" y="-19" width="54" height="11" rx="5.5" fill="#f4f1ea" stroke="${OL}" stroke-width="2.4"/>
    </g></g>
    ${part === 'all' ? arms : ''}
  </g>
</g>`;
}

// a workbench (top face, front, legs) and what's on it; local origin = the elf's feet
function bench(w) {
  const h = w / 2;
  return `<g class="bench">
    <rect x="${-h + 8}" y="-20" width="8" height="20" fill="#3b2414" stroke="${OL}" stroke-width="2"/><rect x="${h - 16}" y="-20" width="8" height="20" fill="#3b2414" stroke="${OL}" stroke-width="2"/>
    <path d="M${-h},-36 L${h},-36 L${h - 6},-30 L${-h + 6},-30 Z" fill="#b07a45" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="${-h + 6}" y="-30" width="${w - 12}" height="13" rx="2" fill="#7a4b26" stroke="${OL}" stroke-width="2.4"/>
    <path d="M${-h + 12},-24 L${h - 12},-24" stroke="#5a3519" stroke-width="2"/>
  </g>`;
}

const PROPS = {
  // a little toy robot being bonked into shape, with sparks
  builder: () => `<g transform="translate(46,-36)"><g class="p-toy">
      <rect x="-12" y="-24" width="24" height="20" rx="4" fill="#4aa3ff" stroke="${OL}" stroke-width="2.2"/><rect x="-8" y="-38" width="16" height="13" rx="3" fill="#ffd27a" stroke="${OL}" stroke-width="2.2"/>
      <circle cx="-3" cy="-32" r="1.8" fill="${OL}"/><circle cx="3" cy="-32" r="1.8" fill="${OL}"/><circle cx="-7" cy="-2" r="4" fill="#22252f"/><circle cx="7" cy="-2" r="4" fill="#22252f"/>
    </g><g transform="translate(-2,-30)"><g class="p-sparks">${[0, 50, 110, 160, 210, 300].map((a) => `<path d="M0,-7 L0,-15" transform="rotate(${a})" stroke="#ffd27a" stroke-width="2.6" stroke-linecap="round"/>`).join('')}<circle r="4" fill="#fff6e0"/></g></g>
    <g class="p-bits">${[[-10, '#4aa3ff'], [0, '#ffd27a'], [10, '#22252f']].map(([x, f]) => `<rect x="${x - 4}" y="-14" width="8" height="8" rx="2" fill="${f}" stroke="${OL}" stroke-width="1.6"/>`).join('')}</g></g>`,
  // a rocket getting its stripes
  painter: () => `<g transform="translate(38,-36)"><g class="p-rocket">
      <path d="M-11,0 L-11,-26 C-11,-40 0,-50 0,-50 C0,-50 11,-40 11,-26 L11,0 Z" fill="#f4f1ea" stroke="${OL}" stroke-width="2.2"/>
      <rect class="p-stripe" x="-11" y="-24" width="22" height="9" fill="#d7263d"/>
      <path d="M-11,0 L-11,-26 C-11,-40 0,-50 0,-50 C0,-50 11,-40 11,-26 L11,0 Z" fill="none" stroke="${OL}" stroke-width="2.2"/>
      <circle cy="-33" r="4" fill="#2ff5d4" stroke="${OL}" stroke-width="1.8"/><path d="M-11,-8 L-18,0 L-11,0 Z M11,-8 L18,0 L11,0 Z" fill="#d7263d" stroke="${OL}" stroke-width="1.8"/>
    </g><rect x="-36" y="-12" width="14" height="12" rx="2" fill="#6b7280" stroke="${OL}" stroke-width="2"/><rect x="-35" y="-12" width="12" height="4" class="ew-paint"/></g>`,
  // a toy that hops when tested, a scan beam and a tick
  tester: () => `<g transform="translate(42,-36)"><path class="p-beam" d="M8,-26 L-13,0 L13,0 Z" fill="#2ff5d4"/>
      <g class="p-hop"><rect x="-10" y="-20" width="20" height="20" rx="5" fill="#ff7aa2" stroke="${OL}" stroke-width="2.2"/><path d="M-6,-20 L-2,-28 L2,-20 M2,-20 L6,-28 L8,-20" fill="#ffd27a" stroke="${OL}" stroke-width="1.8"/><circle cx="-4" cy="-11" r="1.8" fill="${OL}"/><circle cx="4" cy="-11" r="1.8" fill="${OL}"/><path d="M-3,-6 Q0,-3 3,-6" stroke="${OL}" stroke-width="1.6" fill="none"/></g>
      <g transform="translate(0,-46)"><g class="p-tick"><circle r="9" fill="#1f9d55" stroke="${OL}" stroke-width="2"/><path d="M-4,0 L-1,3 L4,-3" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g></g>`,
  // a box that gets paper, ribbon and a bow
  wrapper: () => `<g transform="translate(0,-36)"><g class="p-box">
      <rect x="-20" y="-28" width="40" height="28" rx="2" fill="#c89a5b" stroke="${OL}" stroke-width="2.2"/>
      <rect class="p-paper" x="-20" y="-28" width="40" height="28" rx="2" fill="#d7263d"/>
      <rect class="p-rib" x="-3.5" y="-28" width="7" height="28" fill="#ffd27a"/><rect class="p-rib" x="-20" y="-17" width="40" height="6" fill="#ffd27a"/>
      <rect x="-20" y="-28" width="40" height="28" rx="2" fill="none" stroke="${OL}" stroke-width="2.2"/>
      <g transform="translate(0,-29)"><g class="p-bow"><path d="M0,0 C-6,-10 -16,-8 -12,-1 Z M0,0 C6,-10 16,-8 12,-1 Z" fill="#ffd27a" stroke="${OL}" stroke-width="1.8"/><circle r="3" fill="#ffd27a" stroke="${OL}" stroke-width="1.6"/></g></g>
    </g></g>`,
};

// a present on the belt; `elf` puts Pipwick on top of it
const present = (i, size, elf = '') => {
  const cols = [['#d7263d', '#ffd27a'], ['#1f9d55', '#fff6e0'], ['#2a5db0', '#ffd27a'], ['#7b5cff', '#2ff5d4'], ['#ffb627', '#d7263d'], ['#f4f1ea', '#d7263d']][i % 6];
  const s = size;
  return `<rect x="${-s / 2}" y="${-s}" width="${s}" height="${s}" rx="3" fill="${cols[0]}" stroke="${OL}" stroke-width="2.2"/>
    <rect x="-3" y="${-s}" width="6" height="${s}" fill="${cols[1]}"/><rect x="${-s / 2}" y="${-s * 0.6}" width="${s}" height="5" fill="${cols[1]}"/>
    <rect x="${-s / 2}" y="${-s}" width="${s}" height="${s}" rx="3" fill="none" stroke="${OL}" stroke-width="2.2"/>
    <path d="M0,${-s} C-5,${-s - 9} -13,${-s - 7} -9,${-s} Z M0,${-s} C5,${-s - 9} 13,${-s - 7} 9,${-s} Z" fill="${cols[1]}" stroke="${OL}" stroke-width="1.8"/>${elf}`;
};

function defs() {
  return `<defs>
    <linearGradient id="ew-chrome" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#f1f4f8"/><stop offset=".55" stop-color="#b9bfc9"/><stop offset="1" stop-color="#7d8592"/></linearGradient>
    <linearGradient id="ew-chrome-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e3e7ee"/><stop offset="1" stop-color="#8a919c"/></linearGradient>
    <radialGradient id="ew-tglow"><stop offset="0" stop-color="#2ff5d4" stop-opacity=".5"/><stop offset="1" stop-color="#2ff5d4" stop-opacity="0"/></radialGradient>
    <linearGradient id="ew-holo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2ff5d4" stop-opacity=".28"/><stop offset="1" stop-color="#2ff5d4" stop-opacity=".08"/></linearGradient>
  </defs>`;
}

function roomDefs() {
  return `<defs>
    <linearGradient id="ew-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1430"/><stop offset=".7" stop-color="#121a33"/><stop offset="1" stop-color="#0d1224"/></linearGradient>
    <linearGradient id="ew-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2416"/><stop offset="1" stop-color="#1c120b"/></linearGradient>
    <linearGradient id="ew-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a1c"/><stop offset="1" stop-color="#16244a"/></linearGradient>
    <linearGradient id="ew-aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2ff5d4" stop-opacity="0"/><stop offset=".4" stop-color="#2ff5d4" stop-opacity=".55"/><stop offset=".75" stop-color="#9b5cff" stop-opacity=".5"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></linearGradient>
    <radialGradient id="ew-glow"><stop offset="0" stop-color="#ffd59a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd59a" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// the room: drawn once into its own layer; the string lights and sparkles go with the moving things
function backdrop(L) {
  const { w, h, win, floor } = L;
  const bulbs = [[], [], [], [], []]; // five twinkle groups: five animations instead of one per bulb
  const n = Math.round(w / 62);
  const sag = (x) => 18 + Math.sin((x / w) * Math.PI) * 22;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w;
    bulbs[i % 5].push(`<circle cx="${x.toFixed(1)}" cy="${(sag(x) + 6).toFixed(1)}" r="5" fill="${['#ff3b30', '#ffd27a', '#2ff5d4', '#1f9d55', '#ff7aa2'][i % 5]}" stroke="${OL}" stroke-width="1.6"/>`);
  }
  const wire = `M0,18 Q${w / 2},${18 + 44} ${w},18`;
  const stars = Array.from({ length: 9 }, (_, i) => `<circle cx="${win.x + 18 + ((i * 53) % (win.w - 36))}" cy="${win.y + 22 + ((i * 37) % 70)}" r="${i % 3 ? 1.1 : 1.7}" fill="#fff" opacity=".8"/>`).join('');
  const sparkles = Array.from({ length: 3 }, (_, i) => {
    const x = (w * (i + 0.5)) / 3 + ((i * 37) % 40) - 20;
    const y = 70 + ((i * 61) % Math.max(60, floor - 200));
    return `<g transform="translate(${x.toFixed(0)},${y})"><path class="ew-twinkle" style="--i:${i}" d="M0,-6 L1.5,-1.5 L6,0 L1.5,1.5 L0,6 L-1.5,1.5 L-6,0 L-1.5,-1.5 Z" fill="#ffd59a"/></g>`;
  }).join('');
  const shelves = (x, y, sw) => `<g transform="translate(${x},${y})"><rect x="0" y="0" width="${sw}" height="7" rx="2" fill="#5a3519" stroke="${OL}" stroke-width="2"/>
      <rect x="10" y="-22" width="18" height="22" rx="3" fill="#2a5db0" stroke="${OL}" stroke-width="2"/><circle cx="${sw / 2}" cy="-11" r="11" fill="#d7263d" stroke="${OL}" stroke-width="2"/><path d="M${sw / 2 - 11},-11 L${sw / 2 + 11},-11" stroke="#ffd27a" stroke-width="2.4"/>
      <rect x="${sw - 34}" y="-16" width="24" height="16" rx="2" fill="#1f9d55" stroke="${OL}" stroke-width="2"/><circle cx="${sw - 28}" cy="0" r="3.5" fill="#22252f"/><circle cx="${sw - 16}" cy="0" r="3.5" fill="#22252f"/></g>`;
  const wide = L === LAYOUTS.wide;
  const room = `<rect width="${w}" height="${h}" fill="url(#ew-wall)"/>
    ${Array.from({ length: Math.round(w / 80) }, (_, i) => `<path d="M${i * 80 + 40},0 L${i * 80 + 40},${floor}" stroke="#fff" stroke-opacity=".03" stroke-width="2"/>`).join('')}
    <g class="ew-window">
      <path d="M${win.x},${win.y + win.h} L${win.x},${win.y + win.w / 2} A${win.w / 2},${win.w / 2} 0 0 1 ${win.x + win.w},${win.y + win.w / 2} L${win.x + win.w},${win.y + win.h} Z" fill="url(#ew-sky)" stroke="#3b2a55" stroke-width="10"/>
      <clipPath id="ew-winclip"><path d="M${win.x},${win.y + win.h} L${win.x},${win.y + win.w / 2} A${win.w / 2},${win.w / 2} 0 0 1 ${win.x + win.w},${win.y + win.w / 2} L${win.x + win.w},${win.y + win.h} Z"/></clipPath>
      <g clip-path="url(#ew-winclip)">${stars}
        <g class="ew-aurora"><path d="M${win.x - 40},${win.y + 70} C${win.x + 60},${win.y + 20} ${win.x + 140},${win.y + 110} ${win.x + win.w + 40},${win.y + 50} L${win.x + win.w + 40},${win.y + 80} C${win.x + 140},${win.y + 140} ${win.x + 60},${win.y + 50} ${win.x - 40},${win.y + 100} Z" fill="url(#ew-aur)"/></g>
        <circle cx="${win.x + win.w - 44}" cy="${win.y + 44}" r="14" fill="#f4f1ea" opacity=".9"/>
        <path d="M${win.x},${win.y + win.h - 30} Q${win.x + win.w * 0.3},${win.y + win.h - 60} ${win.x + win.w * 0.55},${win.y + win.h - 34} T${win.x + win.w},${win.y + win.h - 44} L${win.x + win.w},${win.y + win.h} L${win.x},${win.y + win.h} Z" fill="#dfe8f5" opacity=".85"/>
      </g>
      <path d="M${win.x + win.w / 2},${win.y} L${win.x + win.w / 2},${win.y + win.h} M${win.x},${win.y + win.w / 2 + 10} L${win.x + win.w},${win.y + win.w / 2 + 10}" stroke="#3b2a55" stroke-width="6"/>
    </g>
    <circle cx="${L.santa.x}" cy="${L.santa.y - 110}" r="${wide ? 190 : 150}" fill="url(#ew-glow)"/>
    ${wide ? shelves(40, 150, 150) + shelves(w - 210, 150, 150) : shelves(16, 250, 110) + shelves(w - 126, 250, 110)}
    <rect y="${floor}" width="${w}" height="${h - floor}" fill="url(#ew-floor)"/>
    <path d="M0,${floor} L${w},${floor}" stroke="#000" stroke-opacity=".5" stroke-width="3"/>
    ${Array.from({ length: 5 }, (_, i) => `<path d="M0,${floor + 12 + i * 18} L${w},${floor + 12 + i * 18}" stroke="#000" stroke-opacity=".18" stroke-width="2"/>`).join('')}
`;
  return { room, lights: `${sparkles}<path d="${wire}" stroke="#1d2a1d" stroke-width="3" fill="none"/>${bulbs.map((g, i) => `<g class="ew-bulb" style="--i:${i}">${g.join('')}</g>`).join('')}` };
}

function santaSVG(L) {
  const { x, y, s } = L.santa;
  const S = 230;
  const imgs = Object.keys(ART).map((k) => `<image class="s-pose s-${k}" data-pose="${k}" width="${S}" height="${S}" preserveAspectRatio="xMidYMax meet"/>`).join('');
  return `<g class="santa" transform="translate(${x - (S * s) / 2},${y - S * s}) scale(${s})" data-santa>
      <g class="s-flip"><g class="s-breathe">${imgs}</g></g>
    </g>
    <g transform="translate(${x},${y - 12}) scale(${s})" class="podium">
      <path d="M-104,0 L104,0 L92,${L === LAYOUTS.wide ? 92 : 62} L-92,${L === LAYOUTS.wide ? 92 : 62} Z" fill="#1d2133" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-104,0 L104,0" stroke="#2ff5d4" stroke-width="4" class="ew-edge"/>
      <rect x="-60" y="14" width="120" height="30" rx="6" fill="#0c1020" stroke="#2ff5d4" stroke-opacity=".5" stroke-width="2"/>
      <g class="ew-screen"><path d="M-48,29 L-30,29 L-24,20 L-16,38 L-10,29 L48,29" stroke="#2ff5d4" stroke-width="2.4" fill="none" stroke-linejoin="round"/></g>
      <path d="M0,-12 L3,-4 L11,-4 L5,1 L7,9 L0,4 L-7,9 L-5,1 L-11,-4 L-3,-4 Z" fill="#ffd27a" stroke="${OL}" stroke-width="1.8" transform="translate(-80,30)"/>
      <path d="M0,-12 L3,-4 L11,-4 L5,1 L7,9 L0,4 L-7,9 L-5,1 L-11,-4 L-3,-4 Z" fill="#ffd27a" stroke="${OL}" stroke-width="1.8" transform="translate(80,30)"/>
    </g>`;
}

function holoSVG(L) {
  const { x, y } = L.holo;
  const lines = Array.from({ length: 10 }, (_, i) => `<rect x="10" y="${30 + i * 13}" width="${40 + ((i * 47) % 70)}" height="5" rx="2.5" fill="#2ff5d4" opacity="${0.4 + (i % 3) * 0.2}"/><circle cx="${118}" cy="${32 + i * 13}" r="3" fill="${i % 4 ? '#2ff5d4' : '#ff7aa2'}" opacity=".8"/>`).join('');
  return `<g transform="translate(${x},${y})" class="holo"><g class="ew-holo">
      <ellipse cx="66" cy="118" rx="70" ry="14" fill="url(#ew-tglow)"/>
      <path d="M0,8 L130,0 L130,102 L0,110 Z" fill="url(#ew-holo)" stroke="#2ff5d4" stroke-width="2" stroke-opacity=".8"/>
      <clipPath id="ew-holoclip"><path d="M4,24 L126,18 L126,98 L4,104 Z"/></clipPath>
      <text x="12" y="20" font-size="11" font-weight="700" letter-spacing="1.5" fill="#bffaf0" font-family="ui-monospace, monospace">WISH LIST</text>
      <g clip-path="url(#ew-holoclip)"><g class="ew-scroll">${lines}</g></g>
      <g transform="translate(66,62) rotate(-12)"><g class="holo-stamp"><rect x="-54" y="-16" width="108" height="32" rx="5" fill="#0c1020" fill-opacity=".7" stroke="#1fdd7a" stroke-width="4"/><text text-anchor="middle" y="7" font-size="18" font-weight="800" fill="#1fdd7a" font-family="system-ui, sans-serif" letter-spacing="1">APPROVED</text></g></g>
    </g></g>`;
}

function beltSVG(L) {
  const { y, x0, x1 } = L.belt;
  const len = L.chute.x - x0 + 20; // into the chute
  const dur = (len / 55).toFixed(1); // about 55 units a second
  const n = L.gifts;
  const items = Array.from({ length: n }, (_, i) => `<g transform="translate(${x0 - 30},${y})"><g class="belt-item" style="--len:${len}px;--dur:${dur}s;--f:${(i / n).toFixed(3)};animation-delay:${(-(i / n) * dur).toFixed(2)}s">${present(i, 22 + ((i * 7) % 10))}</g></g>`).join('');
  const rider = `<g transform="translate(${x0 - 30},${y})"><g class="belt-item belt-rider" style="--len:${len}px;--dur:${dur}s;--f:0.42;animation-delay:${(-dur * 0.42).toFixed(2)}s">${present(4, 36, `<g transform="translate(0,-30) scale(.64)">${elfSVG('pipwick')}</g>`)}</g></g>`;
  const rollers = Array.from({ length: Math.ceil((x1 - x0) / 46) }, (_, i) => `<circle cx="${x0 + 20 + i * 46}" cy="${y + 13}" r="6" fill="#3a3f4d" stroke="${OL}" stroke-width="2"/>`).join('');
  const c = L.chute;
  return `<g class="belt">
      <rect x="${x0 - 10}" y="${y}" width="${x1 - x0 + 20}" height="26" rx="6" fill="#2a2f3d" stroke="${OL}" stroke-width="3"/>
      ${rollers}
      <path d="M${x0},${y + 3} L${x1},${y + 3}" stroke="#55607a" stroke-width="4" stroke-dasharray="14 10" class="ew-tread"/>
    </g>
    ${items}${rider}
    <g transform="translate(${c.x},${y + 26}) scale(${c.s || 1})" class="chute">
      <path d="M-40,0 L-40,-74 Q-40,-102 0,-102 Q40,-102 40,-74 L40,0 Z" fill="#0c1020" stroke="${OL}" stroke-width="3"/>
      <path d="M-40,0 L-40,-74 Q-40,-102 0,-102 Q40,-102 40,-74 L40,0" fill="none" stroke="#2ff5d4" stroke-width="4" class="ew-edge"/>
      <ellipse cx="0" cy="-40" rx="28" ry="40" fill="url(#ew-tglow)" class="ew-portal"/>
      <text text-anchor="middle" y="-82" font-size="10.5" font-weight="800" letter-spacing="1" fill="#bffaf0" font-family="system-ui, sans-serif">TO THE</text>
      <text text-anchor="middle" y="-69" font-size="10.5" font-weight="800" letter-spacing="1" fill="#bffaf0" font-family="system-ui, sans-serif">WALL</text>
      <circle class="chute-pop" cx="0" cy="-36" r="30" fill="none" stroke="#ffd27a" stroke-width="5"/>
    </g>
    <g class="hero-gift" opacity="0">${present(0, 34)}<path d="M-26,-44 L-20,-38 M26,-44 L20,-38 M0,-56 L0,-48" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/></g>`;
}

function stationSVG(id, p, L) {
  const c = CREW[id];
  if (c.job === 'runner') {
    const dist = p.to - p.x;
    return `<g transform="translate(${p.x + 48},${p.y})"><rect x="-26" y="-38" width="52" height="38" rx="3" fill="#7a4b26" stroke="${OL}" stroke-width="2.4"/><path d="M-26,-20 L26,-20 M-10,-38 L-10,0 M10,-38 L10,0" stroke="#5a3519" stroke-width="2"/><circle cx="-12" cy="-44" r="7" fill="#c9ced6" stroke="${OL}" stroke-width="2"/><circle cx="6" cy="-45" r="8" fill="#ffd27a" stroke="${OL}" stroke-width="2"/></g>
      <g transform="translate(${p.x},${p.y})" class="st st-${id}"><g class="walker" style="--wl:${dist}px">
        ${elfSVG(id)}
        <g class="w-gear" transform="translate(0,-44)"><g class="w-spin"><circle r="12" fill="#ffd27a" stroke="${OL}" stroke-width="2.4"/>${[0, 45, 90, 135].map((a) => `<rect x="-3.5" y="-16" width="7" height="32" rx="1.5" fill="#ffd27a" stroke="${OL}" stroke-width="2" transform="rotate(${a})"/>`).join('')}<circle r="12" fill="#ffd27a"/><circle r="4.5" fill="#b07a45" stroke="${OL}" stroke-width="2"/></g></g>
      </g></g>`;
  }
  return `<g transform="translate(${p.x},${p.y})" class="st st-${id}">${elfSVG(id, 'body')}${bench(L.benchW)}${PROPS[c.job]()}${elfSVG(id, 'arms')}</g>`;
}

// ── the scene ────────────────────────────────────────────
export function createScene(root, { reduced = false } = {}) {
  root.classList.add('ew');
  if (reduced) root.classList.add('ew-still');
  root.innerHTML = `<div class="ew-stage"><svg class="ew-bg" aria-hidden="true" focusable="false"></svg><svg class="ew-svg" aria-hidden="true" focusable="false"></svg><div class="ew-ui"></div></div>
    <div class="ew-hud" aria-hidden="true"><div class="ew-sign"><b>Santa’s Workshop</b> · <span data-ew-crew></span></div>
      <div class="ew-job" hidden><span class="ew-ticket" data-ew-ticket></span><ol class="ew-steps">${STEPS.map((s, i) => `<li data-step="${i}">${s}</li>`).join('')}</ol><div class="ew-bar"><span data-ew-bar></span></div></div></div>`;
  const bg = root.querySelector('.ew-bg');
  const svg = root.querySelector('.ew-svg');
  const ui = root.querySelector('.ew-ui');
  const stage = root.querySelector('.ew-stage');
  const hud = root.querySelector('.ew-hud');
  const job = hud.querySelector('.ew-job');
  let L = null;
  let name = '';
  let pose = 'list';
  let flip = false;
  let timers = [];
  let chatter = 0;
  let phase = 'idle';
  let jobInfo = null; // { short, step, lead }
  // The loops are CSS animations, but they're stepped at 20-24 frames a second (cartoon timing, "on twos") from one
  // clock instead of 60: a fraction of the work on a phone. Off screen the clock stops. Without getAnimations they
  // simply run as normal CSS.
  const FPS = () => window.__ewFps || (phase === 'idle' ? 20 : 24);
  let anims = [];
  let queued = false;
  let clock = 0;
  let lastNow = 0;
  let loop = 0;
  const born = new WeakMap();
  function collect() {
    queued = false;
    if (!svg.getAnimations || reduced) return;
    anims = svg.getAnimations({ subtree: true }).filter((a) => typeof CSSAnimation === 'undefined' || a instanceof CSSAnimation);
    for (const a of anims) {
      if (!born.has(a)) born.set(a, clock);
      if (a.playState === 'running') a.pause();
    }
  }
  const collectSoon = () => queued || ((queued = true), requestAnimationFrame(collect));
  function frame(now) {
    loop = requestAnimationFrame(frame);
    if (now - lastNow < 1000 / FPS() - 3) return;
    clock += Math.min(120, now - lastNow);
    lastNow = now;
    for (const a of anims) if (a.playState !== 'idle') a.currentTime = clock - born.get(a);
  }
  const startClock = () => loop || reduced || ((lastNow = performance.now()), (loop = requestAnimationFrame(frame)));
  const stopClock = () => (cancelAnimationFrame(loop), (loop = 0));
  const crewIds = () => Object.keys(L.st).concat('pipwick');
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => (timers.forEach(clearTimeout), (timers = []));

  function render() {
    const next = root.clientWidth < 640 ? 'tall' : 'wide';
    if (next === name) return place();
    name = next;
    L = LAYOUTS[name];
    svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    bg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    stage.style.aspectRatio = `${L.w} / ${L.h}`;
    const { room, lights } = backdrop(L);
    bg.innerHTML = roomDefs() + room;
    svg.innerHTML = defs() + lights + holoSVG(L) + santaSVG(L) + Object.entries(L.st).map(([id, p]) => stationSVG(id, p, L)).join('') + beltSVG(L);
    // name tags sit on the bench fronts (Nutmeg's on his parts crate)
    ui.innerHTML = Object.entries(L.st).map(([id, p]) => { const run = CREW[id].job === 'runner'; return `<button type="button" class="ew-tag" data-tag="${id}" aria-label="${CREW[id].name} the ${CREW[id].job}: tap for a line" style="left:${((p.x + (run ? 48 : 0)) / L.w) * 100}%;top:${((p.y - (run ? 14 : 22)) / L.h) * 100}%">${CREW[id].name}</button>`; }).join('') +
      `<button type="button" class="ew-tag ew-tag-santa" data-tag="santa" style="left:${(L.santa.x / L.w) * 100}%;top:${((L.santa.y + (name === 'wide' ? 64 : 40)) / L.h) * 100}%">Santa</button>`;
    root.querySelector('[data-ew-crew]').textContent = `${crewIds().length} elves on shift · tap one`;
    setPose(pose, flip, true);
    applyPhaseClasses();
    collectSoon();
  }
  function place() {
    // bubbles are re-anchored on resize
    ui.querySelectorAll('.ew-bub').forEach((b) => b._place?.());
  }

  // Santa's poses: only the images he's actually shown in get downloaded
  function setPose(p, mirror = false, force = false) {
    if (p === pose && mirror === flip && !force) return;
    pose = p;
    flip = mirror;
    svg.querySelectorAll('.s-pose').forEach((im) => {
      const on = im.dataset.pose === p;
      if (on && !im.getAttribute('href')) im.setAttribute('href', ART[p]);
      im.classList.toggle('on', on);
    });
    const f = svg.querySelector('.s-flip');
    if (f) f.setAttribute('transform', mirror ? 'translate(230,0) scale(-1,1)' : '');
  }
  // warm the poses a build will need once the scene is on screen (small: ~25 KB each)
  const warm = () => ['laptop', 'point', 'thumbs', 'cocoa'].forEach((k) => (new Image().src = ART[k]));

  // speech bubbles (HTML over the SVG so the text is crisp and wraps), anchored over the speaker's hat
  function say(who, text, ms = 4200) {
    if (!L) return;
    // one elf talks at a time (Santa can talk over them), so bubbles never pile up on a phone
    ui.querySelectorAll(who === 'santa' ? '.ew-bub[data-who="santa"]' : '.ew-bub:not([data-who="santa"])').forEach((x) => x.remove());
    const head = who === 'santa' ? null : svg.querySelector(`.elf-${who} .e-head`);
    if (who !== 'santa' && !head) return;
    const side = who === 'santa' ? L.santaBub.side : 't';
    const b = document.createElement('div');
    b.className = `ew-bub ew-bub-${side}`;
    b.dataset.who = who;
    b.textContent = text;
    ui.appendChild(b);
    const moving = who === 'pipwick' || who === 'nutmeg';
    b._place = () => {
      const W = stage.clientWidth;
      let x, y;
      if (head) {
        const r = head.getBoundingClientRect();
        const o = stage.getBoundingClientRect();
        x = r.left + r.width / 2 - o.left;
        y = r.top - o.top - 2;
      } else {
        const k = W / L.w;
        x = L.santaBub.x * k;
        y = L.santaBub.y * k;
      }
      if (side === 't') {
        const bw = b.offsetWidth;
        const c = Math.max(bw / 2 + 6, Math.min(W - bw / 2 - 6, x));
        b.style.setProperty('--tail', `${Math.max(-bw / 2 + 14, Math.min(bw / 2 - 14, x - c))}px`);
        x = c;
        y = Math.max(b.offsetHeight + 4, y);
      }
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
    };
    b._place();
    if (moving && !reduced) {
      const follow = () => b.isConnected && (b._place(), requestAnimationFrame(follow));
      requestAnimationFrame(follow);
    }
    requestAnimationFrame(() => b.classList.add('in'));
    if (ms) setTimeout(() => (b.classList.remove('in'), setTimeout(() => b.remove(), 300)), ms);
    return b;
  }

  function act(id, cls, ms) {
    const el = svg.querySelector(`.elf-${id}`)?.closest('.st') || svg.querySelector(`.belt-rider`);
    if (!el) return;
    el.classList.add(cls);
    collectSoon();
    if (ms) later(ms, () => (el.classList.remove(cls), collectSoon()));
  }

  function setStep(i, state = 'on') {
    job.hidden = false;
    hud.classList.add('busy');
    job.querySelectorAll('[data-step]').forEach((li) => {
      const n = Number(li.dataset.step);
      li.className = n < i || state === 'done' ? 'done' : n === i ? state : '';
    });
    job.querySelector('[data-ew-bar]').style.width = `${state === 'done' ? 100 : Math.round(((i + (state === 'on' ? 0.5 : 0)) / STEPS.length) * 100)}%`;
    if (jobInfo) jobInfo.step = i;
  }
  function applyPhaseClasses() {
    root.dataset.phase = phase;
    root.classList.toggle('ew-busy', ['building', 'testing', 'wrapping'].includes(phase));
    collectSoon();
  }
  function toIdle(after) {
    later(after, () => {
      phase = 'idle';
      jobInfo = null;
      applyPhaseClasses();
      job.hidden = true;
      hud.classList.remove('busy');
      setPose('list');
      svg.querySelector('.holo')?.classList.remove('stamped');
    });
  }

  // ── the director: real states in, animation out ──
  const api = {
    // POST /api/wish is in flight: the wish checker reads it
    reading(wish) {
      clearTimers();
      phase = 'reading';
      jobInfo = { short: shorten(wish), step: 0 };
      applyPhaseClasses();
      root.querySelector('[data-ew-ticket]').textContent = `“${jobInfo.short}”`;
      setStep(0);
      setPose('list');
      svg.querySelector('.holo')?.classList.remove('stamped');
      say('santa', `A new wish! “${jobInfo.short}” Let me read it…`, 0);
    },
    // the server said no: its own message is already one of Santa's kind lines
    refused(msg, kind = 'wish') {
      clearTimers();
      phase = 'refused';
      applyPhaseClasses();
      setStep(0, 'bad');
      setPose('cocoa');
      const shrugger = 'widget';
      act(shrugger, 'shrug', 2600);
      say(shrugger, kind === 'wish' ? 'Aww. Not this one.' : kind === 'quota' ? 'Out of build tickets!' : 'Hang on, the bench is jammed…', 3000);
      say('santa', msg, 9000);
      toIdle(9000);
    },
    // status 'building'; stage is the server's real step
    building(stage) {
      if (!jobInfo) jobInfo = { short: 'your wish', step: 0 };
      const step = stepOf(stage);
      if (phase !== 'building' && phase !== 'testing' && phase !== 'wrapping') {
        // first sight of the job: an elf picks it up, Santa points, the others join in
        phase = 'building';
        applyPhaseClasses();
        setStep(1);
        const lead = 'sprocket';
        jobInfo.lead = lead;
        setPose('point', L.st[lead].x < L.santa.x);
        act(lead, 'take', 1800);
        say(lead, `On it! “${jobInfo.short}”`, 5200);
        say('santa', 'Sprocket, that one’s yours! Everyone, lend a hand.', 4200);
        let t = 1800;
        for (const id of ['gumdrop', 'nutmeg', 'widget', 'toggle', 'pipwick'].filter((id) => id === 'pipwick' || L.st[id])) {
          later((t += 1300), () => say(id, JOIN[id], 3000));
        }
        later(4600, () => phase === 'building' && setPose('laptop'));
      }
      if (step === 2 && (jobInfo.step ?? 0) < 2) api.testing(stage === 'fixing');
      else if (step === 2 && stage === 'fixing' && !jobInfo.fixing) api.testing(true);
      else if (step === 3 && (jobInfo.step ?? 0) < 3) {
        // the quick test happened between two polls: show it, then the wrapping
        if ((jobInfo.step ?? 0) < 2) api.testing(), later(1300, () => phase === 'testing' && api.wrapping());
        else api.wrapping();
      }
    },
    testing(fixing = false) {
      phase = 'testing';
      applyPhaseClasses();
      setStep(2);
      if (fixing) {
        jobInfo.fixing = true;
        act('sprocket', 'take', 1800);
        say('sprocket', 'Found a bug. Bonk! Fixing it…', 4000);
      } else say(L.st.widget ? 'widget' : 'sprocket', 'Testing it… pressing every button!', 3800);
    },
    wrapping() {
      phase = 'wrapping';
      applyPhaseClasses();
      setStep(3);
      say('toggle', 'Wrapping it up with a perfect bow!', 3800);
    },
    // status 'done': play back any steps the poll missed, then Santa approves and the present rides to the Wall
    async done(title) {
      clearTimers();
      const from = jobInfo?.step ?? 1;
      const wait = (ms) => new Promise((r) => later(ms, r));
      if (from < 2) (api.testing(), await wait(1300));
      if (from < 3) (api.wrapping(), await wait(1300));
      phase = 'done';
      applyPhaseClasses();
      ui.querySelectorAll('.ew-bub').forEach((x) => x.remove());
      setStep(3, 'done');
      setPose('thumbs');
      svg.querySelector('.holo')?.classList.add('stamped');
      say('santa', `Approved! “${title}” is off to the Workshop Wall.`, 6500);
      await wait(900);
      launch();
      await wait(reduced ? 300 : 2600);
      setPose('gift');
      say('pipwick', 'Next stop: the Workshop Wall!', 2600);
      toIdle(6500);
    },
    // status 'failed' (or it took too long): no blame, a kind word and a shrug
    failed(msg) {
      clearTimers();
      phase = 'failed';
      applyPhaseClasses();
      setStep(Math.max(1, jobInfo?.step ?? 1), 'bad');
      setPose('cocoa');
      act('sprocket', 'shrug', 2800);
      act('sprocket', 'broke', 3200);
      say('sprocket', '…it fell apart. Sorry!', 3200);
      say('santa', msg || FAIL_SANTA[Math.floor(Math.random() * FAIL_SANTA.length)], 9000);
      toIdle(9500);
    },
    // a toy that's still building when the page gives up waiting
    slow(msg) {
      clearTimers();
      say('santa', msg, 8000);
      toIdle(8000);
    },
    destroy() {
      clearTimers();
      clearInterval(chatter);
      stopClock();
      io.disconnect();
      ro.disconnect();
    },
  };

  // the scene draws itself on first use if a wish arrives before it has scrolled into view
  for (const k of Object.keys(api)) {
    const fn = api[k];
    if (k !== 'destroy') api[k] = (...a) => (L || render(), fn(...a));
  }

  // the finished present hops from the wrapping bench onto the belt and rides into the Wall chute
  function launch() {
    const g = svg.querySelector('.hero-gift');
    const t = L.st.toggle;
    if (!g || !t) return;
    const y = L.belt.y;
    const pts = [
      [t.x, t.y - 36, 0.6, 0],
      [t.x + 30, y - 60, 1, 0.2],
      [t.x + 50, y, 1, 0.32],
      [L.chute.x - 30, y, 1, 0.86],
      [L.chute.x, y - 4, 0.3, 1],
    ];
    g.setAttribute('opacity', '1');
    if (reduced || !g.animate) {
      g.setAttribute('opacity', '0');
      pop();
      return;
    }
    const a = g.animate(pts.map(([x, yy, s, o]) => ({ transform: `translate(${x}px,${yy}px) scale(${s})`, offset: o })), { duration: 2400, easing: 'ease-in-out', fill: 'forwards' });
    a.onfinish = () => (g.setAttribute('opacity', '0'), a.cancel(), pop());
  }
  function pop() {
    const c = svg.querySelector('.chute');
    c?.classList.remove('popped');
    void c?.getBoundingClientRect();
    c?.classList.add('popped');
    collectSoon();
  }

  // tap an elf (or its name tag) for a line
  const lastLine = {};
  function tap(id) {
    if (id === 'santa') return say('santa', SANTA_TAP[(lastLine.santa = ((lastLine.santa ?? -1) + 1) % SANTA_TAP.length)], 3600);
    const c = CREW[id];
    if (!c) return;
    let i;
    do i = Math.floor(Math.random() * c.lines.length);
    while (c.lines.length > 1 && i === lastLine[id]);
    lastLine[id] = i;
    act(id, 'hop', 700);
    say(id, c.lines[i], 3600);
  }
  ui.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tag]');
    if (t) tap(t.dataset.tag);
  });
  svg.addEventListener('click', (e) => {
    const el = e.target.closest('[data-elf]');
    if (el) return tap(el.dataset.elf);
    if (e.target.closest('[data-santa]')) tap('santa');
  });

  // runs only while on screen; draws only when first near the screen
  let visible = false;
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      root.classList.toggle('ew-off', !visible);
      if (visible && !L) render(), warm();
      if (visible) startClock();
      else stopClock();
    },
    { rootMargin: '120px 0px' },
  );
  io.observe(root);
  root.classList.add('ew-off');
  const ro = new ResizeObserver(() => L && render());
  ro.observe(root);
  // now and then, an elf talks to itself (only when idle and on screen)
  if (!reduced)
    chatter = setInterval(() => {
      if (!visible || phase !== 'idle' || document.hidden || !L) return;
      const ids = crewIds();
      tap(ids[Math.floor(Math.random() * ids.length)]);
    }, 21000);
  return api;
}

function shorten(s, n = 34) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 10)).replace(/[,.;:!?-]+$/, '')}…`;
}
