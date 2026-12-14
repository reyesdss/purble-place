(function (global) {
  "use strict";

  const SHAPE_NAMES = ["redondo", "corazón", "cuadrado"];
  const FLAVOR_NAMES = ["chocolate", "fresa", "vainilla"];
  const FILL_NAMES = ["chocolate", "frambuesa", "vainilla"];
  const DECO_NAMES = ["las gomitas", "el corazón", "el trébol", "la carita"];

  class CakeModel {
    constructor() {
      this.reset();
    }

    reset() {
      this.tierCount = 0;
      this.shapes = [-1, -1, -1];
      this.batters = [-1, -1, -1];
      this.fillings = [-1, -1];
      this.icing = -1;
      this.deco = -1;
      this.finish = 0; // 0=NONE, 1=AZUCAR, 2=FUEGO
    }

    isEmpty() { return this.tierCount === 0; }
    hasTopBatter() { return this.tierCount > 0 && this.batters[this.tierCount - 1] !== -1; }

    applyPan(shape) {
      if (this.tierCount === 0) {
        this.tierCount = 1;
        this.shapes[0] = shape;
        this.batters[0] = -1;
        return true;
      }
      if (this.batters[this.tierCount - 1] === -1) {
        this.shapes[this.tierCount - 1] = shape;
        return true;
      }
      if (this.tierCount < 3 && this.fillings[this.tierCount - 1] !== -1) {
        this.tierCount++;
        this.shapes[this.tierCount - 1] = shape;
        this.batters[this.tierCount - 1] = -1;
        this.icing = -1;
        this.deco = -1;
        this.finish = 0;
        return true;
      }
      this.reset();
      this.tierCount = 1;
      this.shapes[0] = shape;
      return true;
    }

    applyBatter(batter) {
      if (this.tierCount === 0) return false;
      this.batters[this.tierCount - 1] = batter;
      return true;
    }

    applyFilling(filling) {
      if (!this.hasTopBatter() || this.tierCount >= 3) return false;
      this.fillings[this.tierCount - 1] = filling;
      return true;
    }

    applyIcing(val) {
      if (!this.hasTopBatter()) return false;
      this.icing = val;
      return true;
    }

    applyDeco(val) {
      if (!this.hasTopBatter()) return false;
      this.deco = val;
      return true;
    }

    applyFinish(val) {
      if (!this.hasTopBatter()) return false;
      this.finish = val;
      return true;
    }

    generateOrder(difficulty) {
      this.reset();
      const tiers = difficulty === 0 ? 1 : (difficulty === 1 ? (Math.random() < 0.5 ? 2 : 1) : (1 + Math.floor(Math.random() * 3)));
      this.tierCount = tiers;
      const baseShape = Math.floor(Math.random() * 3);
      for (let i = 0; i < tiers; i++) {
        this.shapes[i] = baseShape;
        this.batters[i] = Math.floor(Math.random() * 3);
        if (i < tiers - 1) this.fillings[i] = Math.floor(Math.random() * 3);
      }
      this.icing = Math.floor(Math.random() * 3);
      this.deco = (difficulty >= 1 || Math.random() < 0.5) ? Math.floor(Math.random() * 4) : -1;
      this.finish = difficulty >= 2 ? Math.floor(Math.random() * 3) : 0;
    }

    getMismatchReason(order) {
      if (this.tierCount === 0 || !this.hasTopBatter()) return "¡El pastel está incompleto!";
      if (this.tierCount < order.tierCount) return "¡Faltó el " + (this.tierCount + 1) + ".º piso!";
      if (this.tierCount > order.tierCount) return "¡Tiene pisos de más!";

      for (let i = 0; i < order.tierCount; i++) {
        if (this.shapes[i] !== order.shapes[i]) return "¡El molde era " + SHAPE_NAMES[order.shapes[i]] + "!";
        if (this.batters[i] !== order.batters[i]) return "¡La masa era de " + FLAVOR_NAMES[order.batters[i]] + "!";
        if (i < order.tierCount - 1 && this.fillings[i] !== order.fillings[i]) {
          return "¡El relleno era de " + FILL_NAMES[order.fillings[i]] + "!";
        }
      }
      if (this.icing !== order.icing) {
        return order.icing === -1 ? "¡No llevaba betún!" : "¡El betún era de " + FLAVOR_NAMES[order.icing] + "!";
      }
      if (this.deco !== order.deco) {
        return order.deco === -1 ? "¡No llevaba adorno!" : "¡Faltó " + DECO_NAMES[order.deco] + "!";
      }
      if (this.finish !== order.finish) {
        if (order.finish === 2) return "¡Faltó el fuego!";
        if (order.finish === 1) return "¡Faltó el azúcar!";
        if (this.finish === 2) return "¡Sobraba el fuego!";
        return "¡Sobraba el azúcar!";
      }
      return null;
    }

    matches(order) { return this.getMismatchReason(order) === null; }

    serialize() {
      return [
        this.tierCount, ...this.shapes, ...this.batters, ...this.fillings,
        this.icing, this.deco, this.finish
      ].join(",");
    }

    deserialize(str) {
      this.reset();
      if (!str) return;
      const p = str.split(",").map(n => parseInt(n, 10));
      if (p.length < 12) return;
      this.tierCount = Math.max(0, Math.min(3, p[0] || 0));
      for (let i = 0; i < 3; i++) {
        this.shapes[i] = p[1 + i];
        this.batters[i] = p[4 + i];
      }
      this.fillings[0] = p[7];
      this.fillings[1] = p[8];
      this.icing = p[9];
      this.deco = p[10];
      this.finish = p[11];
    }
  }

  CakeModel.FINISH_NONE = 0;
  CakeModel.FINISH_AZUCAR = 1;
  CakeModel.FINISH_FUEGO = 2;

  global.CakeModel = CakeModel;
})(window);
