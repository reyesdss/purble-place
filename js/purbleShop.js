(function (global) {
  "use strict";

  const W = 1024;
  const H = 600;
  const CATS = ["hat", "eyes", "nose", "mouth", "clothes"];

  class PurbleShopScene {
    constructor(engine) {
      this.engine = engine;
      this.difficulty = global.PPStorage.getDifficulty();
      if (this.difficulty === 0) {
        this.numFeatures = 3; this.numColors = 3; this.maxAttempts = 8;
        this.activeCats = [1, 2, 3];
      } else if (this.difficulty === 1) {
        this.numFeatures = 4; this.numColors = 4; this.maxAttempts = 8;
        this.activeCats = [0, 1, 2, 3];
      } else {
        this.numFeatures = 5; this.numColors = 5; this.maxAttempts = 9;
        this.activeCats = [0, 1, 2, 3, 4];
      }

      this.headShape = 0;
      this.secret = new Array(this.numFeatures).fill(0);
      this.currentGuess = new Array(this.numFeatures).fill(0);
      this.shelfMarks = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
      this.history = [];
      this.historyScroll = 0;

      this.elapsedSec = 0;
      this.introTimer = 1.3;
      this.peekCurtainTimer = 0;
      this.curtainOpen = 0.45;
      this.equipBounce = 0;
      this.paused = false;
      this.gameWon = false;
      this.gameOver = false;
      this.endShown = false;
      this.finalScore = 0;

      this.downTimeMs = 0;
      this.downRow = -1;
      this.downCol = -1;

      this.layout();
      if (!this.tryRestore()) {
        this.startNewGame();
      }
    }

    layout() {
      const cabL = W * 0.592, cabR = W * 0.902, cabT = H * 0.145, cabB = H * 0.720;
      const shelfH = (cabB - cabT) / this.numFeatures;
      const itemW = (cabR - cabL) / this.numColors;
      this.rShelfItems = [];
      for (let r = 0; r < this.numFeatures; r++) {
        const row = [];
        for (let c = 0; c < this.numColors; c++) {
          row.push({ x: cabL + c * itemW + 2, y: cabT + r * shelfH + 2, w: itemW - 4, h: shelfH - 8 });
        }
        this.rShelfItems.push(row);
      }
      this.rGuess = { x: W * 0.420, y: H * 0.540, w: W * 0.110, h: H * 0.180 };
      this.rCurtain = { x: W * 0.068, y: H * 0.115, w: W * 0.190, h: H * 0.230 };
      this.rScrollLeft = { x: W * 0.015, y: H * 0.785, w: W * 0.060, h: H * 0.180 };
      this.rScrollRight = { x: W * 0.925, y: H * 0.785, w: W * 0.060, h: H * 0.180 };
      this.rVillage = { x: W * 0.012, y: H * 0.012, w: W * 0.093, h: H * 0.093 };
      this.rMenu = { x: W - 62, y: 12, w: 50, h: 50 };
    }

    startNewGame() {
      this.headShape = Math.floor(Math.random() * 3);
      for (let i = 0; i < this.numFeatures; i++) {
        this.secret[i] = Math.floor(Math.random() * this.numColors);
        this.currentGuess[i] = 0;
      }
      this.shelfMarks = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
      this.history = [];
      this.historyScroll = 0;
      this.elapsedSec = 0;
      this.introTimer = 1.3;
      this.peekCurtainTimer = 0;
      this.curtainOpen = 0.45;
      this.equipBounce = 0;
      this.gameWon = false; this.gameOver = false; this.endShown = false; this.finalScore = 0;
    }

    saveState() {
      if (this.gameWon || this.gameOver) {
        global.PPStorage.clearGameState("shop");
        return;
      }
      const hist = this.history.map(h => h.picks.join(",") + ":" + h.exact + ":" + h.partial).join(";");
      const data = [this.difficulty, this.headShape, Math.floor(this.elapsedSec),
        this.secret.join(","), this.currentGuess.join(","), hist].join("|");
      global.PPStorage.saveGameState("shop", data);
    }

    tryRestore() {
      const raw = global.PPStorage.loadGameState("shop");
      if (!raw) return false;
      const p = raw.split("|");
      if (p.length < 6 || parseInt(p[0], 10) !== this.difficulty) return false;
      const sec = p[3].split(",").map(n => parseInt(n, 10));
      const cur = p[4].split(",").map(n => parseInt(n, 10));
      if (sec.length !== this.numFeatures || cur.length !== this.numFeatures) return false;
      this.headShape = Math.max(0, Math.min(2, parseInt(p[1], 10) || 0));
      this.elapsedSec = parseInt(p[2], 10) || 0;
      this.secret = sec;
      this.currentGuess = cur;
      this.history = [];
      if (p[5]) {
        p[5].split(";").forEach(row => {
          const parts = row.split(":");
          this.history.push({
            picks: parts[0].split(",").map(n => parseInt(n, 10)),
            exact: parseInt(parts[1], 10),
            partial: parseInt(parts[2], 10)
          });
        });
      }
      this.introTimer = 0; this.curtainOpen = 0;
      return true;
    }

    update(dt) {
      if (this.paused) return;
      if (!this.gameWon && !this.gameOver) {
        this.elapsedSec += dt;
        if (this.peekCurtainTimer > 0) {
          this.peekCurtainTimer -= dt;
          if (this.peekCurtainTimer > 0.35) this.curtainOpen = Math.min(1, this.curtainOpen + dt * 3.8);
          else this.curtainOpen = Math.max(0, this.curtainOpen - dt * 3.8);
        } else if (this.introTimer > 0) {
          this.introTimer -= dt;
          if (this.introTimer <= 0.4) this.curtainOpen = Math.max(0, (this.introTimer / 0.4) * 0.45);
        } else {
          this.curtainOpen = Math.max(0, this.curtainOpen - dt * 3.5);
        }
      } else {
        if (this.curtainOpen < 1) {
          this.curtainOpen = Math.min(1, this.curtainOpen + dt * 1.4);
        } else if (!this.endShown) {
          this.endShown = true;
          this.showEnd(this.gameWon);
        }
      }
      if (this.equipBounce > 0) this.equipBounce = Math.max(0, this.equipBounce - dt * 5);
    }

    drawCentered(ctx, key, cx, cy, scale) {
      const img = global.PPAssets.get(key);
      if (!img) return;
      const dw = img.width * scale, dh = img.height * scale;
      ctx.drawImage(img, cx - dw * 0.5, cy - dh * 0.5, dw, dh);
    }

    drawPurble(ctx, picks, cx, cy, scale, drawShadow) {
      if (drawShadow) this.drawCentered(ctx, "shop/shadow.png", cx, cy + 74 * scale, scale * 1.05);
      this.drawCentered(ctx, "shop/body.png", cx, cy + 38 * scale, scale);
      for (let i = 0; i < this.numFeatures; i++) {
        if (this.activeCats[i] === 4) {
          this.drawCentered(ctx, "shop/clothes_" + picks[i] + ".png", cx, cy + 36 * scale, scale);
        }
      }
      this.drawCentered(ctx, "shop/head_" + this.headShape + ".png", cx, cy - 32 * scale, scale * 0.90);
      for (let i = 0; i < this.numFeatures; i++) {
        const cat = this.activeCats[i], col = picks[i];
        const key = "shop/" + CATS[cat] + "_" + col + ".png";
        if (cat === 1) this.drawCentered(ctx, key, cx, cy - 44 * scale, scale * 0.72);
        else if (cat === 2) this.drawCentered(ctx, key, cx, cy - 22 * scale, scale * 0.68);
        else if (cat === 3) this.drawCentered(ctx, key, cx, cy + 2 * scale, scale * 0.72);
        else if (cat === 0) this.drawCentered(ctx, key, cx, cy - 88 * scale, scale * 0.90);
      }
    }

    render(ctx) {
      const bg = global.PPAssets.get("shop/bg.jpg");
      if (bg) ctx.drawImage(bg, 0, 0, W, H);

      // Interactive Top-left Green Curtain (ONLY silhouette + '?' when peeking during gameplay!)
      const cR = this.rCurtain;
      const curtCx = cR.x + cR.w * 0.5, curtCy = cR.y + cR.h * 0.56;
      if (this.gameWon || this.gameOver) {
        this.drawPurble(ctx, this.secret, curtCx, curtCy, 0.46, false);
        if (this.curtainOpen > 0.65) {
          ctx.fillStyle = "#fff06e";
          ctx.beginPath(); ctx.arc(cR.x + 20, cR.y + 30, 6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(cR.x + cR.w - 22, cR.y + 42, 5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(curtCx, cR.y + 18, 6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (this.curtainOpen > 0.04) {
        ctx.fillStyle = "rgba(26, 18, 38, 0.85)";
        ctx.beginPath(); ctx.arc(curtCx, curtCy - 8, 26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(curtCx, curtCy + 30, 32, 20, 0, 0, Math.PI * 2); ctx.fill();
        this.drawCentered(ctx, "shop/qmark.png", curtCx, curtCy, 0.72);
      }

      const curtImg = global.PPAssets.get("shop/curtain.png");
      if (curtImg) {
        const halfW = (cR.w * 0.5) * (1 - this.curtainOpen * 0.88);
        if (halfW > 4) {
          const bmH = curtImg.width * 0.5;
          ctx.drawImage(curtImg, 0, 0, bmH, curtImg.height, cR.x, cR.y, halfW, cR.h);
          ctx.drawImage(curtImg, bmH, 0, bmH, curtImg.height, cR.x + cR.w - halfW, cR.y, halfW, cR.h);
        }
      }
      const rod = global.PPAssets.get("shop/curtainrod.png");
      if (rod) ctx.drawImage(rod, cR.x - 6, cR.y - 8, cR.w + 12, 20);

      // Beige Wall Board showing last guess result in Spanish
      const boardCx = W * 0.405;
      ctx.textAlign = "center";
      if (this.history.length > 0) {
        const last = this.history[this.history.length - 1];
        if (this.difficulty < 2) {
          ctx.fillStyle = "#18982e";
          ctx.font = "bold 34px 'Segoe UI', Arial, sans-serif";
          ctx.fillText(String(last.exact), boardCx, H * 0.235);
          ctx.fillStyle = "#3a2a4a";
          ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
          ctx.fillText("Rasgos Correctos", boardCx, H * 0.292);
        } else {
          ctx.fillStyle = "#18982e";
          ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
          ctx.fillText("✓ " + last.exact + " Exactos", boardCx, H * 0.225);
          ctx.fillStyle = "#da5c12";
          ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
          ctx.fillText("? " + last.partial + " Otro rasgo", boardCx, H * 0.290);
        }
      } else {
        ctx.fillStyle = "#3a2a4a";
        ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
        ctx.fillText("Adivina al", boardCx, H * 0.225);
        ctx.fillText("Purble secreto", boardCx, H * 0.275);
      }

      // Large full-body Purble character (~55% height)
      const bScale = 1 + 0.06 * Math.sin(this.equipBounce * Math.PI);
      this.drawPurble(ctx, (this.gameWon || this.gameOver) ? this.secret : this.currentGuess,
        W * 0.235, H * 0.525, 1.48 * bScale, true);

      // Green checkmark confirm button
      const gBtn = global.PPAssets.get("shop/btn_guess.png");
      if (gBtn) ctx.drawImage(gBtn, this.rGuess.x, this.rGuess.y, this.rGuess.w, this.rGuess.h);

      // Right 3/4/5-shelf cabinet
      const shelfImg = global.PPAssets.get("shop/shelf.png");
      for (let r = 0; r < this.numFeatures; r++) {
        const cat = this.activeCats[r];
        const shelfBot = this.rShelfItems[r][0].y + this.rShelfItems[r][0].h + 6;
        if (shelfImg) ctx.drawImage(shelfImg, W * 0.588, shelfBot - 12, W * 0.317, 16);
        for (let col = 0; col < this.numColors; col++) {
          const slot = this.rShelfItems[r][col];
          const sx = slot.x + slot.w * 0.5, sy = slot.y + slot.h * 0.5;
          if (this.currentGuess[r] === col) {
            ctx.fillStyle = "rgba(255, 240, 120, 0.52)";
            ctx.beginPath(); ctx.arc(sx, sy, Math.min(slot.w, slot.h) * 0.46, 0, Math.PI * 2); ctx.fill();
          }
          const key = "shop/" + CATS[cat] + "_" + col + ".png";
          const fb = global.PPAssets.get(key);
          if (fb) {
            const sc = Math.min((slot.w * 0.86) / fb.width, (slot.h * 0.86) / fb.height);
            this.drawCentered(ctx, key, sx, sy, sc);
          }
          const mk = this.shelfMarks[r][col];
          if (mk === 1) this.drawCentered(ctx, "shop/redx.png", slot.x + slot.w - 10, slot.y + 10, 0.85);
          else if (mk === 2) this.drawCentered(ctx, "shop/check.png", slot.x + slot.w - 10, slot.y + 10, 0.85);
        }
      }

      // Segmented attempt bar above history tray
      const barL = W * 0.085, barR = W * 0.915, segW = (barR - barL) / this.maxAttempts;
      for (let i = 0; i < this.maxAttempts; i++) {
        if (i < this.history.length) {
          const ratio = this.history.length / this.maxAttempts;
          ctx.fillStyle = ratio < 0.5 ? "#f5d22d" : (ratio < 0.8 ? "#f58a1c" : "#e13030");
        } else {
          ctx.fillStyle = "#c3c6d0";
        }
        ctx.fillRect(barL + i * segW + 2, H * 0.768, segW - 4, H * 0.016);
      }

      // Bottom horizontal history strip
      const slotW = (barR - barL) / 6, trayCy = H * 0.880;
      for (let s = 0; s < 6; s++) {
        const idx = this.historyScroll + s;
        if (idx >= this.history.length) break;
        const ge = this.history[idx];
        const sx0 = barL + s * slotW;
        this.drawPurble(ctx, ge.picks, sx0 + slotW * 0.35, trayCy + 4, 0.34, false);
        ctx.fillStyle = "#18982e";
        ctx.font = "bold 25px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(String(ge.exact), sx0 + slotW * 0.78, trayCy - H * 0.008);
        if (this.difficulty === 2) {
          ctx.fillStyle = "#da5c12";
          ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
          ctx.fillText(String(ge.partial), sx0 + slotW * 0.78, trayCy + H * 0.044);
        }
      }

      const vBtn = global.PPAssets.get("pueblo/btn_village.png");
      if (vBtn) ctx.drawImage(vBtn, this.rVillage.x, this.rVillage.y, this.rVillage.w, this.rVillage.h);
      global.PPDraw.drawMenuIcon(ctx, this.rMenu);
    }

    submitGuess() {
      let exact = 0;
      const secC = [0, 0, 0, 0, 0], gC = [0, 0, 0, 0, 0];
      const copy = this.currentGuess.slice();
      for (let i = 0; i < this.numFeatures; i++) {
        if (copy[i] === this.secret[i]) exact++;
        else { secC[this.secret[i]]++; gC[copy[i]]++; }
      }
      let partial = 0;
      for (let c = 0; c < 5; c++) partial += Math.min(secC[c], gC[c]);

      this.history.push({ picks: copy, exact, partial });
      if (this.history.length > 6) this.historyScroll = this.history.length - 6;

      if (exact === this.numFeatures) {
        this.gameWon = true;
        this.finalScore = (this.maxAttempts - this.history.length + 1) * (180 + this.difficulty * 90);
        global.PPStorage.recordWin("shop", this.difficulty, this.finalScore, Math.floor(this.elapsedSec));
        global.PPStorage.clearGameState("shop");
        global.PPAudio.playSfx("sfx_curtain");
        global.PPAudio.playSfx("sfx_shopwin");
      } else if (this.history.length >= this.maxAttempts) {
        this.gameOver = true;
        global.PPStorage.recordLoss("shop", this.difficulty);
        global.PPStorage.clearGameState("shop");
        global.PPAudio.playSfx("sfx_curtain");
        global.PPAudio.playSfx("sfx_lose");
      } else {
        global.PPAudio.playSfx(exact > 0 ? "sfx_match" : "sfx_click");
      }
    }

    openMenu() {
      this.paused = true;
      const S = global.PPStorage;
      const items = [
        "Reanudar",
        S.isMusicMuted() ? "Activar Música" : "Silenciar Música",
        S.isSfxMuted() ? "Activar Efectos" : "Silenciar Efectos",
        "Nueva Partida",
        "Volver al Pueblo"
      ];
      global.PPDialog.showMenu("Purble Shop — Menú", items, idx => {
        if (idx === 0) this.paused = false;
        else if (idx === 1) { global.PPAudio.toggleMusic(); this.paused = false; }
        else if (idx === 2) { global.PPAudio.toggleSfx(); this.paused = false; }
        else if (idx === 3) { S.clearGameState("shop"); this.startNewGame(); this.paused = false; }
        else if (idx === 4) { this.saveState(); this.engine.switchScene("village"); }
      }, () => { this.paused = false; });
    }

    showEnd(won) {
      global.PPDialog.showAlert(
        won ? "¡Lo Adivinaste!" : "¡Se Acabaron los Intentos!",
        won
          ? ("Puntaje: " + this.finalScore + " pts en " + this.history.length + " intentos")
          : "La cortina se abrió para revelar al Purble secreto.",
        "Jugar de Nuevo", () => this.startNewGame(),
        "Volver al Pueblo", () => this.engine.switchScene("village"),
        false
      );
    }

    onPointerDown(x, y) {
      this.downTimeMs = performance.now();
      this.downRow = -1; this.downCol = -1;
      for (let r = 0; r < this.numFeatures; r++) {
        for (let c = 0; c < this.numColors; c++) {
          if (global.PPDraw.hit(this.rShelfItems[r][c], x, y, 4)) {
            this.downRow = r; this.downCol = c;
          }
        }
      }
    }

    onPointerUp(x, y) {
      const HHit = global.PPDraw.hit;
      if (HHit(this.rMenu, x, y, 14)) { global.PPAudio.playSfx("sfx_click"); this.openMenu(); return; }
      if (HHit(this.rVillage, x, y, 12)) { global.PPAudio.playSfx("sfx_click"); this.saveState(); this.engine.switchScene("village"); return; }
      if (this.paused || this.gameWon || this.gameOver) return;

      // Tap green curtain during play -> peek ONLY silhouette + '?' (~1.55s)
      if (HHit(this.rCurtain, x, y, 10)) {
        this.peekCurtainTimer = 1.55;
        this.introTimer = 0;
        global.PPAudio.playSfx("sfx_curtain");
        return;
      }

      if (HHit(this.rScrollLeft, x, y, 10)) {
        if (this.historyScroll > 0) { this.historyScroll--; global.PPAudio.playSfx("sfx_click"); }
        return;
      }
      if (HHit(this.rScrollRight, x, y, 10)) {
        if (this.historyScroll + 6 < this.history.length) { this.historyScroll++; global.PPAudio.playSfx("sfx_click"); }
        return;
      }

      if (this.downRow >= 0 && this.downCol >= 0 && HHit(this.rShelfItems[this.downRow][this.downCol], x, y, 6)) {
        const held = performance.now() - this.downTimeMs;
        if (held >= 420) {
          this.shelfMarks[this.downRow][this.downCol] = (this.shelfMarks[this.downRow][this.downCol] + 1) % 3;
          global.PPAudio.playSfx("sfx_click");
        } else {
          this.currentGuess[this.downRow] = this.downCol;
          this.equipBounce = 1;
          global.PPAudio.playSfx("sfx_flip");
        }
        return;
      }

      if (HHit(this.rGuess, x, y, 14)) {
        this.submitGuess();
      }
    }

    onExit() { this.saveState(); }
  }

  global.PurbleShopScene = PurbleShopScene;
})(window);
