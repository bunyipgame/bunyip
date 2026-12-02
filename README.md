# BUNYIP · the daily trek

Name something Aussie. The rarer your answer, the further you drive.

Play it at **https://bunyipgame.github.io/bunyip/**

A fan-made Australian rarity word game. Each trek has 7 prompts and 20 seconds per answer. Obvious answers score low; rare ones score high. A perfect trek is 700 points, or 7,000 km.

## Tiers

| Tier | Points |
| --- | ---: |
| Tourist Trap | 10 |
| Bit Cute | 15 |
| Local | 30 |
| Little Rippa | 55 |
| Fair Dinkum | 80 |
| One in a Bunyip | 100 |

Your streak, best score and today's daily result are saved in your browser. They stay on your device.


## Install as an app

The site is a Progressive Web App.

**iPhone:** in Safari, open the game, tap the Share button, then **Add to Home Screen**. Bunyip opens in its own window, and a day’s trek still works if you’re offline.

**Android:** Chrome will offer an **Install** button, or use the browser menu’s install option.

## Daily leaderboard (optional)


The board is off until it is configured. To turn it on:

1. Create a free [Supabase](https://supabase.com) project.
2. Open **SQL Editor**, paste the contents of `supabase.sql`, and run it.
3. Copy the project **URL** and the **anon public** key from **Project Settings → API**.
4. Put them in `config.js`:

```js
window.BUNYIP_CONFIG = {
  SUPABASE_URL: 'https://YOUR_PROJECT.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_ANON_KEY'
};
```

5. Commit and push `config.js`. The board appears on the home and daily-result screens. Posting a score is optional. The anon key is safe to ship in the page (row-level security in `supabase.sql` limits what it can do), but do not put the service-role key in this file.

## Local build

```bash
python3 src/build.py
```

That writes `index.html` and copies `config.js` at the repo root (and, in the original dev folder, to `../bunyip/` for the Playwright tests).

```bash
# from the original dev tree:
python3 -m playwright install chromium   # once
python3 src/test_game.py
```

Source lives in `src/`. Rarity tiers are editorial estimates; all answers are real Australian animals, places, plants, foods, PMs and slang.
