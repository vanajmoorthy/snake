var COLS = 21;
var ROWS = 21;
var MAX_CELL = 40;
var HUD_HEIGHT = 52;
var SIDEBAR_WIDTH = 260;

var START_SPEED = 6;
var MAX_SPEED = 9.5;
var TOP_SPEED_AT = 70;

var MINI_LIFETIME = 10000;
var TRAP_SIZE = 80;
var BONUS_TIME = 12000;
var BONUS_POINTS = 3;

var SIX_SEVEN = 67;
var INFINITY_AT = 45;
var BOMBS_AT = 75;
var BOMB_LIFETIME = 9000;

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
    grey: [150, 150, 150]
};

var s;
var food;
var scl = MAX_CELL;
var gridImage = null;
var state = "ready";
var lastTime = 0;
var timeSinceStep = 0;
var bestScore = Number(localStorage.getItem("snake.best")) || 0;

// Everything below gets reset at the start of each game.
var playTime = 0;
var foodsEaten = 0;
var nextMiniAt = 0;
var mini = null;
var miniEndsAt = 0;
var miniTimer = 0;
var bonusEndsAt = 0;
var infinity = false;
var bombs = [];
var nextBombAt = 0;
var sixSevenUntil = 0;

var ui = {};

function setup() {
    ui.board = document.getElementById("board");
    ui.score = document.getElementById("score");
    ui.best = document.getElementById("best");
    ui.pause = document.getElementById("pause-btn");
    ui.sound = document.getElementById("sound-btn");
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

    if (gridImage) {
        gridImage.remove();
        gridImage = null;
    }
}

// ---------- game state ----------

function newGame() {
    s.reset();

    playTime = 0;
    foodsEaten = 0;
    nextMiniAt = nextMiniScore(0);
    mini = null;
    bonusEndsAt = 0;
    infinity = false;
    bombs = [];
    sixSevenUntil = 0;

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

function freeCells(minDistanceFromHead) {
    var head = s.head();
    var cells = [];

    for (var x = 0; x < COLS; x++) {
        for (var y = 0; y < ROWS; y++) {
            var distance = Math.abs(x - head.x) + Math.abs(y - head.y);

            if (distance >= minDistanceFromHead && !isTaken(x, y)) {
                cells.push({ x: x, y: y });
            }
        }
    }

    return cells;
}

function pickLocation() {
    food = null;

    var cells = freeCells(0);
    if (cells.length > 0) {
        food = random(cells);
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
        timeSinceStep = 0;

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

function turn(x, y) {
    if (state === "dead") {
        return;
    }

    s.dir(x, y);

    if (state === "ready" || state === "paused") {
        setState("playing");
    }
}

function die(reason) {
    if (s.count > bestScore) {
        bestScore = s.count;
        localStorage.setItem("snake.best", bestScore);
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

// ---------- loop ----------

function draw() {
    if (state === "playing") {
        step();
    }

    drawGrid();
    drawFood();
    drawBombs();
    drawMini();
    drawSnake();
    Effects.draw(scl);
    updateBonusBar();
}

// Speed increases quickly at first, then more slowly until it reaches MAX_SPEED
// after TOP_SPEED_AT foods and stays there.
function stepTime() {
    var t = Math.min(foodsEaten / TOP_SPEED_AT, 1);
    var progress = 1 - Math.pow(1 - t, 1.5);
    var movesPerSecond = START_SPEED + (MAX_SPEED - START_SPEED) * progress;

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
        movePlayer();
    }

    if (state !== "playing") {
        return;
    }

    updateMini(elapsed);
    updateBonus();
    updateBombs();
}

function movePlayer() {
    var result = s.update(food);

    if (result === "dead") {
        die("crash");
        return;
    }

    var head = s.head();

    if (bombAt(head.x, head.y)) {
        Effects.burst(head.x, head.y, 90);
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
        Effects.burst(food.x, food.y, 18);
        Effects.float(food.x, food.y, "+" + points, COLORS.gold);
        Sound.play("bonusEat");
    } else {
        Sound.play("eat");
    }

    var before = s.count;
    s.count += points;
    updateScore();
    checkMilestones(before, s.count);

    pickLocation();
    if (!food) {
        die("full");
    }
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
        infinity = true;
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

    if (after >= nextMiniAt) {
        nextMiniAt = nextMiniScore(after);

        if (!mini && !bonusActive()) {
            spawnMini();
        }
    }
}

// ---------- mini snake + bonus mode ----------

// The mini snake will show up at 10 and 30 and then every 15 from 45 onwards.
function nextMiniScore(score) {
    if (score < 10) {
        return 10;
    }

    if (score < 30) {
        return 30;
    }

    return 45 + (Math.floor((score - 45) / 15) + 1) * 15;
}

function spawnMini() {
    var cells = shuffle(freeCells(7));
    var cell = null;

    // This makes sure it won't get dropped into a pocket you've already closed off.
    for (var i = 0; i < cells.length && !cell; i++) {
        mini = new MiniSnake(cells[i].x, cells[i].y, COLS, ROWS);

        if (!miniTrapped()) {
            cell = cells[i];
        }
    }

    if (!cell) {
        mini = null;
        return;
    }

    miniEndsAt = playTime + MINI_LIFETIME;
    miniTimer = 0;

    Effects.float(cell.x, cell.y, "catch it!", COLORS.gold);
    Sound.play("spawn");
}

function updateMini(elapsed) {
    if (!mini) {
        return;
    }

    if (playTime >= miniEndsAt) {
        var head = mini.head();
        Effects.float(head.x, head.y, "it got away", COLORS.grey);
        Sound.play("escape");
        mini = null;
        return;
    }

    miniTimer += elapsed;

    // The mini snake will always move at the same speed as you.
    while (miniTimer >= stepTime()) {
        miniTimer -= stepTime();

        mini.move(function (x, y) {
            return s.occupies(x, y) || isFood(x, y) || bombAt(x, y);
        }, s.head());

        if (miniTrapped()) {
            catchMini("SURROUNDED!");
            return;
        }
    }
}

// The mini snake counts as caught when your body and the walls enclose it in a
// small area. This flood fills from its head with only your body as a barrier
// and stops once the area is too big. The area also has to be the smaller side
// so a long snake splitting the board in two doesn't trap it by accident.
function miniTrapped() {
    if (!mini) {
        return false;
    }

    var start = mini.head();
    var seen = {};
    var queue = [start];
    seen[start.x + "," + start.y] = true;
    var size = 0;
    var free = COLS * ROWS - s.body.length;

    while (queue.length > 0) {
        var cell = queue.pop();
        size++;

        if (size > TRAP_SIZE || size * 2 >= free) {
            return false;
        }

        var around = [
            { x: cell.x + 1, y: cell.y },
            { x: cell.x - 1, y: cell.y },
            { x: cell.x, y: cell.y + 1 },
            { x: cell.x, y: cell.y - 1 }
        ];

        for (var i = 0; i < around.length; i++) {
            var next = around[i];

            if (s.wrap) {
                next.x = (next.x + COLS) % COLS;
                next.y = (next.y + ROWS) % ROWS;
            } else if (next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS) {
                continue;
            }

            var key = next.x + "," + next.y;
            if (!seen[key] && !s.occupies(next.x, next.y)) {
                seen[key] = true;
                queue.push(next);
            }
        }
    }

    return true;
}

function catchMini(label) {
    var head = mini.head();

    Effects.burst(head.x, head.y, 120);
    Effects.float(head.x, head.y, label, COLORS.gold, true);
    Sound.play("caught");

    mini = null;
    s.growth += 2;
    bonusEndsAt = playTime + BONUS_TIME;

    setBonusLook(true);
    Sound.startMusic();

    ui.board.classList.remove("pop");
    void ui.board.offsetWidth;
    ui.board.classList.add("pop");
}

function bonusActive() {
    return bonusEndsAt > playTime;
}

function updateBonus() {
    if (bonusEndsAt === 0) {
        return;
    }

    if (!bonusActive()) {
        bonusEndsAt = 0;
        setBonusLook(false);
        Sound.stopMusic();
        Sound.play("bonusOver");
        return;
    }

    Sound.setHurry(bonusEndsAt - playTime < 3000);
}

function updateBonusBar() {
    if (bonusEndsAt === 0) {
        return;
    }

    var left = Math.max(0, bonusEndsAt - playTime) / BONUS_TIME;
    ui.bonusBar.style.width = (left * 100) + "%";
}

function setBonusLook(on) {
    document.body.classList.toggle("bonus", on);
    document.getElementById("badge-bonus").hidden = !on;
}

function setInfinityLook(on) {
    document.body.classList.toggle("infinity", on);
    document.getElementById("badge-infinity").hidden = !on;
}

// ---------- bombs ----------

function maxBombs() {
    return Math.min(4, 1 + Math.floor((s.count - BOMBS_AT) / 20));
}

function updateBombs() {
    if (s.count < BOMBS_AT) {
        return;
    }

    for (var i = bombs.length - 1; i >= 0; i--) {
        if (playTime >= bombs[i].endsAt) {
            bombs.splice(i, 1);
        }
    }

    if (playTime < nextBombAt || bombs.length >= maxBombs()) {
        return;
    }

    var cells = freeCells(5);
    if (cells.length > 0) {
        var cell = random(cells);

        bombs.push({
            x: cell.x,
            y: cell.y,
            bornAt: playTime,
            endsAt: playTime + BOMB_LIFETIME
        });
    }

    nextBombAt = playTime + random(2500, 5000);
}

// ---------- drawing ----------

// The checkerboard never changes so it gets drawn once and reused every frame.
function drawGrid() {
    if (!gridImage) {
        gridImage = createGraphics(width, height);
        gridImage.noStroke();

        for (var x = 0; x < COLS; x++) {
            for (var y = 0; y < ROWS; y++) {
                if ((x + y) % 2 === 0) {
                    gridImage.fill(COLORS.light);
                } else {
                    gridImage.fill(COLORS.dark);
                }

                gridImage.rect(x * scl, y * scl, scl, scl);
            }
        }
    }

    image(gridImage, 0, 0);
    noStroke();
}

function drawFood() {
    if (!food) {
        return;
    }

    var size = scl * 0.7;

    fill(COLORS.food);
    ellipse(food.x * scl + scl / 2, food.y * scl + scl / 2, size, size);
}

// Things about to disappear will blink for their last couple of seconds.
function blinkedOut(timeLeft, warning) {
    return timeLeft < warning && Math.floor(timeLeft / 150) % 2 === 0;
}

function drawBombs() {
    for (var i = 0; i < bombs.length; i++) {
        var bomb = bombs[i];

        if (blinkedOut(bomb.endsAt - playTime, 1500)) {
            continue;
        }

        var grow = Math.min(1, (playTime - bomb.bornAt) / 250);
        var centerX = bomb.x * scl + scl / 2;
        var centerY = bomb.y * scl + scl / 2;
        var size = scl * 0.72 * grow;
        var pulse = 0.5 + 0.5 * Math.sin(millis() / 120);

        fill(240, 66, 58, 40 + pulse * 50);
        ellipse(centerX, centerY, size * 1.45, size * 1.45);

        fill(12);
        ellipse(centerX, centerY, size, size);

        fill(255, 255, 255, 90);
        ellipse(centerX - size * 0.18, centerY - size * 0.18, size * 0.22, size * 0.22);

        // This draws the fuse spark.
        fill(255, 150 + pulse * 100, 40);
        ellipse(centerX + size * 0.32, centerY - size * 0.38, scl * 0.18 * grow, scl * 0.18 * grow);
    }
}

function drawMini() {
    if (!mini || blinkedOut(miniEndsAt - playTime, 2000)) {
        return;
    }

    var body = mini.body;
    var pad = Math.max(2, Math.round(scl * 0.22));

    fill(COLORS.gold);

    for (var i = 0; i < body.length; i++) {
        drawSegment(body, i, pad, scl * 0.2, 0);
    }

    var head = mini.head();
    var eye = Math.max(2, scl * 0.1);

    fill(COLORS.eye);
    ellipse(head.x * scl + scl * 0.4, head.y * scl + scl * 0.45, eye, eye);
    ellipse(head.x * scl + scl * 0.6, head.y * scl + scl * 0.45, eye, eye);
}

function isNeighbour(cell, other) {
    if (!other) {
        return false;
    }

    // Stacked segments or ones wrapped around the edge won't count as touching.
    return Math.abs(cell.x - other.x) + Math.abs(cell.y - other.y) === 1;
}

// Each segment extends to touch the segments next to it so the body looks like
// one piece. Only corners with no neighbouring segment on either side are rounded.
function drawSegment(body, index, pad, radius, offset) {
    var cell = body[index];
    var up = false;
    var down = false;
    var left = false;
    var right = false;

    var neighbours = [body[index - 1], body[index + 1]];

    for (var i = 0; i < neighbours.length; i++) {
        var other = neighbours[i];

        if (!isNeighbour(cell, other)) {
            continue;
        }

        if (other.y < cell.y) {
            up = true;
        } else if (other.y > cell.y) {
            down = true;
        } else if (other.x < cell.x) {
            left = true;
        } else {
            right = true;
        }
    }

    var x = cell.x * scl + pad;
    var y = cell.y * scl + pad + offset;
    var size = scl - pad * 2;

    var topLeft = !up && !left ? radius : 0;
    var topRight = !up && !right ? radius : 0;
    var bottomRight = !down && !right ? radius : 0;
    var bottomLeft = !down && !left ? radius : 0;

    rect(x, y, size, size, topLeft, topRight, bottomRight, bottomLeft);

    // This closes the gap towards each neighbour.
    if (up) {
        rect(x, y - pad, size, pad);
    }

    if (down) {
        rect(x, y + size, size, pad);
    }

    if (left) {
        rect(x - pad, y, pad, size);
    }

    if (right) {
        rect(x + size, y, pad, size);
    }
}

// At 67 the body will do the "6 7" hands with every other segment bobbing up while the rest go down.
function wiggleOffset(index) {
    if (playTime >= sixSevenUntil) {
        return 0;
    }

    var direction = 1;
    if (index % 2 === 1) {
        direction = -1;
    }

    return Math.sin(millis() / 140) * scl * 0.15 * direction;
}

function segmentColor(index, isHead) {
    if (bonusActive()) {
        colorMode(HSB, 360, 100, 100);
        var hue = (millis() * 0.25 + (s.body.length - index) * 22) % 360;
        var rainbow = color(hue, 75, 100);
        colorMode(RGB, 255);

        return rainbow;
    }

    if (isHead) {
        return COLORS.head;
    }

    // Stripes are counted from the head so they move along the body as you move.
    var fromHead = s.body.length - 1 - index;

    if (fromHead % 2 === 0) {
        return COLORS.snake;
    }

    return COLORS.stripe;
}

function drawSnake() {
    var body = s.body;
    var pad = Math.max(1, Math.round(scl * 0.08));
    var radius = scl * 0.28;

    for (var i = 0; i < body.length; i++) {
        var isHead = i === body.length - 1;

        fill(segmentColor(i, isHead));
        drawSegment(body, i, pad, radius, wiggleOffset(i));
    }

    drawEyes(wiggleOffset(body.length - 1));
}

function drawEyes(offset) {
    var head = s.head();
    var dir = s.direction;

    var centerX = head.x * scl + scl / 2;
    var centerY = head.y * scl + scl / 2 + offset;
    var forward = scl * 0.14;
    var spread = scl * 0.2;
    var eyeSize = Math.max(2, scl * 0.16);

    var eyeX = centerX + dir.x * forward;
    var eyeY = centerY + dir.y * forward;

    fill(COLORS.eye);
    ellipse(eyeX - dir.y * spread, eyeY + dir.x * spread, eyeSize, eyeSize);
    ellipse(eyeX + dir.y * spread, eyeY - dir.x * spread, eyeSize, eyeSize);
}

// ---------- input ----------

function isTyping(target) {
    return target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

function toggleSound() {
    Sound.setMuted(!Sound.isMuted());
    updateSoundButton();
}

function updateSoundButton() {
    var muted = Sound.isMuted();

    ui.sound.classList.toggle("is-muted", muted);

    if (muted) {
        ui.sound.setAttribute("aria-label", "Turn sound on");
    } else {
        ui.sound.setAttribute("aria-label", "Turn sound off");
    }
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

        if (key === "m") {
            toggleSound();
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
    // This blurs the button after a click or the next Space press would click it again.
    ui.pause.addEventListener("click", function () {
        togglePause();
        ui.pause.blur();
    });

    ui.sound.addEventListener("click", function () {
        toggleSound();
        ui.sound.blur();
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

// You can swipe anywhere on the page. Turns will fire mid-swipe so you can chain them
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
        // This stops the page itself from scrolling or pull-to-refreshing.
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
