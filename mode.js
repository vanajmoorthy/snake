// Closes the version dropdown when you tap anywhere else, and drops focus from it so Space and
// the arrow keys go back to the game.
(function () {
    var mode = document.getElementById("mode");
    if (!mode) {
        return;
    }

    mode.addEventListener("toggle", function () {
        mode.querySelector("summary").blur();
    });

    document.addEventListener("pointerdown", function (e) {
        if (mode.open && !mode.contains(e.target)) {
            mode.open = false;
        }
    });
})();
