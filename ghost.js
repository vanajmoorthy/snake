function ghostActive() {
    return ghostUntil > playTime;
}

// Catching the mini snake gives you a ghost. You can only hold one at a time.
function earnGhost(x, y) {
    if (ghostReady) {
        return;
    }

    ghostReady = true;
    Effects.float(x, y + 1, "+ghost", COLORS.ghost);
}

function useGhost() {
    if (state !== "playing" || !ghostReady || ghostActive()) {
        return;
    }

    ghostReady = false;
    ghostUntil = playTime + GHOST_TIME;
    Sound.play("ghost");
}

function updateGhostButton() {
    ui.ghost.disabled = !ghostReady || state !== "playing";
    ui.ghost.classList.toggle("is-ready", ghostReady);
    ui.ghost.classList.toggle("is-active", ghostActive());
}
