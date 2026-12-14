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
    this.prevTail = null;
    this.moved = false;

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

    // It's drawn a move behind where it is, so the cell its tail just left is
    // still on screen and counts as hitting it too.
    this.touches = function (x, y) {
        var tail = this.prevTail;

        if (this.moved && tail && tail.x === x && tail.y === y) {
            return true;
        }

        return this.occupies(x, y);
    };

    this.canMoveTo = function (cell, isBlocked) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= this.cols || cell.y >= this.rows) {
            return false;
        }

        return !isBlocked(cell.x, cell.y) && !this.occupies(cell.x, cell.y);
    };

    // isBlocked says which cells are off limits like the player and the food.
    // chaser is the player's head so it can run away from it.
    this.move = function (isBlocked, chaser) {
        var head = this.head();
        var directions = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 }
        ];

        var options = [];

        for (var i = 0; i < directions.length; i++) {
            var dir = directions[i];
            var cell = { x: head.x + dir.x, y: head.y + dir.y };

            if (this.canMoveTo(cell, isBlocked)) {
                options.push({ dir: dir, cell: cell });
            }
        }

        if (options.length === 0) {
            this.moved = false;
            return;
        }

        var choice = this.choose(options, chaser);

        this.direction = choice.dir;
        this.body.push(choice.cell);
        this.prevTail = this.body.shift();
        this.moved = true;
    };

    this.choose = function (options, chaser) {
        var head = this.head();
        var distance = Math.abs(head.x - chaser.x) + Math.abs(head.y - chaser.y);

        // When the player is close, usually move directly away from them.
        if (distance <= 5 && random() < 0.6) {
            var best = options[0];
            var bestDistance = -1;

            for (var i = 0; i < options.length; i++) {
                var cell = options[i].cell;
                var d = Math.abs(cell.x - chaser.x) + Math.abs(cell.y - chaser.y);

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
