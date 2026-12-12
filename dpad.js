// The d-pad under the board on touch screens. Each page that uses it defines turn(x, y).

// A tiny tap of haptic feedback when you turn.
//
// Android browsers have navigator.vibrate, which works as soon as a finger touches down.
//
// iPhones have no vibrate, but since iOS 18 Safari gives a haptic tick when a switch-style
// checkbox gets toggled, so this clicks a hidden one. iOS only allows that inside a real tap,
// which for a finger means when it lifts (touchend), not when it lands or while it drags. So on
// iPhones the keys tick as your finger comes off them, and the joystick can't tick at all.
var Haptics = (function () {
    var canVibrate = typeof navigator.vibrate === "function";

    function tickSwitch() {
        var label = document.createElement("label");
        label.className = "haptic";
        label.setAttribute("aria-hidden", "true");

        var input = document.createElement("input");
        input.type = "checkbox";
        input.setAttribute("switch", "");
        input.tabIndex = -1;

        label.appendChild(input);
        document.body.appendChild(label);
        label.click();

        // The click focuses the switch, which would make the keyboard handler think you're typing.
        input.blur();
        label.remove();
    }

    return {
        // Call on touch down or mid-drag. Buzzes where the browser lets it then.
        now: function () {
            if (canVibrate) {
                navigator.vibrate(8);
            }
        },

        // Call from a touchend handler. Ticks on iPhones, where that's the only place it can.
        onLift: function () {
            if (!canVibrate) {
                tickSwitch();
            }
        }
    };
})();

// The d-pad turns on pointerdown rather than click so there's no wait for the finger to lift.
function bindDpad() {
    var keys = document.querySelectorAll(".dpad-key");

    keys.forEach(function (key) {
        var dir = key.dataset.dir.split(",").map(Number);

        key.addEventListener("pointerdown", function (e) {
            e.preventDefault();
            key.classList.add("is-down");
            turn(dir[0], dir[1]);
            Haptics.now();
        });

        key.addEventListener("touchend", function () {
            Haptics.onLift();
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

        Haptics.now();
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
