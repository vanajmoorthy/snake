(function () {
    var host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
        return;
    }

    function setScore(target) {
        var before = score;
        var gained = target - before;

        if (gained > 0) {
            s.growth += gained;
            foodsEaten += gained;
        }

        score = target;
        updateScore();
        checkMilestones(before, target);
    }

    function resetGame() {
        newGame();
        setState("ready");
    }

    function startBonus() {
        if (!mini) {
            spawnMini();
        }

        if (mini) {
            catchMini("BONUS!");
        }
    }

    var buttons = [
        ["+1", function () { setScore(score + 1); }],
        ["+10", function () { setScore(score + 10); }],
        ["14", function () { setScore(14); }],
        ["59", function () { setScore(59); }],
        ["66", function () { setScore(66); }],
        ["74", function () { setScore(74); }],
        ["89", function () { setScore(89); }],
        ["119", function () { setScore(119); }],
        ["139", function () { setScore(139); }],
        ["200", function () { setScore(200); }],
        ["10.5/s", function () { LAST_SPEED = 10.5; }],
        ["11/s", function () { LAST_SPEED = 11; }],
        ["mini", spawnMini],
        ["mini 60s", function () {
            spawnMini();
            if (mini) {
                miniEndsAt = playTime + 60000;
            }
        }],
        ["bonus", startBonus],
        ["ghost", function () {
            if (state === "dead") {
                resetGame();
            }

            ghosts = Math.min(ghosts + 1, maxGhosts());
        }],
        ["reset", resetGame]
    ];

    var panel = document.createElement("div");
    panel.className = "dev-panel";

    var label = document.createElement("span");
    label.textContent = "dev";
    panel.appendChild(label);

    buttons.forEach(function (entry) {
        var button = document.createElement("button");
        button.textContent = entry[0];

        button.addEventListener("click", function () {
            entry[1]();
            button.blur();
        });

        panel.appendChild(button);
    });

    document.body.appendChild(panel);
})();
