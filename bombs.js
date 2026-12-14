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
        cells = cellsNearFood(cells);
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
