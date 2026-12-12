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

// Drag the knob in the middle of the pad to steer. Turns come from where the finger has moved
// recently rather than how far it is from the centre, so with your thumb held down a small nudge
// in a new direction turns straight away, the same as chaining swipes on the board.
function bindStick() {
    var stick = document.getElementById("stick");
    var knob = document.getElementById("knob");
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
    }

    function moveKnob(e) {
        var dx = e.clientX - held.x;
        var dy = e.clientY - held.y;
        var reach = stick.offsetWidth * 0.4;
        var dist = Math.hypot(dx, dy);

        if (dist > reach) {
            dx = dx / dist * reach;
            dy = dy / dist * reach;
        }

        knob.style.transform = "translate(" + dx + "px, " + dy + "px)";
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
        knob.style.transform = "";
    }

    stick.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        stick.setPointerCapture(e.pointerId);
        held = { x: e.clientX, y: e.clientY };
        anchor = held;
        stick.classList.add("is-held");
    });

    stick.addEventListener("pointermove", function (e) {
        if (held) {
            move(e);
        }
    });

    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
}
