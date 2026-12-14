(function (global) {
  "use strict";

  const W = 1024;
  const H = 600;

  function hit(r, x, y, pad) {
    return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  }

  function drawRoundRect(ctx, x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawMenuIcon(ctx, r) {
    ctx.save();
    drawRoundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = "rgba(78, 38, 132, 0.78)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffec96";
    ctx.stroke();

    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    const hw = r.w * 0.27;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - 8); ctx.lineTo(cx + hw, cy - 8);
    ctx.moveTo(cx - hw, cy);     ctx.lineTo(cx + hw, cy);
    ctx.moveTo(cx - hw, cy + 8); ctx.lineTo(cx + hw, cy + 8);
    ctx.stroke();
    ctx.restore();
  }

  // ================= SPLASH SCENE =================
  class SplashScene {
    constructor(engine) {
      this.engine = engine;
      this.timer = 0;
      this.autoDone = false;
    }

    update(dt) {
      this.timer += dt;
      if (global.PPAssets.ready && this.timer > 2.4 && !this.autoDone) {
        this.autoDone = true;
        this.engine.switchScene("village");
      }
    }

    render(ctx) {
      const bg = global.PPAssets.get("pueblo/splash_bg.jpg");
      if (bg) {
        const scale = Math.max(W / bg.width, H / bg.height);
        const dw = bg.width * scale;
        const dh = bg.height * scale;
        ctx.drawImage(bg, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
      } else {
        ctx.fillStyle = "#1238b2";
        ctx.fillRect(0, 0, W, H);
      }

      const logo = global.PPAssets.get("pueblo/logo_icon.png");
      const logoSz = H * 0.40;
      const lx = (W - logoSz) * 0.5;
      const ly = H * 0.15;
      if (logo) ctx.drawImage(logo, lx, ly, logoSz, logoSz);

      const titleY = ly + logoSz + H * 0.11;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "bold 56px 'Segoe UI', Arial, sans-serif";
      ctx.lineWidth = 9;
      ctx.strokeStyle = "#16125c";
      ctx.strokeText("Purble Place", W * 0.5, titleY);
      ctx.fillStyle = "#ffec5f";
      ctx.fillText("Purble Place", W * 0.5, titleY);

      ctx.font = "bold 31px 'Segoe UI', Arial, sans-serif";
      ctx.shadowColor = "rgba(8, 12, 55, 0.8)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Hecho por Guillermo Reyes", W * 0.5, titleY + H * 0.105);

      ctx.shadowBlur = 0;
      ctx.font = "bold 17px 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = "rgba(255, 244, 190, 0.92)";
      if (!global.PPAssets.ready) {
        const pct = global.PPAssets.totalCount > 0
          ? Math.round((global.PPAssets.loadedCount / global.PPAssets.totalCount) * 100)
          : 0;
        ctx.fillText("Cargando recursos originales... " + pct + "%", W * 0.5, H * 0.93);
      } else {
        ctx.fillText("Toca la pantalla para entrar", W * 0.5, H * 0.93);
      }
      ctx.restore();
    }

    onPointerUp() {
      if (global.PPAssets.ready && !this.autoDone) {
        this.autoDone = true;
        global.PPAudio.playSfx("sfx_click");
        this.engine.switchScene("village");
      }
    }
  }

  // ================= VILLAGE HUB SCENE =================
  class VillageScene {
    constructor(engine) {
      this.engine = engine;
      this.clouds = [
        { x: 40, y: 24, speed: 10 },
        { x: 320, y: 62, speed: 7 },
        { x: 640, y: 18, speed: 13 },
        { x: 890, y: 74, speed: 9 }
      ];
      this.pressedHouse = -1;
      this.rPairs = { x: W * 0.02, y: H * 0.19, w: W * 0.23, h: H * 0.41 };
      this.rComfy = { x: W * 0.26, y: H * 0.33, w: W * 0.30, h: H * 0.43 };
      this.rShop  = { x: W * 0.66, y: H * 0.30, w: W * 0.32, h: H * 0.45 };
      this.rMenu  = { x: W - 64, y: 14, w: 50, h: 50 };

      if (!global.PPStorage.isProfileConfigured()) {
        setTimeout(() => {
          global.PPDialog.showProfile(true);
        }, 120);
      }
    }

    update(dt) {
      for (let i = 0; i < 4; i++) {
        this.clouds[i].x += this.clouds[i].speed * dt;
        if (this.clouds[i].x > W + 140) this.clouds[i].x = -220;
      }
    }

    render(ctx) {
      const sky = global.PPAssets.get("pueblo/sky.jpg");
      if (sky) ctx.drawImage(sky, 0, 0, W, H * 0.62);
      else { ctx.fillStyle = "#78c3f5"; ctx.fillRect(0, 0, W, H); }

      for (let i = 0; i < 4; i++) {
        const cl = global.PPAssets.get("pueblo/cloud" + (i + 1) + ".png");
        if (cl) ctx.drawImage(cl, this.clouds[i].x, this.clouds[i].y, cl.width, cl.height);
      }

      const fg = global.PPAssets.get("pueblo/fg.png");
      if (fg) ctx.drawImage(fg, 0, 0, W, H);

      // Clean classic "PURBLE PLACE" title in the sky
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "bold 49px 'Segoe UI', Arial, sans-serif";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#581c80";
      ctx.strokeText("PURBLE PLACE", W * 0.5, H * 0.115);
      ctx.fillStyle = "#fff078";
      ctx.fillText("PURBLE PLACE", W * 0.5, H * 0.115);
      ctx.restore();

      if (this.pressedHouse >= 0) {
        const box = this.pressedHouse === 0 ? this.rPairs : (this.pressedHouse === 1 ? this.rComfy : this.rShop);
        ctx.save();
        drawRoundRect(ctx, box.x, box.y, box.w, box.h, 24);
        ctx.strokeStyle = "rgba(255, 245, 130, 0.85)";
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();
      }

      drawMenuIcon(ctx, this.rMenu);
    }

    openMainMenu() {
      const S = global.PPStorage;
      const items = [
        "Dificultad: " + S.getDifficultyLabel(S.getDifficulty()),
        "Comfy Cakes — Modo Libre",
        "Vitrina de Pasteles",
        "Tabla de Récords (" + S.getOwnerName() + ")",
        S.isMusicMuted() ? "Activar Música" : "Silenciar Música",
        S.isSfxMuted() ? "Activar Efectos" : "Silenciar Efectos",
        "Perfil de Pastelería (" + S.getBakeryName() + ")"
      ];
      global.PPDialog.showMenu("Purble Place — " + S.getOwnerName(), items, idx => {
        if (idx === 0) {
          global.PPDialog.showMenu("Seleccionar Dificultad", ["Principiante", "Intermedio", "Avanzado"], d => {
            S.setDifficulty(d);
          });
        } else if (idx === 1) {
          this.engine.switchScene("comfy", { freeMode: true });
        } else if (idx === 2) {
          global.PPDialog.showGallery();
        } else if (idx === 3) {
          global.PPDialog.showRecords();
        } else if (idx === 4) {
          global.PPAudio.toggleMusic();
        } else if (idx === 5) {
          global.PPAudio.toggleSfx();
        } else if (idx === 6) {
          global.PPDialog.showProfile(false);
        }
      });
    }

    onPointerDown(x, y) {
      if (hit(this.rPairs, x, y, 12)) this.pressedHouse = 0;
      else if (hit(this.rComfy, x, y, 12)) this.pressedHouse = 1;
      else if (hit(this.rShop, x, y, 12)) this.pressedHouse = 2;
      else this.pressedHouse = -1;
    }

    onPointerUp(x, y) {
      this.pressedHouse = -1;
      if (hit(this.rMenu, x, y, 14)) {
        global.PPAudio.playSfx("sfx_click");
        this.openMainMenu();
        return;
      }
      if (hit(this.rPairs, x, y, 12)) {
        global.PPAudio.playSfx("sfx_click");
        this.engine.switchScene("pairs");
      } else if (hit(this.rComfy, x, y, 12)) {
        global.PPAudio.playSfx("sfx_click");
        this.engine.switchScene("comfy", { freeMode: false });
      } else if (hit(this.rShop, x, y, 12)) {
        global.PPAudio.playSfx("sfx_click");
        this.engine.switchScene("shop");
      }
    }
  }

  global.PPDraw = { hit, drawRoundRect, drawMenuIcon };
  global.SplashScene = SplashScene;
  global.VillageScene = VillageScene;
})(window);
