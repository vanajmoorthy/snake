import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
    RegExpMatcher,
    TextCensor,
    englishDataset,
    englishRecommendedTransformers,
    fixedCharCensorStrategy
} from "obscenity";

const SCORES_KEY = "top";
const RECENT_KEY = "recent";
const BOARD_SIZE = 10;
// More are kept than shown so deleting a score lets the next one move up.
const KEPT_SIZE = 30;
const MAX_NAME_LENGTH = 12;
const MAX_BODY_BYTES = 1000;
const SECONDS_BETWEEN_SAVES = 5;

// Every save needs a token from /api/scores/start signed with SCORE_SECRET.
// A token will only work once and only if the game lasted long enough for the
// score. Real games take over 1000ms a point so this only slows down fake scores.
const MIN_MS_PER_POINT = 300;
const MAX_GAME_HOURS = 6;

// This is a full 21x21 board minus the 3 cells the snake starts with
// and every food eaten in bonus mode for 3 points each.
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

    // This drops control characters and invisible ones like zero-width spaces
    // and right-to-left overrides but keeps the joiner inside emoji like 👨‍👩‍👧.
    const chars = Array.from(raw.normalize("NFC"));
    let name = "";

    for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];

        if (ch === "<" || ch === ">") {
            continue;
        }

        if (isInvisible(ch) && !joinsEmoji(chars, i)) {
            continue;
        }

        name += ch;
    }

    // Allow at most two accents on one letter.
    name = name.replace(/(\p{M}{2})\p{M}+/gu, "$1");
    name = name.replace(/\s+/g, " ").trim();

    // This counts whole characters so an emoji doesn't get cut in half.
    return Array.from(name).slice(0, MAX_NAME_LENGTH).join("");
}

function isInvisible(ch) {
    return /[\p{Cc}\p{Cf}]/u.test(ch);
}

function isEmoji(ch) {
    return ch !== undefined && /\p{Extended_Pictographic}/u.test(ch);
}

// Some emoji have a variation selector after them so this looks one further back.
function joinsEmoji(chars, i) {
    if (chars[i] !== "\u200d") {
        return false;
    }

    let before = chars[i - 1];
    if (before === "\ufe0f") {
        before = chars[i - 2];
    }

    return isEmoji(before) && isEmoji(chars[i + 1]);
}

const swearRules = Object.assign({}, englishDataset.build(), englishRecommendedTransformers);
const swears = new RegExpMatcher(swearRules);
const censor = new TextCensor().setStrategy(fixedCharCensorStrategy("*"));

// Swear words are replaced with asterisks. If one only matches with the spaces
// removed, like "f u c k", the whole name is replaced.
function censorName(name) {
    if (swears.hasMatch(name)) {
        return censor.applyTo(name, swears.getAllMatches(name));
    }

    if (swears.hasMatch(name.replace(/[\s._-]+/g, ""))) {
        return name.replace(/\S/g, "*");
    }

    return name;
}

function isAdmin(req) {
    const admin = process.env.ADMIN_SECRET;
    const given = (req.headers.get("authorization") || "").replace(/^Bearer /, "");

    return Boolean(admin) && sameText(given, admin);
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

// Only a hash of the IP is stored. That's enough to rate limit saves.
async function hashIp(ip) {
    const bytes = new TextEncoder().encode("snake:" + ip);
    const digest = await crypto.subtle.digest("SHA-256", bytes);

    return Buffer.from(digest).toString("hex").slice(0, 32);
}

// If Netlify doesn't provide an IP, all those saves share one rate limit.
// Headers like x-forwarded-for aren't used because visitors can fake them.
function clientIp(context) {
    return context.ip || "unknown";
}

// One blob stores which games were already saved and when each IP last saved.
// Old entries are removed on every write so it stays small.
async function claimSave(store, gameId, ipKey) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const current = await store.getWithMetadata(RECENT_KEY, { type: "json" });
        const now = Date.now();
        const recent = pruneRecent(current ? current.data : null, now);

        if (recent.games[gameId]) {
            return "used";
        }

        if (recent.ips[ipKey]) {
            return "slow";
        }

        recent.games[gameId] = now;
        recent.ips[ipKey] = now;

        if (await writeRecent(store, current, recent)) {
            return "ok";
        }
    }

    return "busy";
}

// This undoes claimSave if the score didn't get saved so the player can retry.
async function releaseSave(store, gameId, ipKey) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const current = await store.getWithMetadata(RECENT_KEY, { type: "json" });
        if (!current) {
            return;
        }

        const recent = pruneRecent(current.data, Date.now());
        delete recent.games[gameId];
        delete recent.ips[ipKey];

        if (await writeRecent(store, current, recent)) {
            return;
        }
    }
}

function pruneRecent(data, now) {
    if (!data) {
        return { games: {}, ips: {} };
    }

    return {
        games: keepNewer(data.games, MAX_GAME_HOURS * 3600 * 1000, now),
        ips: keepNewer(data.ips, SECONDS_BETWEEN_SAVES * 1000, now)
    };
}

function keepNewer(times, maxAge, now) {
    const kept = {};

    for (const key in times) {
        if (now - times[key] < maxAge) {
            kept[key] = times[key];
        }
    }

    return kept;
}

async function writeRecent(store, current, recent) {
    let result;
    if (current) {
        result = await store.setJSON(RECENT_KEY, recent, { onlyIfMatch: current.etag });
    } else {
        result = await store.setJSON(RECENT_KEY, recent, { onlyIfNew: true });
    }

    return result.modified;
}

function sign(payload, secret) {
    return createHmac("sha256", secret).update(payload).digest("base64url");
}

function sameText(a, b) {
    const left = Buffer.from(a);
    const right = Buffer.from(b);

    return left.length === right.length && timingSafeEqual(left, right);
}

function makeToken(secret) {
    const payload = Buffer.from(JSON.stringify({
        game: crypto.randomUUID(),
        started: Date.now()
    })).toString("base64url");

    return payload + "." + sign(payload, secret);
}

// This returns the game id and start time or null if the token is forged or stale.
function readToken(token, secret) {
    if (typeof token !== "string") {
        return null;
    }

    const parts = token.split(".");
    if (parts.length !== 2 || !sameText(parts[1], sign(parts[0], secret))) {
        return null;
    }

    let game;
    try {
        game = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    } catch (error) {
        return null;
    }

    const age = Date.now() - game.started;
    if (!(age >= 0 && age < MAX_GAME_HOURS * 3600 * 1000)) {
        return null;
    }

    return game;
}

async function deleteScore(store, id) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const current = await store.getWithMetadata(SCORES_KEY, { type: "json" });

        if (!current || !Array.isArray(current.data)) {
            return false;
        }

        const scores = current.data.filter(function (entry) {
            return entry.id !== id;
        });

        if (scores.length === current.data.length) {
            return false;
        }

        const result = await store.setJSON(SCORES_KEY, scores, { onlyIfMatch: current.etag });
        if (result.modified) {
            return true;
        }
    }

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
    // Two people saving at once could overwrite each other so this only writes
    // if the blob hasn't changed since we read it and retries if it has.
    for (let attempt = 0; attempt < 5; attempt++) {
        const current = await store.getWithMetadata(SCORES_KEY, { type: "json" });

        let scores = [];
        if (current && Array.isArray(current.data)) {
            scores = current.data;
        }

        scores = scores.concat([entry]).sort(byScore).slice(0, KEPT_SIZE);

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
    const secret = process.env.SCORE_SECRET;
    const url = new URL(req.url);

    if (url.pathname.endsWith("/start")) {
        if (req.method !== "POST") {
            return reply({ error: "Method not allowed" }, 405);
        }

        if (!secret) {
            return reply({ error: "Scores aren't set up" }, 500);
        }

        return reply({ token: makeToken(secret) });
    }

    // You can remove a score by sending DELETE /api/scores?id=... with "Authorization: Bearer <ADMIN_SECRET>".
    if (req.method === "DELETE") {
        if (!isAdmin(req)) {
            return reply({ error: "Not allowed" }, 403);
        }

        const removed = await deleteScore(store, url.searchParams.get("id"));
        return reply({ removed: removed }, removed ? 200 : 404);
    }

    // Only the top BOARD_SIZE are shown. With the admin secret you get every
    // kept score, so you can delete ones that aren't on the board yet.
    if (req.method === "GET") {
        const scores = (await store.get(SCORES_KEY, { type: "json" })) || [];

        if (isAdmin(req)) {
            return reply({ scores: publicScores(scores) });
        }

        return reply({ scores: publicScores(scores.slice(0, BOARD_SIZE)) });
    }

    if (req.method !== "POST") {
        return reply({ error: "Method not allowed" }, 405);
    }

    const body = await readBody(req);
    if (!body) {
        return reply({ error: "Bad request" }, 400);
    }

    let name = censorName(cleanName(body.name));
    const score = Number(body.score);

    if (!name) {
        name = "anonymous";
    }

    if (!Number.isInteger(score) || score < 1 || score > MAX_SCORE) {
        return reply({ error: "Bad score" }, 400);
    }

    if (!secret) {
        return reply({ error: "Scores aren't set up" }, 500);
    }

    const game = readToken(body.token, secret);
    if (!game || Date.now() - game.started < score * MIN_MS_PER_POINT) {
        return reply({ error: "Bad score" }, 400);
    }

    // Each game can only get saved once and each IP can only save every few seconds.
    const ipKey = await hashIp(clientIp(context));
    const claim = await claimSave(store, game.game, ipKey);

    if (claim === "used") {
        return reply({ error: "Already saved" }, 409);
    }

    if (claim === "slow") {
        return reply({ error: "Slow down" }, 429);
    }

    if (claim === "busy") {
        return reply({ error: "Busy, try again" }, 503);
    }

    const entry = {
        id: crypto.randomUUID(),
        name: name,
        score: score,
        at: Date.now()
    };

    const scores = await saveScore(store, entry);
    if (!scores) {
        await releaseSave(store, game.game, ipKey);
        return reply({ error: "Busy, try again" }, 503);
    }

    const index = scores.findIndex(function (s) {
        return s.id === entry.id;
    });

    let rank = null;
    let id = null;
    if (index !== -1 && index < BOARD_SIZE) {
        rank = index + 1;
        id = entry.id;
    }

    return reply({ scores: publicScores(scores.slice(0, BOARD_SIZE)), rank: rank, id: id });
}

export const config = {
    path: ["/api/scores", "/api/scores/start"]
};
