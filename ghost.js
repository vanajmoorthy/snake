function ghostActive() {
    return ghostUntil > playTime;
}

// You can hold one ghost at a time, or two once you reach GHOST_PAIR_AT.
function maxGhosts() {
    if (s.count >= GHOST_PAIR_AT) {
        return 2;
    }

    return 1;
}

// Catching the mini snake gives you a ghost.
function earnGhost(x, y) {
    if (ghosts >= maxGhosts()) {
        return;
    }

    ghosts++;
    Effects.float(x, y + 1, "+ghost", COLORS.ghost);
}

function useGhost() {
    if (state !== "playing" || ghosts === 0 || ghostActive()) {
        return;
    }

    ghosts--;
    ghostUntil = playTime + GHOST_TIME;
    Sound.play("ghost");
}

function updateGhostButton() {
    var ready = ghosts > 0;

    ui.ghost.disabled = !ready || state !== "playing";
    ui.ghost.classList.toggle("is-ready", ready);
    ui.ghost.classList.toggle("is-active", ghostActive());

    // The count only shows once you can hold more than one.
    ui.ghostCount.hidden = !ready || maxGhosts() < 2;
    ui.ghostCount.textContent = ghosts;
}
