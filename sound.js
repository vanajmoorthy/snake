// All sounds are generated with Web Audio so there are no audio files to load.
var Sound = (function () {
    var VOLUME = 0.3;

    var ctx = null;
    var master = null;
    var noise = null;
    var muted = localStorage.getItem("snake.muted") === "1";

    var music = {
        playing: false,
        timer: null,
        nextNoteTime: 0,
        position: 0,
        hurry: false
    };

    // Browsers only allow audio after the player has pressed or tapped something.
    function unlock() {
        if (!ctx) {
            var AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) {
                return;
            }

            ctx = new AudioContext();
            master = ctx.createGain();
            master.gain.value = muted ? 0 : VOLUME;
            master.connect(ctx.destination);
            noise = makeNoise();
        }

        // iOS Safari also has "interrupted", after locking the phone, switching apps or a call,
        // and it stays there until something resumes it, so anything that isn't running gets
        // resumed on the next tap or key.
        if (ctx.state !== "running" && ctx.state !== "closed") {
            ctx.resume();
        }
    }

    window.addEventListener("keydown", unlock);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("touchend", unlock);

    function ready() {
        return ctx && ctx.state === "running";
    }

    function makeNoise() {
        var length = ctx.sampleRate * 0.1;
        var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        var data = buffer.getChannelData(0);

        for (var i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        return buffer;
    }

    function midiToFreq(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }

    // This plays one note with a quick attack and then a fade out. slideTo will bend the pitch.
    function tone(freq, start, duration, type, volume, slideTo) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);

        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
        }

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    function hat(start, volume) {
        var source = ctx.createBufferSource();
        var filter = ctx.createBiquadFilter();
        var gain = ctx.createGain();

        source.buffer = noise;
        filter.type = "highpass";
        filter.frequency.value = 7000;

        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start(start);
        source.stop(start + 0.06);
    }

    function notes(list, gap, type, volume) {
        if (!ready()) {
            return;
        }

        var now = ctx.currentTime;

        for (var i = 0; i < list.length; i++) {
            tone(midiToFreq(list[i]), now + i * gap, gap * 1.6, type, volume);
        }
    }

    // A quiet little tick for each turn, pitched a touch higher for up and lower for down.
    var TURN_PITCH = { "0,-1": 640, "1,0": 600, "-1,0": 580, "0,1": 540 };

    var effects = {
        turn: function (x, y) {
            if (ready()) {
                var freq = TURN_PITCH[x + "," + y];
                tone(freq, ctx.currentTime, 0.035, "triangle", 0.07, freq * 0.85);
            }
        },

        eat: function () {
            if (ready()) {
                tone(520, ctx.currentTime, 0.08, "square", 0.12, 880);
            }
        },

        bonusEat: function () {
            notes([84, 88, 91], 0.04, "square", 0.1);
        },

        spawn: function () {
            notes([76, 79, 76, 79, 83], 0.05, "triangle", 0.25);
        },

        escape: function () {
            if (ready()) {
                tone(700, ctx.currentTime, 0.35, "triangle", 0.25, 150);
            }
        },

        caught: function () {
            notes([72, 76, 79, 84, 79, 84, 88], 0.06, "square", 0.12);
        },

        ghost: function () {
            notes([88, 84, 79, 76, 72], 0.04, "triangle", 0.2);
        },

        bonusOver: function () {
            notes([79, 72], 0.12, "triangle", 0.25);
        },

        infinity: function () {
            notes([60, 64, 67, 72, 76, 79, 84, 88], 0.05, "square", 0.1);
        },

        sixSeven: function () {
            notes([66, 67], 0.25, "square", 0.12);
        },

        die: function () {
            if (ready()) {
                tone(380, ctx.currentTime, 0.5, "sawtooth", 0.12, 60);
            }
        }
    };

    // The bonus tune will loop C Am F G with eight notes a bar.
    var LEAD = [
        72, 76, 79, 76, 84, 79, 76, 79,
        81, 76, 72, 76, 81, 84, 81, 76,
        77, 81, 84, 81, 77, 72, 77, 81,
        79, 83, 86, 83, 79, 81, 83, 86
    ];
    var BASS = [48, 45, 41, 43];
    var EIGHTH = 0.18;

    function scheduleNote(position, time) {
        var length = EIGHTH;
        if (music.hurry) {
            length = EIGHTH * 0.75;
        }

        tone(midiToFreq(LEAD[position]), time, length * 0.9, "square", 0.07);

        if (position % 2 === 0) {
            var root = BASS[Math.floor(position / 8)];
            if (position % 4 === 2) {
                root += 12;
            }

            tone(midiToFreq(root), time, length * 1.8, "triangle", 0.2);
        } else {
            hat(time, 0.05);
        }

        return length;
    }

    // This schedules notes a little ahead so the beat will stay steady even if a frame is slow.
    function scheduler() {
        while (music.nextNoteTime < ctx.currentTime + 0.12) {
            var length = scheduleNote(music.position, music.nextNoteTime);
            music.nextNoteTime += length;
            music.position = (music.position + 1) % LEAD.length;
        }
    }

    function startMusic() {
        if (music.playing || !ready()) {
            return;
        }

        music.playing = true;
        music.position = 0;
        music.nextNoteTime = ctx.currentTime + 0.05;
        music.timer = setInterval(scheduler, 25);
    }

    function stopMusic() {
        music.playing = false;
        music.hurry = false;
        clearInterval(music.timer);
    }

    function setHurry(hurry) {
        music.hurry = hurry;
    }

    function setMuted(value) {
        muted = value;
        localStorage.setItem("snake.muted", muted ? "1" : "0");

        if (master) {
            master.gain.value = muted ? 0 : VOLUME;
        }
    }

    function isMuted() {
        return muted;
    }

    return {
        play: function (name, a, b) {
            effects[name](a, b);
        },
        startMusic: startMusic,
        stopMusic: stopMusic,
        setHurry: setHurry,
        setMuted: setMuted,
        isMuted: isMuted
    };
})();
