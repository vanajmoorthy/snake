// The d-pad under the board on touch screens. Each page that uses it defines turn(x, y).

// A tiny buzz on each turn where the browser can vibrate, which is Chrome on Android. iPhones
// have no way for a web page to do haptics, so there it does nothing and the turn sound has to do.
function buzz() {
    if (typeof navigator.vibrate === "function") {
        navigator.vibrate(8);
    }
}

// The d-pad turns on pointerdown rather than click so there's no wait for the finger to lift.
function bindDpad() {
    var keys = document.querySelectorAll(".dpad-key");

    keys.forEach(function (key) {
        var dir = key.dataset.dir.split(",").map(Number);

        key.addEventListener("pointerdown", function (e) {
            e.preventDefault();
            key.classList.add("is-down");
            turn(dir[0], dir[1]);
            buzz();
        });

        ["pointerup", "pointercancel", "pointerleave"].forEach(function (type) {
            key.addEventListener(type, function () {
                key.classList.remove("is-down");
            });
        });

        key.addEventListener("contextmenu", function (e) {
            e.preventDefault();
        });
    });

    bindStick();
}

// Drag on the little screen in the middle of the pad to steer. Turns come from where the finger
// has moved recently rather than how far it is from the centre, so with your thumb held down a
// small nudge in a new direction turns straight away, the same as chaining swipes on the board.
// The screen itself is drawn by makeCrt() below; it only shows what the finger is doing.
function bindStick() {
    var stick = document.getElementById("stick");
    var crt = makeCrt(stick, document.getElementById("crt"));
    var keys = {
        "0,-1": document.querySelector(".dpad-key.up"),
        "0,1": document.querySelector(".dpad-key.down"),
        "-1,0": document.querySelector(".dpad-key.left"),
        "1,0": document.querySelector(".dpad-key.right")
    };
    var nudge = 9;
    var sideways = 3;
    var held = null;
    var anchor = null;

    function light(dir) {
        Object.keys(keys).forEach(function (k) {
            keys[k].classList.toggle("is-down", k === dir);
        });
        crt.light(dir);
    }

    function moveKnob(e) {
        crt.moveTo(e.clientX - held.x, e.clientY - held.y);
    }

    // Pulling your thumb back from up towards left often reads as mostly "down", which would
    // be straight back into yourself. So when the main direction is backwards this goes with the
    // sideways part of the movement instead, even a small one, and keeps adding up movement until
    // it's big enough rather than throwing it away. Each page defines heading() for this.
    function steer(e) {
        var dx = e.clientX - anchor.x;
        var dy = e.clientY - anchor.y;
        var ax = Math.abs(dx);
        var ay = Math.abs(dy);

        if (ax < nudge && ay < nudge) {
            return;
        }

        var main = ax > ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
        var side = ax > ay ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
        var sideAmount = ax > ay ? ay : ax;
        var now = heading();

        var dir = main;
        if (main[0] === -now[0] && main[1] === -now[1]) {
            if (sideAmount < sideways) {
                // Keep adding up for a while so a small sideways move can still win, but not
                // forever or old movement would decide the next turn.
                if (Math.max(ax, ay) > nudge * 3) {
                    anchor = { x: e.clientX, y: e.clientY };
                }
                return;
            }

            dir = side;
        }

        anchor = { x: e.clientX, y: e.clientY };

        if (dir[0] === now[0] && dir[1] === now[1]) {
            return;
        }

        turn(dir[0], dir[1]);
        light(dir.join(","));
        buzz();
    }

    function move(e) {
        moveKnob(e);
        steer(e);
    }

    function release() {
        held = null;
        anchor = null;
        light(null);
        stick.classList.remove("is-held");
        crt.release();
    }

    stick.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        stick.setPointerCapture(e.pointerId);
        held = { x: e.clientX, y: e.clientY };
        anchor = held;
        stick.classList.add("is-held");
        crt.hold();
    });

    stick.addEventListener("pointermove", function (e) {
        if (held) {
            move(e);
        }
    });

    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
}

// The little screen in the middle of the pad, drawn like an old monochrome CRT: a phosphor
// joystick cap that follows the finger and leaves a short afterglow, two faint diagonals marking where each
// direction's zone starts, and a dim wash over the zone of the last turn taken. Scanlines and
// the curved glass are CSS on top. It only animates while held or while something is still
// fading; at rest it draws one frame and stops.
function makeCrt(stick, canvas) {
    var ctx = canvas.getContext("2d");
    var trail = document.createElement("canvas"); // where the afterglow builds up and decays
    var tctx = trail.getContext("2d");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    var BG = "#0a110c";
    var GREEN = "93, 255, 143";
    var cap = 8; // half the width of the joystick cap, set from the screen size in size()

    var w = 0;
    var dpr = 1;
    var pos = { x: 0, y: 0 };
    var vel = { x: 0, y: 0 };
    var drawn = { x: 0, y: 0 }; // where the trail last reached
    var held = false;
    var springing = false;
    var wash = { dir: null, v: 0 };
    var lastGlow = -Infinity; // when the trail last got new light
    var raf = null;
    var last = 0;
    var nextFlicker = 0;

    // How fast the afterglow decays: gone within about 200ms, or much sooner with reduced motion.
    function tau() {
        return reduce.matches ? 15 : 50;
    }

    function size() {
        var cssW = canvas.clientWidth;
        if (!cssW) {
            return;
        }

        w = cssW;
        cap = Math.round(w * 0.18);
        dpr = window.devicePixelRatio || 1;
        canvas.width = trail.width = Math.round(w * dpr);
        canvas.height = trail.height = Math.round(w * dpr);
        clearTrail();
        drawn = { x: pos.x, y: pos.y };
        render();
    }

    function clearTrail() {
        tctx.setTransform(1, 0, 0, 1, 0, 0);
        tctx.globalAlpha = 1;
        tctx.fillStyle = BG;
        tctx.fillRect(0, 0, trail.width, trail.height);
    }

    function limit() {
        return w / 2 - cap - 3;
    }

    // Phosphor decay: paint the background over the trail at a little opacity instead of
    // clearing it, then lay down light along the path the dot took since the last frame.
    function fadeTrail(dt, now) {
        tctx.setTransform(1, 0, 0, 1, 0, 0);
        tctx.globalAlpha = 1 - Math.exp(-dt / tau());
        tctx.fillStyle = BG;
        tctx.fillRect(0, 0, trail.width, trail.height);
        tctx.globalAlpha = 1;

        if (Math.hypot(pos.x - drawn.x, pos.y - drawn.y) < 0.3) {
            return;
        }

        var c = w / 2;
        tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        tctx.lineCap = "round";
        tctx.lineWidth = cap * 1.6;
        tctx.strokeStyle = "rgba(" + GREEN + ", 0.22)";
        tctx.shadowColor = "rgba(" + GREEN + ", 0.4)";
        tctx.shadowBlur = 6 * dpr;
        tctx.beginPath();
        tctx.moveTo(c + drawn.x, c + drawn.y);
        tctx.lineTo(c + pos.x, c + pos.y);
        tctx.stroke();
        tctx.shadowBlur = 0;

        drawn = { x: pos.x, y: pos.y };
        lastGlow = now;
    }

    var ZONES = {
        "0,-1": [[0, 0], [1, 0]],
        "1,0": [[1, 0], [1, 1]],
        "0,1": [[1, 1], [0, 1]],
        "-1,0": [[0, 1], [0, 0]]
    };

    function render() {
        if (!w) {
            return;
        }

        var c = w / 2;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(trail, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // The zone of the last turn, a dim wash that decays like the trail.
        if (wash.dir && wash.v > 0.01) {
            var z = ZONES[wash.dir];
            ctx.fillStyle = "rgba(" + GREEN + ", " + (0.16 * wash.v) + ")";
            ctx.beginPath();
            ctx.moveTo(z[0][0] * w, z[0][1] * w);
            ctx.lineTo(z[1][0] * w, z[1][1] * w);
            ctx.lineTo(c, c);
            ctx.closePath();
            ctx.fill();
        }

        // The X, corner to corner.
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(" + GREEN + ", 0.17)";
        ctx.shadowColor = "rgba(" + GREEN + ", 0.35)";
        ctx.shadowBlur = 3 * dpr;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, w);
        ctx.moveTo(w, 0);
        ctx.lineTo(0, w);
        ctx.stroke();

        // The joystick cap: a rounded square drawn in phosphor, with a wide dim bloom, a lit
        // outline, a fainter inner ring like the dish of a thumb pad, and a hot centre.
        var x = c + pos.x;
        var y = c + pos.y;
        var bloom = ctx.createRadialGradient(x, y, 0, x, y, cap * 2.2);
        bloom.addColorStop(0, "rgba(" + GREEN + ", 0.16)");
        bloom.addColorStop(1, "rgba(" + GREEN + ", 0)");
        ctx.shadowBlur = 0;
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(x, y, cap * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = "rgba(" + GREEN + ", 0.6)";
        ctx.shadowBlur = 6 * dpr;
        roundRect(x - cap, y - cap, cap * 2, cap * 2, cap * 0.35);
        ctx.fillStyle = "rgba(" + GREEN + ", 0.14)";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#5dff8f";
        ctx.stroke();

        var inner = cap * 0.55;
        ctx.shadowBlur = 3 * dpr;
        roundRect(x - inner, y - inner, inner * 2, inner * 2, inner * 0.35);
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(" + GREEN + ", 0.45)";
        ctx.stroke();

        var hot = ctx.createRadialGradient(x, y, 0, x, y, cap * 0.3);
        hot.addColorStop(0, "#d6ffe2");
        hot.addColorStop(1, "rgba(" + GREEN + ", 0)");
        ctx.shadowBlur = 0;
        ctx.fillStyle = hot;
        ctx.beginPath();
        ctx.arc(x, y, cap * 0.3, 0, Math.PI * 2);
        ctx.fill();
    }

    function roundRect(x, y, sw, sh, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + sw, y, x + sw, y + sh, r);
        ctx.arcTo(x + sw, y + sh, x, y + sh, r);
        ctx.arcTo(x, y + sh, x, y, r);
        ctx.arcTo(x, y, x + sw, y, r);
        ctx.closePath();
    }

    // A spring back to the centre that overshoots a touch, stepped in small slices so a slow
    // frame can't blow it up.
    function spring(dt) {
        var steps = Math.ceil(dt / 4);
        var h = dt / steps / 1000;
        for (var i = 0; i < steps; i++) {
            vel.x += (-520 * pos.x - 26 * vel.x) * h;
            vel.y += (-520 * pos.y - 26 * vel.y) * h;
            pos.x += vel.x * h;
            pos.y += vel.y * h;
        }

        if (Math.hypot(pos.x, pos.y) < 0.2 && Math.hypot(vel.x, vel.y) < 5) {
            pos = { x: 0, y: 0 };
            vel = { x: 0, y: 0 };
            springing = false;
        }
    }

    // A very slight brightness wobble at irregular moments, only while the screen is awake.
    function flicker(now) {
        if (reduce.matches || now < nextFlicker) {
            return;
        }

        var calm = Math.random() < 0.6;
        canvas.style.opacity = calm ? "1" : String(1 - Math.random() * 0.03);
        nextFlicker = now + (calm ? 300 + Math.random() * 1200 : 30 + Math.random() * 90);
    }

    function frame(now) {
        var dt = Math.min(now - last, 50);
        last = now;

        if (springing) {
            spring(dt);
        }

        wash.v *= Math.exp(-dt / 200);
        fadeTrail(dt, now);
        flicker(now);

        var fading = now - lastGlow < tau() * 6;
        if (held || springing || wash.v > 0.01 || fading) {
            render();
            raf = requestAnimationFrame(frame);
            return;
        }

        // Settled: wipe what's left of the afterglow so no faint residue sticks, and stop.
        raf = null;
        wash.v = 0;
        canvas.style.opacity = "";
        clearTrail();
        render();
    }

    function wake() {
        if (raf === null && w) {
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }
    }

    if (typeof ResizeObserver === "function") {
        new ResizeObserver(size).observe(canvas);
    }
    window.addEventListener("resize", size);
    size();

    return {
        hold: function () {
            held = true;
            springing = false;
            vel = { x: 0, y: 0 };
            wake();
        },

        moveTo: function (dx, dy) {
            var m = limit();
            pos = {
                x: Math.max(-m, Math.min(m, dx)),
                y: Math.max(-m, Math.min(m, dy))
            };
            wake();
        },

        release: function () {
            held = false;
            if (reduce.matches) {
                pos = { x: 0, y: 0 };
            } else {
                springing = true;
            }
            wake();
        },

        light: function (dir) {
            if (dir) {
                wash = { dir: dir, v: 1 };
            } else {
                wash.v = 0;
            }
            wake();
        }
    };
}
