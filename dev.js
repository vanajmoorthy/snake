// A little cheat panel for trying things out. Only shows up when running locally.
(function () {
    var host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
        return;
    }

    // Pretend every point was a food, so length and speed match the score.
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
        ["mini", spawnMini],
        ["mini 60s", function () {
            spawnMini();
            if (mini) {
                miniEndsAt = playTime + 60000;
            }
        }],
        ["bonus", startBonus],
        ["reset", function () { newGame(); setState("ready"); }]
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

    var style = document.createElement("style");
    style.textContent =
        ".dev-panel { position: fixed; left: 8px; bottom: 8px; z-index: 50; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; max-width: calc(100vw - 16px); font-size: 12px; }" +
        ".dev-panel span { color: var(--muted); margin-right: 4px; }" +
        ".dev-panel button { background: #2a2a2a; border: 1px solid #3a3a3a; border-radius: 6px; padding: 4px 8px; font-size: 12px; }";
    document.head.appendChild(style);
})();
