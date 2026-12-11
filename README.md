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

## High scores

Scores are saved by a small Netlify function (`netlify/functions/scores.mjs`) into Netlify Blobs, so there's no database to set up. It needs `SCORE_SECRET` and `ADMIN_SECRET` set on Netlify (see `.env.example`).

Each game gets a signed token from `/api/scores/start` that has to come back with the score. A token works once, and the game has to have lasted at least 0.1 seconds per point. That stops scores being posted straight to the function, but not someone editing their score in the console and waiting it out.

To remove a score, grab its id from `GET /api/scores` and run:

```
curl -X DELETE -H "Authorization: Bearer $ADMIN_SECRET" "https://snake-vanajmoorthy.netlify.app/api/scores?id=<id>"
```
