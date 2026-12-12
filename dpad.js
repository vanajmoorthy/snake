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
    var held = null;
    var anchor = null;
    var lastDir = null;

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

    function steer(e) {
        var dx = e.clientX - anchor.x;
        var dy = e.clientY - anchor.y;

        if (Math.abs(dx) < nudge && Math.abs(dy) < nudge) {
            return;
        }

        anchor = { x: e.clientX, y: e.clientY };

        var dir;
        if (Math.abs(dx) > Math.abs(dy)) {
            dir = [Math.sign(dx), 0];
        } else {
            dir = [0, Math.sign(dy)];
        }

        var id = dir.join(",");
        if (id === lastDir) {
            return;
        }

        lastDir = id;
        light(id);
        turn(dir[0], dir[1]);

        buzz();
    }

    function move(e) {
        moveKnob(e);
        steer(e);
    }

    function release() {
        held = null;
        anchor = null;
        lastDir = null;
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
