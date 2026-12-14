(function (global) {
  "use strict";

  const LOGICAL_W = 1024;
  const LOGICAL_H = 600;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const rotateOverlay = document.getElementById("rotate-overlay");

  let currentScene = null;
  let lastTime = performance.now();

  function resizeCanvas() {
    const vv = global.visualViewport;
    const vw = vv ? vv.width : global.innerWidth;
    const vh = vv ? vv.height : global.innerHeight;

    // Show portrait rotate overlay on phones held vertically
    const isPortrait = vh > vw * 1.05;
    if (isPortrait) rotateOverlay.classList.add("visible");
    else rotateOverlay.classList.remove("visible");

    // Fit 1024x600 preserving exact aspect ratio inside safe viewport
    const scale = Math.min(vw / LOGICAL_W, vh / LOGICAL_H);
    const cssW = Math.max(1, Math.floor(LOGICAL_W * scale));
    const cssH = Math.max(1, Math.floor(LOGICAL_H * scale));
    const dpr = Math.min(2, global.devicePixelRatio || 1);

    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    ctx.setTransform(canvas.width / LOGICAL_W, 0, 0, canvas.height / LOGICAL_H, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  }

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((clientY - rect.top) / rect.height) * LOGICAL_H
    };
  }

  const Engine = {
    switchScene(name, opts) {
      if (currentScene && currentScene.onExit) currentScene.onExit();
      if (name === "splash") currentScene = new global.SplashScene(Engine);
      else if (name === "village") currentScene = new global.VillageScene(Engine);
      else if (name === "comfy") currentScene = new global.ComfyCakesScene(Engine, opts);
      else if (name === "pairs") currentScene = new global.PurblePairsScene(Engine);
      else if (name === "shop") currentScene = new global.PurbleShopScene(Engine);
    }
  };

  function onDown(clientX, clientY) {
    global.PPAudio.unlock();
    if (global.PPDialog.isOpen() || rotateOverlay.classList.contains("visible")) return;
    const pt = toLogicalCoords(clientX, clientY);
    if (currentScene && currentScene.onPointerDown) currentScene.onPointerDown(pt.x, pt.y);
  }

  function onUp(clientX, clientY) {
    global.PPAudio.unlock();
    if (global.PPDialog.isOpen() || rotateOverlay.classList.contains("visible")) return;
    const pt = toLogicalCoords(clientX, clientY);
    if (currentScene && currentScene.onPointerUp) currentScene.onPointerUp(pt.x, pt.y);
  }

  // Unified PointerEvents + fallback prevention of iOS long-press menu / double-tap zoom
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  if (global.PointerEvent) {
    canvas.addEventListener("pointerdown", e => {
      e.preventDefault();
      onDown(e.clientX, e.clientY);
    }, { passive: false });
    canvas.addEventListener("pointerup", e => {
      e.preventDefault();
      onUp(e.clientX, e.clientY);
    }, { passive: false });
  } else {
    canvas.addEventListener("touchstart", e => {
      e.preventDefault();
      if (e.changedTouches.length) onDown(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });
    canvas.addEventListener("touchend", e => {
      e.preventDefault();
      if (e.changedTouches.length) onUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });
    canvas.addEventListener("mousedown", e => onDown(e.clientX, e.clientY));
    canvas.addEventListener("mouseup", e => onUp(e.clientX, e.clientY));
  }

  global.addEventListener("resize", resizeCanvas);
  global.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 120));
  if (global.visualViewport) {
    global.visualViewport.addEventListener("resize", resizeCanvas);
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (currentScene) {
      if (currentScene.update) currentScene.update(dt);
      if (currentScene.render) currentScene.render(ctx);
    }
    requestAnimationFrame(loop);
  }

  // Boot!
  resizeCanvas();
  Engine.switchScene("splash");
  global.PPAssets.preloadAll(null, null);
  requestAnimationFrame(loop);
})(window);
