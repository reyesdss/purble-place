(function (global) {
  "use strict";

  const W = 1024;
  const H = 600;
  const SHAPES = ["round", "heart", "rectangle"];
  const BFLAVS = ["chocolate", "strawberry", "vanilla"];
  const FFLAVS = ["fudge", "raspberry", "vanilla"];
  const DECOS = ["gumdrop", "heart", "shamrock", "smiley"];

  const ANIM_NONE = 0, ANIM_PAN = 1, ANIM_BATTER = 2, ANIM_FILLING = 3,
        ANIM_ICING = 4, ANIM_DECO = 5, ANIM_FINAL = 6, ANIM_SHIP = 7;

  class ComfyCakesScene {
    constructor(engine, opts) {
      this.engine = engine;
      this.freeMode = !!(opts && opts.freeMode);
      this.difficulty = global.PPStorage.getDifficulty();
      this.hasFilling = this.difficulty >= 1;
      this.hasSpecials = this.difficulty >= 2;

      this.totalOrders = this.difficulty === 2 ? 6 : 5;
      this.timeLimitSec = this.difficulty === 0 ? 240 : (this.difficulty === 1 ? 210 : 195);
      this.maxMistakes = this.difficulty === 0 ? 4 : (this.difficulty === 1 ? 3 : 2);

      this.current = new global.CakeModel();
      this.target = new global.CakeModel();

      this.station = 0;
      this.score = 0;
      this.completedOrders = 0;
      this.mistakes = 0;
      this.elapsedSec = 0;
      this.paused = false;
      this.gameOver = false;
      this.gameWon = false;

      this.animType = ANIM_NONE;
      this.animProgress = 0;
      this.pendingVal = -1;
      this.beltAnimTimer = 0;
      this.beltFrame = 0;
      this.tvStaticTimer = 0;
      this.btnLeftGlow = 0;
      this.btnRightGlow = 0;
      this.flamePulse = 0;
      this.chefTimer = 2.6;
      this.chefSpeech = this.freeMode ? "¡Modo Libre! Crea a tu gusto" : "¡A preparar pasteles!";

      this.spX = Array.from({ length: 16 }, () => (Math.random() - 0.5) * 68);
      this.spY = Array.from({ length: 16 }, () => Math.random() * 44);

      this.layout();
      if (!this.tryRestore()) {
        this.target.generateOrder(this.difficulty);
        this.tvStaticTimer = 0.26;
      }
      this.targetCakeX = this.stCenterX[this.station];
      this.cakeX = this.targetCakeX;
    }

    layout() {
      this.stCenterX = [];
      for (let i = 0; i < 6; i++) this.stCenterX.push(W * (0.140 + i * 0.116));
      this.stCenterX.push(W * 0.865);

      const topRow = H * 0.605, btnH = H * 0.062, btnW = W * 0.092;
      this.rToolPan = []; this.rToolBat = []; this.rToolFil = []; this.rToolIce = [];
      for (let i = 0; i < 3; i++) {
        const y0 = topRow + i * (btnH + 4);
        this.rToolPan.push({ x: this.stCenterX[0] - btnW * 0.5, y: y0, w: btnW, h: btnH });
        this.rToolBat.push({ x: this.stCenterX[1] - btnW * 0.5, y: y0, w: btnW, h: btnH });
        this.rToolFil.push({ x: this.stCenterX[2] - btnW * 0.5, y: y0, w: btnW, h: btnH });
        this.rToolIce.push({ x: this.stCenterX[3] - btnW * 0.5, y: y0, w: btnW, h: btnH });
      }
      const halfW = btnW * 0.49, decH = H * 0.088;
      this.rToolDec = [];
      for (let i = 0; i < 4; i++) {
        this.rToolDec.push({
          x: this.stCenterX[4] - halfW + (i % 2) * (halfW + 2),
          y: H * 0.605 + Math.floor(i / 2) * (decH + 6),
          w: halfW - 2, h: decH
        });
      }
      this.rToolFin = [
        { x: this.stCenterX[5] - btnW * 0.48, y: H * 0.605, w: btnW * 0.96, h: H * 0.088 },
        { x: this.stCenterX[5] - btnW * 0.48, y: H * 0.605 + H * 0.088 + 8, w: btnW * 0.96, h: H * 0.088 }
      ];
      this.rPlatform = { x: W * 0.80, y: H * 0.44, w: W * 0.145, h: H * 0.12 };
      this.rLeft = { x: W * 0.21, y: H * 0.85, w: W * 0.095, h: H * 0.125 };
      this.rRight = { x: W * 0.315, y: H * 0.85, w: W * 0.095, h: H * 0.125 };
      this.rTrash = { x: W * 0.835, y: H * 0.59, w: W * 0.12, h: H * 0.31 };
      this.rVillage = { x: W * 0.012, y: H * 0.875, w: W * 0.093, h: H * 0.105 };
      this.rMenu = { x: W * 0.168, y: H * 0.018, w: H * 0.076, h: H * 0.076 };
    }

    saveState() {
      if (this.gameOver || this.gameWon) {
        global.PPStorage.clearGameState("comfy");
        return;
      }
      const data = [
        this.freeMode ? 1 : 0, this.difficulty, this.station, this.score,
        this.completedOrders, this.mistakes, Math.floor(this.elapsedSec),
        this.current.serialize(), this.target.serialize()
      ].join("|");
      global.PPStorage.saveGameState("comfy", data);
    }

    tryRestore() {
      const raw = global.PPStorage.loadGameState("comfy");
      if (!raw) return false;
      const p = raw.split("|");
      if (p.length < 9) return false;
      if ((p[0] === "1") !== this.freeMode || parseInt(p[1], 10) !== this.difficulty) return false;
      this.station = Math.max(0, Math.min(5, parseInt(p[2], 10) || 0));
      this.score = parseInt(p[3], 10) || 0;
      this.completedOrders = parseInt(p[4], 10) || 0;
      this.mistakes = parseInt(p[5], 10) || 0;
      this.elapsedSec = parseInt(p[6], 10) || 0;
      this.current.deserialize(p[7]);
      this.target.deserialize(p[8]);
      return this.target.tierCount > 0;
    }

    showChef(msg) {
      this.chefSpeech = msg;
      this.chefTimer = 2.6;
    }

    getBeltSpeed() {
      const sp = global.PPStorage.getConveyorSpeed();
      return sp === 0 ? 260 : (sp === 2 ? 720 : 460);
    }

    update(dt) {
      if (this.paused || this.gameOver || this.gameWon) return;
      this.flamePulse += dt * 9;
      if (!this.freeMode) {
        this.elapsedSec += dt;
        if (this.elapsedSec >= this.timeLimitSec) {
          this.gameOver = true;
          global.PPStorage.recordLoss("comfy", this.difficulty);
          global.PPStorage.clearGameState("comfy");
          global.PPAudio.playSfx("sfx_lose");
          this.showEnd(false);
          return;
        }
      }

      const dx = this.targetCakeX - this.cakeX;
      if (Math.abs(dx) > 2) {
        const step = this.getBeltSpeed() * dt;
        this.cakeX = Math.abs(dx) <= step ? this.targetCakeX : this.cakeX + Math.sign(dx) * step;
        this.beltAnimTimer += dt;
        if (this.beltAnimTimer >= 0.10) {
          this.beltAnimTimer = 0;
          this.beltFrame = 1 - this.beltFrame;
        }
      }

      if (this.animType !== ANIM_NONE) {
        const dur = this.animType === ANIM_SHIP ? 1.45 : 0.50;
        this.animProgress += dt / dur;
        if (this.animProgress >= 1) this.finishAnim();
      }
      if (this.tvStaticTimer > 0) this.tvStaticTimer -= dt;
      if (this.chefTimer > 0) this.chefTimer -= dt;
      if (this.btnLeftGlow > 0) this.btnLeftGlow -= dt;
      if (this.btnRightGlow > 0) this.btnRightGlow -= dt;
    }

    finishAnim() {
      const t = this.animType;
      this.animType = ANIM_NONE;
      this.animProgress = 0;
      if (t === ANIM_PAN) this.current.applyPan(this.pendingVal);
      else if (t === ANIM_BATTER) this.current.applyBatter(this.pendingVal);
      else if (t === ANIM_FILLING) this.current.applyFilling(this.pendingVal);
      else if (t === ANIM_ICING) this.current.applyIcing(this.pendingVal);
      else if (t === ANIM_DECO) this.current.applyDeco(this.pendingVal);
      else if (t === ANIM_FINAL) this.current.applyFinish(this.pendingVal);
      else if (t === ANIM_SHIP) {
        this.current.reset();
        this.station = 0;
        this.targetCakeX = this.stCenterX[0];
        this.cakeX = this.targetCakeX;
        if (!this.freeMode) {
          if (this.completedOrders >= this.totalOrders) {
            this.gameWon = true;
            this.score += Math.max(0, Math.floor((this.timeLimitSec - this.elapsedSec) * 5));
            global.PPStorage.recordWin("comfy", this.difficulty, this.score, Math.floor(this.elapsedSec));
            global.PPStorage.clearGameState("comfy");
            global.PPAudio.playSfx("sfx_win");
            this.showEnd(true);
          } else {
            this.target.generateOrder(this.difficulty);
            this.tvStaticTimer = 0.26;
            global.PPAudio.playSfx("sfx_ding");
          }
        }
      }
      this.pendingVal = -1;
    }

    drawCentered(ctx, key, cx, cy, scale) {
      const img = global.PPAssets.get(key);
      if (!img) return;
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, cx - dw * 0.5, cy - dh * 0.5, dw, dh);
    }

    drawFit(ctx, key, r) {
      const img = global.PPAssets.get(key);
      if (img) ctx.drawImage(img, r.x, r.y, r.w, r.h);
    }

    drawCakeStack(ctx, spec, cx, cy, scale) {
      if (spec.tierCount <= 0) return;
      let tierOffset = 0, topScale = scale, topShape = spec.shapes[0], topBatter = spec.batters[0];
      for (let t = 0; t < spec.tierCount; t++) {
        const tScale = scale * (1 - t * 0.08);
        const ty = cy - tierOffset;
        const sh = spec.shapes[t], bt = spec.batters[t];
        if (sh < 0) break;
        if (bt < 0) {
          this.drawCentered(ctx, "comfy/pan_" + SHAPES[sh] + ".png", cx, ty + 12 * tScale, tScale);
        } else {
          this.drawCentered(ctx, "comfy/batter_" + BFLAVS[bt] + "_" + SHAPES[sh] + ".png", cx, ty + 4 * tScale, tScale);
          if (t < 2 && spec.fillings[t] >= 0) {
            this.drawCentered(ctx, "comfy/filling_" + FFLAVS[spec.fillings[t]] + "_" + SHAPES[sh] + ".png", cx, ty - 6 * tScale, tScale);
          }
        }
        topScale = tScale; topShape = sh; topBatter = bt;
        tierOffset += 17 * tScale;
      }

      if (topBatter >= 0) {
        const topY = cy - (tierOffset - 17 * topScale);
        if (spec.icing >= 0) {
          this.drawCentered(ctx, "comfy/icing_" + BFLAVS[spec.icing] + "_" + SHAPES[topShape] + ".png", cx, topY - 11 * topScale, topScale);
        }
        if (spec.finish === 1) {
          this.drawCentered(ctx, "comfy/sugar_" + SHAPES[topShape] + ".png", cx, topY - 14 * topScale, topScale);
        } else if (spec.finish === 2) {
          this.drawCentered(ctx, "comfy/glaze_" + BFLAVS[topBatter] + "_" + SHAPES[topShape] + ".png", cx, topY - 13 * topScale, topScale);
          const fl = 1 + 0.12 * Math.sin(this.flamePulse);
          ctx.fillStyle = "rgba(255, 118, 22, 0.85)";
          ctx.beginPath(); ctx.arc(cx, topY - 22 * topScale, 11 * topScale * fl, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255, 232, 85, 0.92)";
          ctx.beginPath(); ctx.arc(cx, topY - 22 * topScale, 6 * topScale * fl, 0, Math.PI * 2); ctx.fill();
        }
        if (spec.deco >= 0) {
          this.drawCentered(ctx, "comfy/deco_" + DECOS[spec.deco] + ".png", cx, topY - 26 * topScale, topScale);
        }
      }
    }

    drawCeilingPipe(ctx, cx, stopY) {
      ctx.fillStyle = "#a5aebc";
      ctx.fillRect(cx - 9, 0, 18, stopY);
      ctx.fillStyle = "#e1e8f2";
      ctx.fillRect(cx - 4.5, 0, 5.5, stopY);
    }

    render(ctx) {
      const bg = global.PPAssets.get("comfy/bg.jpg");
      if (bg) ctx.drawImage(bg, 0, 0, W, H);

      // Metallic Windows 7-style bakery name plaque in clear bottom-right strip
      ctx.save();
      global.PPDraw.drawRoundRect(ctx, W * 0.445, H * 0.875, W * 0.36, H * 0.093, 12);
      ctx.fillStyle = "rgba(232, 236, 244, 0.94)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#8a92a2";
      ctx.stroke();
      ctx.fillStyle = "#422462";
      ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(global.PPStorage.getBakeryName(), W * 0.625, H * 0.933);
      ctx.restore();

      // TV Screen (top-left)
      if (this.tvStaticTimer > 0) {
        ctx.fillStyle = "rgb(" + (170 + Math.floor(Math.random() * 60)) + ",190,210)";
        ctx.fillRect(W * 0.015, H * 0.042, W * 0.13, H * 0.186);
      } else if (!this.freeMode) {
        const tvScale = this.target.tierCount >= 3 ? 0.78 : (this.target.tierCount === 2 ? 0.86 : 0.94);
        const tvY = this.target.tierCount >= 2 ? H * 0.165 : H * 0.145;
        this.drawCakeStack(ctx, this.target, W * 0.080, tvY, tvScale);
        if (this.target.finish === 1 || this.target.finish === 2) {
          ctx.fillStyle = "#222a4a";
          ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(this.target.finish === 1 ? "+Azúcar" : "+Fuego", W * 0.080, H * 0.224);
        }
      } else {
        ctx.fillStyle = "#222a4a";
        ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("MODO", W * 0.080, H * 0.12);
        ctx.fillText("LIBRE", W * 0.080, H * 0.165);
      }

      // Dark Digital Scoreboard (top-right)
      global.PPDraw.drawRoundRect(ctx, W * 0.862, H * 0.032, W * 0.123, H * 0.108, 8);
      ctx.fillStyle = "#161a24";
      ctx.fill();
      if (!this.freeMode) {
        const slotW = (W * 0.123 - 16) / this.totalOrders;
        for (let i = 0; i < this.totalOrders; i++) {
          ctx.fillStyle = i < this.completedOrders ? "#4ef576" : "#37414e";
          ctx.fillRect(W * 0.862 + 8 + i * slotW + 2, H * 0.032 + 12, slotW - 4, 16);
        }
        const rem = Math.max(0, Math.floor(this.timeLimitSec - this.elapsedSec));
        const tStr = Math.floor(rem / 60) + ":" + (rem % 60 < 10 ? "0" : "") + (rem % 60);
        ctx.fillStyle = "#6ef5a5";
        ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(tStr + " • " + this.score, W * 0.9235, H * 0.126);
      } else {
        ctx.fillStyle = "#6ef5a5";
        ctx.font = "bold 16px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LIBRE", W * 0.9235, H * 0.095);
      }

      // Ceiling pipes + ALL active hanging dispensers
      const machY = H * 0.255, pipeStop = H * 0.19;
      this.drawCeilingPipe(ctx, this.stCenterX[0], pipeStop);
      this.drawCeilingPipe(ctx, this.stCenterX[1], pipeStop);
      if (this.hasFilling) this.drawCeilingPipe(ctx, this.stCenterX[2], pipeStop);
      this.drawCeilingPipe(ctx, this.stCenterX[3], pipeStop);
      this.drawCeilingPipe(ctx, this.stCenterX[4], pipeStop);
      if (this.hasSpecials) this.drawCeilingPipe(ctx, this.stCenterX[5], pipeStop);

      const panShake = this.animType === ANIM_PAN ? Math.sin(this.animProgress * Math.PI * 6) * 4 : 0;
      this.drawCentered(ctx, "comfy/mach_pan.png", this.stCenterX[0] + panShake, machY, 0.86);
      this.drawCentered(ctx, "comfy/mach_batter.png", this.stCenterX[1], machY, 0.86);
      if (this.hasFilling) this.drawCentered(ctx, "comfy/mach_filling.png", this.stCenterX[2], machY, 0.86);
      this.drawCentered(ctx, "comfy/mach_icing.png", this.stCenterX[3], machY, 0.86);
      this.drawCentered(ctx, "comfy/mach_deco.png", this.stCenterX[4], machY, 0.86);
      if (this.hasSpecials) this.drawCentered(ctx, "comfy/mach_final.png", this.stCenterX[5], machY, 0.86);

      // Conveyor belt + station divider lines + yellow-star platform
      this.drawFit(ctx, this.beltFrame === 0 ? "comfy/conveyor_0.png" : "comfy/conveyor_1.png",
        { x: W * 0.02, y: H * 0.445, w: W * 0.795, h: H * 0.113 });
      ctx.strokeStyle = "rgba(62, 68, 84, 0.48)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const dx = this.stCenterX[i] - W * 0.058;
        ctx.moveTo(dx, H * 0.452); ctx.lineTo(dx, H * 0.550);
      }
      ctx.stroke();
      this.drawFit(ctx, "comfy/platform.png", this.rPlatform);

      // Wax paper + Cake + Step-by-step Animations
      const cakeY = H * 0.472, cScale = 1.18;
      if (this.animType === ANIM_SHIP) {
        const boxX = this.stCenterX[6], boxY = cakeY - H * 0.02;
        if (this.animProgress < 0.45) {
          const t = this.animProgress / 0.45;
          this.drawCakeStack(ctx, this.current, boxX, cakeY, cScale);
          this.drawCentered(ctx, "comfy/cakebox.png", boxX, H * 0.16 + (boxY - H * 0.16) * t, 1.15);
        } else {
          const t = (this.animProgress - 0.45) / 0.55;
          const pushX = boxX + W * 0.24 * t;
          ctx.fillStyle = "#a0a8b6";
          ctx.fillRect(boxX - W * 0.09, boxY - 8, (pushX - W * 0.045) - (boxX - W * 0.09), 16);
          this.drawCentered(ctx, "comfy/cakebox.png", pushX, boxY, 1.15);
        }
      } else {
        this.drawCentered(ctx, "comfy/waxpaper.png", this.cakeX, cakeY + 20 * cScale, cScale * 0.95);
        this.drawCakeStack(ctx, this.current, this.cakeX, cakeY, cScale);

        if (this.animType === ANIM_PAN && this.pendingVal >= 0) {
          this.drawCentered(ctx, "comfy/pan_" + SHAPES[this.pendingVal] + ".png",
            this.cakeX, H * 0.30 + (cakeY + 10 * cScale - H * 0.30) * this.animProgress, cScale);
        } else if (this.animType === ANIM_BATTER) {
          this.drawCentered(ctx, "comfy/anim_batter.png",
            this.cakeX, H * 0.34 + (cakeY - H * 0.34) * this.animProgress, cScale * 0.95);
        } else if (this.animType === ANIM_FILLING) {
          this.drawCentered(ctx, "comfy/anim_filling.png",
            this.cakeX, H * 0.34 + (cakeY - H * 0.34) * this.animProgress, cScale * 0.95);
        } else if (this.animType === ANIM_ICING) {
          const sw = this.cakeX + Math.sin(this.animProgress * Math.PI * 4) * 14;
          this.drawCentered(ctx, "comfy/anim_icing.png",
            sw, H * 0.33 + (cakeY - H * 0.33) * this.animProgress, cScale * 0.95);
        } else if (this.animType === ANIM_DECO && this.pendingVal >= 0) {
          const bounce = this.animProgress > 0.75 ? -Math.sin((this.animProgress - 0.75) * Math.PI * 4) * 12 : 0;
          const dy = H * 0.30 + (cakeY - 28 * cScale - H * 0.30) * Math.min(1, this.animProgress / 0.75) + bounce;
          this.drawCentered(ctx, "comfy/deco_" + DECOS[this.pendingVal] + ".png", this.cakeX, dy, cScale);
        } else if (this.animType === ANIM_FINAL) {
          if (this.pendingVal === 2) {
            const jetB = H * 0.33 + (cakeY - 12 - H * 0.33) * this.animProgress;
            ctx.fillStyle = "rgba(255, 118, 22, 0.85)";
            ctx.beginPath(); ctx.ellipse(this.cakeX, (H * 0.31 + jetB) * 0.5, 20, Math.max(4, (jetB - H * 0.31) * 0.5), 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255, 232, 85, 0.92)";
            ctx.beginPath(); ctx.ellipse(this.cakeX, (H * 0.32 + jetB) * 0.5, 10, Math.max(2, (jetB - H * 0.32) * 0.45), 0, 0, Math.PI * 2); ctx.fill();
          } else if (this.pendingVal === 1) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
            for (let i = 0; i < 16; i++) {
              const py = H * 0.32 + (cakeY - H * 0.32) * this.animProgress + this.spY[i] * 0.4;
              ctx.beginPath(); ctx.arc(this.cakeX + this.spX[i], py, 3.8, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }

      // Far-left red button + orange bar in Intermediate/Advanced
      if (this.hasFilling) {
        ctx.fillStyle = "#e42a30";
        ctx.beginPath(); ctx.arc(W * 0.042, H * 0.655, 14, 0, Math.PI * 2); ctx.fill();
        global.PPDraw.drawRoundRect(ctx, W * 0.020, H * 0.700, W * 0.048, H * 0.020, 5);
        ctx.fillStyle = "#f59820";
        ctx.fill();
      }

      // Physical console buttons
      for (let i = 0; i < 3; i++) {
        this.drawFit(ctx, "comfy/tool_pan_" + i + ".png", this.rToolPan[i]);
        this.drawFit(ctx, "comfy/tool_bat_" + i + ".png", this.rToolBat[i]);
        if (this.hasFilling) this.drawFit(ctx, "comfy/tool_fil_" + i + ".png", this.rToolFil[i]);
        this.drawFit(ctx, "comfy/tool_ice_" + i + ".png", this.rToolIce[i]);
      }
      for (let i = 0; i < 4; i++) this.drawFit(ctx, "comfy/tool_dec_" + i + ".png", this.rToolDec[i]);
      if (this.hasSpecials) {
        this.drawFit(ctx, "comfy/tool_fin_0.png", this.rToolFin[0]);
        this.drawFit(ctx, "comfy/tool_fin_1.png", this.rToolFin[1]);
      }

      // Belt Left / Right buttons
      if (this.btnLeftGlow > 0) {
        ctx.fillStyle = "rgba(210, 80, 255, 0.55)";
        ctx.beginPath(); ctx.arc(this.rLeft.x + this.rLeft.w * 0.5, this.rLeft.y + this.rLeft.h * 0.5, this.rLeft.w * 0.56, 0, Math.PI * 2); ctx.fill();
      }
      if (this.btnRightGlow > 0) {
        ctx.fillStyle = "rgba(75, 245, 115, 0.55)";
        ctx.beginPath(); ctx.arc(this.rRight.x + this.rRight.w * 0.5, this.rRight.y + this.rRight.h * 0.5, this.rRight.w * 0.56, 0, Math.PI * 2); ctx.fill();
      }
      this.drawFit(ctx, "comfy/btn_left.png", this.rLeft);
      this.drawFit(ctx, "comfy/btn_right.png", this.rRight);

      // Chef Purble sliding in from right
      if (this.chefTimer > 0) {
        const slide = Math.min(1, Math.min(this.chefTimer / 0.35, (2.6 - this.chefTimer) / 0.30));
        const chefX = W * (1.08 - 0.16 * Math.max(0, slide));
        const chefY = H * 0.34;
        this.drawCentered(ctx, "comfy/chef_body.png", chefX, chefY + 28, 0.88);
        this.drawCentered(ctx, "comfy/chef_head.png", chefX, chefY - 12, 0.88);
        this.drawCentered(ctx, "comfy/chef_hat.png", chefX, chefY - 56, 0.88);
        if (this.chefSpeech && slide > 0.55) {
          global.PPDraw.drawRoundRect(ctx, chefX - W * 0.31, H * 0.16, W * 0.255, H * 0.095, 14);
          ctx.fillStyle = "rgba(255, 253, 244, 0.96)";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#4876c3";
          ctx.stroke();
          ctx.fillStyle = "#222a4a";
          ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(this.chefSpeech, chefX - W * 0.1825, H * 0.216);
        }
      }

      this.drawFit(ctx, "pueblo/btn_village.png", this.rVillage);
      global.PPDraw.drawMenuIcon(ctx, this.rMenu);
    }

    nextActive(cur, dir) {
      let s = cur + dir;
      while (s >= 0 && s <= 5) {
        if (s === 2 && !this.hasFilling) { s += dir; continue; }
        if (s === 5 && !this.hasSpecials) { s += dir; continue; }
        return s;
      }
      return s;
    }

    startAnim(type, val, sfx) {
      this.animType = type;
      this.animProgress = 0;
      this.pendingVal = val;
      global.PPAudio.playSfx(sfx);
    }

    shipCake() {
      if (this.current.isEmpty() || !this.current.hasTopBatter()) {
        global.PPAudio.playSfx("sfx_fail");
        this.station = 0; this.targetCakeX = this.stCenterX[0];
        this.showChef("¡El pastel está vacío!");
        return;
      }
      if (this.freeMode) {
        this.startAnim(ANIM_SHIP, 0, "sfx_box");
        this.showChef("¡Delicioso pastel!");
        return;
      }
      const mismatch = this.current.getMismatchReason(this.target);
      if (!mismatch) {
        this.completedOrders++;
        this.score += 250 + this.difficulty * 100 + (this.target.tierCount - 1) * 75;
        this.startAnim(ANIM_SHIP, 0, "sfx_box");
        this.showChef("¡Pedido perfecto!");
      } else {
        this.mistakes++;
        this.current.reset();
        this.station = 0; this.targetCakeX = this.stCenterX[0];
        global.PPAudio.playSfx("sfx_trash");
        if (this.mistakes >= this.maxMistakes) {
          this.gameOver = true;
          global.PPStorage.recordLoss("comfy", this.difficulty);
          global.PPStorage.clearGameState("comfy");
          global.PPAudio.playSfx("sfx_lose");
          this.showEnd(false);
        } else {
          this.showChef(mismatch);
        }
      }
    }

    saveToGallery() {
      if (this.current.isEmpty() || !this.current.hasTopBatter()) {
        global.PPAudio.playSfx("sfx_fail");
        this.showChef("Crea un pastel primero");
        return;
      }
      const off = document.createElement("canvas");
      off.width = 320; off.height = 240;
      const oc = off.getContext("2d");
      oc.fillStyle = "#fce8d7";
      oc.fillRect(0, 0, 320, 240);
      this.drawCakeStack(oc, this.current, 160, 155, 1.65);
      try {
        global.PPStorage.addToGallery(off.toDataURL("image/png"));
        global.PPAudio.playSfx("sfx_win");
        this.showChef("¡Guardado en tu Vitrina!");
      } catch (e) {
        global.PPAudio.playSfx("sfx_win");
        this.showChef("Vitrina disponible en GitHub Pages");
      }
    }

    restart() {
      this.current.reset();
      this.station = 0;
      this.targetCakeX = this.stCenterX[0];
      this.cakeX = this.targetCakeX;
      this.score = 0; this.completedOrders = 0; this.mistakes = 0; this.elapsedSec = 0;
      this.gameOver = false; this.gameWon = false; this.animType = ANIM_NONE;
      global.PPStorage.clearGameState("comfy");
      this.target.generateOrder(this.difficulty);
      this.tvStaticTimer = 0.26;
    }

    showEnd(won) {
      global.PPDialog.showAlert(
        won ? "¡Pedidos Entregados!" : "¡Turno Terminado!",
        "Puntaje: " + this.score + " pts\nPasteles completados: " + this.completedOrders + "/" + this.totalOrders,
        "Jugar de Nuevo", () => this.restart(),
        "Volver al Pueblo", () => this.engine.switchScene("village"),
        false
      );
    }

    openMenu() {
      this.paused = true;
      const S = global.PPStorage;
      const items = this.freeMode
        ? ["Reanudar", "Guardar Pastel en Vitrina", "Velocidad Banda: " + S.getSpeedLabel(S.getConveyorSpeed()),
           "Cambiar a Modo Pedidos", S.isMusicMuted() ? "Activar Música" : "Silenciar Música",
           S.isSfxMuted() ? "Activar Efectos" : "Silenciar Efectos", "Reiniciar", "Volver al Pueblo"]
        : ["Reanudar", "Velocidad Banda: " + S.getSpeedLabel(S.getConveyorSpeed()),
           "Cambiar a Modo Libre", S.isMusicMuted() ? "Activar Música" : "Silenciar Música",
           S.isSfxMuted() ? "Activar Efectos" : "Silenciar Efectos", "Reiniciar", "Volver al Pueblo"];

      global.PPDialog.showMenu("Comfy Cakes — Menú", items, idx => {
        if (this.freeMode) {
          if (idx === 0) { this.paused = false; return; }
          if (idx === 1) { this.saveToGallery(); this.paused = false; return; }
          idx--;
        } else if (idx === 0) { this.paused = false; return; }

        if (idx === 1) {
          const ns = (S.getConveyorSpeed() + 1) % 3;
          S.setConveyorSpeed(ns);
          this.showChef("Banda: " + S.getSpeedLabel(ns));
          this.paused = false;
        } else if (idx === 2) {
          this.freeMode = !this.freeMode;
          this.restart();
          this.paused = false;
        } else if (idx === 3) { global.PPAudio.toggleMusic(); this.paused = false; }
        else if (idx === 4) { global.PPAudio.toggleSfx(); this.paused = false; }
        else if (idx === 5) { this.restart(); this.paused = false; }
        else if (idx === 6) { this.saveState(); this.engine.switchScene("village"); }
      }, () => { this.paused = false; });
    }

    onPointerUp(x, y) {
      const HHit = global.PPDraw.hit;
      if (HHit(this.rMenu, x, y, 14)) { global.PPAudio.playSfx("sfx_click"); this.openMenu(); return; }
      if (HHit(this.rVillage, x, y, 12)) { global.PPAudio.playSfx("sfx_click"); this.saveState(); this.engine.switchScene("village"); return; }
      if (this.paused || this.gameOver || this.gameWon || this.animType !== ANIM_NONE) return;

      if (HHit(this.rLeft, x, y, 14)) {
        this.btnLeftGlow = 0.25;
        const p = this.nextActive(this.station, -1);
        if (p >= 0) { this.station = p; this.targetCakeX = this.stCenterX[p]; global.PPAudio.playSfx("sfx_conveyor"); }
        return;
      }
      if (HHit(this.rRight, x, y, 14)) {
        this.btnRightGlow = 0.25;
        const n = this.nextActive(this.station, 1);
        if (n <= 5) { this.station = n; this.targetCakeX = this.stCenterX[n]; global.PPAudio.playSfx("sfx_conveyor"); }
        else { this.station = 6; this.targetCakeX = this.stCenterX[6]; this.cakeX = this.stCenterX[6]; this.shipCake(); }
        return;
      }
      if (HHit(this.rPlatform, x, y, 10)) {
        this.station = 6; this.targetCakeX = this.stCenterX[6]; this.cakeX = this.stCenterX[6]; this.shipCake();
        return;
      }
      if (HHit(this.rTrash, x, y, 12)) {
        this.current.reset(); this.station = 0; this.targetCakeX = this.stCenterX[0];
        global.PPAudio.playSfx("sfx_trash"); this.showChef("¡Pastel descartado!");
        return;
      }

      for (let i = 0; i < 3; i++) {
        if (HHit(this.rToolPan[i], x, y, 6)) { this.station = 0; this.targetCakeX = this.stCenterX[0]; this.startAnim(ANIM_PAN, i, "sfx_pan"); return; }
        if (HHit(this.rToolBat[i], x, y, 6)) {
          if (this.current.isEmpty()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Primero elige un molde!"); return; }
          this.station = 1; this.targetCakeX = this.stCenterX[1]; this.startAnim(ANIM_BATTER, i, "sfx_batter"); return;
        }
        if (this.hasFilling && HHit(this.rToolFil[i], x, y, 6)) {
          if (!this.current.hasTopBatter()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Falta la masa!"); return; }
          if (this.current.tierCount >= 3) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Máximo 3 pisos!"); return; }
          this.station = 2; this.targetCakeX = this.stCenterX[2]; this.startAnim(ANIM_FILLING, i, "sfx_filling"); return;
        }
        if (HHit(this.rToolIce[i], x, y, 6)) {
          if (!this.current.hasTopBatter()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Falta la masa!"); return; }
          this.station = 3; this.targetCakeX = this.stCenterX[3]; this.startAnim(ANIM_ICING, i, "sfx_icing"); return;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (HHit(this.rToolDec[i], x, y, 6)) {
          if (!this.current.hasTopBatter()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Falta la masa!"); return; }
          this.station = 4; this.targetCakeX = this.stCenterX[4]; this.startAnim(ANIM_DECO, i, "sfx_deco"); return;
        }
      }
      if (this.hasSpecials) {
        if (HHit(this.rToolFin[0], x, y, 6)) {
          if (!this.current.hasTopBatter()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Falta la masa!"); return; }
          this.station = 5; this.targetCakeX = this.stCenterX[5];
          this.startAnim(ANIM_FINAL, this.current.finish === 1 ? 0 : 1, "sfx_deco"); return;
        }
        if (HHit(this.rToolFin[1], x, y, 6)) {
          if (!this.current.hasTopBatter()) { global.PPAudio.playSfx("sfx_fail"); this.showChef("¡Falta la masa!"); return; }
          this.station = 5; this.targetCakeX = this.stCenterX[5];
          this.startAnim(ANIM_FINAL, this.current.finish === 2 ? 0 : 2, "sfx_oven"); return;
        }
      }
    }

    onExit() { this.saveState(); }
  }

  global.ComfyCakesScene = ComfyCakesScene;
})(window);
