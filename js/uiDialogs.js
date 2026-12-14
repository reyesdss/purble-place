(function (global) {
  "use strict";

  let backdrop, titleEl, bodyEl, actionsEl;
  let cancelCb = null;
  let canCancel = true;

  function ensureEls() {
    if (!backdrop) {
      backdrop = document.getElementById("dialog-backdrop");
      titleEl = document.getElementById("dialog-title");
      bodyEl = document.getElementById("dialog-body");
      actionsEl = document.getElementById("dialog-actions");
      backdrop.addEventListener("pointerdown", e => {
        if (e.target === backdrop && canCancel) {
          close();
          if (cancelCb) cancelCb();
        }
      });
    }
  }

  function close() {
    ensureEls();
    backdrop.classList.add("hidden");
    bodyEl.innerHTML = "";
    actionsEl.innerHTML = "";
  }

  function makeBtn(label, cls, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pp-btn" + (cls ? " " + cls : "");
    b.textContent = label;
    b.addEventListener("click", () => {
      global.PPAudio.playSfx("sfx_click");
      onClick();
    });
    return b;
  }

  function formatSec(s) {
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }

  const UI = {
    isOpen() {
      ensureEls();
      return !backdrop.classList.contains("hidden");
    },

    close,

    showMenu(title, items, onSelect, onCancel) {
      ensureEls();
      canCancel = true;
      cancelCb = onCancel || null;
      titleEl.textContent = title;
      bodyEl.innerHTML = "";
      actionsEl.innerHTML = "";

      items.forEach((label, idx) => {
        const cls = idx === 0 ? "green" : (label.includes("Volver") || label.includes("Salir") ? "red" : "");
        bodyEl.appendChild(makeBtn(label, cls, () => {
          close();
          if (onSelect) onSelect(idx);
        }));
      });
      backdrop.classList.remove("hidden");
    },

    showAlert(title, message, posLabel, onPos, negLabel, onNeg, cancelable) {
      ensureEls();
      canCancel = !!cancelable;
      cancelCb = onNeg || null;
      titleEl.textContent = title;
      bodyEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const p = document.createElement("p");
      p.style.textAlign = "center";
      p.style.whiteSpace = "pre-line";
      p.textContent = message;
      bodyEl.appendChild(p);

      if (negLabel) {
        actionsEl.appendChild(makeBtn(negLabel, negLabel.includes("Borrar") || negLabel.includes("Salir") ? "red" : "", () => {
          close();
          if (onNeg) onNeg();
        }));
      }
      if (posLabel) {
        actionsEl.appendChild(makeBtn(posLabel, "green", () => {
          close();
          if (onPos) onPos();
        }));
      }
      backdrop.classList.remove("hidden");
    },

    showProfile(firstTime, onDone) {
      ensureEls();
      canCancel = !firstTime;
      cancelCb = onDone || null;
      titleEl.textContent = firstTime ? "¡Bienvenido a Purble Place!" : "Perfil de la Pastelería";
      bodyEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const l1 = document.createElement("label");
      l1.className = "pp-input-label";
      l1.textContent = "Nombre de tu pastelería:";
      const edBakery = document.createElement("input");
      edBakery.className = "pp-input";
      edBakery.placeholder = "Ej. Pastelería Dulce Hogar";
      if (global.PPStorage.isProfileConfigured()) edBakery.value = global.PPStorage.getBakeryName();

      const l2 = document.createElement("label");
      l2.className = "pp-input-label";
      l2.textContent = "Nombre del dueño:";
      const edOwner = document.createElement("input");
      edOwner.className = "pp-input";
      edOwner.placeholder = "Ej. Guillermo";
      if (global.PPStorage.isProfileConfigured()) edOwner.value = global.PPStorage.getOwnerName();

      bodyEl.appendChild(l1);
      bodyEl.appendChild(edBakery);
      bodyEl.appendChild(l2);
      bodyEl.appendChild(edOwner);

      if (!firstTime) {
        actionsEl.appendChild(makeBtn("Cancelar", "", () => {
          close();
          if (onDone) onDone();
        }));
      }
      actionsEl.appendChild(makeBtn("Guardar", "green", () => {
        global.PPStorage.saveProfile(edBakery.value, edOwner.value);
        close();
        if (onDone) onDone();
      }));

      backdrop.classList.remove("hidden");
    },

    showRecords(onDone) {
      ensureEls();
      canCancel = true;
      cancelCb = onDone || null;
      titleEl.textContent = "Tabla de Récords y Rachas";
      bodyEl.innerHTML = "";
      actionsEl.innerHTML = "";

      let txt = "Dueño: " + global.PPStorage.getOwnerName() + "\n";
      txt += "Pastelería: " + global.PPStorage.getBakeryName() + "\n\n";
      const games = [
        ["comfy", "Comfy Cakes (Fábrica de Pasteles)"],
        ["pairs", "Purble Pairs (Pares)"],
        ["shop", "Purble Shop (Tienda)"]
      ];
      games.forEach(([g, title]) => {
        txt += "══ " + title + " ══\n";
        for (let d = 0; d < 3; d++) {
          const r = global.PPStorage.getRecord(g, d);
          txt += "  • " + global.PPStorage.getDifficultyLabel(d) + ": Pts " + r.score +
            " | Tiempo: " + (r.time > 0 ? formatSec(r.time) : "--") +
            " | Racha: " + r.streak + " (Máx " + r.bestStreak + ")\n";
        }
        txt += "\n";
      });

      const pre = document.createElement("pre");
      pre.className = "pp-records-pre";
      pre.textContent = txt;
      bodyEl.appendChild(pre);

      actionsEl.appendChild(makeBtn("Cerrar", "green", () => {
        close();
        if (onDone) onDone();
      }));
      backdrop.classList.remove("hidden");
    },

    showGallery(onDone) {
      ensureEls();
      canCancel = true;
      cancelCb = onDone || null;
      titleEl.textContent = "Vitrina de Pasteles — " + global.PPStorage.getBakeryName();
      bodyEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const list = global.PPStorage.getGallery();
      if (!list.length) {
        const p = document.createElement("p");
        p.style.textAlign = "center";
        p.textContent = "Aún no has guardado pasteles en la Vitrina.\nEntra a Comfy Cakes en «Modo Libre», diseña tu pastel y guarda en la Vitrina desde el menú.";
        bodyEl.appendChild(p);
      } else {
        const grid = document.createElement("div");
        grid.className = "pp-gallery-grid";
        list.forEach(item => {
          const card = document.createElement("div");
          card.className = "pp-gallery-item";
          const img = document.createElement("img");
          img.src = item.img;
          img.alt = "Pastel guardado";
          const dt = document.createElement("div");
          dt.className = "pp-gallery-date";
          dt.textContent = item.date;
          const del = makeBtn("Borrar", "red", () => {
            global.PPStorage.deleteFromGallery(item.id);
            UI.showGallery(onDone);
          });
          del.style.padding = "5px 8px";
          del.style.fontSize = "12px";
          card.appendChild(img);
          card.appendChild(dt);
          card.appendChild(del);
          grid.appendChild(card);
        });
        bodyEl.appendChild(grid);
      }

      actionsEl.appendChild(makeBtn("Cerrar", "green", () => {
        close();
        if (onDone) onDone();
      }));
      backdrop.classList.remove("hidden");
    }
  };

  global.PPDialog = UI;
})(window);
