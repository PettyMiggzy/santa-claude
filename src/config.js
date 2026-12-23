// ─────────────────────────────────────────────────────────────────────────────
//  Santa Claude AI: the one file to edit for token + links.
//  Used by the website AND by Santa's chat brain (server/santa.js), so whatever
//  you put here is what Santa will tell people. Leave a field '' if unknown.
// ─────────────────────────────────────────────────────────────────────────────

export const SITE = {
  name: 'Santa Claude AI',
  short: 'Santa Claude',
  ticker: '$SCLAUDE', // as written in the token itself, checked onchain data 2026-12-23
  chain: 'Solana',

  // The mint address, given by the owner on 2026-12-23 (community takeover, CTO).
  contractAddress: '7mYmWMVN53AyMfCVTf73W1GKFPyRzVmP7fd6xnxzpump',

  // Where to buy / track. {ca} is replaced with contractAddress.
  // Links that need the CA stay hidden until it is set.
  links: {
    buy: 'https://jup.ag/swap/SOL-{ca}',
    chart: 'https://dexscreener.com/solana/{ca}',
    explorer: 'https://solscan.io/token/{ca}',
    x: 'https://x.com/santaclaudax', // given by the owner on 2026-12-23
    telegram: 'https://t.me/santaclaudecto', // given by the owner on 2026-12-23
  },

  // ✸ Allowance: Santa's time, unlocked by holding $SCLAUDE. Daily allowance, resets 00:00 UTC.
  perks: {
    freeMessagesPerDay: 10, // no wallet
    walletCookiesPerDay: 25, // signed in, not holding (yet)
    tiers: [
      // daily cookie drop by $SCLAUDE held (1B supply). On 2026-12-23 one million was worth about $4, and a clip
      // costs us real money (100 cookies), so only the bigger bags reach one. Lower these if the price climbs.
      { name: 'Elf', emoji: '🧝', min: 1_000_000, cookies: 50 },
      { name: 'Reindeer', emoji: '🦌', min: 5_000_000, cookies: 120 },
      { name: 'North Pole VIP', emoji: '🎅', min: 10_000_000, cookies: 300 },
    ],
    cost: { message: 1, clip: 100 },
    clipsPerDay: 10, // for everyone together, so one busy day can't empty the AI account

    // Santa's Workshop: a visitor's wish becomes one small HTML game or card.
    workshop: {
      freeTries: 1, // per visitor, no wallet needed
      dailyBuilds: [
        // builds a day by $SCLAUDE held (signed in); the first tier that fits wins
        { min: 0, builds: 0 },
        { min: 1_000_000, builds: 1 },
        { min: 5_000_000, builds: 2 },
        { min: 10_000_000, builds: 5 },
      ],
      vipCost: 3, // a VIP build uses this many builds (it runs on the stronger model)
      extraBuildPrice: 1_000_000, // $SCLAUDE per extra build, sent to projectWallet
      projectWallet: '', // paste the project's Solana wallet here; extra builds stay off while empty
    },
    initialSupply: 1_000_000_000, // for the "burned so far" counter
  },

  // 🎅 The Nice List (Christmas Eve 2026): free, numbered, closes for good. Santa's live flight reads the names out.
  nice: {
    closesAt: '2026-12-25T05:00:00Z', // midnight on Christmas Eve in New York
    takeoff: '2026-12-24T10:00:00Z', // midnight at the first time zone on Earth
    landing: '2026-12-25T10:00:00Z', // midnight in Hawaii
    gold: 100, // the first 100 numbers get the gold card
    perPlace: 5, // names from one internet connection
    hidden: [], // numbers whose name should not be shown (they stay on the list as "a secret friend")
  },

  // 🧝 Santa's #1 Helper (/helper): the live AI host. A new spoken answer costs us under a cent; repeats are free.
  helper: {
    perDay: 10, // new answers a day for each visitor
    answersPerDay: 150, // new answers a day for everybody together (about $1.30)
    maxChars: 160,
    history: 24, // lines kept on screen
    maxQueueMs: 25_000, // with more than this waiting, she answers in the chat without voice
    model: 'claude-haiku-5-5', // about a second, and it keeps its manners with the awkward questions
    ttsModel: 'tts-gemini-3-8-flash',
    voice: 'Despina',
    wallet: '', // her public Solana address, for burn-to-talk; the burn part stays hidden while empty
  },
};

export function link(key) {
  const url = SITE.links[key] || '';
  if (!url) return '';
  if (url.includes('{ca}')) {
    if (!SITE.contractAddress) return '';
    return url.replaceAll('{ca}', SITE.contractAddress);
  }
  return url;
}
