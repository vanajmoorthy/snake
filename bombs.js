function maxBombs() {
    return Math.min(MAX_BOMBS, 1 + Math.floor((score - BOMBS_AT) / BOMB_STEP));
}

function updateBombs() {
    if (score < BOMBS_AT) {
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

    var cells = freeCells(BOMB_DISTANCE);

    if (score >= FOOD_RUNS_AT) {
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

    nextBombAt = playTime + random(BOMB_GAP_MIN, BOMB_GAP_MAX);
}
