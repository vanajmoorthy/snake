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

    Effects.float(cell.x, cell.y, "catch it!", COLORS.gold);
    Sound.play("spawn");
}

function updateMini() {
    if (mini && playTime >= miniEndsAt) {
        var head = mini.head();
        Effects.float(head.x, head.y, "it got away", COLORS.grey);
        Sound.play("escape");
        mini = null;
    }
}

// Only your body is in its way. It slides over food and bombs.
function miniBlocked(x, y) {
    return s.occupies(x, y);
}

function planMini() {
    if (mini) {
        mini.plan(miniBlocked, s.head());
    }
}

// The mini snake moves on the same steps as you, just before you do.
function moveMini() {
    if (!mini) {
        return;
    }

    mini.move(miniBlocked, s.head());

    if (miniTrapped()) {
        catchMini("SURROUNDED!");
    }
}

// The mini snake counts as caught when your body shuts it in a small area. This
// flood fills from its head with only your body as a barrier and stops once the
// area is too big. In normal mode the walls help close it off. In infinity mode
// there are no walls, so your body has to close it off by itself inside the
// grid: reaching an edge means it got away. The area also has to be the
// smaller side so a long snake splitting the board in two doesn't trap it by
// accident.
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

            if (next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS) {
                if (s.wrap) {
                    return false;
                }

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

    Effects.burst(head.x, head.y, 60);
    Effects.float(head.x, head.y, label, COLORS.gold, true);
    Sound.play("caught");

    mini = null;
    earnGhost(head.x, head.y);
    // Catching another one during a bonus round adds to the time left.
    bonusEndsAt = Math.max(bonusEndsAt, playTime) + BONUS_TIME;
    bonusSpan = bonusEndsAt - playTime;

    if (s.count >= CUT_TAIL_AT) {
        var cut = s.cut(CUT_TAIL_LENGTH);

        for (var i = 0; i < cut.length; i++) {
            Effects.burst(cut[i].x, cut[i].y, 6);
        }
    }

    // Catching it is worth a couple of points on top of the bonus round, but
    // it doesn't make you longer.
    Effects.float(head.x, head.y - 1, "+" + MINI_POINTS, COLORS.gold);
    var before = s.count;
    s.count += MINI_POINTS;
    updateScore();
    checkMilestones(before, s.count);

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

    var left = Math.max(0, bonusEndsAt - playTime) / bonusSpan;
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
