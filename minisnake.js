// The small gold snake that shows up every so often. It moves randomly, runs
// away when you get close and disappears if you don't catch it in time.
function MiniSnake(x, y, cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.body = [
        { x: x, y: y },
        { x: x, y: y },
        { x: x, y: y }
    ];
    this.direction = random([
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
    ]);

    // prevTail is only used to draw it sliding between cells. stuck means it
    // had nowhere to go on its last move.
    this.prevTail = null;
    this.stuck = false;
    this.planned = false;

    this.head = function () {
        return this.body[this.body.length - 1];
    };

    this.occupies = function (x, y) {
        for (var i = 0; i < this.body.length; i++) {
            if (this.body[i].x === x && this.body[i].y === y) {
                return true;
            }
        }

        return false;
    };

    this.canMoveTo = function (cell, isBlocked) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= this.cols || cell.y >= this.rows) {
            return false;
        }

        return !isBlocked(cell.x, cell.y) && !this.occupies(cell.x, cell.y);
    };

    this.nextCell = function (dir) {
        var head = this.head();
        return { x: head.x + dir.x, y: head.y + dir.y };
    };

    // It picks its next direction half way through a move, like the player's
    // turns, so it turns in the middle of a cell. isBlocked says which cells
    // are off limits, which is just the player. chaser is the player's head
    // so it can run away from it.
    this.plan = function (isBlocked, chaser) {
        if (this.planned) {
            return;
        }

        this.planned = true;

        var directions = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];

        var options = [];

        for (var i = 0; i < directions.length; i++) {
            var cell = this.nextCell(directions[i]);

            if (this.canMoveTo(cell, isBlocked)) {
                options.push({ dir: directions[i], cell: cell });
            }
        }

        if (options.length > 0) {
            this.direction = this.choose(options, chaser).dir;
        }
    };

    // If something got in the way since it planned, it waits a move.
    this.move = function (isBlocked, chaser) {
        this.plan(isBlocked, chaser);
        this.planned = false;

        var cell = this.nextCell(this.direction);

        if (!this.canMoveTo(cell, isBlocked)) {
            this.stuck = true;
            return;
        }

        this.body.push(cell);
        this.prevTail = this.body.shift();
        this.stuck = false;
    };

    this.choose = function (options, chaser) {
        var distance = cellDistance(this.head(), chaser);

        // When the player is close, usually move directly away from them.
        if (distance <= 5 && random() < 0.6) {
            var best = options[0];
            var bestDistance = -1;

            for (var i = 0; i < options.length; i++) {
                var d = cellDistance(options[i].cell, chaser);

                if (d > bestDistance) {
                    best = options[i];
                    bestDistance = d;
                }
            }

            return best;
        }

        // Otherwise keep going straight and sometimes turn at random.
        for (var j = 0; j < options.length; j++) {
            var sameWay = options[j].dir.x === this.direction.x && options[j].dir.y === this.direction.y;

            if (sameWay && random() < 0.65) {
                return options[j];
            }
        }

        return random(options);
    };
}
