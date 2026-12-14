(function (global) {
  "use strict";

  const W = 1024;
  const H = 600;
  const WILD_JOKER = -1, WILD_CLOCK = -2, WILD_CHEF = -3, WILD_MIXER = -4;

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  class PurblePairsScene {
    constructor(engine) {
      this.engine = engine;
      this.difficulty = global.PPStorage.getDifficulty();
      if (this.difficulty === 0) {
        this.cols = 5; this.rows = 5; this.totalRounds = 1; this.maxTimeSec = 150;
      } else if (this.difficulty === 1) {
        this.cols = 6; this.rows = 6; this.totalRounds = 2; this.maxTimeSec = 200;
      } else {
        this.cols = 8; this.rows = 8; this.totalRounds = 4; this.maxTimeSec = 280;
      }

      this.totalCards = this.cols * this.rows;
      this.round = 0; // 0=clover, 1=heart, 2=smiley, 3=gumdrop
      this.score = 0;
      this.tilesTurned = 0;
      this.sneakCoins = 3;
      this.elapsedSec = 0;
      this.timeLeftSec = this.maxTimeSec;
      this.paused = false;
      this.gameWon = false;
      this.gameOver = false;
      this.isNewRecord = false;
      this.bestScoreShown = 0;
      this.iconsInJar = 0;

      this.firstIdx = -1;
      this.secondIdx = -1;
      this.mismatchTimer = 0;
      this.spawnTimer = 0;
      this.peekTimer = 0;
      this.flashTimer = 0;
      this.roundBurstTimer = 0;
      this.flyingIcons = false;
      this.fly1X = 0; this.fly1Y = 0; this.fly2X = 0; this.fly2Y = 0; this.flyProg = 0;

      this.cardType = new Array(this.totalCards).fill(0);
      this.matched = new Array(this.totalCards).fill(false);
      this.faceUp = new Array(this.totalCards).fill(false);
      this.hasBonusCoin = new Array(this.totalCards).fill(false);
      this.flipAnim = new Array(this.totalCards).fill(0);

      this.layout();
      if (!this.tryRestore()) {
        this.setupBoardForRound();
      }
    }

    layout() {
      const rugL = W * 0.218, rugR = W * 0.768, rugT = H * 0.048, rugB = H * 0.952;
      const rugW = rugR - rugL, rugH = rugB - rugT;
      this.cardStep = Math.min(rugW / this.cols, rugH / this.rows);
      this.cardSize = this.cardStep * 0.91;
      this.gridLeft = rugL + (rugW - this.cardStep * this.cols) * 0.5;
      this.gridTop = rugT + (rugH - this.cardStep * this.rows) * 0.5;

      this.rTimerTube = { x: W * 0.062, y: H * 0.07, w: W * 0.070, h: H * 0.47 };
      this.rJar = { x: W * 0.032, y: H * 0.56, w: W * 0.136, h: H * 0.275 };
      this.rPedestal = { x: W * 0.015, y: H * 0.855, w: W * 0.177, h: H * 0.113 };

      const coinSz = H * 0.076;
      const sp = (this.rPedestal.w - coinSz * 3) / 4;
      this.rCoins = [0, 1, 2].map(i => ({
        x: this.rPedestal.x + sp + i * (coinSz + sp),
        y: this.rPedestal.y + (this.rPedestal.h - coinSz) * 0.5,
        w: coinSz, h: coinSz
      }));
      this.rVillage = { x: W * 0.892, y: H * 0.878, w: W * 0.096, h: H * 0.104 };
      this.rMenu = { x: W - 62, y: 12, w: 50, h: 50 };
    }

    setupBoardForRound() {
      const deck = [];
      const wildCount = (this.totalCards % 2 === 1) ? 1 : (this.difficulty === 2 ? 4 : 2);
      const pairSlots = (this.totalCards - wildCount) / 2;
      const pool = shuffle(Array.from({ length: 24 }, (_, i) => i));
      for (let i = 0; i < pairSlots; i++) {
        const f = pool[i % pool.length];
        deck.push(f, f);
      }
      if (wildCount === 1) deck.push(WILD_CLOCK);
      else if (wildCount === 2) deck.push(WILD_CLOCK, WILD_CHEF);
      else deck.push(WILD_CLOCK, WILD_CHEF, WILD_MIXER, WILD_JOKER);
      shuffle(deck);

      const coinIdx = Math.floor(Math.random() * this.totalCards);
      for (let i = 0; i < this.totalCards; i++) {
        this.cardType[i] = deck[i];
        this.matched[i] = false;
        this.faceUp[i] = false;
        this.hasBonusCoin[i] = (i === coinIdx && deck[i] >= 0);
        this.flipAnim[i] = 0;
      }
      this.firstIdx = -1; this.secondIdx = -1;
      this.mismatchTimer = 0; this.peekTimer = 0; this.spawnTimer = 0;
      this.iconsInJar = 0; this.timeLeftSec = this.maxTimeSec; this.flyingIcons = false;
    }

    saveState() {
      if (this.gameWon || this.gameOver) {
        global.PPStorage.clearGameState("pairs");
        return;
      }
      const cells = this.cardType.map((t, i) => t + ":" + (this.matched[i] ? 1 : 0)).join(",");
      const data = [this.difficulty, this.round, this.score, this.tilesTurned,
        Math.floor(this.timeLeftSec), Math.floor(this.elapsedSec), this.iconsInJar, this.sneakCoins, cells].join("|");
      global.PPStorage.saveGameState("pairs", data);
    }

    tryRestore() {
      const raw = global.PPStorage.loadGameState("pairs");
      if (!raw) return false;
      const p = raw.split("|");
      if (p.length < 9 || parseInt(p[0], 10) !== this.difficulty) return false;
      const cells = p[8].split(",");
      if (cells.length !== this.totalCards) return false;
      this.round = Math.max(0, Math.min(this.totalRounds - 1, parseInt(p[1], 10) || 0));
      this.score = parseInt(p[2], 10) || 0;
      this.tilesTurned = parseInt(p[3], 10) || 0;
      this.timeLeftSec = parseInt(p[4], 10) || this.maxTimeSec;
      this.elapsedSec = parseInt(p[5], 10) || 0;
      this.iconsInJar = parseInt(p[6], 10) || 0;
      this.sneakCoins = parseInt(p[7], 10) || 3;
      for (let i = 0; i < this.totalCards; i++) {
        const kv = cells[i].split(":");
        this.cardType[i] = parseInt(kv[0], 10);
        this.matched[i] = kv[1] === "1";
        this.faceUp[i] = false;
        this.hasBonusCoin[i] = false;
        this.flipAnim[i] = 0;
      }
      this.spawnTimer = 5;
      return true;
    }

    update(dt) {
      if (this.paused || this.gameWon || this.gameOver) return;
      this.spawnTimer += dt;
      if (this.roundBurstTimer > 0) {
        this.roundBurstTimer -= dt;
        if (this.roundBurstTimer <= 0) {
          this.score += Math.floor(this.timeLeftSec * 5) + 150;
          if (this.round < this.totalRounds - 1) {
            this.round++;
            this.setupBoardForRound();
          } else {
            this.gameWon = true;
            const prevBest = global.PPStorage.getRecord("pairs", this.difficulty).score;
            this.isNewRecord = this.score > prevBest;
            global.PPStorage.recordWin("pairs", this.difficulty, this.score, Math.floor(this.elapsedSec));
            this.bestScoreShown = global.PPStorage.getRecord("pairs", this.difficulty).score;
            global.PPStorage.clearGameState("pairs");
            this.showEnd(true);
          }
        }
        return;
      }

      this.elapsedSec += dt;
      this.timeLeftSec -= dt;
      if (this.timeLeftSec <= 0) {
        this.timeLeftSec = 0;
        this.gameOver = true;
        this.bestScoreShown = global.PPStorage.getRecord("pairs", this.difficulty).score;
        global.PPStorage.recordLoss("pairs", this.difficulty);
        global.PPStorage.clearGameState("pairs");
        global.PPAudio.playSfx("sfx_lose");
        this.showEnd(false);
        return;
      }

      for (let i = 0; i < this.totalCards; i++) {
        const tgt = (this.faceUp[i] || this.peekTimer > 0) ? 1 : 0;
        if (this.flipAnim[i] < tgt) this.flipAnim[i] = Math.min(1, this.flipAnim[i] + dt * 7);
        else if (this.flipAnim[i] > tgt) this.flipAnim[i] = Math.max(0, this.flipAnim[i] - dt * 7);
      }
      if (this.mismatchTimer > 0) {
        this.mismatchTimer -= dt;
        if (this.mismatchTimer <= 0) {
          if (this.firstIdx >= 0) this.faceUp[this.firstIdx] = false;
          if (this.secondIdx >= 0) this.faceUp[this.secondIdx] = false;
          this.firstIdx = -1; this.secondIdx = -1;
        }
      }
      if (this.peekTimer > 0) this.peekTimer -= dt;
      if (this.flashTimer > 0) this.flashTimer -= dt;
      if (this.flyingIcons) {
        this.flyProg += dt * 2.2;
        if (this.flyProg >= 1) { this.flyingIcons = false; this.iconsInJar++; }
      }
    }

    getFaceImg(type) {
      if (type === WILD_CHEF) return global.PPAssets.get("pairs/wild_chef.png");
      if (type === WILD_CLOCK) return global.PPAssets.get("pairs/wild_clock.png");
      if (type === WILD_MIXER) return global.PPAssets.get("pairs/wild_mixer.png");
      if (type === WILD_JOKER) return global.PPAssets.get("pairs/wild_joker.png");
      return global.PPAssets.get("pairs/face_" + Math.max(0, Math.min(23, type)) + ".png");
    }

    drawChalkOutline(ctx, iconType, cx, cy, r) {
      ctx.save();
      ctx.strokeStyle = "rgba(242, 248, 240, 0.88)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (iconType === 0) {
        ctx.beginPath(); ctx.arc(cx, cy - r * 0.42, r * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - r * 0.42, cy + r * 0.14, r * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + r * 0.42, cy + r * 0.14, r * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.45); ctx.lineTo(cx, cy + r * 0.92); ctx.stroke();
      } else if (iconType === 1) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + r * 0.80);
        ctx.bezierCurveTo(cx - r * 1.15, cy + r * 0.15, cx - r * 0.85, cy - r * 0.90, cx, cy - r * 0.25);
        ctx.bezierCurveTo(cx + r * 0.85, cy - r * 0.90, cx + r * 1.15, cy + r * 0.15, cx, cy + r * 0.80);
        ctx.stroke();
      } else if (iconType === 2) {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - r * 0.28, cy - r * 0.20, r * 0.10, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + r * 0.28, cy - r * 0.20, r * 0.10, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy + r * 0.08, r * 0.40, 0.25, Math.PI - 0.25); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(cx, cy - r * 0.36, r * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx - r * 0.40, cy + r * 0.28, r * 0.36, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + r * 0.40, cy + r * 0.28, r * 0.36, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    render(ctx) {
      const bg = global.PPAssets.get("pairs/bg.jpg");
      const bd = global.PPAssets.get("pairs/board.png");
      if (bg) ctx.drawImage(bg, 0, 0, W, H);
      if (bd) ctx.drawImage(bd, 0, 0, W, H);

      // Right green chalkboard round progression (1 / 2 / 4 chalk icons!)
      const cbCx = W * 0.865, cbTop = H * 0.125, cbH = H * 0.395;
      const slotStep = cbH / Math.max(1, this.totalRounds);
      const iconR = Math.min(28, slotStep * 0.38);
      for (let i = 0; i < this.totalRounds; i++) {
        const cy = cbTop + i * slotStep + slotStep * 0.5;
        const completed = (i < this.round) || this.gameWon || (i === this.round && this.roundBurstTimer > 0);
        if (completed) {
          const ic = global.PPAssets.get("pairs/icon_" + i + ".png");
          if (ic) {
            const sz = iconR * 2.15;
            ctx.drawImage(ic, cbCx - sz * 0.5, cy - sz * 0.5, sz, sz);
          }
        } else {
          if (i === this.round) {
            ctx.fillStyle = "rgba(255, 250, 175, 0.28)";
            ctx.beginPath(); ctx.arc(cbCx, cy, iconR * 1.15, 0, Math.PI * 2); ctx.fill();
          }
          this.drawChalkOutline(ctx, i, cbCx, cy, iconR);
        }
      }

      // Left vertical timer tube
      const tFill = global.PPAssets.get("pairs/timer_fill.png");
      const tTube = global.PPAssets.get("pairs/timer_tube.png");
      if (tFill) {
        const ratio = Math.max(0, Math.min(1, this.timeLeftSec / this.maxTimeSec));
        const innerT = this.rTimerTube.y + this.rTimerTube.h * 0.08;
        const innerB = this.rTimerTube.y + this.rTimerTube.h * 0.92;
        const fillTop = innerB - (innerB - innerT) * ratio;
        ctx.drawImage(tFill, this.rTimerTube.x + 8, fillTop, this.rTimerTube.w - 16, innerB - fillTop);
      }
      if (tTube) ctx.drawImage(tTube, this.rTimerTube.x, this.rTimerTube.y, this.rTimerTube.w, this.rTimerTube.h);

      // Glass jar bottom-left filled with current round icon
      const rIcon = global.PPAssets.get("pairs/icon_" + this.round + ".png");
      const jar = global.PPAssets.get("pairs/jar.png");
      if (jar) ctx.drawImage(jar, this.rJar.x, this.rJar.y, this.rJar.w, this.rJar.h);
      if (rIcon) {
        const show = Math.min(this.iconsInJar, 12);
        for (let k = 0; k < show; k++) {
          let cx = this.rJar.x + this.rJar.w * (0.28 + (k % 3) * 0.22);
          let cy = this.rJar.y + this.rJar.h * (0.82 - Math.floor(k / 3) * 0.16);
          if (this.roundBurstTimer > 0) {
            const bt = 1 - this.roundBurstTimer / 1.2;
            cx += ((k % 3) - 1) * 90 * bt;
            cy -= (140 + k * 14) * bt;
          }
          ctx.drawImage(rIcon, cx - 15, cy - 14, 30, 28);
        }
      }

      // White pedestal with 3 circular slots + Golden Sneak Peek coins
      global.PPDraw.drawRoundRect(ctx, this.rPedestal.x, this.rPedestal.y, this.rPedestal.w, this.rPedestal.h, 14);
      ctx.fillStyle = "rgba(244, 246, 252, 0.94)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#a8aec3";
      ctx.stroke();

      const coin = global.PPAssets.get("pairs/coin.png");
      for (let i = 0; i < 3; i++) {
        const r = this.rCoins[i];
        ctx.fillStyle = "#c6ccdc";
        ctx.beginPath(); ctx.arc(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.48, 0, Math.PI * 2); ctx.fill();
        if (i < this.sneakCoins && coin) {
          ctx.drawImage(coin, r.x, r.y, r.w, r.h);
        }
      }

      // Strictly SQUARE cards inside blue rug
      const curBack = global.PPAssets.get("pairs/card_back_" + this.round + ".png");
      for (let r = 0; r < this.rows; r++) {
        for (let col = 0; col < this.cols; col++) {
          const idx = r * this.cols + col;
          if (this.matched[idx]) continue;
          const appear = Math.min(1, Math.max(0, (this.spawnTimer - idx * 0.015) * 5));
          if (appear <= 0.01) continue;

          const cx = this.gridLeft + col * this.cardStep + this.cardStep * 0.5;
          const cy = this.gridTop + r * this.cardStep + this.cardStep * 0.5;
          const p = this.flipAnim[idx];
          const showingFace = p >= 0.5;
          const scaleX = Math.max(0.05, Math.abs(p - 0.5) * 2) * appear;
          const halfW = (this.cardSize * 0.5) * scaleX;
          const halfH = (this.cardSize * 0.5) * appear;

          const img = showingFace ? this.getFaceImg(this.cardType[idx]) : curBack;
          if (img) ctx.drawImage(img, cx - halfW, cy - halfH, halfW * 2, halfH * 2);

          if (!showingFace && this.hasBonusCoin[idx] && coin && appear > 0.9) {
            const csz = this.cardSize * 0.28;
            ctx.drawImage(coin, cx + halfW - csz, cy - halfH, csz, csz);
          }
        }
      }

      // Twin flying icons + sparkles
      if (this.flyingIcons && rIcon) {
        this.drawFlying(ctx, rIcon, this.fly1X, this.fly1Y, this.flyProg);
        this.drawFlying(ctx, rIcon, this.fly2X, this.fly2Y, this.flyProg);
      }

      if (this.flashTimer > 0) {
        ctx.fillStyle = "rgba(255, 235, 110, 0.42)";
        ctx.fillRect(0, 0, W, H);
      }

      // Discreet floor counters at bottom-right (NO bars!)
      ctx.save();
      ctx.textAlign = "right";
      ctx.font = "bold 19px 'Segoe UI', Arial, sans-serif";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.fillStyle = "#2e1a4e";
      const sScore = "Puntaje: " + this.score;
      const sTurns = "Fichas volteadas: " + this.tilesTurned;
      ctx.strokeText(sScore, W * 0.985, H * 0.805);
      ctx.fillText(sScore, W * 0.985, H * 0.805);
      ctx.strokeText(sTurns, W * 0.985, H * 0.852);
      ctx.fillText(sTurns, W * 0.985, H * 0.852);
      ctx.restore();

      const vBtn = global.PPAssets.get("pueblo/btn_village.png");
      if (vBtn) ctx.drawImage(vBtn, this.rVillage.x, this.rVillage.y, this.rVillage.w, this.rVillage.h);
      global.PPDraw.drawMenuIcon(ctx, this.rMenu);
    }

    drawFlying(ctx, ic, sx, sy, t) {
      const tx = this.rJar.x + this.rJar.w * 0.5;
      const ty = this.rJar.y + this.rJar.h * 0.5;
      const fx = sx + (tx - sx) * t;
      const fy = sy + (ty - sy) * t - Math.sin(t * Math.PI) * 95;
      ctx.drawImage(ic, fx - 22, fy - 20, 44, 40);
      ctx.fillStyle = "#fff478";
      ctx.beginPath(); ctx.arc(fx - 16, fy + 10, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(fx + 14, fy - 12, 4, 0, Math.PI * 2); ctx.fill();
    }

    cardCx(idx) { return this.gridLeft + (idx % this.cols) * this.cardStep + this.cardStep * 0.5; }
    cardCy(idx) { return this.gridTop + Math.floor(idx / this.cols) * this.cardStep + this.cardStep * 0.5; }

    launchFlying(i1, i2) {
      this.flyingIcons = true;
      this.fly1X = this.cardCx(i1); this.fly1Y = this.cardCy(i1);
      this.fly2X = this.cardCx(i2); this.fly2Y = this.cardCy(i2);
      this.flyProg = 0;
    }

    autoMatchOnePair() {
      for (let i = 0; i < this.totalCards; i++) {
        if (this.matched[i] || this.cardType[i] < 0) continue;
        for (let j = i + 1; j < this.totalCards; j++) {
          if (!this.matched[j] && this.cardType[j] === this.cardType[i]) {
            this.matched[i] = true; this.matched[j] = true;
            this.faceUp[i] = false; this.faceUp[j] = false;
            if (this.firstIdx === i || this.firstIdx === j) this.firstIdx = -1;
            this.score += 120;
            return;
          }
        }
      }
    }

    shuffleRemaining() {
      const idxs = [], vals = [];
      for (let i = 0; i < this.totalCards; i++) {
        if (!this.matched[i] && i !== this.firstIdx) { idxs.push(i); vals.push(this.cardType[i]); }
      }
      shuffle(vals);
      idxs.forEach((id, k) => { this.cardType[id] = vals[k]; this.faceUp[id] = false; this.flipAnim[id] = 0; });
    }

    checkBoardClear() {
      let rem = 0;
      for (let i = 0; i < this.totalCards; i++) if (!this.matched[i]) rem++;
      if (rem <= 1) {
        for (let i = 0; i < this.totalCards; i++) this.matched[i] = true;
        global.PPAudio.playSfx("sfx_boardclear");
        this.roundBurstTimer = 1.2;
      }
    }

    onCardTapped(idx) {
      if (this.matched[idx] || this.faceUp[idx]) return;
      this.faceUp[idx] = true;
      this.tilesTurned++;
      const type = this.cardType[idx];
      if (type === WILD_CLOCK || type === WILD_CHEF || type === WILD_MIXER) {
        this.matched[idx] = true;
        global.PPAudio.playSfx("sfx_powerup");
        this.launchFlying(idx, idx);
        if (type === WILD_CLOCK) { this.timeLeftSec = Math.min(this.maxTimeSec, this.timeLeftSec + 22); this.score += 50; }
        else if (type === WILD_CHEF) this.autoMatchOnePair();
        else if (type === WILD_MIXER) this.shuffleRemaining();
        this.checkBoardClear();
        return;
      }

      global.PPAudio.playSfx("sfx_flip");
      if (this.firstIdx < 0) {
        this.firstIdx = idx;
      } else {
        this.secondIdx = idx;
        const t1 = this.cardType[this.firstIdx], t2 = this.cardType[this.secondIdx];
        if (t1 === t2 || t1 === WILD_JOKER || t2 === WILD_JOKER) {
          this.matched[this.firstIdx] = true; this.matched[this.secondIdx] = true;
          if (this.hasBonusCoin[this.firstIdx] || this.hasBonusCoin[this.secondIdx]) {
            this.sneakCoins = Math.min(3, this.sneakCoins + 1);
          }
          this.score += 100 + this.difficulty * 40;
          this.launchFlying(this.firstIdx, this.secondIdx);
          this.firstIdx = -1; this.secondIdx = -1;
          global.PPAudio.playSfx("sfx_match");
          this.checkBoardClear();
        } else {
          this.mismatchTimer = 0.70;
          global.PPAudio.playSfx("sfx_mismatch");
        }
      }
    }

    openMenu() {
      this.paused = true;
      const S = global.PPStorage;
      const items = [
        "Reanudar",
        S.isMusicMuted() ? "Activar Música" : "Silenciar Música",
        S.isSfxMuted() ? "Activar Efectos" : "Silenciar Efectos",
        "Reiniciar Partida",
        "Volver al Pueblo"
      ];
      global.PPDialog.showMenu("Purble Pairs — Ronda " + (this.round + 1) + "/" + this.totalRounds, items, idx => {
        if (idx === 0) this.paused = false;
        else if (idx === 1) { global.PPAudio.toggleMusic(); this.paused = false; }
        else if (idx === 2) { global.PPAudio.toggleSfx(); this.paused = false; }
        else if (idx === 3) {
          S.clearGameState("pairs");
          this.round = 0; this.score = 0; this.tilesTurned = 0; this.sneakCoins = 3; this.elapsedSec = 0;
          this.setupBoardForRound();
          this.paused = false;
        } else if (idx === 4) {
          this.saveState();
          this.engine.switchScene("village");
        }
      }, () => { this.paused = false; });
    }

    showEnd(won) {
      const diffLbl = global.PPStorage.getDifficultyLabel(this.difficulty);
      const title = won ? (this.isNewRecord ? "¡Victoria! — ¡Nuevo Récord!" : "¡Victoria!") : "¡Tiempo Agotado!";
      const msg = (won && this.isNewRecord ? "★ ¡NUEVO RÉCORD EN " + diffLbl.toUpperCase() + "! ★\n\n" : "")
        + "Puntaje final: " + this.score + " pts\n"
        + "Fichas volteadas: " + this.tilesTurned + "\n"
        + "Mejor puntuación (" + diffLbl + "): " + this.bestScoreShown + " pts";

      global.PPDialog.showAlert(
        title, msg,
        "Jugar de Nuevo", () => {
          this.round = 0; this.score = 0; this.tilesTurned = 0; this.sneakCoins = 3; this.elapsedSec = 0;
          this.gameWon = false; this.gameOver = false; this.isNewRecord = false;
          this.setupBoardForRound();
        },
        "Volver al Pueblo", () => this.engine.switchScene("village"),
        false
      );
    }

    onPointerUp(x, y) {
      const HHit = global.PPDraw.hit;
      if (HHit(this.rMenu, x, y, 14)) { global.PPAudio.playSfx("sfx_click"); this.openMenu(); return; }
      if (HHit(this.rVillage, x, y, 12)) { global.PPAudio.playSfx("sfx_click"); this.saveState(); this.engine.switchScene("village"); return; }
      if (this.paused || this.gameWon || this.gameOver || this.mismatchTimer > 0 || this.peekTimer > 0 || this.roundBurstTimer > 0) return;

      for (let i = 0; i < Math.min(3, this.sneakCoins); i++) {
        if (HHit(this.rCoins[i], x, y, 10)) {
          this.sneakCoins--; this.peekTimer = 2.0; this.flashTimer = 0.25;
          global.PPAudio.playSfx("sfx_powerup");
          return;
        }
      }
      const col = Math.floor((x - this.gridLeft) / this.cardStep);
      const row = Math.floor((y - this.gridTop) / this.cardStep);
      if (col >= 0 && col < this.cols && row >= 0 && row < this.rows) {
        this.onCardTapped(row * this.cols + col);
      }
    }

    onExit() { this.saveState(); }
  }

  global.PurblePairsScene = PurblePairsScene;
})(window);
