(function () {
    var host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
        return;
    }

    function setScore(score) {
        var before = s.count;
        var gained = score - before;

        if (gained > 0) {
            s.growth += gained;
            foodsEaten += gained;
        }

        s.count = score;
        updateScore();
        checkMilestones(before, score);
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
        ["+1", function () { setScore(s.count + 1); }],
        ["+10", function () { setScore(s.count + 10); }],
        ["14", function () { setScore(14); }],
        ["59", function () { setScore(59); }],
        ["66", function () { setScore(66); }],
        ["74", function () { setScore(74); }],
        ["89", function () { setScore(89); }],
        ["119", function () { setScore(119); }],
        ["139", function () { setScore(139); }],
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
