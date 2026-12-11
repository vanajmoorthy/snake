// This draws confetti and floating "+3" style text on top of the board.
// Positions are in grid cells so they stay correct when the board is resized.
var Effects = (function () {
    var MAX_CONFETTI = 220;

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
            var speed = random(0.05, 0.35);

            confetti.push({
                x: cellX + 0.5,
                y: cellY + 0.5,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 0.15,
                size: random(0.15, 0.3),
                color: random(CONFETTI_COLORS),
                life: random(40, 80)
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
            life: 60
        });
    }

    function clear() {
        confetti = [];
        floaters = [];
    }

    function draw(scl) {
        noStroke();

        for (var i = confetti.length - 1; i >= 0; i--) {
            var bit = confetti[i];

            bit.x += bit.vx;
            bit.y += bit.vy;
            bit.vy += 0.012;
            bit.vx *= 0.98;
            bit.life--;

            if (bit.life <= 0) {
                confetti.splice(i, 1);
                continue;
            }

            var alpha = Math.min(255, bit.life * 8);
            fill(bit.color[0], bit.color[1], bit.color[2], alpha);
            rect(bit.x * scl, bit.y * scl, bit.size * scl, bit.size * scl * 0.6);
        }

        textAlign(CENTER, CENTER);
        textStyle(BOLD);

        for (var j = floaters.length - 1; j >= 0; j--) {
            var floater = floaters[j];

            floater.y -= 0.025;
            floater.life--;

            if (floater.life <= 0) {
                floaters.splice(j, 1);
                continue;
            }

            var size = floater.big ? scl * 1.6 : scl * 0.7;
            var fade = Math.min(255, floater.life * 10);

            textSize(size);

            // This keeps the text on the board even when it starts near an edge.
            var halfWidth = textWidth(floater.text) / 2 + 4;
            var x = constrain(floater.x * scl, halfWidth, width - halfWidth);
            var y = constrain(floater.y * scl, size / 2 + 4, height - size / 2 - 4);

            fill(0, 0, 0, fade * 0.5);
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
