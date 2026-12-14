// The d-pad under the board on touch screens. Each page that uses it defines turn(x, y).

var BUZZ_TIME = 8;

// A tiny buzz on each turn where the browser can vibrate, which is Chrome on Android. iPhones
// have no way for a web page to do haptics, so there it does nothing and the turn sound has to do.
function buzz() {
    if (typeof navigator.vibrate === "function") {
        navigator.vibrate(BUZZ_TIME);
    }
}

// The d-pad turns on pointerdown rather than click so there's no wait for the finger to lift.
function bindDpad() {
    var buttons = document.querySelectorAll(".dpad-key");

    buttons.forEach(function (button) {
        var dir = button.dataset.dir.split(",").map(Number);

        button.addEventListener("pointerdown", function (e) {
            e.preventDefault();
            button.classList.add("is-down");
            turn(dir[0], dir[1]);
            buzz();
        });

        ["pointerup", "pointercancel", "pointerleave"].forEach(function (type) {
            button.addEventListener(type, function () {
                button.classList.remove("is-down");
            });
        });

        button.addEventListener("contextmenu", function (e) {
            e.preventDefault();
        });
    });

    bindStick();
}

// Drag on the little screen in the middle of the pad to steer. Turns come from where the finger
// has moved recently rather than how far it is from the centre, so with your thumb held down a
// small nudge in a new direction turns straight away, the same as chaining swipes on the board.
// makeSteer() below decides the turns and makeCrt() draws the screen.
function bindStick() {
    var stick = document.getElementById("stick");
    var crt = makeCrt(stick, document.getElementById("crt"));

    var buttons = {
        "0,-1": document.querySelector(".dpad-key.up"),
        "0,1": document.querySelector(".dpad-key.down"),
        "-1,0": document.querySelector(".dpad-key.left"),
        "1,0": document.querySelector(".dpad-key.right")
    };

    // Only the finger that pressed first steers.
    var fingerId = null;

    // This lights up the button for a direction, or none when dir is null.
    function light(dir) {
        Object.keys(buttons).forEach(function (name) {
            buttons[name].classList.toggle("is-down", name === dir);
        });

        crt.light(dir);
    }

    var steer = makeSteer({
        heading: function () {
            return heading();
        },
        turn: function (x, y) {
            turn(x, y);
            light(x + "," + y);
            buzz();
        },
        leash: crt.reach
    });

    function release(e) {
        if (e.pointerId !== fingerId) {
            return;
        }

        fingerId = null;
        steer.end();
        light(null);
        stick.classList.remove("is-held");
        crt.release();
    }

    stick.addEventListener("pointerdown", function (e) {
        e.preventDefault();

        if (fingerId !== null) {
            return;
        }

        fingerId = e.pointerId;
        stick.setPointerCapture(e.pointerId);
        steer.start(e.clientX, e.clientY, e.timeStamp);
        stick.classList.add("is-held");
        crt.hold();
    });

    // A fast flick can arrive as one event that holds several finger positions, so this goes
    // through each of them. Otherwise a quick U-turn could look like one diagonal move.
    stick.addEventListener("pointermove", function (e) {
        if (e.pointerId !== fingerId) {
            return;
        }

        var points = [];
        if (typeof e.getCoalescedEvents === "function") {
            points = e.getCoalescedEvents();
        }

        if (points.length === 0) {
            points = [e];
        }

        points.forEach(function (point) {
            steer.move(point.clientX, point.clientY, point.timeStamp || e.timeStamp);
        });

        var offset = steer.offset();
        crt.moveTo(offset.x, offset.y);
    });

    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
}

// This turns a held finger's movement into turns. The snake can only turn to the side of the
// way it's going, so only the sideways part of the movement can turn it.
//
// - A sideways move of MIN_SIDEWAYS px turns if it's more sideways than forwards. Just after a
//   turn it has to be clearly sideways, because the thumb keeps moving a little and curls.
// - Only the last RECENT_TIME ms of movement count, so a thumb slowly creeping never turns.
// - Thumbs rest in one spot, and after a flick they move back to it. That move is often sideways
//   to the new heading (after a quick U-turn it points straight back the way you came), so a
//   move towards the resting spot only turns if it's clearly sideways and goes PAST_REST px
//   past it. A flick does, a thumb settling back doesn't.
// - A pull that's partly backwards turns towards its side when the sideways part is a fair share
//   of it, because pulling a thumb back from up towards left often reads as mostly "down".
//
// The resting spot is where the thumb last stayed still. The dot on the screen is drawn at the
// finger's offset from a point that follows it on a square leash, so the dot comes off the edge
// as soon as you change direction.
function makeSteer(options) {
    var MIN_SIDEWAYS = 12;
    var RECENT_TIME = 300;
    var PAST_REST = 3;

    // How long after a turn the thumb counts as still finishing the flick.
    var FOLLOW_THROUGH_TIME = 250;

    // Slower than this, in px per second, the thumb counts as resting.
    var STILL_SPEED = 40;

    // How quickly the resting spot moves to where the thumb stays, in ms.
    var SETTLE_TIME = 250;

    var MIN_LEASH = 8;

    // The finger positions since the last turn, only the recent ones.
    var path = [];
    var restSpot = null;
    var leashPoint = null;
    var lastTurnAt = -Infinity;

    function track(point, previous) {
        var elapsed = point.t - previous.t;
        var speed = Infinity;

        if (elapsed > 0) {
            speed = Math.hypot(point.x - previous.x, point.y - previous.y) / elapsed * 1000;
        }

        if (speed < STILL_SPEED) {
            var pull = 1 - Math.exp(-elapsed / SETTLE_TIME);
            restSpot.x += (point.x - restSpot.x) * pull;
            restSpot.y += (point.y - restSpot.y) * pull;
        }

        var reach = Math.max(MIN_LEASH, options.leash());
        leashPoint.x = Math.min(Math.max(leashPoint.x, point.x - reach), point.x + reach);
        leashPoint.y = Math.min(Math.max(leashPoint.y, point.y - reach), point.y + reach);
    }

    function distance(a, b) {
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function decide(point) {
        while (path.length > 1 && path[1].t <= point.t - RECENT_TIME) {
            path.shift();
        }

        var from = path[0];
        var going = options.heading();

        if (going[0] === 0 && going[1] === 0) {
            if (Math.abs(point.x - from.x) > Math.abs(point.y - from.y)) {
                going = [0, 1];
            } else {
                going = [1, 0];
            }
        }

        // Split the movement into sideways, which says which way it would turn, and ahead,
        // which is positive going forwards and negative going backwards.
        var horizontal = going[0] !== 0;
        var sideways;
        var ahead;

        if (horizontal) {
            sideways = point.y - from.y;
            ahead = (point.x - from.x) * going[0];
        } else {
            sideways = point.x - from.x;
            ahead = (point.y - from.y) * going[1];
        }

        var amount = Math.abs(sideways);
        var sign = Math.sign(sideways);

        if (amount < MIN_SIDEWAYS) {
            return;
        }

        // Going back to rest means getting closer to the resting spot and aiming within about
        // 40° of it. A jog (left, up, then right) ends level with the resting spot but runs
        // alongside it, so it still turns.
        var moveX = point.x - from.x;
        var moveY = point.y - from.y;
        var restX = restSpot.x - from.x;
        var restY = restSpot.y - from.y;

        var closer = distance(point, restSpot) < distance(from, restSpot) - 2;
        var aimed = moveX * restX + moveY * restY > 0.75 * Math.hypot(moveX, moveY) * Math.hypot(restX, restY);
        var returning = closer && aimed;

        var pastRest;
        if (horizontal) {
            pastRest = (point.y - restSpot.y) * sign;
        } else {
            pastRest = (point.x - restSpot.x) * sign;
        }

        var shouldTurn;

        if (ahead >= 0) {
            // Sideways has to beat forwards. Straight after a turn the thumb carries on and
            // curls as it pivots, so then sideways has to be twice as much.
            var margin = 1;
            if (point.t - lastTurnAt < FOLLOW_THROUGH_TIME) {
                margin = 2;
            }

            shouldTurn = amount >= ahead * margin && (!returning || pastRest >= PAST_REST);
        } else if (returning) {
            shouldTurn = amount >= -ahead * 1.5 && pastRest >= PAST_REST;
        } else {
            shouldTurn = amount >= -ahead * 0.4;
        }

        if (!shouldTurn) {
            return;
        }

        path = [point];
        lastTurnAt = point.t;

        if (horizontal) {
            options.turn(0, sign);
        } else {
            options.turn(sign, 0);
        }
    }

    return {
        start: function (x, y, t) {
            path = [{ x: x, y: y, t: t }];
            restSpot = { x: x, y: y };
            leashPoint = { x: x, y: y };
        },

        move: function (x, y, t) {
            if (!restSpot) {
                return;
            }

            var point = { x: x, y: y, t: t };
            track(point, path[path.length - 1]);
            path.push(point);
            decide(point);
        },

        end: function () {
            path = [];
            restSpot = null;
            leashPoint = null;
            lastTurnAt = -Infinity;
        },

        // Where the finger is compared to the leash point.
        offset: function () {
            var point = path[path.length - 1];

            if (!point) {
                return { x: 0, y: 0 };
            }

            return { x: point.x - leashPoint.x, y: point.y - leashPoint.y };
        }
    };
}

// The little screen in the middle of the pad, drawn to look like an old green monochrome
// screen. It shows a joystick cap that follows the finger and leaves a short fading trail, two
// faint diagonals where each direction's area starts, and a dim fill over the area of the last
// turn. The scanlines and curved glass are CSS on top. It only animates while it's held or
// something is still fading. Otherwise it draws one frame and stops.
function makeCrt(stick, canvas) {
    var BACKGROUND = "#0a110c";
    var GREEN = "93, 255, 143";

    // Frames longer than this get treated as this long.
    var MAX_FRAME_TIME = 50;

    // How long the fill over the last turn's area takes to fade, in ms.
    var FILL_FADE_TIME = 200;

    // The spring that pulls the cap back to the middle. It overshoots a little.
    var SPRING_STIFFNESS = 520;
    var SPRING_DAMPING = 26;
    var SPRING_STEP_TIME = 4;

    // How far the cap can move before the screen has been measured.
    var DEFAULT_REACH = 17;

    // Each direction's area is a triangle from two corners to the middle. Corners go from
    // 0 to 1 across the screen.
    var AREAS = {
        "0,-1": [[0, 0], [1, 0]],
        "1,0": [[1, 0], [1, 1]],
        "0,1": [[1, 1], [0, 1]],
        "-1,0": [[0, 1], [0, 0]]
    };

    var ctx = canvas.getContext("2d");

    // The trail is drawn on its own canvas, where it fades out a little each frame.
    var trail = document.createElement("canvas");
    var trailCtx = trail.getContext("2d");

    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Half the width of the joystick cap. resize() sets it from the screen size.
    var capSize = 8;

    var screenSize = 0;
    var pixelRatio = 1;
    var position = { x: 0, y: 0 };
    var velocity = { x: 0, y: 0 };
    var trailEnd = { x: 0, y: 0 };
    var held = false;
    var springing = false;
    var fill = { dir: null, strength: 0 };
    var lastLitAt = -Infinity;
    var frameRequest = null;
    var lastFrameAt = 0;
    var nextFlickerAt = 0;

    // How fast the trail fades. It's gone within about 200ms, or much sooner with reduced motion.
    function fadeTime() {
        if (reducedMotion.matches) {
            return 15;
        }

        return 50;
    }

    function resize() {
        var cssSize = canvas.clientWidth;
        if (!cssSize) {
            return;
        }

        screenSize = cssSize;
        capSize = Math.round(screenSize * 0.18);
        pixelRatio = window.devicePixelRatio || 1;

        var pixels = Math.round(screenSize * pixelRatio);
        canvas.width = pixels;
        canvas.height = pixels;
        trail.width = pixels;
        trail.height = pixels;

        clearTrail();
        trailEnd = { x: position.x, y: position.y };
        render();
    }

    function clearTrail() {
        trailCtx.setTransform(1, 0, 0, 1, 0, 0);
        trailCtx.globalAlpha = 1;
        trailCtx.fillStyle = BACKGROUND;
        trailCtx.fillRect(0, 0, trail.width, trail.height);
    }

    function maxOffset() {
        return screenSize / 2 - capSize - 3;
    }

    // The trail fades by painting the background over it at a low opacity instead of clearing
    // it. Then a line is drawn along the way the cap moved since the last frame.
    function updateTrail(elapsed, now) {
        trailCtx.setTransform(1, 0, 0, 1, 0, 0);
        trailCtx.globalAlpha = 1 - Math.exp(-elapsed / fadeTime());
        trailCtx.fillStyle = BACKGROUND;
        trailCtx.fillRect(0, 0, trail.width, trail.height);
        trailCtx.globalAlpha = 1;

        if (Math.hypot(position.x - trailEnd.x, position.y - trailEnd.y) < 0.3) {
            return;
        }

        var center = screenSize / 2;
        trailCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        trailCtx.lineCap = "round";
        trailCtx.lineWidth = capSize * 1.6;
        trailCtx.strokeStyle = "rgba(" + GREEN + ", 0.22)";
        trailCtx.shadowColor = "rgba(" + GREEN + ", 0.4)";
        trailCtx.shadowBlur = 6 * pixelRatio;
        trailCtx.beginPath();
        trailCtx.moveTo(center + trailEnd.x, center + trailEnd.y);
        trailCtx.lineTo(center + position.x, center + position.y);
        trailCtx.stroke();
        trailCtx.shadowBlur = 0;

        trailEnd = { x: position.x, y: position.y };
        lastLitAt = now;
    }

    function render() {
        if (!screenSize) {
            return;
        }

        var center = screenSize / 2;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(trail, 0, 0);
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        // A dim fill over the area of the last turn, which fades like the trail.
        if (fill.dir && fill.strength > 0.01) {
            var area = AREAS[fill.dir];
            ctx.fillStyle = "rgba(" + GREEN + ", " + (0.16 * fill.strength) + ")";
            ctx.beginPath();
            ctx.moveTo(area[0][0] * screenSize, area[0][1] * screenSize);
            ctx.lineTo(area[1][0] * screenSize, area[1][1] * screenSize);
            ctx.lineTo(center, center);
            ctx.closePath();
            ctx.fill();
        }

        // The two diagonals, corner to corner.
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(" + GREEN + ", 0.17)";
        ctx.shadowColor = "rgba(" + GREEN + ", 0.35)";
        ctx.shadowBlur = 3 * pixelRatio;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(screenSize, screenSize);
        ctx.moveTo(screenSize, 0);
        ctx.lineTo(0, screenSize);
        ctx.stroke();

        // The joystick cap is a rounded square with a wide dim glow around it, a bright
        // outline, a fainter inner outline and a bright dot in the middle.
        var x = center + position.x;
        var y = center + position.y;

        var glow = ctx.createRadialGradient(x, y, 0, x, y, capSize * 2.2);
        glow.addColorStop(0, "rgba(" + GREEN + ", 0.16)");
        glow.addColorStop(1, "rgba(" + GREEN + ", 0)");
        ctx.shadowBlur = 0;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, capSize * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = "rgba(" + GREEN + ", 0.6)";
        ctx.shadowBlur = 6 * pixelRatio;
        roundRect(x - capSize, y - capSize, capSize * 2, capSize * 2, capSize * 0.35);
        ctx.fillStyle = "rgba(" + GREEN + ", 0.14)";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#5dff8f";
        ctx.stroke();

        var inner = capSize * 0.55;
        ctx.shadowBlur = 3 * pixelRatio;
        roundRect(x - inner, y - inner, inner * 2, inner * 2, inner * 0.35);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(" + GREEN + ", 0.45)";
        ctx.stroke();

        var dot = ctx.createRadialGradient(x, y, 0, x, y, capSize * 0.3);
        dot.addColorStop(0, "#d6ffe2");
        dot.addColorStop(1, "rgba(" + GREEN + ", 0)");
        ctx.shadowBlur = 0;
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(x, y, capSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
    }

    function roundRect(x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
    }

    // The spring is worked out in small steps so a slow frame can't make it fly off.
    function spring(elapsed) {
        var steps = Math.ceil(elapsed / SPRING_STEP_TIME);
        var stepSeconds = elapsed / steps / 1000;

        for (var i = 0; i < steps; i++) {
            velocity.x += (-SPRING_STIFFNESS * position.x - SPRING_DAMPING * velocity.x) * stepSeconds;
            velocity.y += (-SPRING_STIFFNESS * position.y - SPRING_DAMPING * velocity.y) * stepSeconds;
            position.x += velocity.x * stepSeconds;
            position.y += velocity.y * stepSeconds;
        }

        if (Math.hypot(position.x, position.y) < 0.2 && Math.hypot(velocity.x, velocity.y) < 5) {
            position = { x: 0, y: 0 };
            velocity = { x: 0, y: 0 };
            springing = false;
        }
    }

    // The screen's brightness changes very slightly at random moments while it's animating.
    function flicker(now) {
        if (reducedMotion.matches || now < nextFlickerAt) {
            return;
        }

        var calm = Math.random() < 0.6;

        if (calm) {
            canvas.style.opacity = "1";
        } else {
            canvas.style.opacity = String(1 - Math.random() * 0.03);
        }

        if (calm) {
            nextFlickerAt = now + (300 + Math.random() * 1200);
        } else {
            nextFlickerAt = now + (30 + Math.random() * 90);
        }
    }

    function frame(now) {
        var elapsed = Math.min(now - lastFrameAt, MAX_FRAME_TIME);
        lastFrameAt = now;

        if (springing) {
            spring(elapsed);
        }

        fill.strength *= Math.exp(-elapsed / FILL_FADE_TIME);
        updateTrail(elapsed, now);
        flicker(now);

        var fading = now - lastLitAt < fadeTime() * 6;

        if (held || springing || fill.strength > 0.01 || fading) {
            render();
            frameRequest = requestAnimationFrame(frame);
            return;
        }

        // Once everything has settled, clear what's left of the trail so nothing faint stays
        // behind, and stop animating.
        frameRequest = null;
        fill.strength = 0;
        canvas.style.opacity = "";
        clearTrail();
        render();
    }

    function wake() {
        if (frameRequest === null && screenSize) {
            lastFrameAt = performance.now();
            frameRequest = requestAnimationFrame(frame);
        }
    }

    if (typeof ResizeObserver === "function") {
        new ResizeObserver(resize).observe(canvas);
    }

    window.addEventListener("resize", resize);
    resize();

    return {
        // How far the cap can move from the middle.
        reach: function () {
            if (screenSize) {
                return maxOffset();
            }

            return DEFAULT_REACH;
        },

        hold: function () {
            held = true;
            springing = false;
            velocity = { x: 0, y: 0 };
            wake();
        },

        moveTo: function (x, y) {
            var max = maxOffset();

            position = {
                x: Math.max(-max, Math.min(max, x)),
                y: Math.max(-max, Math.min(max, y))
            };

            wake();
        },

        release: function () {
            held = false;

            if (reducedMotion.matches) {
                position = { x: 0, y: 0 };
            } else {
                springing = true;
            }

            wake();
        },

        light: function (dir) {
            if (dir) {
                fill = { dir: dir, strength: 1 };
            } else {
                fill.strength = 0;
            }

            wake();
        }
    };
}
