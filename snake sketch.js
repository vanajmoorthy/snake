var COLS = 21;
var ROWS = 21;
var MAX_CELL = 30;
var START_SPEED = 6;
var MAX_SPEED = 12;
var SPEED_PER_FOOD = 0.2;
var HUD_HEIGHT = 52;
var SIDEBAR_WIDTH = 260;

var COLORS = {
    light: [46, 46, 46],
    dark: [37, 37, 37],
    snake: [240, 66, 58],
    head: [255, 84, 74],
    eye: [24, 24, 24],
    food: [29, 167, 234]
};

var s;
var food;
var scl = MAX_CELL;
var state = "ready";
var lastTime = 0;
var timeSinceStep = 0;
var bestScore = Number(localStorage.getItem("snake.best")) || 0;

var ui = {};

function setup() {
    ui.score = document.getElementById("score");
    ui.best = document.getElementById("best");
    ui.pause = document.getElementById("pause-btn");
    ui.overlay = document.getElementById("overlay");
    ui.finalScore = document.getElementById("final-score");
    ui.dieTitle = document.getElementById("die-title");

    var size = boardSize();
    var canvas = createCanvas(size, size);
    canvas.parent("board");
    frameRate(60);

    s = new Snake(COLS, ROWS);
    pickLocation();
    setState("ready");
    updateScore();

    bindKeys();
    bindButtons();
    bindSwipes();

    window.addEventListener("resize", onResize);

    document.addEventListener("visibilitychange", function () {
        if (document.hidden && state === "playing") {
            setState("paused");
        }
    });
}

function isWide() {
    return window.matchMedia("(min-aspect-ratio: 5/4) and (min-width: 640px)").matches;
}

// Fit a whole number of cells into whatever space the window gives us.
function boardSize() {
    var pad = 24;
    if (window.innerWidth < 500) {
        pad = 12;
    }

    var availableWidth = window.innerWidth - pad * 2;
    if (isWide()) {
        availableWidth -= SIDEBAR_WIDTH;
    }

    var availableHeight = window.innerHeight - pad * 2 - HUD_HEIGHT;
    var cell = Math.floor(Math.min(availableWidth, availableHeight) / COLS);

    scl = constrain(cell, 8, MAX_CELL);

    var size = scl * COLS;
    document.documentElement.style.setProperty("--board", size + "px");

    return size;
}

function onResize() {
    var size = boardSize();
    resizeCanvas(size, size);
}

function pickLocation() {
    var free = [];

    for (var x = 0; x < COLS; x++) {
        for (var y = 0; y < ROWS; y++) {
            if (!s.occupies(x, y)) {
                free.push({ x: x, y: y });
            }
        }
    }

    if (free.length === 0) {
        food = null;
    } else {
        food = random(free);
    }
}

function setState(next) {
    state = next;
    document.body.dataset.state = next;

    var canPause = next === "playing" || next === "paused";
    ui.pause.disabled = !canPause;
    ui.pause.classList.toggle("is-paused", next === "paused");

    if (next === "paused") {
        ui.pause.setAttribute("aria-label", "Resume");
    } else {
        ui.pause.setAttribute("aria-label", "Pause");
    }

    showOverlay(next);

    if (next === "playing") {
        lastTime = millis();
        timeSinceStep = 0;
    }
}

function showOverlay(name) {
    var panels = ui.overlay.querySelectorAll("[data-panel]");

    for (var i = 0; i < panels.length; i++) {
        panels[i].hidden = panels[i].dataset.panel !== name;
    }

    ui.overlay.hidden = name === "playing";
}

function startGame() {
    if (state === "dead") {
        s.reset();
        pickLocation();
        updateScore();
    }

    setState("playing");
}

function togglePause() {
    if (state === "playing") {
        setState("paused");
    } else if (state === "paused") {
        setState("playing");
    }
}

function turn(x, y) {
    if (state === "dead") {
        return;
    }

    s.dir(x, y);

    if (state === "ready" || state === "paused") {
        setState("playing");
    }
}

function die() {
    if (s.count > bestScore) {
        bestScore = s.count;
        localStorage.setItem("snake.best", bestScore);
    }

    updateScore();
    ui.finalScore.textContent = s.count;

    if (food) {
        ui.dieTitle.textContent = "I have diagnosed you with a big case of die.";
    } else {
        ui.dieTitle.textContent = "You filled the whole board. Respect.";
    }

    setState("dead");
    Leaderboard.onGameOver(s.count);
}

function updateScore() {
    ui.score.textContent = s.count;
    ui.best.textContent = Math.max(bestScore, s.count);
}

function draw() {
    if (state === "playing") {
        step();
    }

    drawGrid();
    drawFood();
    drawSnake();
}

// Rendering runs at 60fps, but the snake only moves a few times a second.
// It starts slow and speeds up a little with every food, up to a cap.
function stepTime() {
    var movesPerSecond = Math.min(MAX_SPEED, START_SPEED + s.count * SPEED_PER_FOOD);

    return 1000 / movesPerSecond;
}

function step() {
    var now = millis();
    timeSinceStep += now - lastTime;
    lastTime = now;

    if (timeSinceStep > stepTime() * 3) {
        timeSinceStep = stepTime();
    }

    while (timeSinceStep >= stepTime() && state === "playing") {
        timeSinceStep -= stepTime();

        var result = s.update(food);

        if (result === "dead") {
            die();
        } else if (result === "ate") {
            updateScore();
            pickLocation();

            if (!food) {
                die();
            }
        }
    }
}

function drawGrid() {
    noStroke();

    for (var x = 0; x < COLS; x++) {
        for (var y = 0; y < ROWS; y++) {
            if ((x + y) % 2 === 0) {
                fill(COLORS.light);
            } else {
                fill(COLORS.dark);
            }

            rect(x * scl, y * scl, scl, scl);
        }
    }
}

function drawFood() {
    if (!food) {
        return;
    }

    var size = scl * 0.7;

    fill(COLORS.food);
    ellipse(food.x * scl + scl / 2, food.y * scl + scl / 2, size, size);
}

function drawSnake() {
    var body = s.body;
    var pad = Math.max(1, Math.round(scl * 0.08));
    var size = scl - pad * 2;
    var radius = scl * 0.28;

    fill(COLORS.snake);

    for (var i = 0; i < body.length; i++) {
        var cell = body[i];
        rect(cell.x * scl + pad, cell.y * scl + pad, size, size, radius);

        if (i === body.length - 1) {
            continue;
        }

        // Fill the gap between this segment and the next one so the body is one piece.
        var next = body[i + 1];
        var x = Math.min(cell.x, next.x) * scl + pad;
        var y = Math.min(cell.y, next.y) * scl + pad;
        var w = size;
        var h = size;

        if (cell.x !== next.x) {
            w += scl;
        } else {
            h += scl;
        }

        rect(x, y, w, h);
    }

    drawHead(pad, size, radius);
}

function drawHead(pad, size, radius) {
    var head = s.head();
    var dir = s.direction;

    fill(COLORS.head);
    rect(head.x * scl + pad, head.y * scl + pad, size, size, radius);

    var centerX = head.x * scl + scl / 2;
    var centerY = head.y * scl + scl / 2;
    var forward = scl * 0.14;
    var spread = scl * 0.2;
    var eyeSize = Math.max(2, scl * 0.16);

    var eyeX = centerX + dir.x * forward;
    var eyeY = centerY + dir.y * forward;

    fill(COLORS.eye);
    ellipse(eyeX - dir.y * spread, eyeY + dir.x * spread, eyeSize, eyeSize);
    ellipse(eyeX + dir.y * spread, eyeY - dir.x * spread, eyeSize, eyeSize);
}

function isTyping(target) {
    return target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

function bindKeys() {
    var directions = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        w: [0, -1],
        s: [0, 1],
        a: [-1, 0],
        d: [1, 0]
    };

    window.addEventListener("keydown", function (e) {
        if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
            return;
        }

        var key = e.key;
        if (key.length === 1) {
            key = key.toLowerCase();
        }

        if (directions[key]) {
            e.preventDefault();
            turn(directions[key][0], directions[key][1]);
            return;
        }

        if (key === " " || key === "p" || key === "Escape") {
            e.preventDefault();

            if (state === "playing" || state === "paused") {
                togglePause();
            } else if (key === " ") {
                startGame();
            }

            return;
        }

        if (key === "Enter" && state === "dead" && !e.target.closest("button")) {
            e.preventDefault();
            startGame();
        }
    });
}

function bindButtons() {
    ui.pause.addEventListener("click", function () {
        togglePause();

        // Otherwise the next Space press would click the button again.
        ui.pause.blur();
    });

    document.getElementById("play-again").addEventListener("click", startGame);

    ui.overlay.addEventListener("click", function (e) {
        if (e.target.closest("button, input, form")) {
            return;
        }

        if (state === "ready" || state === "paused") {
            startGame();
        }
    });
}

// Swipe anywhere on the page. Turns fire mid-swipe, so you can chain them
// without lifting your finger.
function bindSwipes() {
    var threshold = 24;
    var start = null;

    document.addEventListener("touchstart", function (e) {
        if (e.touches.length !== 1) {
            start = null;
            return;
        }

        start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    document.addEventListener("touchmove", function (e) {
        // Stop the page itself from scrolling or pull-to-refreshing.
        if (!e.target.closest(".scroll")) {
            e.preventDefault();
        }

        if (!start) {
            return;
        }

        var touch = e.touches[0];
        var dx = touch.clientX - start.x;
        var dy = touch.clientY - start.y;

        if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
            return;
        }

        if (Math.abs(dx) > Math.abs(dy)) {
            turn(Math.sign(dx), 0);
        } else {
            turn(0, Math.sign(dy));
        }

        start = { x: touch.clientX, y: touch.clientY };
    }, { passive: false });

    document.addEventListener("touchend", function () {
        start = null;
    });
}
