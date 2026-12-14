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
    if (food && foodFrom) {
        drawRunningFood();
    } else if (food) {
        drawFoodAt(food);
    }

    // The food you just ate stays until the head has slid into its cell.
    if (eatenFood && stepProgress() < 0.5) {
        drawFoodAt(eatenFood);
    }
}

// Food that just moved slides over from its last cell. Across an edge it
// slides off one side and back on at the other, so it's drawn on both.
function drawRunningFood() {
    var amount = Math.min((playTime - foodMovedAt) / 150, 1);
    var dx = food.x - foodFrom.x;
    var dy = food.y - foodFrom.y;

    if (Math.abs(dx) > 1) {
        dx = -Math.sign(dx);
    }

    if (Math.abs(dy) > 1) {
        dy = -Math.sign(dy);
    }

    var x = foodFrom.x + dx * amount;
    var y = foodFrom.y + dy * amount;

    var xs = [x];
    if (x < 0) {
        xs.push(x + COLS);
    } else if (x > COLS - 1) {
        xs.push(x - COLS);
    }

    var ys = [y];
    if (y < 0) {
        ys.push(y + ROWS);
    } else if (y > ROWS - 1) {
        ys.push(y - ROWS);
    }

    for (var i = 0; i < xs.length; i++) {
        for (var j = 0; j < ys.length; j++) {
            drawFoodAt({ x: xs[i], y: ys[j] });
        }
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
// they're drawn. This says how far along the current move they are, from 0 to 1.
function stepProgress() {
    return Math.min(timeSinceStep / stepTime(), 1);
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
    if (!s.wrap) {
        g.rect(x, y, w, h, radius);
        return;
    }

    var across = COLS * scl;
    var down = ROWS * scl;

    // This starts from the first copy to the left and above that still reaches
    // onto the board.
    var firstColumn = Math.ceil(-(x + w) / across);
    var firstRow = Math.ceil(-(y + h) / down);

    for (var i = firstColumn; x + i * across < across; i++) {
        for (var j = firstRow; y + j * down < down; j++) {
            g.rect(x + i * across, y + j * down, w, h, radius);
        }
    }
}

// Each segment is one cell long and sits at its own spot along the path. When
// the snake grows, the new segment waits at the tail until there's room for it.
// A new mini snake starts with every segment in one cell and they slide out
// the same way. lead is how far the head is past the middle of its cell. look
// says how big each segment is and what color and offset it gets. This returns
// where the head is so the eyes can go on it.
function drawBody(g, snake, lead, look) {
    var body = snake.body;
    var prevTail = snake.prevTail;
    var path = snakePath(body, prevTail);
    var last = path[path.length - 1];
    var head = Math.max(0, path.length - 1 + lead);

    // Past the middle of its cell the head is heading into the next one.
    path.push({ x: last.x + snake.direction.x, y: last.y + snake.direction.y });

    // The tail runs half a cell ahead of the middle of its cell, like the
    // head. While growing it has nowhere new to go, so it holds at that half
    // way point instead of sliding up and snapping back each move.
    var tail = head - (body.length - 1);
    if (!prevTail) {
        tail = Math.max(tail, Math.min(0.5, head));
    }
    tail = Math.max(0, tail);

    for (var i = 0; i < body.length; i++) {
        var center = Math.max(tail, head - (body.length - 1 - i));
        var from = Math.max(tail, center - 0.5);
        var to = Math.min(head, center + 0.5);

        look.offset = look.offsetOf(i);
        g.fill(look.colorOf(i));
        drawStretch(g, path, from, to, look);

        if (i === 0 || i === body.length - 1) {
            drawBlock(g, pointAt(path, center), look, look.radius);
        }
    }

    var point = pointAt(path, head);

    if (!s.wrap) {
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
        radius: scl * 0.2,
        colorOf: function () {
            return COLORS.gold;
        },
        offsetOf: function () {
            return 0;
        }
    };

    // This works the same way as the player's snake below. When it's stuck it
    // backs up to the middle of its cell, where it picks a new way to go, and
    // then heads out again.
    var lead = stepProgress() - 0.5;
    if (mini.stuck) {
        lead = Math.abs(lead);
    }

    var head = drawBody(g, mini, lead, look);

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
        radius: scl * 0.28,
        colorOf: function (i) {
            return segmentColor(i, i === s.body.length - 1);
        },
        offsetOf: wiggleOffset
    };

    // The head is drawn up to half a cell either side of the middle of its cell,
    // so it crosses into a new cell right as the game moves it there. After a
    // crash it stays pushed up against whatever it hit.
    var lead = stepProgress() - 0.5;
    if (s.crashed) {
        lead = 0.5;
    }

    var head = drawBody(g, s, lead, look);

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
