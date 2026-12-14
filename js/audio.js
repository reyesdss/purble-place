(function (global) {
  "use strict";

  const SFX_NAMES = [
    "sfx_click", "sfx_fail", "sfx_lose", "sfx_conveyor", "sfx_pan",
    "sfx_batter", "sfx_filling", "sfx_icing", "sfx_deco", "sfx_oven",
    "sfx_box", "sfx_trash", "sfx_win", "sfx_flip", "sfx_match",
    "sfx_mismatch", "sfx_powerup", "sfx_boardclear", "sfx_curtain", "sfx_shopwin"
  ];

  const isHttp = location.protocol === "http:" || location.protocol === "https:";
  let ctx = null;
  let unlocked = false;
  let loaded = false;
  const buffers = Object.create(null);
  let bgmBuffer = null;
  let bgmSource = null;
  let synthBgmTimer = null;
  let synthStep = 0;

  // Cheerful gentle Purble Place marimba/music-box melody for synth BGM fallback (works on file://!)
  const BGM_NOTES = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 698.46, 880.00, 698.46,
    523.25, 659.25, 783.99, 1046.50,
    783.99, 659.25, 587.33, 523.25
  ];

  function ensureContext() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    return ctx;
  }

  function fetchBuffer(url) {
    return fetch(url)
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => {
        if (!ab || !ctx) return null;
        return new Promise(resolve => {
          ctx.decodeAudioData(ab, buf => resolve(buf), () => resolve(null));
        });
      })
      .catch(() => null);
  }

  function loadAllMp3() {
    if (loaded || !ctx || !isHttp) return;
    loaded = true;
    SFX_NAMES.forEach(name => {
      fetchBuffer("./assets/audio/" + name + ".mp3").then(buf => {
        if (buf) buffers[name] = buf;
      });
    });
    fetchBuffer("./assets/audio/bgm_purble.mp3").then(buf => {
      if (buf) {
        bgmBuffer = buf;
        if (!global.PPStorage.isMusicMuted() && !document.hidden) {
          stopSynthBgm();
          startMp3Bgm();
        }
      }
    });
  }

  // --- Clean Web Audio API Procedural Synthesizer (ZERO CORS, works on file:// & instant fallback!) ---
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.18, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = filterFreq || 900;
    const g = ctx.createGain();
    g.gain.value = vol || 0.14;
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start();
  }

  function playSynthSfx(name) {
    if (!ctx) return;
    if (name === "sfx_click") {
      tone(660, 0.07, "triangle", 0.16, 880);
    } else if (name === "sfx_ding") {
      tone(1046.5, 0.28, "sine", 0.18);
      tone(1568.0, 0.25, "sine", 0.12, null, 0.04);
    } else if (name === "sfx_conveyor") {
      tone(130, 0.18, "sawtooth", 0.07, 165);
      noiseBurst(0.14, 0.05, 500);
    } else if (name === "sfx_pan") {
      tone(320, 0.11, "triangle", 0.20, 170);
    } else if (name === "sfx_batter" || name === "sfx_filling") {
      tone(280, 0.22, "sine", 0.18, 480);
      noiseBurst(0.18, 0.06, 750);
    } else if (name === "sfx_icing") {
      tone(520, 0.20, "sine", 0.16, 780);
      tone(780, 0.16, "triangle", 0.10, 620, 0.08);
    } else if (name === "sfx_deco") {
      tone(720, 0.09, "sine", 0.18, 1080);
    } else if (name === "sfx_oven") {
      // Fuego flame whoosh!
      noiseBurst(0.32, 0.18, 420);
      tone(220, 0.24, "sawtooth", 0.09, 95);
    } else if (name === "sfx_box") {
      tone(440, 0.10, "triangle", 0.18, 660);
      tone(660, 0.18, "sine", 0.18, 880, 0.09);
    } else if (name === "sfx_trash" || name === "sfx_fail") {
      tone(260, 0.18, "sawtooth", 0.14, 120);
      tone(180, 0.20, "sawtooth", 0.12, 90, 0.10);
    } else if (name === "sfx_flip") {
      tone(480, 0.08, "triangle", 0.16, 740);
    } else if (name === "sfx_match") {
      tone(587.3, 0.12, "sine", 0.18);
      tone(880.0, 0.22, "sine", 0.20, null, 0.09);
    } else if (name === "sfx_mismatch") {
      tone(310, 0.14, "triangle", 0.16, 220);
    } else if (name === "sfx_powerup") {
      tone(523.2, 0.10, "sine", 0.18);
      tone(659.2, 0.10, "sine", 0.18, null, 0.08);
      tone(1046.5, 0.24, "sine", 0.20, null, 0.16);
    } else if (name === "sfx_curtain") {
      noiseBurst(0.28, 0.12, 1300);
    } else if (name === "sfx_win" || name === "sfx_boardclear" || name === "sfx_shopwin") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, "triangle", 0.20, null, i * 0.11));
    } else if (name === "sfx_lose") {
      [392.0, 349.2, 311.1, 261.6].forEach((f, i) => tone(f, 0.22, "sawtooth", 0.12, null, i * 0.13));
    } else {
      tone(600, 0.08, "sine", 0.14);
    }
  }

  function startMp3Bgm() {
    if (!ctx || !bgmBuffer || global.PPStorage.isMusicMuted() || bgmSource) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = bgmBuffer;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.26;
      src.connect(g);
      g.connect(ctx.destination);
      src.start(0);
      bgmSource = src;
    } catch (e) {}
  }

  function stopMp3Bgm() {
    if (bgmSource) {
      try { bgmSource.stop(0); } catch (e) {}
      try { bgmSource.disconnect(); } catch (e) {}
      bgmSource = null;
    }
  }

  function startSynthBgm() {
    if (!ctx || global.PPStorage.isMusicMuted() || bgmSource || synthBgmTimer) return;
    synthBgmTimer = setInterval(() => {
      if (!ctx || ctx.state !== "running" || global.PPStorage.isMusicMuted() || document.hidden || bgmSource) return;
      const freq = BGM_NOTES[synthStep % BGM_NOTES.length];
      tone(freq, 0.30, "sine", 0.055);
      tone(freq * 0.5, 0.30, "triangle", 0.025);
      synthStep++;
    }, 360);
  }

  function stopSynthBgm() {
    if (synthBgmTimer) {
      clearInterval(synthBgmTimer);
      synthBgmTimer = null;
    }
  }

  function startBgm() {
    if (global.PPStorage.isMusicMuted() || document.hidden) return;
    if (bgmBuffer) {
      stopSynthBgm();
      startMp3Bgm();
    } else {
      startSynthBgm();
    }
  }

  function stopBgm() {
    stopMp3Bgm();
    stopSynthBgm();
  }

  const AudioMgr = {
    unlock() {
      const c = ensureContext();
      if (!c) return;
      if (c.state === "suspended") c.resume().catch(() => {});
      if (!unlocked) {
        unlocked = true;
        try {
          const silent = c.createBuffer(1, 1, 22050);
          const s = c.createBufferSource();
          s.buffer = silent;
          s.connect(c.destination);
          s.start(0);
        } catch (e) {}
        loadAllMp3();
      }
      if (!global.PPStorage.isMusicMuted() && !document.hidden) {
        startBgm();
      }
    },

    playSfx(name) {
      if (global.PPStorage.isSfxMuted()) return;
      const c = ensureContext();
      if (!c) return;
      if (c.state === "suspended") c.resume().catch(() => {});

      // Play original decoded Windows 7 MP3 buffer if available; otherwise play crisp Web Audio synth!
      if (buffers[name]) {
        try {
          const src = c.createBufferSource();
          src.buffer = buffers[name];
          const g = c.createGain();
          g.gain.value = 0.85;
          src.connect(g);
          g.connect(c.destination);
          src.start(0);
          return;
        } catch (e) {}
      }
      playSynthSfx(name);
    },

    toggleMusic() {
      const muted = !global.PPStorage.isMusicMuted();
      global.PPStorage.setMusicMuted(muted);
      if (muted) stopBgm();
      else {
        this.unlock();
        startBgm();
      }
    },

    toggleSfx() {
      const muted = !global.PPStorage.isSfxMuted();
      global.PPStorage.setSfxMuted(muted);
      if (!muted) this.playSfx("sfx_click");
    },

    onHide() {
      stopBgm();
      if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
    },

    onShow() {
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      if (unlocked && !global.PPStorage.isMusicMuted()) startBgm();
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) AudioMgr.onHide();
    else AudioMgr.onShow();
  });
  global.addEventListener("pagehide", () => AudioMgr.onHide());
  global.addEventListener("pageshow", () => AudioMgr.onShow());

  global.PPAudio = AudioMgr;
})(window);
