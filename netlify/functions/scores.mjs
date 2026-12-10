import { getStore } from "@netlify/blobs";

const SCORES_KEY = "top";
const BOARD_SIZE = 10;
const MAX_NAME_LENGTH = 12;
const MAX_BODY_BYTES = 500;
const SECONDS_BETWEEN_SAVES = 5;

// A full 21x21 board minus the 3 cells the snake starts with,
// with every food eaten in bonus mode (worth 3).
const MAX_SCORE = (21 * 21 - 3) * 3;

function reply(body, status) {
    return new Response(JSON.stringify(body), {
        status: status || 200,
        headers: {
            "content-type": "application/json",
            "cache-control": "no-store"
        }
    });
}

function cleanName(raw) {
    if (typeof raw !== "string") {
        return "";
    }

    let name = raw.replace(/[\u0000-\u001f\u007f-\u009f<>]/g, "");
    name = name.replace(/\s+/g, " ").trim();

    return name.slice(0, MAX_NAME_LENGTH);
}

function publicScores(scores) {
    return scores.map(function (entry) {
        return { id: entry.id, name: entry.name, score: entry.score };
    });
}

function byScore(a, b) {
    if (b.score !== a.score) {
        return b.score - a.score;
    }

    return a.at - b.at;
}

// We only keep a hash of the IP, just enough to stop one person spamming saves.
async function hashIp(ip) {
    const bytes = new TextEncoder().encode("snake:" + ip);
    const digest = await crypto.subtle.digest("SHA-256", bytes);

    return Buffer.from(digest).toString("hex").slice(0, 32);
}

async function isRateLimited(store, ip) {
    if (!ip) {
        return false;
    }

    const key = "ip/" + (await hashIp(ip));
    const lastSave = await store.get(key, { type: "json" });
    const now = Date.now();

    if (lastSave && now - lastSave < SECONDS_BETWEEN_SAVES * 1000) {
        return true;
    }

    await store.setJSON(key, now);
    return false;
}

async function readBody(req) {
    const declaredLength = Number(req.headers.get("content-length"));

    if (declaredLength > MAX_BODY_BYTES) {
        return null;
    }

    const text = await req.text();

    if (text.length > MAX_BODY_BYTES) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch (error) {
        return null;
    }
}

async function saveScore(store, entry) {
    // Two people saving at once could overwrite each other, so only write if
    // the blob hasn't changed since we read it, and retry if it has.
    for (let attempt = 0; attempt < 5; attempt++) {
        const current = await store.getWithMetadata(SCORES_KEY, { type: "json" });

        let scores = [];
        if (current && Array.isArray(current.data)) {
            scores = current.data;
        }

        scores = scores.concat([entry]).sort(byScore).slice(0, BOARD_SIZE);

        let result;
        if (current) {
            result = await store.setJSON(SCORES_KEY, scores, { onlyIfMatch: current.etag });
        } else {
            result = await store.setJSON(SCORES_KEY, scores, { onlyIfNew: true });
        }

        if (result.modified) {
            return scores;
        }
    }

    return null;
}

export default async function handler(req, context) {
    const store = getStore({ name: "leaderboard", consistency: "strong" });

    if (req.method === "GET") {
        const scores = await store.get(SCORES_KEY, { type: "json" });
        return reply({ scores: publicScores(scores || []) });
    }

    if (req.method !== "POST") {
        return reply({ error: "Method not allowed" }, 405);
    }

    const body = await readBody(req);
    if (!body) {
        return reply({ error: "Bad request" }, 400);
    }

    let name = cleanName(body.name);
    const score = Number(body.score);

    if (!name) {
        name = "anonymous";
    }

    if (!Number.isInteger(score) || score < 1 || score > MAX_SCORE) {
        return reply({ error: "Bad score" }, 400);
    }

    if (await isRateLimited(store, context.ip)) {
        return reply({ error: "Slow down" }, 429);
    }

    const entry = {
        id: crypto.randomUUID(),
        name: name,
        score: score,
        at: Date.now()
    };

    const scores = await saveScore(store, entry);
    if (!scores) {
        return reply({ error: "Busy, try again" }, 503);
    }

    const index = scores.findIndex(function (s) {
        return s.id === entry.id;
    });

    let rank = null;
    let id = null;
    if (index !== -1) {
        rank = index + 1;
        id = entry.id;
    }

    return reply({ scores: publicScores(scores), rank: rank, id: id });
}

export const config = {
    path: "/api/scores"
};
