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

// The mini snake counts as caught when it's shut in a small area it can't get
// out of. This flood fills from its head and stops once the area is too big.
// The barriers are the same ones the mini snake itself can't cross: your body,
// food, bombs and the edges (it never wraps, even in infinity mode). Your body
// has to be part of the fence so food or a bomb in a corner can't catch it on
// its own. The area also has to be the smaller side so a long snake splitting
// the board in two doesn't trap it by accident.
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
    var fenced = false;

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
            var key = next.x + "," + next.y;

            if (next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS || seen[key]) {
                continue;
            }

            if (s.occupies(next.x, next.y)) {
                fenced = true;
            } else if (!isFood(next.x, next.y) && !bombAt(next.x, next.y)) {
                seen[key] = true;
                queue.push(next);
            }
        }
    }

    return fenced;
}

function catchMini(label) {
    var head = mini.head();

    Effects.burst(head.x, head.y, 120);
    Effects.float(head.x, head.y, label, COLORS.gold, true);
    Sound.play("caught");

    mini = null;
    s.growth += 2;
    earnGhost(head.x, head.y);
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
