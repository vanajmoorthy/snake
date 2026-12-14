var COLS = 21;
var ROWS = 21;
var MAX_CELL = 34;
var HUD_HEIGHT = 52;
var SIDEBAR_WIDTH = 260;

var START_SPEED = 7;
var MAX_SPEED = 10;
var TOP_SPEED_AT = 100;
// After that it keeps creeping up, slower, until LAST_SPEED at LAST_SPEED_AT foods.
var LAST_SPEED = 12;
var LAST_SPEED_AT = 200;

var MINI_LIFETIME = 10000;
// Tapping the ghost button takes longer than hitting Space, so touch screens get a bit more time.
// The start screen copy in index.html says these numbers too.
var GHOST_TIME = window.matchMedia("(pointer: coarse)").matches ? 3500 : 2500;
var GHOST_PAIR_AT = 90;
var TRAP_SIZE = 100;
var BONUS_TIME = 12000;
var BONUS_POINTS = 3;
var MINI_POINTS = 2;
var CUT_TAIL_AT = 120;
var CUT_TAIL_LENGTH = 4;

var SIX_SEVEN = 67;
var INFINITY_AT = 45;
var BOMBS_AT = 75;
var BOMB_LIFETIME = 9000;
var FOOD_RUNS_AT = 140;
var FOOD_MOVE_TIME = 3000;

var COLORS = {
    light: [46, 46, 46],
    dark: [37, 37, 37],
    snake: [240, 66, 58],
    stripe: [204, 50, 44],
    head: [255, 84, 74],
    eye: [24, 24, 24],
    food: [29, 167, 234],
    gold: [255, 196, 40],
    purple: [190, 130, 255],
    ghost: [150, 220, 255],
    grey: [150, 150, 150]
};

var s;
var food;
var eatenFood = null;
var scl = MAX_CELL;
var gridImage = null;
var snakeLayer = null;
var state = "ready";
var lastTime = 0;
var lastFrame = 0;
var timeSinceStep = 0;
var diedAt = 0;
var bestScore = Number(Store.get("snake.best")) || 0;

// Everything below gets reset at the start of each game.
var playTime = 0;
var foodsEaten = 0;
var nextMiniAt = 0;
var mini = null;
var miniEndsAt = 0;
var bonusEndsAt = 0;
var bonusSpan = BONUS_TIME;
var bombs = [];
var nextBombAt = 0;
var nextFoodMoveAt = 0;
var foodFrom = null;
var foodMovedAt = 0;
var sixSevenUntil = 0;
var ghosts = 0;
var ghostUntil = 0;

var ui = {};

function setup() {
    ui.board = document.getElementById("board");
    ui.score = document.getElementById("score");
    ui.best = document.getElementById("best");
    ui.pause = document.getElementById("pause-btn");
    ui.sound = document.getElementById("sound-btn");
    ui.ghost = document.getElementById("ghost-btn");
    ui.ghostCount = document.getElementById("ghost-count");
    ui.overlay = document.getElementById("overlay");
    ui.finalScore = document.getElementById("final-score");
    ui.dieTitle = document.getElementById("die-title");
    ui.bonusBar = document.getElementById("bonus-bar");

    var size = boardSize();
    var canvas = createCanvas(size, size);
    canvas.parent("board");
    frameRate(60);
    textFont("monospace");

    s = new Snake(COLS, ROWS);
    newGame();
    setState("ready");

    bindKeys();
    bindButtons();
    bindSwipes();
    bindDpad();
    updateSoundButton();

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

// The d-pad only shows on touch screens in the stacked layout. When it's hidden this is 0.
// The space kept above and below it comes from .dpad-wrap's padding in the CSS.
function dpadHeight() {
    var dpad = document.getElementById("dpad");
    if (!dpad.offsetHeight) {
        return 0;
    }

    var wrap = getComputedStyle(dpad.parentElement);
    return dpad.offsetHeight + parseFloat(wrap.paddingTop) + parseFloat(wrap.paddingBottom);
}

// The small note pinned to the bottom of the page. The board leaves room for it.
function promoHeight() {
    var promo = document.getElementById("promo");
    var height = promo ? promo.offsetHeight : 0;
    document.documentElement.style.setProperty("--promo", height + "px");
    return height;
}

// This fits a whole number of cells into whatever size window we get.
function boardSize() {
    var pad = 24;
    if (window.innerWidth < 500) {
        pad = 6;
    }

    var availableWidth = window.innerWidth - pad * 2;
    if (isWide()) {
        availableWidth -= SIDEBAR_WIDTH;
    }

    // The top is kept clear of the version dropdown. At the bottom the note's own padding
    // keeps the gap.
    var top = parseFloat(getComputedStyle(document.querySelector(".app")).paddingTop) || pad;
    var availableHeight = window.innerHeight - top - HUD_HEIGHT - dpadHeight() - promoHeight();
    var cell = Math.floor(Math.min(availableWidth, availableHeight) / COLS);

    scl = constrain(cell, 8, MAX_CELL);

    var size = scl * COLS;
    document.documentElement.style.setProperty("--board", size + "px");

    return size;
}

function onResize() {
    var size = boardSize();
    resizeCanvas(size, size);

    // The high scores are always showing in the wide layout.
    if (isWide()) {
        Leaderboard.close();
    }

    if (gridImage) {
        gridImage.remove();
        gridImage = null;
    }

    if (snakeLayer) {
        snakeLayer.remove();
        snakeLayer = null;
    }
}

function newGame() {
    s.reset();

    playTime = 0;
    timeSinceStep = 0;
    foodsEaten = 0;
    nextMiniAt = nextMiniScore(0);
    mini = null;
    eatenFood = null;
    bonusEndsAt = 0;
    bombs = [];
    foodFrom = null;
    sixSevenUntil = 0;
    ghosts = 0;
    ghostUntil = 0;

    Effects.clear();
    setBonusLook(false);
    setInfinityLook(false);
    pickLocation();
    updateScore();
}

function isFood(x, y) {
    return food && food.x === x && food.y === y;
}

function bombAt(x, y) {
    for (var i = 0; i < bombs.length; i++) {
        if (bombs[i].x === x && bombs[i].y === y) {
            return true;
        }
    }

    return false;
}

function isTaken(x, y) {
    if (s.occupies(x, y) || isFood(x, y) || bombAt(x, y)) {
        return true;
    }

    return mini !== null && mini.occupies(x, y);
}

// In infinity mode the shortest way between two cells might go over an edge.
function cellDistance(a, b) {
    var dx = Math.abs(a.x - b.x);
    var dy = Math.abs(a.y - b.y);

    if (s.wrap) {
        dx = Math.min(dx, COLS - dx);
        dy = Math.min(dy, ROWS - dy);
    }

    return dx + dy;
}

function freeCells(minDistanceFromHead) {
    var head = s.head();
    var cells = [];

    for (var x = 0; x < COLS; x++) {
        for (var y = 0; y < ROWS; y++) {
            var cell = { x: x, y: y };

            if (cellDistance(cell, head) >= minDistanceFromHead && !isTaken(x, y)) {
                cells.push(cell);
            }
        }
    }

    return cells;
}

function pickLocation() {
    food = null;
    foodFrom = null;
    nextFoodMoveAt = playTime + FOOD_MOVE_TIME;

    var cells = freeCells(0);
    if (cells.length > 0) {
        food = random(cells);
        return;
    }

    // If the mini snake is on the last free cells the food goes under its tail,
    // which moves off it next. If bombs are on them it waits for one to go.
    if (mini) {
        food = { x: mini.body[0].x, y: mini.body[0].y };
    }
}

function setState(next) {
    var newRun = next === "playing" && (state === "ready" || state === "dead");
    state = next;

    if (newRun) {
        Leaderboard.onGameStart();
    }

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

        if (bonusActive()) {
            Sound.startMusic();
        }
    } else {
        Sound.stopMusic();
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
        newGame();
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

// The way the snake will be going once its queued turns are taken. The joystick uses this.
function heading() {
    var last = s.turns.length > 0 ? s.turns[s.turns.length - 1] : s.direction;
    return [last.x, last.y];
}

function turn(x, y) {
    if (state === "dead") {
        return;
    }

    if (s.dir(x, y)) {
        Sound.play("turn", x, y);
    }

    if (state === "ready" || state === "paused") {
        setState("playing");
    }
}

function die(reason) {
    ghostUntil = 0;
    diedAt = millis();

    if (s.count > bestScore) {
        bestScore = s.count;
        Store.set("snake.best", bestScore);
    }

    updateScore();
    ui.finalScore.textContent = s.count;

    if (reason === "bomb") {
        ui.dieTitle.textContent = "Boom. That was a bomb, not food.";
    } else if (reason === "full") {
        ui.dieTitle.textContent = "You filled the whole board. Respect.";
    } else {
        ui.dieTitle.textContent = "I have diagnosed you with a big case of die.";
    }

    setState("dead");
    Sound.play("die");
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
    drawBombs();
    drawMini();
    drawSnake();

    var now = millis();
    var effectsTime = now - lastFrame;
    lastFrame = now;

    if (state === "paused") {
        effectsTime = 0;
    }

    Effects.draw(scl, effectsTime);
    updateBonusBar();
    updateGhostButton();
}

// Speed goes up by the same amount with each food until it reaches MAX_SPEED
// after TOP_SPEED_AT foods and stays there.
function stepTime() {
    var progress = Math.min(foodsEaten / TOP_SPEED_AT, 1);
    var movesPerSecond = START_SPEED + (MAX_SPEED - START_SPEED) * progress;

    if (foodsEaten > TOP_SPEED_AT) {
        var extra = Math.min((foodsEaten - TOP_SPEED_AT) / (LAST_SPEED_AT - TOP_SPEED_AT), 1);
        movesPerSecond = MAX_SPEED + (LAST_SPEED - MAX_SPEED) * extra;
    }

    return 1000 / movesPerSecond;
}

// Drawing will run at 60fps but the snakes will only move a few times a second.
function step() {
    var now = millis();
    var elapsed = Math.min(now - lastTime, 250);
    lastTime = now;

    playTime += elapsed;
    timeSinceStep += elapsed;

    while (timeSinceStep >= stepTime() && state === "playing") {
        timeSinceStep -= stepTime();
        moveMini();
        movePlayer();
    }

    if (state !== "playing") {
        return;
    }

    if (timeSinceStep >= stepTime() / 2) {
        s.takeTurn();
        planMini();
    }

    updateMini();
    updateBonus();
    updateBombs();
    moveFood();

    if (!food) {
        pickLocation();
    }
}

function movePlayer() {
    eatenFood = null;
    var result = s.update(food, ghostActive());

    if (result === "dead") {
        die("crash");
        return;
    }

    var head = s.head();

    if (bombAt(head.x, head.y)) {
        Effects.burst(head.x, head.y, 50);
        die("bomb");
        return;
    }

    if (mini && mini.occupies(head.x, head.y)) {
        catchMini("BONUS!");
    } else if (miniTrapped()) {
        catchMini("SURROUNDED!");
    }

    if (result === "ate") {
        eatFood();
    }
}

function eatFood() {
    foodsEaten++;

    var points = 1;
    if (bonusActive()) {
        points = BONUS_POINTS;
        Effects.burst(food.x, food.y, 8);
        Effects.float(food.x, food.y, "+" + points, COLORS.gold);
        Sound.play("bonusEat");
    } else {
        Sound.play("eat");
    }

    var before = s.count;
    s.count += points;
    updateScore();
    checkMilestones(before, s.count);

    eatenFood = food;

    if (s.body.length + s.growth >= COLS * ROWS) {
        die("full");
        return;
    }

    pickLocation();
}

function checkMilestones(before, after) {
    function reached(target) {
        return before < target && after >= target;
    }

    var head = s.head();

    if (reached(SIX_SEVEN)) {
        sixSevenUntil = playTime + 2500;
        Effects.float(10, 9, "6 7", COLORS.gold, true);
        Sound.play("sixSeven");
    }

    if (reached(INFINITY_AT)) {
        s.wrap = true;
        setInfinityLook(true);
        Effects.float(10, 9, "∞", COLORS.purple, true);
        Effects.float(10, 11, "walls are open", COLORS.purple);
        Sound.play("infinity");
    }

    if (reached(BOMBS_AT)) {
        nextBombAt = playTime + 1500;
        Effects.float(head.x, head.y, "bombs!", COLORS.snake);
    }

    if (reached(FOOD_RUNS_AT)) {
        Effects.float(head.x, head.y, "catch the food!", COLORS.food);
    }

    if (after >= nextMiniAt) {
        nextMiniAt = nextMiniScore(after);

        if (!mini) {
            spawnMini();
        }
    }
}

// From FOOD_RUNS_AT the food moves to a free cell next to it every few seconds.
// It won't move somewhere the bombs have closed in on every side.
function moveFood() {
    if (s.count < FOOD_RUNS_AT || !food || playTime < nextFoodMoveAt) {
        return;
    }

    nextFoodMoveAt = playTime + FOOD_MOVE_TIME;

    var options = [];
    var around = neighbours(food);

    for (var i = 0; i < around.length; i++) {
        var cell = around[i];

        if (!isTaken(cell.x, cell.y) && !boxedIn(cell)) {
            options.push(cell);
        }
    }

    if (options.length > 0) {
        foodFrom = food;
        foodMovedAt = playTime;
        food = random(options);
    }
}

function boxedIn(cell) {
    var around = neighbours(cell);

    for (var i = 0; i < around.length; i++) {
        if (!bombAt(around[i].x, around[i].y)) {
            return false;
        }
    }

    return true;
}

// The cells next to this one, going over the edges in infinity mode.
function neighbours(cell) {
    var around = [
        { x: cell.x + 1, y: cell.y },
        { x: cell.x - 1, y: cell.y },
        { x: cell.x, y: cell.y + 1 },
        { x: cell.x, y: cell.y - 1 }
    ];

    var cells = [];

    for (var i = 0; i < around.length; i++) {
        var next = around[i];

        if (s.wrap) {
            next.x = (next.x + COLS) % COLS;
            next.y = (next.y + ROWS) % ROWS;
        } else if (next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS) {
            continue;
        }

        cells.push(next);
    }

    return cells;
}
