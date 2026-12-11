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

    // A ghost snake is see-through and flickers when it's about to end.
    if (ghostActive()) {
        drawingContext.globalAlpha = 0.4;

        if (blinkedOut(ghostUntil - playTime, 600)) {
            drawingContext.globalAlpha = 0.85;
        }
    }

    for (var i = 0; i < body.length; i++) {
        var isHead = i === body.length - 1;

        fill(segmentColor(i, isHead));
        drawSegment(body, i, pad, radius, wiggleOffset(i));
    }

    drawEyes(wiggleOffset(body.length - 1));
    drawingContext.globalAlpha = 1;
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
