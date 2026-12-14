// Positions are in grid cells and not pixels. The head is the last item in body.
function Snake(cols, rows) {
    this.cols = cols;
    this.rows = rows;

    this.reset = function () {
        var y = floor(this.rows / 2);

        this.body = [
            { x: 1, y: y },
            { x: 2, y: y },
            { x: 3, y: y }
        ];

        this.direction = { x: 1, y: 0 };
        this.turns = [];
        this.count = 0;
        this.growth = 0;
        this.wrap = false;
        this.ghost = false;

        this.turned = false;
        this.late = false;
        this.snap = null;

        // These are only used to draw the snake sliding between cells.
        this.prevTail = { x: 0, y: y };
        this.moved = true;
        this.crashed = false;
    };

    this.head = function () {
        return this.body[this.body.length - 1];
    };

    // Turns get queued and checked against the last queued one so hitting
    // two keys quickly can't turn you back into yourself. Returns whether the
    // turn got queued.
    this.dir = function (x, y) {
        var last = this.direction;
        if (this.turns.length > 0) {
            last = this.turns[this.turns.length - 1];
        }

        var sameWay = x === last.x && y === last.y;
        var backwards = x === -last.x && y === -last.y;

        if (sameWay || backwards || this.turns.length >= 3) {
            return false;
        }

        this.turns.push({ x: x, y: y });

        // A turn that comes in after the head has passed the middle of its
        // cell still counts for this cell, as long as nothing turned there.
        // The head snaps round the corner instead of carrying on a cell.
        if (this.late && this.turns.length === 1) {
            this.snap = { corner: this.head(), old: this.direction, steps: 0 };
            this.direction = this.turns.shift();
            this.late = false;
        }

        return true;
    };

    // The next queued turn gets taken once the head is half way through its
    // cell, so the snake turns where you can see it.
    this.takeTurn = function () {
        if (this.turned) {
            return;
        }

        this.turned = true;
        this.late = this.turns.length === 0;

        if (this.turns.length > 0) {
            this.direction = this.turns.shift();
        }
    };

    this.occupies = function (x, y) {
        for (var i = 0; i < this.body.length; i++) {
            if (this.body[i].x === x && this.body[i].y === y) {
                return true;
            }
        }

        return false;
    };

    this.hitsWall = function (cell) {
        return cell.x < 0 || cell.y < 0 || cell.x >= this.cols || cell.y >= this.rows;
    };

    this.hitsSelf = function (cell, growing) {
        // The tail moves out of the way this step unless we're growing.
        var start = growing ? 0 : 1;

        for (var i = start; i < this.body.length; i++) {
            if (this.body[i].x === cell.x && this.body[i].y === cell.y) {
                return true;
            }
        }

        return false;
    };

    // This moves one cell and will return "dead" or "ate" or "moved".
    this.update = function (food) {
        this.takeTurn();
        this.turned = false;
        this.late = false;

        if (this.snap && ++this.snap.steps > 2) {
            this.snap = null;
        }

        var head = this.head();
        var next = {
            x: head.x + this.direction.x,
            y: head.y + this.direction.y
        };

        // In infinity mode going off one edge will bring you back on the other.
        if (this.wrap) {
            next.x = (next.x + this.cols) % this.cols;
            next.y = (next.y + this.rows) % this.rows;
        }

        var ate = food && next.x === food.x && next.y === food.y;
        if (ate) {
            this.growth++;
        }

        // Growth that's still owed, say from catching the mini snake, holds the
        // tail still. If the head is about to run into it, the tail moves out of
        // the way this time and the growth waits a move instead of killing you.
        var tail = this.body[0];
        var growing = this.growth > 0 && !(next.x === tail.x && next.y === tail.y && !ate);

        // In ghost mode the snake can pass through itself.
        var hitSelf = !this.ghost && this.hitsSelf(next, growing);

        if (this.hitsWall(next) || hitSelf) {
            this.crashed = true;
            return "dead";
        }

        this.body.push(next);
        this.moved = true;

        if (growing) {
            this.growth--;
            this.prevTail = null;
        } else {
            this.prevTail = this.body.shift();
        }

        if (ate) {
            return "ate";
        }

        return "moved";
    };

    this.reset();
}
