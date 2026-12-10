# Snake

Snake game made by me.

Arrow keys or WASD to move, Space to pause. Swipe on mobile.

## Running it locally

```
npm install
npm run dev
```

That starts `netlify dev` on http://localhost:8888 with the high scores function and a local copy of the scores storage.

Opening `index.html` directly works too, you just won't get global high scores.

## High scores

Scores are saved by a small Netlify function (`netlify/functions/scores.mjs`) into Netlify Blobs, so there's no database to set up. Deploying the repo to Netlify is all it needs.
