function isTyping(target) {
    return target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

function toggleSound() {
    Sound.setMuted(!Sound.isMuted());
    updateSoundButton();
}

function updateSoundButton() {
    var muted = Sound.isMuted();

    ui.sound.classList.toggle("is-muted", muted);

    if (muted) {
        ui.sound.setAttribute("aria-label", "Turn sound on");
    } else {
        ui.sound.setAttribute("aria-label", "Turn sound off");
    }
}

function bindKeys() {
    var directions = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        w: [0, -1],
        s: [0, 1],
        a: [-1, 0],
        d: [1, 0]
    };

    window.addEventListener("keydown", function (e) {
        if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
            return;
        }

        var key = e.key;
        if (key.length === 1) {
            key = key.toLowerCase();
        }

        if (directions[key]) {
            e.preventDefault();
            turn(directions[key][0], directions[key][1]);
            return;
        }

        if (key === "m") {
            toggleSound();
            return;
        }

        if (key === " ") {
            e.preventDefault();

            if (state === "playing") {
                useGhost();
            } else if (state === "paused") {
                togglePause();
            } else {
                startGame();
            }

            return;
        }

        if (key === "Escape" || key === "p") {
            if (state === "playing" || state === "paused") {
                e.preventDefault();
                togglePause();
            }

            return;
        }

        if (key === "Enter" && state === "dead" && !e.target.closest("button")) {
            e.preventDefault();
            startGame();
        }
    });
}

function bindButtons() {
    // This blurs the button after a click or the next Space press would click it again.
    ui.pause.addEventListener("click", function () {
        togglePause();
        ui.pause.blur();
    });

    ui.sound.addEventListener("click", function () {
        toggleSound();
        ui.sound.blur();
    });

    ui.ghost.addEventListener("click", function () {
        useGhost();
        ui.ghost.blur();
    });

    document.getElementById("play-again").addEventListener("click", startGame);

    ui.overlay.addEventListener("click", function (e) {
        if (e.target.closest("button, input, form")) {
            return;
        }

        if (state === "ready" || state === "paused") {
            startGame();
        }
    });
}

// Swipes only count when they start on the board, so the rest of the screen is safe to
// rest a thumb on. Turns will fire mid-swipe so you can chain them without lifting your finger.
function bindSwipes() {
    var threshold = 24;
    var start = null;

    document.addEventListener("touchstart", function (e) {
        if (e.touches.length !== 1 || !e.target.closest("#board")) {
            start = null;
            return;
        }

        start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    document.addEventListener("touchmove", function (e) {
        // This stops the page itself from scrolling or pull-to-refreshing.
        if (!e.target.closest(".scroll")) {
            e.preventDefault();
        }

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

// The d-pad turns on pointerdown rather than click so there's no wait for the finger to lift.
function bindDpad() {
    var keys = document.querySelectorAll(".dpad-key");

    keys.forEach(function (key) {
        var dir = key.dataset.dir.split(",").map(Number);

        key.addEventListener("pointerdown", function (e) {
            e.preventDefault();
            key.classList.add("is-down");
            turn(dir[0], dir[1]);

            if (navigator.vibrate) {
                navigator.vibrate(8);
            }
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

        if (navigator.vibrate) {
            navigator.vibrate(6);
        }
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
