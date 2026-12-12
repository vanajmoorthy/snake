// Tries the iOS switch haptic trick from different touch events, to see which ones iOS allows.
// This is the same tick the d-pad uses in dpad.js.
function tick() {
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
    input.blur();
    label.remove();
}

document.getElementById("env").textContent = navigator.userAgent;

function tile(name) {
    var el = document.querySelector('[data-test="' + name + '"]');
    var count = el.querySelector("i");
    var n = 0;

    return {
        el: el,
        fire: function () {
            tick();
            n++;
            count.textContent = n;
            el.classList.add("flash");
            setTimeout(function () {
                el.classList.remove("flash");
            }, 120);
        }
    };
}

var t1 = tile("touchstart");
t1.el.addEventListener("touchstart", t1.fire);

var t2 = tile("pointerdown");
t2.el.addEventListener("pointerdown", t2.fire);

var t3 = tile("touchmove");
var last = null;
t3.el.addEventListener("touchstart", function (e) {
    last = { x: e.touches[0].clientX, y: e.touches[0].clientY };
});
t3.el.addEventListener("touchmove", function (e) {
    e.preventDefault();
    var t = e.touches[0];
    if (last && Math.hypot(t.clientX - last.x, t.clientY - last.y) >= 40) {
        last = { x: t.clientX, y: t.clientY };
        t3.fire();
    }
}, { passive: false });

var t4 = tile("touchend");
t4.el.addEventListener("touchend", t4.fire);

var t5 = tile("later");
t5.el.addEventListener("touchend", function () {
    setTimeout(t5.fire, 300);
});

var t6 = tile("click");
t6.el.addEventListener("click", t6.fire);

var t7 = tile("holdlift");
t7.el.addEventListener("touchmove", function (e) {
    e.preventDefault();
}, { passive: false });
t7.el.addEventListener("touchend", t7.fire);
