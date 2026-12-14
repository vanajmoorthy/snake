// Serves the game, opens it in Chrome and runs test/bot.js in the page.
// It uses the Chrome that's already installed, so there's nothing to download.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("..", import.meta.url));

const TYPES = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".svg": "image/svg+xml"
};

const server = createServer(async function (req, res) {
    let path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (path === "/") {
        path = "/index.html";
    }

    const file = normalize(join(root, path));

    try {
        if (!file.startsWith(root)) {
            throw new Error("outside the project");
        }

        const body = await readFile(file);
        res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
        res.end(body);
    } catch (error) {
        // The score server isn't running here, so the high scores just show as offline.
        res.writeHead(404);
        res.end();
    }
});

await new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", resolve);
});

const url = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ channel: "chrome", headless: true });
let failed = false;

try {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    const errors = [];

    page.on("pageerror", function (error) {
        errors.push(error.message);
    });

    await page.goto(url);
    await page.addScriptTag({ path: join(root, "test/bot.js") });

    const report = await page.evaluate(function () {
        return runBotTest();
    });

    for (const game of report.games) {
        console.log("game from " + game.from + " to " + game.to + " in " + game.seconds + "s" + (game.died ? ", died" : ""));
    }

    console.log("events: " + JSON.stringify(report.events));

    const problems = report.problems.concat(errors);

    if (problems.length > 0) {
        failed = true;
        console.log("\nproblems:");

        for (const problem of problems) {
            console.log("  " + problem);
        }
    } else {
        console.log("\nno problems");
    }
} finally {
    await browser.close();
    server.close();
}

if (failed) {
    process.exit(1);
}
