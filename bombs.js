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

    if (s.count >= FOOD_RUNS_AT) {
        cells = nearFood(cells);
    }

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

// Once the food runs the bombs go a couple of cells away from it. They're never
// right next to it, so they can't close it in.
function nearFood(cells) {
    if (!food) {
        return cells;
    }

    var near = [];

    for (var i = 0; i < cells.length; i++) {
        var distance = cellDistance(cells[i], food);

        if (distance >= 2 && distance <= 3) {
            near.push(cells[i]);
        }
    }

    if (near.length === 0) {
        return cells;
    }

    return near;
}
