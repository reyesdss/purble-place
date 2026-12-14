(function (global) {
  "use strict";

  const images = Object.create(null);

  function buildManifest() {
    const list = [
      // Pueblo & Splash
      "pueblo/splash_bg.jpg", "pueblo/logo_icon.png", "pueblo/sky.jpg", "pueblo/fg.png",
      "pueblo/btn_village.png", "pueblo/cloud1.png", "pueblo/cloud2.png", "pueblo/cloud3.png", "pueblo/cloud4.png",

      // Comfy Cakes
      "comfy/bg.jpg", "comfy/conveyor_0.png", "comfy/conveyor_1.png", "comfy/waxpaper.png",
      "comfy/platform.png", "comfy/cakebox.png", "comfy/btn_left.png", "comfy/btn_right.png",
      "comfy/chef_body.png", "comfy/chef_head.png", "comfy/chef_hat.png",
      "comfy/mach_pan.png", "comfy/mach_batter.png", "comfy/mach_filling.png",
      "comfy/mach_icing.png", "comfy/mach_deco.png", "comfy/mach_final.png",
      "comfy/anim_batter.png", "comfy/anim_filling.png", "comfy/anim_icing.png",
      "comfy/tool_pan_0.png", "comfy/tool_pan_1.png", "comfy/tool_pan_2.png",
      "comfy/tool_bat_0.png", "comfy/tool_bat_1.png", "comfy/tool_bat_2.png",
      "comfy/tool_fil_0.png", "comfy/tool_fil_1.png", "comfy/tool_fil_2.png",
      "comfy/tool_ice_0.png", "comfy/tool_ice_1.png", "comfy/tool_ice_2.png",
      "comfy/tool_dec_0.png", "comfy/tool_dec_1.png", "comfy/tool_dec_2.png", "comfy/tool_dec_3.png",
      "comfy/tool_fin_0.png", "comfy/tool_fin_1.png",
      "comfy/deco_gumdrop.png", "comfy/deco_heart.png", "comfy/deco_shamrock.png", "comfy/deco_smiley.png",

      // Purble Pairs
      "pairs/bg.jpg", "pairs/board.png", "pairs/timer_tube.png", "pairs/timer_fill.png",
      "pairs/jar.png", "pairs/coin.png",
      "pairs/icon_0.png", "pairs/icon_1.png", "pairs/icon_2.png", "pairs/icon_3.png",
      "pairs/card_back_0.png", "pairs/card_back_1.png", "pairs/card_back_2.png", "pairs/card_back_3.png",
      "pairs/wild_chef.png", "pairs/wild_clock.png", "pairs/wild_mixer.png", "pairs/wild_joker.png",

      // Purble Shop
      "shop/bg.jpg", "shop/curtain.png", "shop/curtainrod.png", "shop/shelf.png",
      "shop/btn_guess.png", "shop/body.png", "shop/shadow.png",
      "shop/head_0.png", "shop/head_1.png", "shop/head_2.png",
      "shop/check.png", "shop/redx.png", "shop/qmark.png"
    ];

    const shapes = ["round", "heart", "rectangle"];
    const bFlavs = ["chocolate", "strawberry", "vanilla"];
    const fFlavs = ["fudge", "raspberry", "vanilla"];
    shapes.forEach(s => {
      list.push("comfy/pan_" + s + ".png");
      list.push("comfy/sugar_" + s + ".png");
      bFlavs.forEach(b => {
        list.push("comfy/batter_" + b + "_" + s + ".png");
        list.push("comfy/icing_" + b + "_" + s + ".png");
        list.push("comfy/glaze_" + b + "_" + s + ".png");
      });
      fFlavs.forEach(fl => {
        list.push("comfy/filling_" + fl + "_" + s + ".png");
      });
    });

    for (let i = 0; i < 24; i++) {
      list.push("pairs/face_" + i + ".png");
    }

    const shopCats = ["hat", "eyes", "nose", "mouth", "clothes"];
    shopCats.forEach(cat => {
      for (let c = 0; c < 5; c++) {
        list.push("shop/" + cat + "_" + c + ".png");
      }
    });

    return list;
  }

  const Assets = {
    loadedCount: 0,
    totalCount: 0,
    ready: false,

    get(key) {
      return images[key] || null;
    },

    preloadAll(onProgress, onDone) {
      const list = buildManifest();
      this.totalCount = list.length;
      this.loadedCount = 0;
      let finished = 0;

      list.forEach(key => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          images[key] = img;
          finished++;
          this.loadedCount = finished;
          if (onProgress) onProgress(finished, list.length);
          if (finished === list.length) {
            this.ready = true;
            if (onDone) onDone();
          }
        };
        img.onerror = () => {
          finished++;
          this.loadedCount = finished;
          if (onProgress) onProgress(finished, list.length);
          if (finished === list.length) {
            this.ready = true;
            if (onDone) onDone();
          }
        };
        img.src = "./assets/" + key;
      });
    }
  };

  global.PPAssets = Assets;
})(window);
