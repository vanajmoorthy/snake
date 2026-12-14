// A bot plays a few games on a fake clock and checks the game state after
// every frame. Run it with `npm test`, or with the "test" button in the dev
// panel on localhost. It returns a list of problems, which should be empty.

function runBotTest(options) {
    options = options || {};

    var startScores = options.startScores || [0, 40, 85, 115, 135, 135];
    var secondsPerGame = options.secondsPerGame || 120;

    var realMillis = window.millis;
    var realDrawBody = window.drawBody;
    var fakeNow = realMillis();

    var report = { problems: [], games: [], events: {} };
    var frame = 0;
    var lastFood = null;
    var lastHead = null;
    var lastMini = null;

    function problem(text) {
        if (report.problems.length < 50) {
            report.problems.push(text);
        }
    }

    function count(name) {
        report.events[name] = (report.events[name] || 0) + 1;
    }

    // The distance between two drawn points, counting the way across an edge.
    function drawnDistance(a, b) {
        var dx = Math.abs(a.x - b.x);
        var dy = Math.abs(a.y - b.y);

        if (s.wrap) {
            dx = Math.min(dx, COLS - dx);
            dy = Math.min(dy, ROWS - dy);
        }

        return dx + dy;
    }

    function watchDrawing() {
        window.drawBody = function (g, snake, lead, look) {
            var point = realDrawBody(g, snake, lead, look);

            // Only back to back frames are compared, because the mini snake
            // blinks before it leaves.
            var last = snake === s ? lastHead : lastMini;
            var drawnLastFrame = last && last.snake === snake && last.frame === frame - 1;

            if (drawnLastFrame && drawnDistance(last.point, point) > 0.6) {
                if (snake === s) {
                    problem("score " + score + ": the head jumped while drawing");
                } else {
                    problem("score " + score + ": the mini snake jumped while drawing");
                }
            }

            last = { snake: snake, point: point, frame: frame };

            if (snake === s) {
                lastHead = last;
            } else {
                lastMini = last;
            }

            return point;
        };
    }

    function blocked(cell) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= COLS || cell.y >= ROWS) {
            return true;
        }

        if (bombAt(cell.x, cell.y)) {
            return true;
        }

        // The tail moves out of the way, so it doesn't count.
        for (var i = 1; i < s.body.length; i++) {
            if (s.body[i].x === cell.x && s.body[i].y === cell.y) {
                return true;
            }
        }

        return false;
    }

    function stepFrom(cell, dir) {
        var next = { x: cell.x + dir.x, y: cell.y + dir.y };

        if (s.wrap) {
            next.x = (next.x + COLS) % COLS;
            next.y = (next.y + ROWS) % ROWS;
        }

        return next;
    }

    var DIRECTIONS = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
    ];

    // Flood fills from a cell to see how much room there is and how far away
    // the target is.
    function explore(start, target) {
        var seen = {};
        var queue = [{ cell: start, steps: 0 }];
        var room = 0;
        var distance = -1;

        seen[start.x + "," + start.y] = true;

        while (queue.length > 0) {
            var item = queue.shift();
            room++;

            if (target && distance < 0 && item.cell.x === target.x && item.cell.y === target.y) {
                distance = item.steps;
            }

            for (var i = 0; i < DIRECTIONS.length; i++) {
                var next = stepFrom(item.cell, DIRECTIONS[i]);
                var key = next.x + "," + next.y;

                if (!seen[key] && !blocked(next)) {
                    seen[key] = true;
                    queue.push({ cell: next, steps: item.steps + 1 });
                }
            }
        }

        return { room: room, distance: distance };
    }

    // The bot goes for the mini snake or the food, but never into a space
    // smaller than itself if it can help it.
    function chooseTurn() {
        var target = mini ? mini.head() : food;
        var best = null;

        for (var i = 0; i < DIRECTIONS.length; i++) {
            var dir = DIRECTIONS[i];

            if (dir.x === -s.direction.x && dir.y === -s.direction.y) {
                continue;
            }

            var next = stepFrom(s.head(), dir);
            if (blocked(next)) {
                continue;
            }

            var result = explore(next, target);
            var value = Math.min(result.room, 500) / 1000;

            if (result.room >= s.body.length) {
                value += 100000;
            }

            if (result.distance >= 0) {
                value += 1000 - result.distance;
            }

            if (!best || value > best.value) {
                best = { dir: dir, value: value };
            }
        }

        if (best && (best.dir.x !== s.direction.x || best.dir.y !== s.direction.y)) {
            turn(best.dir.x, best.dir.y);
        }
    }

    function next(a, b) {
        return drawnDistance(a, b) === 1;
    }

    function onBoard(cell) {
        return cell.x >= 0 && cell.y >= 0 && cell.x < COLS && cell.y < ROWS;
    }

    function checkFrame(lastScore) {
        var where = "score " + score + ": ";

        for (var i = 1; i < s.body.length; i++) {
            if (!next(s.body[i - 1], s.body[i])) {
                problem(where + "the snake has a gap");
                break;
            }
        }

        if (s.body.length < 3) {
            problem(where + "the snake is shorter than 3");
        }

        if (food) {
            if (!onBoard(food)) {
                problem(where + "the food is off the board");
            }

            if (s.occupies(food.x, food.y)) {
                problem(where + "the food is on the snake");
            }

            if (bombAt(food.x, food.y)) {
                problem(where + "the food is on a bomb");
            }
        }

        if (mini) {
            for (var j = 0; j < mini.body.length; j++) {
                var cell = mini.body[j];

                if (!onBoard(cell)) {
                    problem(where + "the mini snake is off the board");
                }

                if (s.occupies(cell.x, cell.y)) {
                    problem(where + "the mini snake is on the snake");
                }
            }
        }

        // Food that wasn't eaten only ever moves to the cell next to it.
        if (food && lastFood && food !== lastFood && eatenFood !== lastFood) {
            if (cellDistance(food, lastFood) !== 1) {
                problem(where + "the food jumped from " + lastFood.x + "," + lastFood.y + " to " + food.x + "," + food.y);
            }

            count("food moved");
        }

        lastFood = food;

        if (ghosts > maxGhosts()) {
            problem(where + "holding too many ghosts");
        }

        if (score < lastScore) {
            problem(where + "the score went down from " + lastScore);
        }
    }

    function checkSpawnRules() {
        var scores = [nextMiniScore(0), nextMiniScore(10), nextMiniScore(30)];

        if (scores.join(",") !== "10,30,45") {
            problem("the first mini snakes come at " + scores.join(","));
        }

        var gaps = [];

        for (var streak = 0; streak <= 6; streak++) {
            miniStreak = streak;
            gaps.push(miniGap());
        }

        miniStreak = 0;

        if (gaps.join(",") !== "15,15,15,25,35,45,45") {
            problem("the gaps between mini snakes are " + gaps.join(","));
        }
    }

    function checkCut() {
        newGame();
        s.growth = 6;

        for (var i = 0; i < 6; i++) {
            s.update(null, false);
        }

        var cut = s.cut(4);

        if (cut.length !== 4 || s.body.length !== 5) {
            problem("cutting 4 off a 9 long snake left " + s.body.length);
        }

        s.cut(4);

        if (s.body.length !== 3) {
            problem("cutting a short snake left " + s.body.length);
        }
    }

    // Wrap every function the game calls by name, so the bot can count events.
    function watchEvents() {
        var realCatch = window.catchMini;
        var realSpawn = window.spawnMini;

        window.catchMini = function (label) {
            var length = s.body.length;
            realCatch(label);
            count("caught");

            if (s.body.length < length) {
                count("tail cut");
            }

            if (score >= MINI_FIRST_SCORES[MINI_FIRST_SCORES.length - 1] && nextMiniAt - score < MINI_GAP) {
                problem("score " + score + ": the next mini snake is due too soon, at " + nextMiniAt);
            }
        };

        window.spawnMini = function () {
            realSpawn();

            if (mini) {
                count("mini spawned");
            }
        };

        return function () {
            window.catchMini = realCatch;
            window.spawnMini = realSpawn;
        };
    }

    function playGame(startScore) {
        newGame();
        setState("playing");
        lastFood = null;
        lastHead = null;
        lastMini = null;

        if (startScore > 0) {
            var before = score;
            score = startScore;
            foodsEaten = startScore;
            s.growth = 10;
            updateScore();
            checkMilestones(before, score);
        }

        var frames = 0;
        var lastScore = score;

        while (state === "playing" && frames < secondsPerGame * 60) {
            fakeNow += 1000 / 60;
            frames++;
            frame++;

            if (!s.turned && s.turns.length === 0) {
                chooseTurn();
            }

            if (ghosts > 0 && !ghostActive() && random() < 0.002) {
                useGhost();
            }

            redraw();
            checkFrame(lastScore);
            lastScore = score;
        }

        report.games.push({
            from: startScore,
            to: score,
            seconds: Math.round(frames / 60),
            died: state === "dead"
        });
    }

    noLoop();
    randomSeed(options.seed || 1);
    window.millis = function () {
        return fakeNow;
    };

    var muted = Sound.isMuted();
    Sound.setMuted(true);
    watchDrawing();
    var stopWatching = watchEvents();

    try {
        checkSpawnRules();
        checkCut();

        for (var i = 0; i < startScores.length; i++) {
            playGame(startScores[i]);
        }
    } catch (error) {
        problem("the game threw an error: " + error.message);
    }

    stopWatching();
    window.drawBody = realDrawBody;
    window.millis = realMillis;
    Sound.setMuted(muted);
    newGame();
    setState("ready");
    loop();

    return report;
}
