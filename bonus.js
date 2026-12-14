// Catching the mini snake starts a bonus round where food is worth
// BONUS_POINTS. Catching another one during a round adds to the time left.
function startBonusRound() {
    bonusEndsAt = Math.max(bonusEndsAt, playTime) + BONUS_TIME;
    bonusSpan = bonusEndsAt - playTime;

    setBonusLook(true);
    Sound.startMusic();

    // Reading offsetWidth in between makes the browser start the animation
    // again, even if it's still running from the last catch.
    ui.board.classList.remove("pop");
    void ui.board.offsetWidth;
    ui.board.classList.add("pop");
}

function bonusActive() {
    return bonusEndsAt > playTime;
}

function updateBonus() {
    if (bonusEndsAt === 0) {
        return;
    }

    if (!bonusActive()) {
        bonusEndsAt = 0;
        setBonusLook(false);
        Sound.stopMusic();
        Sound.play("bonusOver");
        return;
    }

    Sound.setHurry(bonusEndsAt - playTime < 3000);
}

function updateBonusBar() {
    if (bonusEndsAt === 0) {
        return;
    }

    var left = Math.max(0, bonusEndsAt - playTime) / bonusSpan;
    ui.bonusBar.style.width = (left * 100) + "%";
}

function setBonusLook(on) {
    document.body.classList.toggle("bonus", on);
    document.getElementById("badge-bonus").hidden = !on;
}
