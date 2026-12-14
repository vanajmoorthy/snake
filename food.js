// Where the food goes. From FOOD_RUNS_AT it also moves around and the bombs
// show up near it.

function isFood(x, y) {
    return food && food.x === x && food.y === y;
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

// Once the food runs the bombs go a couple of cells away from it. They're never
// right next to it, so they can't close it in.
function cellsNearFood(cells) {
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
