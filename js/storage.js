(function (global) {
  "use strict";

  const KEY = "purble_place_web_v1";
  const GALLERY_KEY = "purble_place_web_vitrina_v1";

  const defaults = {
    profileConfigured: false,
    bakeryName: "Pastelería Purble",
    ownerName: "Jugador",
    difficulty: 0,      // 0=Principiante, 1=Intermedio, 2=Avanzado
    conveyorSpeed: 1,   // 0=Lenta, 1=Normal, 2=Rápida
    musicMuted: false,
    sfxMuted: false,
    records: {},
    autosave: {}
  };

  function loadAll() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return Object.assign({}, defaults, { records: {}, autosave: {} });
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed, {
        records: parsed.records || {},
        autosave: parsed.autosave || {}
      });
    } catch (e) {
      return Object.assign({}, defaults, { records: {}, autosave: {} });
    }
  }

  let data = loadAll();

  function saveAll() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {}
  }

  const Storage = {
    DIFF_BEGINNER: 0,
    DIFF_INTERMEDIATE: 1,
    DIFF_ADVANCED: 2,
    SPEED_SLOW: 0,
    SPEED_NORMAL: 1,
    SPEED_FAST: 2,

    isProfileConfigured() { return !!data.profileConfigured; },
    getBakeryName() { return data.bakeryName || "Pastelería Purble"; },
    getOwnerName() { return data.ownerName || "Jugador"; },
    saveProfile(bakery, owner) {
      data.bakeryName = (bakery || "").trim() || "Pastelería Purble";
      data.ownerName = (owner || "").trim() || "Jugador";
      data.profileConfigured = true;
      saveAll();
    },

    getDifficulty() { return data.difficulty | 0; },
    setDifficulty(d) { data.difficulty = Math.max(0, Math.min(2, d | 0)); saveAll(); },
    getDifficultyLabel(d) {
      if (d === 1) return "Intermedio";
      if (d === 2) return "Avanzado";
      return "Principiante";
    },

    getConveyorSpeed() { return data.conveyorSpeed | 0; },
    setConveyorSpeed(s) { data.conveyorSpeed = Math.max(0, Math.min(2, s | 0)); saveAll(); },
    getSpeedLabel(s) {
      if (s === 0) return "Lenta";
      if (s === 2) return "Rápida";
      return "Normal";
    },

    isMusicMuted() { return !!data.musicMuted; },
    setMusicMuted(m) { data.musicMuted = !!m; saveAll(); },
    isSfxMuted() { return !!data.sfxMuted; },
    setSfxMuted(m) { data.sfxMuted = !!m; saveAll(); },

    recordWin(game, diff, score, timeSec) {
      const k = game + "_" + diff;
      const r = data.records[k] || { score: 0, time: 0, streak: 0, bestStreak: 0 };
      if (score > r.score) r.score = score;
      if (timeSec > 0 && (r.time === 0 || timeSec < r.time)) r.time = timeSec;
      r.streak = (r.streak || 0) + 1;
      if (r.streak > (r.bestStreak || 0)) r.bestStreak = r.streak;
      data.records[k] = r;
      saveAll();
    },

    recordLoss(game, diff) {
      const k = game + "_" + diff;
      const r = data.records[k] || { score: 0, time: 0, streak: 0, bestStreak: 0 };
      r.streak = 0;
      data.records[k] = r;
      saveAll();
    },

    getRecord(game, diff) {
      return data.records[game + "_" + diff] || { score: 0, time: 0, streak: 0, bestStreak: 0 };
    },

    saveGameState(game, str) {
      data.autosave[game] = str;
      saveAll();
    },

    loadGameState(game) {
      return data.autosave[game] || null;
    },

    clearGameState(game) {
      delete data.autosave[game];
      saveAll();
    },

    // Cake Gallery (Vitrina) stored in localStorage as lightweight PNG dataURLs
    getGallery() {
      try {
        const raw = localStorage.getItem(GALLERY_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    },

    addToGallery(dataUrl) {
      const list = this.getGallery();
      list.unshift({ id: Date.now(), date: new Date().toLocaleString("es-MX"), img: dataUrl });
      if (list.length > 24) list.length = 24;
      try {
        localStorage.setItem(GALLERY_KEY, JSON.stringify(list));
        return true;
      } catch (e) {
        return false;
      }
    },

    deleteFromGallery(id) {
      const list = this.getGallery().filter(item => item.id !== id);
      try {
        localStorage.setItem(GALLERY_KEY, JSON.stringify(list));
      } catch (e) {}
    }
  };

  global.PPStorage = Storage;
})(window);
