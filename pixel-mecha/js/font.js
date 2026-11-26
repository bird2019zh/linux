/* =========================================================
   MECHA DUEL — shared constants, math helpers, pixel font
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  MD.W = 640;
  MD.H = 360;
  MD.FLOOR_Y = 304;
  MD.ARENA_LEFT = 34;
  MD.ARENA_RIGHT = 606;

  MD.clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  MD.lerp = (a, b, t) => a + (b - a) * t;
  MD.sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
  MD.rand = (min, max) => min + Math.random() * (max - min);
  MD.randInt = (min, max) => Math.floor(MD.rand(min, max + 1));
  MD.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  MD.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  MD.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  MD.easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);

  MD.rectsOverlap = function (a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  };

  // Small deterministic PRNG — keeps the skyline identical between frames.
  MD.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* -------------------------------------------------------
     5×7 bitmap font — all in-game typography is rendered as
     chunky integer rectangles so it stays crisp at any scale.
     ------------------------------------------------------- */
  const G = {
    A: "01110/10001/10001/11111/10001/10001/10001",
    B: "11110/10001/10001/11110/10001/10001/11110",
    C: "01110/10001/10000/10000/10000/10001/01110",
    D: "11110/10001/10001/10001/10001/10001/11110",
    E: "11111/10000/10000/11110/10000/10000/11111",
    F: "11111/10000/10000/11110/10000/10000/10000",
    G: "01110/10001/10000/10111/10001/10001/01111",
    H: "10001/10001/10001/11111/10001/10001/10001",
    I: "11111/00100/00100/00100/00100/00100/11111",
    J: "00111/00010/00010/00010/10010/10010/01100",
    K: "10001/10010/10100/11000/10100/10010/10001",
    L: "10000/10000/10000/10000/10000/10000/11111",
    M: "10001/11011/10101/10101/10001/10001/10001",
    N: "10001/11001/10101/10011/10001/10001/10001",
    O: "01110/10001/10001/10001/10001/10001/01110",
    P: "11110/10001/10001/11110/10000/10000/10000",
    Q: "01110/10001/10001/10001/10101/10010/01101",
    R: "11110/10001/10001/11110/10100/10010/10001",
    S: "01111/10000/10000/01110/00001/00001/11110",
    T: "11111/00100/00100/00100/00100/00100/00100",
    U: "10001/10001/10001/10001/10001/10001/01110",
    V: "10001/10001/10001/10001/10001/01010/00100",
    W: "10001/10001/10001/10101/10101/10101/01010",
    X: "10001/10001/01010/00100/01010/10001/10001",
    Y: "10001/10001/01010/00100/00100/00100/00100",
    Z: "11111/00001/00010/00100/01000/10000/11111",
    0: "01110/10001/10011/10101/11001/10001/01110",
    1: "00100/01100/00100/00100/00100/00100/01110",
    2: "01110/10001/00001/00010/00100/01000/11111",
    3: "11110/00001/00001/01110/00001/00001/11110",
    4: "00010/00110/01010/10010/11111/00010/00010",
    5: "11111/10000/10000/11110/00001/00001/11110",
    6: "01110/10000/10000/11110/10001/10001/01110",
    7: "11111/00001/00010/00100/01000/01000/01000",
    8: "01110/10001/10001/01110/10001/10001/01110",
    9: "01110/10001/10001/01111/00001/00001/01110",
    " ": "00000/00000/00000/00000/00000/00000/00000",
    "-": "00000/00000/00000/11111/00000/00000/00000",
    ".": "00000/00000/00000/00000/00000/01100/01100",
    ":": "00000/01100/01100/00000/01100/01100/00000",
    "/": "00001/00010/00010/00100/01000/01000/10000",
    "!": "00100/00100/00100/00100/00100/00000/00100",
    "?": "01110/10001/00001/00010/00100/00000/00100",
    "+": "00000/00100/00100/11111/00100/00100/00000",
    "%": "11001/11010/00010/00100/01000/01011/10011",
    "'": "00100/00100/00000/00000/00000/00000/00000",
    ">": "01000/00100/00010/00001/00010/00100/01000",
    "<": "00010/00100/01000/10000/01000/00100/00010",
    "*": "00000/10101/01110/11111/01110/10101/00000",
    "=": "00000/00000/11111/00000/11111/00000/00000",
  };

  const GLYPHS = {};
  for (const key in G) {
    GLYPHS[key] = G[key].split("/").map((row) => row.split("").map((v) => v === "1"));
  }

  MD.textWidth = function (text, scale = 1, tracking = 1) {
    text = String(text).toUpperCase();
    if (!text.length) return 0;
    return (text.length * (5 + tracking) - tracking) * scale;
  };

  MD.pixelText = function (ctx, text, x, y, opts = {}) {
    const scale = opts.scale || 1;
    const tracking = opts.tracking === undefined ? 1 : opts.tracking;
    const color = opts.color || "#ffffff";
    const align = opts.align || "left";
    const alpha = opts.alpha === undefined ? 1 : opts.alpha;
    const glow = opts.glow || 0;
    const glowColor = opts.glowColor || color;
    const uppercase = opts.raw ? String(text) : String(text).toUpperCase();

    const width = MD.textWidth(uppercase, scale, tracking);
    let cursor = Math.round(x);
    if (align === "center") cursor = Math.round(x - width / 2);
    else if (align === "right") cursor = Math.round(x - width);

    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * alpha;
    ctx.fillStyle = color;
    if (glow) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = glow;
    }

    for (let i = 0; i < uppercase.length; i++) {
      const glyph = GLYPHS[uppercase[i]] || GLYPHS["?"];
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row][col]) {
            ctx.fillRect(
              cursor + col * scale,
              Math.round(y) + row * scale,
              scale,
              scale
            );
          }
        }
      }
      cursor += (5 + tracking) * scale;
    }
    ctx.restore();
    return width;
  };

  // Two-layer text for a subtle arcade "shadow" without blur.
  MD.pixelTextShadow = function (ctx, text, x, y, opts = {}) {
    const scale = opts.scale || 1;
    const shadow = opts.shadow || "rgba(0,0,0,.55)";
    const offset = opts.shadowOffset || scale;
    MD.pixelText(ctx, text, x + offset, y + offset, {
      ...opts,
      color: shadow,
      glow: 0,
      alpha: (opts.alpha === undefined ? 1 : opts.alpha) * 0.75,
    });
    return MD.pixelText(ctx, text, x, y, opts);
  };

  MD.box = function (ctx, x, y, w, h, color, outline) {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    if (outline) {
      ctx.fillStyle = outline;
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  MD.rect = function (ctx, x, y, w, h, color, alpha) {
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    ctx.restore();
  };

  MD.hLine = function (ctx, x1, x2, y, color, alpha) {
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x1), Math.round(y), Math.round(x2 - x1), 1);
    ctx.restore();
  };
})();
