/* =========================================================
   MECHA DUEL — particle / floating-number system
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  class Particle {
    constructor(opts) {
      this.kind = opts.kind || "spark";
      this.x = opts.x;
      this.y = opts.y;
      this.vx = opts.vx || 0;
      this.vy = opts.vy || 0;
      this.life = opts.life || 0.5;
      this.maxLife = this.life;
      this.size = opts.size || 2;
      this.color = opts.color || "#ffffff";
      this.gravity = opts.gravity === undefined ? 420 : opts.gravity;
      this.drag = opts.drag === undefined ? 0.025 : opts.drag;
      this.grow = opts.grow || 0;
      this.bounce = !!opts.bounce;
      this.glow = opts.glow || 0;
      this.dead = false;
    }

    update(dt) {
      this.life -= dt;
      if (this.life <= 0) {
        this.dead = true;
        return;
      }
      this.vy += this.gravity * dt;
      const damping = Math.max(0, 1 - this.drag * dt * 60);
      this.vx *= damping;
      this.vy *= damping;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (this.bounce && this.y > MD.FLOOR_Y + 2 && this.vy > 0) {
        this.y = MD.FLOOR_Y + 2;
        this.vy *= -0.34;
        this.vx *= 0.72;
        if (Math.abs(this.vy) < 22) this.vy = 0;
      }
    }

    draw(ctx) {
      const t = MD.clamp(this.life / this.maxLife, 0, 1);
      if (this.kind === "ring") {
        const age = this.maxLife - this.life;
        const radius = this.size + age * this.grow;
        ctx.save();
        ctx.globalAlpha = t * 0.7;
        ctx.fillStyle = this.color;
        const segments = 18;
        for (let i = 0; i < segments; i++) {
          if (i % 3 === 1) continue;
          const a = (i / segments) * Math.PI * 2;
          ctx.fillRect(
            Math.round(this.x + Math.cos(a) * radius),
            Math.round(this.y + Math.sin(a) * radius),
            2,
            2
          );
        }
        ctx.restore();
        return;
      }

      if (this.kind === "smoke") {
        const age = this.maxLife - this.life;
        const size = this.size + age * this.grow;
        ctx.save();
        ctx.globalAlpha = t * 0.24;
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(this.x - size / 2), Math.round(this.y - size / 2), Math.round(size), Math.round(size));
        ctx.restore();
        return;
      }

      if (this.kind === "dust") {
        ctx.save();
        ctx.globalAlpha = t * 0.24;
        ctx.fillStyle = this.color;
        const size = this.size + (1 - t) * 2;
        ctx.fillRect(Math.round(this.x), Math.round(this.y), Math.round(size), Math.round(size));
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.globalAlpha = this.kind === "debris" ? Math.min(1, t * 1.6) : t;
      ctx.fillStyle = this.color;
      if (this.glow) {
        ctx.shadowColor = this.color;
        ctx.shadowBlur = this.glow;
      }
      if (this.kind === "streak") {
        const len = Math.min(8, Math.max(2, Math.abs(this.vx * 0.025)));
        ctx.fillRect(Math.round(this.x), Math.round(this.y), Math.round(len), Math.max(1, this.size));
      } else {
        ctx.fillRect(Math.round(this.x), Math.round(this.y), this.size, this.size);
      }
      ctx.restore();
    }
  }

  class Floater {
    constructor(text, x, y, opts = {}) {
      this.text = text;
      this.x = x;
      this.y = y;
      this.life = opts.life || 0.8;
      this.maxLife = this.life;
      this.vy = opts.vy === undefined ? -38 : opts.vy;
      this.color = opts.color || "#ffffff";
      this.scale = opts.scale || 1;
      this.dead = false;
    }

    update(dt) {
      this.life -= dt;
      if (this.life <= 0) {
        this.dead = true;
        return;
      }
      this.y += this.vy * dt;
      this.vy += 28 * dt;
    }

    draw(ctx) {
      const t = MD.clamp(this.life / this.maxLife, 0, 1);
      const alpha = t > 0.7 ? (1 - t) / 0.3 : t / 0.7;
      MD.pixelTextShadow(ctx, this.text, this.x, this.y, {
        scale: this.scale,
        align: "center",
        color: this.color,
        glow: 6,
        glowColor: this.color,
        alpha: MD.clamp(alpha, 0, 1),
        shadow: "rgba(0,0,0,.7)",
        shadowOffset: this.scale,
      });
    }
  }

  class FX {
    constructor() {
      this.particles = [];
      this.floaters = [];
    }

    reset() {
      this.particles.length = 0;
      this.floaters.length = 0;
    }

    spawn(opts) {
      if (this.particles.length < 360) this.particles.push(new Particle(opts));
    }

    text(text, x, y, color, scale = 1) {
      this.floaters.push(new Floater(text, x, y, { color, scale, life: 0.78 }));
    }

    sparks(x, y, color, count = 10, dir = 0, power = 1) {
      for (let i = 0; i < count; i++) {
        const base = dir === 0 ? Math.random() * Math.PI * 2 : (dir > 0 ? 0 : Math.PI);
        const angle = base + (Math.random() - 0.5) * (dir === 0 ? Math.PI * 2 : 1.9);
        const speed = (40 + Math.random() * 150) * power;
        this.spawn({
          kind: Math.random() > 0.55 ? "streak" : "spark",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 25,
          life: 0.18 + Math.random() * 0.42,
          size: Math.random() > 0.8 ? 3 : 2,
          color: Math.random() > 0.45 ? color : "#ffffff",
          gravity: 380,
          drag: 0.75,
          glow: 7,
        });
      }
    }

    dust(x, y, dir = 0, count = 7, color = "#7e8fa5") {
      for (let i = 0; i < count; i++) {
        this.spawn({
          kind: "dust",
          x: x + (Math.random() - 0.5) * 24,
          y: y - 2,
          vx: (Math.random() - 0.5) * 42 - dir * 16,
          vy: -12 - Math.random() * 28,
          life: 0.3 + Math.random() * 0.35,
          size: 2 + Math.random() * 3,
          color,
          gravity: -8,
          drag: 0.8,
        });
      }
    }

    shieldHit(x, y, color, dir) {
      this.sparks(x, y, color, 13, dir, 0.7);
      this.spawn({
        kind: "ring",
        x,
        y,
        vx: 0,
        vy: 0,
        life: 0.28,
        size: 6,
        color,
        gravity: 0,
        grow: 55,
      });
    }

    guardBreak(x, y, color) {
      this.sparks(x, y, color, 22, 0, 1.25);
      this.sparks(x, y, "#ffffff", 8, 0, 0.8);
      this.spawn({
        kind: "ring",
        x,
        y,
        life: 0.42,
        size: 4,
        color,
        gravity: 0,
        grow: 105,
      });
      for (let i = 0; i < 8; i++) {
        this.spawn({
          kind: "debris",
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 180,
          vy: -40 - Math.random() * 120,
          life: 0.55 + Math.random() * 0.4,
          size: 2,
          color: Math.random() > 0.5 ? color : "#dff8ff",
          gravity: 700,
          drag: 0.35,
          bounce: true,
        });
      }
    }

    explosion(x, y, palette, big = true) {
      const count = big ? 34 : 18;
      this.sparks(x, y, palette.glow, big ? 34 : 18, 0, big ? 1.7 : 1.1);
      for (let i = 0; i < count; i++) {
        this.spawn({
          kind: "debris",
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 26,
          vx: (Math.random() - 0.5) * (big ? 300 : 170),
          vy: -70 - Math.random() * (big ? 250 : 130),
          life: 0.6 + Math.random() * 0.9,
          size: Math.random() > 0.7 ? 4 : 2 + Math.random() * 2,
          color: MD.pick([palette.main, palette.main2, palette.metal, palette.accent, "#1c1022"]),
          gravity: 760,
          drag: 0.12,
          bounce: true,
        });
      }
      for (let i = 0; i < (big ? 16 : 8); i++) {
        this.spawn({
          kind: "smoke",
          x: x + (Math.random() - 0.5) * 34,
          y: y + (Math.random() - 0.5) * 28,
          vx: (Math.random() - 0.5) * 38,
          vy: -20 - Math.random() * 42,
          life: 0.8 + Math.random() * 1.1,
          size: 6 + Math.random() * 8,
          grow: 9,
          color: Math.random() > 0.5 ? "#4a3f58" : "#2b2439",
          gravity: -16,
          drag: 0.5,
        });
      }
      this.spawn({
        kind: "ring",
        x,
        y,
        life: 0.45,
        size: 6,
        color: palette.glow,
        gravity: 0,
        grow: big ? 170 : 110,
      });
      this.spawn({
        kind: "ring",
        x,
        y,
        life: 0.6,
        size: 2,
        color: "#ffffff",
        gravity: 0,
        grow: big ? 120 : 80,
      });
    }

    muzzle(x, y, color, dir, count = 8) {
      this.sparks(x, y, color, count, dir, 0.9);
      this.spawn({
        kind: "ring",
        x,
        y,
        life: 0.18,
        size: 3,
        color: "#ffffff",
        gravity: 0,
        grow: 55,
      });
    }

    pulse(x, y, color) {
      this.spawn({
        kind: "ring",
        x,
        y,
        life: 0.34,
        size: 4,
        color,
        gravity: 0,
        grow: 90,
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.update(dt);
        if (p.dead) this.particles.splice(i, 1);
      }
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.update(dt);
        if (f.dead) this.floaters.splice(i, 1);
      }
    }

    drawParticles(ctx) {
      for (const p of this.particles) p.draw(ctx);
    }

    drawText(ctx) {
      for (const f of this.floaters) f.draw(ctx);
    }
  }

  MD.FX = FX;
})();
