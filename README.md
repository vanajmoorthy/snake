# Snake

Snake game made by me.

Arrow keys or WASD to move, Esc to pause. Swipe on mobile.

Catching the gold mini snake earns you a ghost. Press Space (or tap the ghost button) to pass through yourself for 2.5 seconds.

## Running it locally

```
npm install
cp .env.example .env   # then fill in the two secrets
npm run dev
```

That starts `netlify dev` on http://localhost:8888 with the high scores function and a local copy of the scores storage.

Opening `index.html` directly works too, you just won't get global high scores.

## Tests

```
npm test
```

This opens the game in Chrome without a window and has a bot play a few games on a fake clock. After every frame it checks things like the snake having no gaps, the food never being on the snake or a bomb, and nothing jumping when it's drawn. It runs on every push in GitHub Actions too. On localhost the "test" button in the dev panel runs the same thing in the page.

## High scores

Scores are saved by a small Netlify function (`netlify/functions/scores.mjs`) into Netlify Blobs, so there's no database to set up. It needs `SCORE_SECRET` and `ADMIN_SECRET` set on Netlify (see `.env.example`).

Each game gets a signed token from `/api/scores/start` that has to come back with the score. A token works once, and the game has to have lasted at least 0.2 seconds per point. That stops scores being posted straight to the function, but not someone editing their score in the console and waiting it out.

The top 30 are kept and the top 10 shown. With `ADMIN_SECRET` you can list and delete them (see the comments in the function).
