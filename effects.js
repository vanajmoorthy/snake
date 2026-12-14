// This draws confetti and floating "+3" style text on top of the board.
// Positions are in grid cells so they stay correct when the board is resized.
// Speeds and lifetimes are counted in 60fps frames.
var Effects = (function () {
    var MAX_CONFETTI = 120;
    var FRAME = 1000 / 60;

    var CONFETTI_COLORS = [
        [255, 196, 40],
        [240, 66, 58],
        [29, 167, 234],
        [120, 220, 120],
        [200, 120, 255],
        [255, 255, 255]
    ];

    var confetti = [];
    var floaters = [];

    function burst(cellX, cellY, amount) {
        for (var i = 0; i < amount; i++) {
            if (confetti.length >= MAX_CONFETTI) {
                confetti.shift();
            }

            var angle = random(TWO_PI);
            var speed = random(0.04, 0.25);

            confetti.push({
                x: cellX + 0.5,
                y: cellY + 0.5,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 0.15,
                size: random(0.12, 0.22),
                color: random(CONFETTI_COLORS),
                life: random(30, 55)
            });
        }
    }

    function float(cellX, cellY, text, color, big) {
        floaters.push({
            x: cellX + 0.5,
            y: cellY + 0.5,
            text: text,
            color: color,
            big: big,
            life: 50
        });
    }

    function clear() {
        confetti = [];
        floaters = [];
    }

    // elapsed is how many ms of game time passed since the last frame, so
    // everything stops while the game is paused.
    function draw(scl, elapsed) {
        var frames = Math.min(elapsed, 100) / FRAME;

        noStroke();

        for (var i = confetti.length - 1; i >= 0; i--) {
            var bit = confetti[i];

            bit.x += bit.vx * frames;
            bit.y += bit.vy * frames;
            bit.vy += 0.012 * frames;
            bit.vx *= Math.pow(0.98, frames);
            bit.life -= frames;

            if (bit.life <= 0) {
                confetti.splice(i, 1);
                continue;
            }

            var alpha = Math.min(200, bit.life * 8);
            fill(bit.color[0], bit.color[1], bit.color[2], alpha);
            rect(bit.x * scl, bit.y * scl, bit.size * scl, bit.size * scl * 0.6);
        }

        textAlign(CENTER, CENTER);
        textStyle(BOLD);

        for (var j = floaters.length - 1; j >= 0; j--) {
            var floater = floaters[j];

            floater.y -= 0.025 * frames;
            floater.life -= frames;

            if (floater.life <= 0) {
                floaters.splice(j, 1);
                continue;
            }

            var size = floater.big ? scl * 1.3 : scl * 0.55;
            var fade = Math.min(255, floater.life * 10);

            textSize(size);

            // This keeps the text on the board even when it starts near an edge.
            var halfWidth = textWidth(floater.text) / 2 + 4;
            var x = constrain(floater.x * scl, halfWidth, width - halfWidth);
            var y = constrain(floater.y * scl, size / 2 + 4, height - size / 2 - 4);

            fill(0, 0, 0, fade * 0.4);
            text(floater.text, x + 2, y + 2);
            fill(floater.color[0], floater.color[1], floater.color[2], fade);
            text(floater.text, x, y);
        }
    }

    return {
        burst: burst,
        float: float,
        clear: clear,
        draw: draw
    };
})();
