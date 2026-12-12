// The first version of the game, kept as it was apart from a few changes to work on phones: it
// takes swipes and the d-pad as well as the arrow keys, the text grows when the canvas gets
// scaled down so it can still be read, and it no longer logs the score every frame.

var s;
var scl = 30;
var food;
highScore = 0;
isDiagnosedWithDie = false;
var canvasEl;

function setup() {
    frameRate(9);
    var canvas = createCanvas(691, 691, P2D);
    canvas.parent("board");
    canvasEl = canvas.elt;
    s = new Snake();
    pickLocation();
    bindSwipes();
    bindDpad();
}

function pickLocation() {
    var cols = floor(width / scl);
    var rows = floor(height / scl);
    food = createVector(floor(random(cols)), floor(random(rows)));
    food.mult(scl);
}

// How much the canvas has been shrunk to fit the screen.
function textScale() {
    return max(1, width / canvasEl.clientWidth * 0.8);
}

function draw() {
    background(47);
    var justAte = s.eat(food);

    if (!isDiagnosedWithDie) {
        s.update(justAte);
        s.checkIfDead();
    }

    if (justAte) {
        pickLocation();
        s.count++;
    }

    fill(29, 167, 234);
    rect(food.x, food.y, scl, scl);
    noStroke();

    var k = textScale();

    fill(255);
    textSize(12 * k);
    text("Score: " + s.count, 20 * k, 10 + 20 * k);

    s.show();

    fill(255);

    if (isDiagnosedWithDie) {
        push();
        textSize(25 * max(1, k * 0.7));
        textAlign(CENTER, CENTER);
        translate(width/2, height/2);
        text("I have diagnosed you with a big case of die. \n\nYour final score was: " + s.count, 0, 0);
        pop();
        if (s.count > highScore) {
            highScore = s.count;
        }
    }

    textSize(12 * k);
    text("Session Highscore: " + highScore, 20 * k, 10 + 40 * k);
}

var p = 0;
var q = 0;

// The way the snake is going. The joystick uses this.
function heading() {
    return [s.xspeed, s.yspeed];
}

function turn(x, y) {
    if (y === -1 && q != 1) {
        q = -1;
        p = 0;
        s.dir(0, q);
    } else if (y === 1 && q != -1) {
        q = 1;
        p = 0;
        s.dir(0, q);
    } else if (x === 1 && p != -1) {
        p = 1;
        q = 0;
        s.dir(p, 0);
    } else if (x === -1 && p != 1) {
        p = -1;
        q = 0;
        s.dir(p, 0);
    }
}

function keyPressed() {
    if (keyCode === UP_ARROW) {
        turn(0, -1);
    } else if (keyCode === DOWN_ARROW) {
        turn(0, 1);
    } else if (keyCode === RIGHT_ARROW) {
        turn(1, 0);
    } else if (keyCode === LEFT_ARROW) {
        turn(-1, 0);
    }
}

// Swipes on the canvas, chained without lifting your finger like the modern version.
function bindSwipes() {
    var threshold = 24;
    var start = null;

    canvasEl.addEventListener("touchstart", function (e) {
        start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });

    document.addEventListener("touchmove", function (e) {
        e.preventDefault();

        if (!start) {
            return;
        }

        var touch = e.touches[0];
        var dx = touch.clientX - start.x;
        var dy = touch.clientY - start.y;

        if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
            return;
        }

        if (Math.abs(dx) > Math.abs(dy)) {
            turn(Math.sign(dx), 0);
        } else {
            turn(0, Math.sign(dy));
        }

        start = { x: touch.clientX, y: touch.clientY };
    }, { passive: false });

    document.addEventListener("touchend", function () {
        start = null;
    });
}
