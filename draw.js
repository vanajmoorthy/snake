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
    if (food) {
        drawFoodAt(food);
    }

    // The food you just ate stays until the head has slid into its cell.
    if (eatenFood && moveProgress(timeSinceStep, s.moved) < 0.5) {
        drawFoodAt(eatenFood);
    }
}

function drawFoodAt(cell) {
    var size = scl * 0.7;

    fill(COLORS.food);
    ellipse(cell.x * scl + scl / 2, cell.y * scl + scl / 2, size, size);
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


// The snakes still move one cell at a time underneath, this only changes how
// they're drawn. Between moves they slide from where they were to where they are.
function moveProgress(timer, moved) {
    if (!moved) {
        return 1;
    }

    return Math.min(timer / stepTime(), 1);
}

// This lists the cells from the one the tail just left up to the head. A cell
// that wrapped around the edge is placed next to the one before it instead,
// so the path has no jumps and just hangs off the edge.
function snakePath(body, prevTail) {
    var cells = body.slice();
    if (prevTail) {
        cells.unshift(prevTail);
    }

    var head = cells[cells.length - 1];
    var path = [{ x: head.x, y: head.y }];

    for (var i = cells.length - 2; i >= 0; i--) {
        var dx = cells[i].x - cells[i + 1].x;
        var dy = cells[i].y - cells[i + 1].y;

        // The mini snake starts with all its cells in one spot.
        if (dx === 0 && dy === 0) {
            continue;
        }

        if (Math.abs(dx) > 1) {
            dx = -Math.sign(dx);
        }

        if (Math.abs(dy) > 1) {
            dy = -Math.sign(dy);
        }

        var last = path[path.length - 1];
        path.push({ x: last.x + dx, y: last.y + dy });
    }

    path.reverse();
    return path;
}

// Finds the point some distance along the path, counted in cells from the
// start. Past either end it carries on in a straight line.
function pointAt(path, distance) {
    if (path.length === 1) {
        return path[0];
    }

    var i = constrain(Math.floor(distance), 0, path.length - 2);
    var amount = distance - i;
    var a = path[i];
    var b = path[i + 1];

    return {
        x: a.x + (b.x - a.x) * amount,
        y: a.y + (b.y - a.y) * amount
    };
}

function isCorner(path, i) {
    if (i <= 0 || i >= path.length - 1) {
        return false;
    }

    var before = path[i - 1];
    var after = path[i + 1];

    return before.x !== after.x && before.y !== after.y;
}

// Draws the part of the path between two distances as one thick line. The
// outside of each bend is fully rounded so the body bends like a tube.
function drawStretch(g, path, from, to, look) {
    var points = [pointAt(path, from)];
    var corners = [];

    for (var i = Math.floor(from) + 1; i <= to; i++) {
        if (isCorner(path, i)) {
            points.push(path[i]);
            corners.push(path[i]);
        }
    }

    points.push(pointAt(path, to));

    for (var j = 0; j < points.length - 1; j++) {
        drawBar(g, points[j], points[j + 1], look);
    }

    for (var k = 0; k < corners.length; k++) {
        drawBlock(g, corners[k], look, look.size / 2);
    }
}

// A straight piece of the body between two points.
function drawBar(g, a, b, look) {
    var half = look.size / 2;
    var ax = a.x * scl + scl / 2;
    var ay = a.y * scl + scl / 2;
    var bx = b.x * scl + scl / 2;
    var by = b.y * scl + scl / 2;

    if (ax === bx && ay === by) {
        return;
    }

    if (Math.abs(ay - by) < 0.01) {
        boardRect(g, Math.min(ax, bx), ay - half + look.offset, Math.abs(bx - ax), look.size, 0);
    } else {
        boardRect(g, ax - half, Math.min(ay, by) + look.offset, look.size, Math.abs(by - ay), 0);
    }
}

// A rounded square centered on a point, used for the head, the tail and the bends.
function drawBlock(g, point, look, radius) {
    var x = point.x * scl + scl / 2 - look.size / 2;
    var y = point.y * scl + scl / 2 - look.size / 2 + look.offset;

    boardRect(g, x, y, look.size, look.size, radius);
}

// In infinity mode anything hanging off an edge is drawn again on the other
// side. The path behind the head is unrolled, so a long snake that has gone
// round the board several times can sit whole boards away: every copy that
// lands on the board gets drawn, corners included.
function boardRect(g, x, y, w, h, radius) {
    if (!infinity) {
        g.rect(x, y, w, h, radius);
        return;
    }

    var across = COLS * scl;
    var down = ROWS * scl;

    for (var i = Math.ceil((-x - w) / across); i * across + x < across; i++) {
        for (var j = Math.ceil((-y - h) / down); j * down + y < down; j++) {
            g.rect(x + i * across, y + j * down, w, h, radius);
        }
    }
}

// Each segment is one cell long and sits at its own spot along the path. When
// the snake grows, the new segment waits at the tail until there's room for it.
// lead is how far the head is past the middle of its cell. ahead is the way the
// head is going next, for when it's past the middle. This returns where the
// head is so the eyes can go on it.
// bend is for a turn that came in after the head had passed the middle of its
// cell: the head is drawn going back to the corner and out the new way, a
// little behind, and catches up instead of jumping round the corner.
function drawBody(g, body, prevTail, lead, ahead, look, colorOf, offsetOf, bend) {
    var path = snakePath(body, prevTail);
    var head = path.length - 1;
    var corner = head - (bend ? bend.steps : 0);

    if (ahead) {
        var last = path[head];
        path.push({ x: last.x + ahead.x, y: last.y + ahead.y });
    }

    // A mini snake that hasn't moved yet is all in one cell.
    if (path.length === 1) {
        look.offset = 0;
        g.fill(colorOf(body.length - 1));
        drawBlock(g, path[0], look, look.radius);

        return path[0];
    }

    head += lead;

    // The tail runs half a cell ahead of the middle of its cell, like the
    // head. While growing it has nowhere new to go, so it holds at that half
    // way point instead of sliding up and snapping back each move.
    var tail = head - (body.length - 1);
    if (!prevTail) {
        tail = Math.max(tail, Math.min(0.5, head));
    }
    tail = Math.max(0, tail);

    // How far the drawn head is past the corner. Below zero it's still on the
    // way back along where it was going before.
    var arc = 0;
    var cut = Infinity;
    if (bend && corner > tail) {
        arc = head - corner - bend.back;
        cut = corner;
    }

    for (var i = 0; i < body.length; i++) {
        var center = Math.max(tail, head - (body.length - 1 - i));
        var from = Math.max(tail, center - 0.5);
        var to = center + 0.5;

        if (i === body.length - 1) {
            to = center;
        }

        to = Math.min(to, cut);

        look.offset = offsetOf(i);
        g.fill(colorOf(i));

        if (to > from) {
            drawStretch(g, path, from, to, look);
        }

        if (i === 0 || (i === body.length - 1 && cut === Infinity)) {
            drawBlock(g, pointAt(path, center), look, look.radius);
        }
    }

    var point = pointAt(path, head);

    if (cut !== Infinity) {
        var bendAt = path[corner];

        if (arc >= 0) {
            drawStretch(g, path, corner, corner + arc, look);
            point = pointAt(path, corner + arc);
        } else {
            point = { x: bendAt.x - bend.old.x * arc, y: bendAt.y - bend.old.y * arc };
            drawBar(g, bendAt, point, look);
        }

        drawBlock(g, bendAt, look, look.size / 2);
        drawBlock(g, point, look, look.radius);
    }

    if (!infinity) {
        return point;
    }

    // Keep the eyes on the board when the head is half way through an edge.
    return {
        x: (point.x + COLS + 0.5) % COLS - 0.5,
        y: (point.y + ROWS + 0.5) % ROWS - 0.5
    };
}

// The snakes are drawn onto their own layer first so the ghost snake can be
// made see-through in one go, without darker spots where its pieces overlap.
function snakeCanvas() {
    if (!snakeLayer) {
        snakeLayer = createGraphics(width, height);
        snakeLayer.noStroke();
    }

    snakeLayer.clear();
    return snakeLayer;
}

function drawMini() {
    if (!mini || blinkedOut(miniEndsAt - playTime, 2000)) {
        return;
    }

    var g = snakeCanvas();
    var look = {
        size: scl - Math.max(2, Math.round(scl * 0.22)) * 2,
        radius: scl * 0.2
    };

    // The mini snake turns at random, so it's drawn a move behind where it is.
    var lead = moveProgress(miniTimer, mini.moved) - 1;

    var head = drawBody(g, mini.body, mini.prevTail, lead, null, look,
        function () {
            return COLORS.gold;
        },
        function () {
            return 0;
        });

    var eye = Math.max(2, scl * 0.1);

    g.fill(COLORS.eye);
    g.ellipse(head.x * scl + scl * 0.4, head.y * scl + scl * 0.45, eye, eye);
    g.ellipse(head.x * scl + scl * 0.6, head.y * scl + scl * 0.45, eye, eye);

    image(g, 0, 0);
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
    var g = snakeCanvas();
    var look = {
        size: scl - Math.max(1, Math.round(scl * 0.08)) * 2,
        radius: scl * 0.28
    };

    // The head is drawn up to half a cell either side of the middle of its cell,
    // so it crosses into a new cell right as the game moves it there. After a
    // crash it stays pushed up against whatever it hit.
    var lead = moveProgress(timeSinceStep, s.moved) - 0.5;
    if (s.crashed) {
        lead = 0.5;
    }

    var head = drawBody(g, s.body, s.prevTail, lead, s.direction, look,
        function (i) {
            return segmentColor(i, i === s.body.length - 1);
        },
        wiggleOffset, snapBend());

    drawEyes(g, head, wiggleOffset(s.body.length - 1));

    // A ghost snake is see-through and flickers when it's about to end.
    if (ghostActive()) {
        drawingContext.globalAlpha = 0.4;

        if (blinkedOut(ghostUntil - playTime, 600)) {
            drawingContext.globalAlpha = 0.85;
        }
    }

    image(g, 0, 0);
    drawingContext.globalAlpha = 1;
}

// How far behind the head is drawn after a late turn. It starts back where it
// was before the turn and eases into place, taking longer the further it has
// to go so it never moves much faster than normal.
function snapBend() {
    var snap = s.snap;
    if (!snap || snap.at === undefined || s.crashed) {
        return null;
    }

    var t = Math.min((playTime - snap.at) / (SNAP_TIME * (0.4 + snap.past * 2)), 1);
    if (t >= 1) {
        return null;
    }

    var eased = t * t * (3 - 2 * t);
    return { steps: snap.steps, old: snap.old, back: snap.past * 2 * (1 - eased) };
}

function drawEyes(g, head, offset) {
    var dir = s.direction;

    var centerX = head.x * scl + scl / 2;
    var centerY = head.y * scl + scl / 2 + offset;
    var forward = scl * 0.14;
    var spread = scl * 0.2;
    var eyeSize = Math.max(2, scl * 0.16);

    var eyeX = centerX + dir.x * forward;
    var eyeY = centerY + dir.y * forward;

    g.fill(COLORS.eye);
    g.ellipse(eyeX - dir.y * spread, eyeY + dir.x * spread, eyeSize, eyeSize);
    g.ellipse(eyeX + dir.y * spread, eyeY - dir.x * spread, eyeSize, eyeSize);
}
