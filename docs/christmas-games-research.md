# What people play at Christmas, and what to build next

Research notes for the Workshop Wall (December 2026). The sources are game-site rankings and download charts, not exact play counts, so treat them as direction, not data.

## What the evidence says

- **Puzzle games lead December charts.** Block Blast, a simple block puzzle, was the most downloaded game of December 2024, with Subway Surfers (an endless runner) second. Block puzzles were still strong in December 2025. ([Appfigures](https://www.appfigures.com/resources/insights/20250117?f=4), [Global Games Forum](https://www.globalgamesforum.com/ctv/top-grossing-mobile-games-of-december), [GameRefinery](https://www.gamerefinery.com/mobile-game-market-review-december-2025/))
- **On browser game sites the Christmas favourites are:** a downhill sled runner (Snow Rider 3D), a music toy (Blob Opera), a snowball fight (Winter Clash 3D), an elf factory tycoon game, and mystery or puzzle rooms. ([CrazyGames Christmas](https://www.crazygames.com/br/t/natal?crawl=true))
- **Other lists:** multiplayer snowball brawls, Christmas bubble shooters and simple touch-first rescue puzzles. Merge games, find-the-difference and dress-up games are also on these lists. ([Dinogame](https://dinogame.gg/blog/best-christmas-browser-games/), [itch.io Christmas tag](https://itch.io/misc/html5/tag-christmas))
- **Google's Santa Tracker** has run the same kind of games for years: drop presents down chimneys, snowball fights, elf jetpack and penguin dash. ([Google blog](https://blog.google/technology/families/santas-village-is-back-firing-on-all-candy-canes/), [The Star](https://www.thestar.com.my/tech/tech-news/2018/12/06/google-santa-village/))
- **People play more over the holidays.** In one industry survey, 80% of mobile gamers said they play more during the holidays. The players are whole families, so short, touch-first, one-thumb games work best. ([summary](https://de.slideshare.net/nicolaielmqvist/modern-mobilegamer-marketers-guide-to-holiday-trends))

## How the Wall lines up

| Popular kind | On the Wall now |
|---|---|
| Downhill sled runner | Sled Slalom |
| Endless runner | Gingerbread Dash |
| Bubble shooter | Bauble Burst |
| Drop presents down chimneys | Rooftop Drop |
| Snowball fight / fling | Snow Fort Siege |
| Elf factory | Elf Sorting Line |
| Logic puzzles | Slippery Rink, Tree Light Circuit |
| Jumper / climber | Penguin Peak |
| Herding / snake | Reindeer Roundup |
| Cards | 6 picked cards |

## Gaps worth building next (in order)

1. **Block puzzle, Christmas-themed.** This is the most played kind of casual game in December. Make an original design: presents of different shapes placed on a grid, with full rows clearing. Don't copy any branded falling-block game.
2. **Music toy.** Blob Opera-style toys are hugely shared at Christmas. Make an original version, for example a choir of singing snowmen you play by dragging, with carols as the backing track.
3. **Merge game.** Combine two identical ornaments into a bigger one, up to a star for the tree top. Keep the design original.
4. **Find the difference / hidden objects** in a cosy winter scene, with several hand-made scenes.
5. **Daily advent challenge.** One small game a day from 1 to 24 December, with today's door unlocked. This brings people back every day.

## Quality bar for any new pick

The games must be built on the Elf Kit (`server/kit/`). Source goes in `server/seeds/src/<slug>.js`, built with `node scripts/build-seeds.mjs` and checked with `node scripts/test-toy.cjs`. Then register the game in `PICKS` in `server/seeds.js` and run `node scripts/shoot-seeds.mjs <file>`.

A game only goes on the Wall if all of these are true:

- It plays with one thumb on a phone held upright.
- It has a first-minute hook.
- It gets harder in clear steps.
- It has at least one twist mechanic.
- It has juice on every action: particles, shake, sound.
- A bot plays it for over 60 seconds with zero errors.

Keep the Wall small: about 10 to 12 games plus 6 cards. Retire the weakest pick when a better one arrives.
