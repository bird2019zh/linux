/* =========================================================
   MECHA DUEL — procedural pixel backdrop & arena
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  const SKY_BANDS = [
    "#080616", "#0b081d", "#100a26", "#160c2e", "#1f0f38",
    "#2a1244", "#37164e", "#471b55", "#5a225a", "#70295c",
    "#8a305d", "#a53a5c", "#bf4657", "#d75550", "#e76a49",
    "#f08145", "#f49a4b",
  ];

  function makeCity(seed, baseY, maxHeight, minHeight, color, windowPalette) {
    const rand = MD.mulberry32(seed);
    const buildings = [];
    let x = -24;
    while (x < MD.W + 30) {
      const w = Math.round(14 + rand() * 34);
      const h = Math.round(minHeight + rand() * (maxHeight - minHeight));
      const windows = [];
      const cols = Math.floor((w - 4) / 4);
      const rows = Math.floor((h - 5) / 5);
      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          if (rand() > 0.66) {
            windows.push({
              x: 2 + cx * 4,
              y: 4 + cy * 5,
              w: rand() > 0.82 ? 2 : 1,
              color: windowPalette[Math.floor(rand() * windowPalette.length)],
              phase: rand() * 10,
            });
          }
        }
      }
      buildings.push({
        x,
        y: baseY - h,
        w,
        h,
        color,
        roof: rand() > 0.62,
        antenna: rand() > 0.74,
        windows,
      });
      x += w + Math.round(rand() * 7);
    }
    return buildings;
  }

  class Scene {
    constructor() {
      this.time = 0;
      this.clouds = [];
      this.embers = [];
      this.stars = [];
      this.buildingsFar = makeCity(
        9911,
        286,
        88,
        24,
        "#1b1133",
        ["rgba(88,244,255,.4)", "rgba(255,209,102,.38)", "rgba(255,107,138,.32)"]
      );
      this.buildingsNear = makeCity(
        4077,
        299,
        54,
        14,
        "#100a20",
        ["rgba(88,244,255,.5)", "rgba(255,107,138,.44)", "rgba(255,209,102,.45)"]
      );

      const rand = MD.mulberry32(2208);
      for (let i = 0; i < 60; i++) {
        this.stars.push({
          x: Math.round(rand() * MD.W),
          y: Math.round(rand() * 166),
          size: rand() > 0.86 ? 2 : 1,
          phase: rand() * Math.PI * 2,
          speed: 0.6 + rand() * 1.8,
          color: rand() > 0.8 ? "#ffcf8a" : rand() > 0.45 ? "#bfeaff" : "#8e9ed6",
        });
      }

      for (let i = 0; i < 7; i++) {
        this.clouds.push({
          x: rand() * MD.W,
          y: 38 + rand() * 130,
          w: 50 + rand() * 130,
          h: 3 + Math.round(rand() * 5),
          speed: 1.5 + rand() * 5,
          alpha: 0.05 + rand() * 0.08,
        });
      }

      for (let i = 0; i < 24; i++) {
        this.embers.push(this.makeEmber(true));
      }
      this.spawnTimer = 0;
    }

    makeEmber(initial) {
      return {
        x: 34 + Math.random() * 572,
        y: initial ? 260 + Math.random() * 116 : 348 + Math.random() * 12,
        vy: -(3 + Math.random() * 13),
        vx: -3 + Math.random() * 6,
        size: Math.random() > 0.8 ? 2 : 1,
        life: 0,
        maxLife: 2.8 + Math.random() * 3.6,
        color: MD.pick(["#ffb347", "#ff6b6b", "#58f4ff", "#ffd166"]),
      };
    }

    update(dt) {
      this.time += dt;
      for (const cloud of this.clouds) {
        cloud.x += cloud.speed * dt;
        if (cloud.x > MD.W + 40) cloud.x = -cloud.w - 30;
      }
      for (const ember of this.embers) {
        ember.life += dt;
        ember.x += ember.vx * dt;
        ember.y += ember.vy * dt;
        if (ember.life > ember.maxLife || ember.y < 220) {
          Object.assign(ember, this.makeEmber(false), { life: 0 });
        }
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 0.12;
        if (this.embers.length < 42) this.embers.push(this.makeEmber(false));
      }
    }

    draw(ctx, game) {
      this.drawSky(ctx);
      this.drawSun(ctx);
      this.drawStars(ctx);
      this.drawClouds(ctx);
      this.drawCity(ctx, this.buildingsFar);
      this.drawRing(ctx);
      this.drawCity(ctx, this.buildingsNear);
      this.drawPylons(ctx);
      this.drawSpotlights(ctx);
      this.drawFloor(ctx, game);
      this.drawEmbers(ctx);
    }

    drawSky(ctx) {
      const bandH = Math.ceil(320 / SKY_BANDS.length);
      for (let i = 0; i < SKY_BANDS.length; i++) {
        ctx.fillStyle = SKY_BANDS[i];
        ctx.fillRect(0, i * bandH, MD.W, bandH + 1);
      }
      // Low horizon haze bands, still hard-edged.
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#ffb067";
      ctx.fillRect(0, 246, MD.W, 5);
      ctx.globalAlpha = 0.08;
      ctx.fillRect(0, 252, MD.W, 10);
      ctx.globalAlpha = 1;
    }

    drawSun(ctx) {
      const cx = 320;
      const cy = 224;
      const radius = 54;
      const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 132);
      glow.addColorStop(0, "rgba(255,177,89,.24)");
      glow.addColorStop(0.5, "rgba(255,115,102,.08)");
      glow.addColorStop(1, "rgba(255,115,102,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 140, cy - 140, 280, 280);

      for (let dy = -radius; dy <= radius; dy += 2) {
        const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
        if (half <= 0) continue;
        const t = (dy + radius) / (radius * 2);
        let color = "#ffe4a0";
        if (t > 0.45) color = "#ffc06b";
        if (t > 0.72) color = "#ff965e";
        if (dy > 5 && dy % 9 < 3) continue;
        ctx.fillStyle = color;
        ctx.fillRect(cx - half, cy + dy, half * 2, 2);
      }

      // Hard pixel rim on the top-left.
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#fff2c8";
      for (let dy = -radius; dy < -18; dy += 2) {
        const half = Math.floor(Math.sqrt(radius * radius - dy * dy));
        ctx.fillRect(cx - half, cy + dy, 3, 2);
      }
      ctx.globalAlpha = 1;
    }

    drawStars(ctx) {
      for (const star of this.stars) {
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * star.speed + star.phase));
        ctx.globalAlpha = twinkle * 0.8;
        ctx.fillStyle = star.color;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }
      ctx.globalAlpha = 1;
    }

    drawClouds(ctx) {
      for (const cloud of this.clouds) {
        ctx.globalAlpha = cloud.alpha;
        ctx.fillStyle = "#2b1945";
        ctx.fillRect(Math.round(cloud.x), Math.round(cloud.y), Math.round(cloud.w), cloud.h);
        ctx.fillStyle = "#4b2350";
        ctx.fillRect(
          Math.round(cloud.x + cloud.w * 0.12),
          Math.round(cloud.y - 2),
          Math.round(cloud.w * 0.52),
          2
        );
        ctx.fillStyle = "#241238";
        ctx.fillRect(
          Math.round(cloud.x + cloud.w * 0.34),
          Math.round(cloud.y + cloud.h),
          Math.round(cloud.w * 0.48),
          2
        );
      }
      ctx.globalAlpha = 1;
    }

    drawCity(ctx, buildings) {
      for (const b of buildings) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        if (b.roof) {
          ctx.fillStyle = "rgba(255,255,255,.035)";
          ctx.fillRect(b.x + 2, b.y, b.w - 4, 1);
        }
        if (b.antenna) {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x + Math.floor(b.w / 2), b.y - 7, 1, 7);
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 2.2 + b.x);
          ctx.fillStyle = "#ff5f76";
          ctx.fillRect(b.x + Math.floor(b.w / 2), b.y - 8, 2, 2);
          ctx.globalAlpha = 1;
        }
        for (const wdw of b.windows) {
          const flicker =
            Math.sin(this.time * 0.7 + wdw.phase + b.x * 0.06) > -0.88 ? 1 : 0.15;
          ctx.globalAlpha = flicker;
          ctx.fillStyle = wdw.color;
          ctx.fillRect(b.x + wdw.x, b.y + wdw.y, wdw.w, 1);
        }
        ctx.globalAlpha = 1;
      }
    }

    drawRing(ctx) {
      const cx = 320;
      const cy = 292;
      const radius = 154;
      ctx.save();
      ctx.lineCap = "butt";
      for (let i = 0; i < 18; i++) {
        if (i % 7 === 3) continue;
        const a0 = Math.PI + (i / 18) * Math.PI + 0.018;
        const a1 = Math.PI + ((i + 1) / 18) * Math.PI - 0.018;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.strokeStyle = "rgba(23,15,44,.9)";
        ctx.lineWidth = 12;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 5, a0, a1);
        ctx.strokeStyle = "rgba(128,63,153,.2)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // Faint holo-glyph high above the arena.
      ctx.globalAlpha = 0.055;
      MD.pixelText(ctx, "MD-01", 320, 100, {
        scale: 5,
        align: "center",
        color: "#7defff",
        glow: 0,
      });
      ctx.globalAlpha = 1;
    }

    drawPylons(ctx) {
      this.drawPylon(ctx, 36, 1);
      this.drawPylon(ctx, 588, -1);

      // Sagging cables between the two towers.
      this.drawCable(ctx, 44, 94, 320, 122, 22, "rgba(10,8,20,.95)");
      this.drawCable(ctx, 320, 122, 596, 94, 22, "rgba(10,8,20,.95)");
      this.drawCable(ctx, 44, 111, 320, 139, 18, "rgba(92,47,110,.28)");
      this.drawCable(ctx, 320, 139, 596, 111, 18, "rgba(92,47,110,.28)");

      // Back rail and supports.
      ctx.fillStyle = "#0d0a19";
      ctx.fillRect(24, 280, 592, 9);
      ctx.fillStyle = "#241d3a";
      ctx.fillRect(24, 280, 592, 2);
      ctx.fillStyle = "rgba(88,244,255,.18)";
      ctx.fillRect(24, 288, 592, 1);

      for (const x of [82, 150, 490, 558]) {
        ctx.fillStyle = "#0a0814";
        ctx.fillRect(x, 288, 5, 16);
        ctx.fillStyle = "rgba(164,119,255,.18)";
        ctx.fillRect(x + 1, 289, 1, 13);
      }

      // Bolts on the rail.
      for (let x = 34; x < 610; x += 22) {
        ctx.fillStyle = "rgba(255,255,255,.07)";
        ctx.fillRect(x, 282, 1, 1);
      }

      // Tiny sector plate.
      ctx.globalAlpha = 0.5;
      MD.pixelText(ctx, "SECTOR 07", 50, 294, { scale: 1, color: "#6b5b86" });
      ctx.globalAlpha = 1;
    }

    drawPylon(ctx, x, dir) {
      const top = 120;
      ctx.fillStyle = "#080611";
      ctx.fillRect(x - 2, top - 6, 24, 184);
      ctx.fillStyle = "#181229";
      ctx.fillRect(x, top, 20, 178);
      ctx.fillStyle = "#241a3c";
      ctx.fillRect(x + 2, top + 4, 4, 170);
      ctx.fillStyle = "#0b0816";
      ctx.fillRect(x + 8, top + 4, 8, 170);

      // Neon rails with breaks.
      for (let y = top + 9; y < 292; y += 17) {
        ctx.fillStyle = "rgba(88,244,255,.45)";
        ctx.fillRect(x + 18, y, 2, 9);
      }
      ctx.fillStyle = "rgba(255,67,107,.35)";
      ctx.fillRect(x + 2, top + 12, 2, 52);

      // Cap + beacon.
      ctx.fillStyle = "#0a0814";
      ctx.fillRect(x - 5, top - 3, 26, 5);
      ctx.fillStyle = "#2b2242";
      ctx.fillRect(x - 2, top - 8, 20, 6);
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(this.time * 3.1 + x);
      ctx.fillStyle = "#ffb347";
      ctx.fillRect(x + 6, top - 12, 3, 3);
      ctx.globalAlpha = 1;

      // Base feet / angled braces.
      ctx.fillStyle = "#090712";
      ctx.fillRect(x - 8 + (dir < 0 ? 6 : 0), 292, 34, 12);
      ctx.fillStyle = "#211931";
      ctx.fillRect(x - 5 + (dir < 0 ? 6 : 0), 294, 28, 3);

      ctx.fillStyle = "#0b0814";
      ctx.beginPath();
      ctx.moveTo(x + (dir > 0 ? 20 : 0), 225);
      ctx.lineTo(x + (dir > 0 ? 41 : -21), 304);
      ctx.lineTo(x + (dir > 0 ? 36 : -16), 304);
      ctx.lineTo(x + (dir > 0 ? 15 : -5), 235);
      ctx.closePath();
      ctx.fill();
    }

    drawCable(ctx, x1, y1, x2, y2, sag, color) {
      const steps = 34;
      ctx.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag;
        ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
      }
    }

    drawSpotlights(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const beams = [
        { x1: 120, x2: 202, color: "rgba(76,218,255,.045)" },
        { x1: 520, x2: 438, color: "rgba(255,79,128,.04)" },
      ];
      for (const beam of beams) {
        const pulse = 0.76 + 0.24 * Math.sin(this.time * 0.8 + beam.x1);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = beam.color;
        ctx.beginPath();
        ctx.moveTo(beam.x1 - 3, 0);
        ctx.lineTo(beam.x1 + 3, 0);
        ctx.lineTo(beam.x2 + 46, 310);
        ctx.lineTo(beam.x2 - 46, 310);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawFloor(ctx, game) {
      // Top edge / deck.
      ctx.fillStyle = "#0f1020";
      ctx.fillRect(0, MD.FLOOR_Y, MD.W, 32);
      ctx.fillStyle = "#191a2e";
      ctx.fillRect(0, MD.FLOOR_Y, MD.W, 3);
      ctx.fillStyle = "rgba(88,244,255,.34)";
      ctx.fillRect(20, MD.FLOOR_Y, 600, 1);
      ctx.fillStyle = "rgba(255,255,255,.06)";
      ctx.fillRect(0, MD.FLOOR_Y + 3, MD.W, 1);

      // Deck seams and plates.
      for (let x = 20; x < 640; x += 62) {
        ctx.fillStyle = "rgba(0,0,0,.32)";
        ctx.fillRect(x, MD.FLOOR_Y + 4, 1, 27);
        ctx.fillStyle = "rgba(155,207,255,.06)";
        ctx.fillRect(x + 1, MD.FLOOR_Y + 4, 1, 27);
      }
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.fillRect(0, MD.FLOOR_Y + 17, MD.W, 1);
      for (let x = 44; x < 640; x += 62) {
        ctx.fillStyle = "rgba(255,255,255,.07)";
        ctx.fillRect(x, MD.FLOOR_Y + 8, 1, 1);
        ctx.fillRect(x + 35, MD.FLOOR_Y + 25, 1, 1);
      }

      // Center-stage inset with animated energy strip.
      ctx.fillStyle = "#0b0b19";
      ctx.fillRect(245, MD.FLOOR_Y + 5, 150, 22);
      ctx.fillStyle = "rgba(164,119,255,.12)";
      ctx.fillRect(250, MD.FLOOR_Y + 8, 140, 1);
      ctx.fillStyle = "rgba(164,119,255,.08)";
      ctx.fillRect(250, MD.FLOOR_Y + 22, 140, 1);
      const pulse = (Math.sin(this.time * 1.8) + 1) / 2;
      ctx.globalAlpha = 0.25 + pulse * 0.25;
      MD.pixelText(ctx, "MD-01", 320, MD.FLOOR_Y + 11, {
        scale: 1,
        align: "center",
        color: "#b78cff",
        glow: 0,
      });
      ctx.globalAlpha = 1;

      // Front lip and hazard stripes.
      ctx.fillStyle = "#070710";
      ctx.fillRect(0, MD.FLOOR_Y + 32, MD.W, 24);
      ctx.fillStyle = "#121127";
      ctx.fillRect(0, MD.FLOOR_Y + 32, MD.W, 3);
      ctx.globalAlpha = 0.46;
      for (let x = 4; x < 220; x += 14) {
        ctx.fillStyle = "#d39a3e";
        ctx.beginPath();
        ctx.moveTo(x, 340);
        ctx.lineTo(x + 7, 340);
        ctx.lineTo(x + 3, 347);
        ctx.lineTo(x - 4, 347);
        ctx.closePath();
        ctx.fill();
      }
      for (let x = 420; x < 636; x += 14) {
        ctx.fillStyle = "#d39a3e";
        ctx.beginPath();
        ctx.moveTo(x, 340);
        ctx.lineTo(x + 7, 340);
        ctx.lineTo(x + 3, 347);
        ctx.lineTo(x - 4, 347);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Center vents.
      ctx.fillStyle = "#0b0b18";
      ctx.fillRect(282, 340, 76, 13);
      ctx.fillStyle = "rgba(88,244,255,.12)";
      for (let i = 0; i < 5; i++) ctx.fillRect(290 + i * 13, 343, 7, 1);
      ctx.fillStyle = "rgba(255,67,107,.16)";
      ctx.fillRect(312, 352, 16, 1);

      // Ambient floor glow.
      const glow = ctx.createLinearGradient(0, MD.FLOOR_Y, 0, MD.FLOOR_Y + 14);
      glow.addColorStop(0, "rgba(88,244,255,.09)");
      glow.addColorStop(1, "rgba(88,244,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, MD.FLOOR_Y, MD.W, 14);
    }

    drawEmbers(ctx) {
      for (const ember of this.embers) {
        const t = ember.life / ember.maxLife;
        const alpha = Math.sin(Math.min(1, t) * Math.PI) * 0.5;
        if (alpha <= 0) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ember.color;
        ctx.fillRect(Math.round(ember.x), Math.round(ember.y), ember.size, ember.size);
      }
      ctx.globalAlpha = 1;
    }

    drawShadow(ctx, fighter) {
      const height = Math.max(0, MD.FLOOR_Y - fighter.y);
      const shrink = MD.clamp(1 - height / 300, 0.45, 1);
      const alpha = MD.clamp(0.36 - height / 700, 0.08, 0.36);
      const cx = fighter.x;
      const cy = MD.FLOOR_Y + 2;
      const rx = 25 * shrink;
      const ry = 4 * shrink;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#030209";
      for (let dy = -ry; dy <= ry; dy++) {
        const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
        if (half > 0) ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
      }
      ctx.globalAlpha = 1;
    }

    drawReflection(ctx, fighter) {
      if (fighter.y < MD.FLOOR_Y - 40) return;
      const glow = fighter.palette.glow;
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = glow;
      for (let i = 0; i < 3; i++) {
        const w = 18 - i * 5;
        ctx.fillRect(Math.round(fighter.x - w / 2), MD.FLOOR_Y + 5 + i * 3, w, 1);
      }
      ctx.restore();
    }
  }

  MD.Scene = Scene;
})();
