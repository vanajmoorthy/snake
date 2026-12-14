// This shows the global high scores that get saved by netlify/functions/scores.mjs.
// If that isn't running the game still works and the list shows empty rows.
var Leaderboard = (function () {
    // This is relative so it will also work when the game gets served under vanaj.io/snake.
    var API = "api/scores";
    var SIZE = 10;

    var scores = null;
    var myId = Store.get("snake.lastId");
    var pendingScore = 0;
    var gameToken = null;
    var pendingToken = null;

    var list = document.getElementById("score-list");
    var status = document.getElementById("scores-status");
    var openButton = document.getElementById("board-btn");
    var closeButton = document.getElementById("scores-close");
    var form = document.getElementById("name-form");
    var nameInput = document.getElementById("name-input");
    var saveButton = document.getElementById("name-save");
    var result = document.getElementById("save-result");

    nameInput.value = Store.get("snake.name") || "";

    // The last list we got is saved so a reload can show it straight away
    // instead of flashing empty rows while the real one loads.
    var savedScores = null;

    try {
        savedScores = JSON.parse(Store.get("snake.scores"));
    } catch (error) {
        savedScores = null;
    }

    function setScores(newScores) {
        scores = newScores;
        savedScores = newScores;
        Store.set("snake.scores", JSON.stringify(newScores));
    }

    function makeCell(className, text) {
        var span = document.createElement("span");
        span.className = className;
        span.textContent = text;
        return span;
    }

    function render() {
        list.textContent = "";

        var entries = scores || savedScores || [];

        if (scores && scores.length === 0) {
            status.textContent = "No scores yet. Be the first.";
        } else if (scores) {
            status.textContent = "";
        }

        // Empty spots are filled with dashes so the list always has 10 rows.
        for (var i = 0; i < SIZE; i++) {
            var entry = entries[i];
            var row = document.createElement("li");

            if (!entry) {
                row.className = "empty";
                row.appendChild(makeCell("rank", i + 1));
                row.appendChild(makeCell("name", "----"));
                row.appendChild(makeCell("pts", "---"));
                list.appendChild(row);
                continue;
            }

            if (entry.id === myId) {
                row.className = "mine";
            }

            row.appendChild(makeCell("rank", i + 1));
            row.appendChild(makeCell("name", entry.name));
            row.appendChild(makeCell("pts", entry.score));
            list.appendChild(row);
        }
    }

    function request(options) {
        return fetch(options.url || API, options).then(function (res) {
            if (!res.ok) {
                var error = new Error("Request failed: " + res.status);
                error.status = res.status;
                throw error;
            }

            return res.json();
        });
    }

    function load() {
        return request({ cache: "no-store" })
            .then(function (data) {
                setScores(data.scores);
                render();
            })
            .catch(function () {
                scores = null;
                render();
            });
    }

    function qualifies(score) {
        if (!scores || score < 1) {
            return false;
        }

        if (scores.length < SIZE) {
            return true;
        }

        return score > scores[scores.length - 1].score;
    }

    function setFormEnabled(enabled) {
        nameInput.disabled = !enabled;
        saveButton.disabled = !enabled;
    }

    // The server sends a signed token when a game starts and needs to receive it
    // back when the score is sent. So a score can't be saved unless you've played.
    function onGameStart() {
        gameToken = null;

        request({ method: "POST", url: API + "/start" })
            .then(function (data) {
                gameToken = data.token;
            })
            .catch(function () {
                gameToken = null;
            });
    }

    function onGameOver(score) {
        pendingScore = score;
        pendingToken = gameToken;
        gameToken = null;
        result.textContent = "";
        setFormEnabled(true);
        form.hidden = true;

        // The list is reloaded first so the form only shows if the score still
        // makes it on.
        // Skip this if a new game started before the list came back.
        load().then(function () {
            if (state !== "dead" || pendingScore !== score) {
                return;
            }

            form.hidden = !qualifies(score);

            // Prevent the keyboard from popping up on phones, it covers the board.
            var isTouch = window.matchMedia("(pointer: coarse)").matches;

            if (!form.hidden && !isTouch) {
                nameInput.focus();
                nameInput.select();
            }
        });
    }

    function onSaved(data) {
        setScores(data.scores);

        if (data.id) {
            myId = data.id;
            Store.set("snake.lastId", myId);
        }

        render();
        form.hidden = true;

        if (data.rank) {
            result.textContent = "Saved. You're #" + data.rank + " in the world.";
        } else {
            result.textContent = "Saved, but someone just pushed you off the board.";
        }
    }

    form.addEventListener("submit", function (e) {
        e.preventDefault();

        var name = nameInput.value.trim() || "anonymous";

        Store.set("snake.name", nameInput.value.trim());
        setFormEnabled(false);
        result.textContent = "Saving…";

        request({
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: name, score: pendingScore, token: pendingToken })
        })
            .then(onSaved)
            .catch(function (error) {
                setFormEnabled(true);

                if (error.status === 429) {
                    result.textContent = "Someone on your network just saved. Try again in a few seconds.";
                } else if (error.status === 400 || error.status === 409) {
                    form.hidden = true;
                    result.textContent = "Couldn't save that score.";
                } else {
                    result.textContent = "Couldn't save that. Try again?";
                }
            });
    });

    // Open the list as a sheet over the board on narrow screens.
    openButton.addEventListener("click", function () {
        if (state === "playing") {
            setState("paused");
        }

        document.body.classList.add("scores-open");
        load();
    });

    function isOpen() {
        return document.body.classList.contains("scores-open");
    }

    function close() {
        document.body.classList.remove("scores-open");
    }

    closeButton.addEventListener("click", close);

    document.addEventListener("click", function (e) {
        var outside = !e.target.closest(".scores, #board-btn");

        if (outside && isOpen()) {
            close();
        }
    });

    render();
    load();

    return {
        onGameStart: onGameStart,
        onGameOver: onGameOver,
        isOpen: isOpen,
        close: close
    };
})();
