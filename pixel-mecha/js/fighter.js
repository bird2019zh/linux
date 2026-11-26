/* =========================================================
   MECHA DUEL — controls, combat logic, CPU brain, projectiles
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  const GRAVITY = 1380;
  const MOVE_SPEED = 146;
  const AIR_ACCEL = 440;
  const JUMP_VELOCITY = -472;
  const GROUND_FRICTION = 1500;

  const MOVES = {
    blade: {
      duration: 0.42,
      hitStart: 0.14,
      hitEnd: 0.25,
      damage: 9,
      guardDamage: 24,
      hitstun: 0.27,
      knockback: 176,
      cooldown: 0.2,
    },
    cannon: {
      duration: 0.5,
      fireAt: 0.24,
      damage: 12,
      guardDamage: 34,
      hitstun: 0.24,
      knockback: 126,
      cooldown: 1.02,
    },
  };

  const KEYMAP = {
    p1: {
      left: ["KeyA"],
      right: ["KeyD"],
      jump: ["KeyW"],
      blade: ["KeyJ"],
      cannon: ["KeyK"],
      guard: ["KeyL"],
    },
    p2: {
      left: ["ArrowLeft"],
      right: ["ArrowRight"],
      jump: ["ArrowUp"],
      blade: ["Digit1", "Numpad1"],
      cannon: ["Digit2", "Numpad2"],
      guard: ["Digit3", "Numpad3"],
    },
  };

  MD.MOVES = MOVES;
  MD.KEYMAP = KEYMAP;
  MD.ALL_GAME_KEYS = new Set(
    Object.values(KEYMAP).flatMap((map) => Object.values(map).flat())
  );

  function approach(value, target, amount) {
    if (value < target) return Math.min(value + amount, target);
    return Math.max(value - amount, target);
  }

  /* -------------------------------------------------------
     Keyboard input. Pressed edges live until the next frame.
     ------------------------------------------------------- */
  class KeyboardInput {
    constructor(playerKey) {
      this.map = KEYMAP[playerKey];
      this.down = new Set();
      this.pressed = new Set();
    }

    handleDown(code) {
      if (!this._owns(code)) return false;
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
      return true;
    }

    handleUp(code) {
      if (!this._owns(code)) return false;
      this.down.delete(code);
      return true;
    }

    _owns(code) {
      for (const action in this.map) {
        if (this.map[action].includes(code)) return true;
      }
      return false;
    }

    isDown(action) {
      return this.map[action].some((code) => this.down.has(code));
    }

    wasPressed(action) {
      return this.map[action].some((code) => this.pressed.has(code));
    }

    endFrame() {
      this.pressed.clear();
    }

    reset() {
      this.down.clear();
      this.pressed.clear();
    }
  }

  /* -------------------------------------------------------
     CPU brain: approach, zone, guard, punish. Deliberately
     uses a slow decision clock so it can be baited.
     ------------------------------------------------------- */
  class AIController {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      this.think = 0;
      this.guardTime = 0;
      this.retreatTime = 0;
      this.jumpCooldown = 0;
      this.walkDir = 0;
    }

    isDown(action) {
      return this.down.has(action);
    }

    wasPressed(action) {
      return this.pressed.has(action);
    }

    reset() {
      this.down.clear();
      this.pressed.clear();
      this.think = 0.12;
      this.guardTime = 0;
      this.retreatTime = 0;
      this.walkDir = 0;
    }

    update(dt, self, opponent, game) {
      this.down.clear();
      this.pressed.clear();
      if (game.phase !== "fight" || !self.canFight()) return;

      this.think -= dt;
      this.guardTime = Math.max(0, this.guardTime - dt);
      this.retreatTime = Math.max(0, this.retreatTime - dt);
      this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);

      const dx = opponent.x - self.x;
      const dist = Math.abs(dx);
      const dir = MD.sign(dx) || 1;

      const projectileThreat = game.projectiles.some((shot) => {
        if (shot.owner === self || shot.dead) return false;
        const approaching = (self.x - shot.x) * shot.vx > 0;
        return (
          approaching &&
          Math.abs(shot.x - self.x) < 195 &&
          Math.abs(shot.y - (self.y - 38)) < 54
        );
      });

      if (this.think <= 0) {
        this.think = MD.rand(0.14, 0.3);
        const lowHp = self.hp < 30;
        const punish = opponent.hp < 30;
        const bladeReady = self.cooldowns.blade <= 0;
        const cannonReady = self.cooldowns.cannon <= 0;

        if (projectileThreat && self.onGround) {
          if (this.jumpCooldown <= 0 && Math.random() < 0.48) {
            this.pressed.add("jump");
            this.jumpCooldown = 1.15;
          } else {
            this.guardTime = MD.rand(0.2, 0.4);
          }
        } else if (
          opponent.state === "attack" &&
          dist < 98 &&
          Math.random() < (lowHp ? 0.72 : 0.55)
        ) {
          this.guardTime = MD.rand(0.18, 0.4);
        } else if (dist < 70) {
          if (bladeReady && Math.random() < (punish ? 0.88 : lowHp ? 0.5 : 0.72)) {
            this.pressed.add("blade");
          } else if (Math.random() < 0.3) {
            this.guardTime = MD.rand(0.16, 0.34);
          } else if (Math.random() < 0.36) {
            this.retreatTime = MD.rand(0.18, 0.4);
          }
        } else if (dist < 145) {
          if (cannonReady && Math.random() < (punish ? 0.5 : 0.3)) {
            this.pressed.add("cannon");
          } else if (Math.random() < 0.12) {
            this.guardTime = MD.rand(0.14, 0.28);
          }
        } else {
          if (cannonReady && Math.random() < (punish ? 0.65 : 0.46)) {
            this.pressed.add("cannon");
          }
          if (this.jumpCooldown <= 0 && Math.random() < 0.05) {
            this.pressed.add("jump");
            this.jumpCooldown = 1.6;
          }
        }
      }

      if (this.guardTime > 0 && self.guard > 3) {
        this.down.add("guard");
        this.walkDir = 0;
      } else {
        if (this.retreatTime > 0) {
          this.walkDir = -dir;
        } else if (dist > 58) {
          this.walkDir = dir;
        } else if (dist < 36) {
          this.walkDir = -dir;
        } else {
          this.walkDir = 0;
        }

        if (this.walkDir > 0) this.down.add("right");
        else if (this.walkDir < 0) this.down.add("left");
      }
    }
  }

  /* -------------------------------------------------------
     A fighter is a state machine + a small physics body.
     y is the "feet" coordinate, not the top of the sprite.
     ------------------------------------------------------- */
  class Fighter {
    constructor(opts) {
      this.name = opts.name;
      this.tag = opts.tag;
      this.spawnX = opts.spawnX;
      this.baseFacing = opts.facing;
      this.palette = MD.PALETTES[opts.palette];
      this.pad = opts.pad;
      this.reset();
    }

    reset() {
      this.x = this.spawnX;
      this.y = MD.FLOOR_Y;
      this.vx = 0;
      this.vy = 0;
      this.onGround = true;
      this.facing = this.baseFacing;

      this.hp = 100;
      this.hpTrail = 100;
      this.guard = 100;
      this.guardRegenDelay = 0;
      this.guardFlash = 0;

      this.state = "idle";
      this.animTime = Math.random() * 4;
      this.walkPhase = 0;

      this.attackType = null;
      this.attackTime = 0;
      this.attackHit = false;
      this.attackFired = false;
      this.cooldowns = { blade: 0, cannon: 0 };

      this.hitTimer = 0;
      this.breakTimer = 0;
      this.flash = 0;
      this.koTimer = 0;
      this.koBounces = 0;
      this.koLanded = false;
      this.damageTaken = 0;
    }

    bodyRect() {
      return { x: this.x - 16, y: this.y - 66, w: 32, h: 66 };
    }

    hurtRect() {
      return { x: this.x - 18, y: this.y - 68, w: 36, h: 68 };
    }

    bladeRect() {
      if (this.facing > 0) {
        return { x: this.x + 4, y: this.y - 66, w: 51, h: 39 };
      }
      return { x: this.x - 55, y: this.y - 66, w: 51, h: 39 };
    }

    canFight() {
      return this.state !== "ko" && this.state !== "victory";
    }

    canControl() {
      return !["attack", "hit", "break", "ko", "victory"].includes(this.state);
    }

    canGuard() {
      return (
        this.onGround &&
        this.guard > 0 &&
        !["attack", "hit", "break", "ko", "victory"].includes(this.state)
      );
    }

    startAttack(type) {
      if (!this.onGround) return false;
      if (this.cooldowns[type] > 0) return false;
      if (!["idle", "walk", "guard"].includes(this.state)) return false;
      this.state = "attack";
      this.attackType = type;
      this.attackTime = 0;
      this.attackHit = false;
      this.attackFired = false;
      this.cooldowns[type] = MOVES[type].cooldown;
      if (type === "blade") this.vx = this.facing * 92;
      else this.vx = 0;
      return true;
    }

    update(dt, game, opponent) {
      this.animTime += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.guardFlash = Math.max(0, this.guardFlash - dt);
      this.guardRegenDelay = Math.max(0, this.guardRegenDelay - dt);
      this.cooldowns.blade = Math.max(0, this.cooldowns.blade - dt);
      this.cooldowns.cannon = Math.max(0, this.cooldowns.cannon - dt);
      if (this.hpTrail > this.hp) {
        this.hpTrail = Math.max(this.hp, this.hpTrail - dt * 24);
      }

      if (this.state === "ko") {
        this.koTimer += dt;
        this.physics(dt, game);
        return;
      }

      if (this.state === "victory") {
        this.facing = MD.sign(opponent.x - this.x) || this.facing;
        this.vx = approach(this.vx, 0, GROUND_FRICTION * dt);
        this.physics(dt, game);
        return;
      }

      if (this.state === "hit") {
        this.hitTimer -= dt;
        this.physics(dt, game);
        if (this.hitTimer <= 0) this.state = this.onGround ? "idle" : "jump";
        return;
      }

      if (this.state === "break") {
        this.breakTimer -= dt;
        this.vx = approach(this.vx, 0, 520 * dt);
        this.physics(dt, game);
        if (this.breakTimer <= 0) this.state = "idle";
        return;
      }

      if (this.state === "attack") {
        this.attackTime += dt;
        this.updateAttack(dt, game, opponent);
        this.physics(dt, game);
        return;
      }

      // Auto-face the opponent while neutral.
      this.facing = opponent.x >= this.x ? 1 : -1;

      const guardHeld = this.pad.isDown("guard");
      if (guardHeld && this.canGuard()) {
        this.state = "guard";
      } else if (this.state === "guard") {
        this.state = "idle";
      }

      if (this.state === "guard") {
        this.vx = approach(this.vx, 0, 1900 * dt);
        this.guard = Math.max(0, this.guard - 9 * dt);
        this.guardRegenDelay = 0.45;
        if (this.guard <= 0) this.breakGuard(game, 0);
      } else {
        if (this.guardRegenDelay <= 0 && this.state !== "hit") {
          this.guard = Math.min(100, this.guard + 17 * dt);
        }

        if (this.onGround && this.pad.wasPressed("jump")) {
          this.vy = JUMP_VELOCITY;
          this.onGround = false;
          this.state = "jump";
          game.onJump(this);
        }

        if (
          this.onGround &&
          this.state !== "jump" &&
          this.pad.wasPressed("blade") &&
          this.cooldowns.blade <= 0
        ) {
          if (this.startAttack("blade")) game.onAttackStart(this, "blade");
        } else if (
          this.onGround &&
          this.state !== "jump" &&
          this.pad.wasPressed("cannon") &&
          this.cooldowns.cannon <= 0
        ) {
          if (this.startAttack("cannon")) game.onAttackStart(this, "cannon");
        }

        if (this.state !== "attack") {
          const dir =
            (this.pad.isDown("right") ? 1 : 0) - (this.pad.isDown("left") ? 1 : 0);

          if (dir !== 0 && this.onGround) {
            this.vx = dir * MOVE_SPEED;
            this.state = "walk";
            this.walkPhase += dt * 11;
          } else if (dir !== 0 && !this.onGround) {
            this.vx = approach(this.vx, dir * MOVE_SPEED, AIR_ACCEL * dt);
            this.state = "jump";
          } else {
            this.vx = approach(this.vx, 0, GROUND_FRICTION * dt);
            this.state = this.onGround ? "idle" : "jump";
          }
        }
      }

      this.physics(dt, game);
    }

    updateAttack(dt, game, opponent) {
      const def = MOVES[this.attackType];
      if (!def) {
        this.state = "idle";
        return;
      }

      if (this.attackType === "blade") {
        if (
          !this.attackHit &&
          this.attackTime >= def.hitStart &&
          this.attackTime <= def.hitEnd
        ) {
          const hitbox = this.bladeRect();
          const target = opponent.hurtRect();
          if (MD.rectsOverlap(hitbox, target)) {
            this.attackHit = true;
            game.resolveHit(this, opponent, "blade", {
              x: opponent.x - this.facing * 9,
              y: opponent.y - 47,
            });
          }
        }
        if (this.attackTime >= def.duration) {
          this.state = "idle";
          this.attackType = null;
          this.vx *= 0.35;
        }
      } else {
        if (!this.attackFired && this.attackTime >= def.fireAt) {
          this.attackFired = true;
          game.spawnProjectile(this);
          game.onCannonFire(this);
        }
        if (this.attackTime >= def.duration) {
          this.state = "idle";
          this.attackType = null;
          this.vx *= 0.35;
        }
      }
    }

    physics(dt, game) {
      if (!this.onGround) {
        this.vy += GRAVITY * dt;
        this.vy = Math.min(this.vy, 940);
      } else {
        this.vy = 0;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (this.y >= MD.FLOOR_Y) {
        if (!this.onGround) {
          this.onGround = true;
          this.y = MD.FLOOR_Y;
          if (this.state === "ko") {
            if (this.koBounces < 1) {
              this.vy = -118;
              this.onGround = false;
              this.koBounces++;
              this.vx *= 0.55;
              game.onKOImpact(this);
            } else {
              this.vy = 0;
              this.vx = 0;
              if (!this.koLanded) {
                this.koLanded = true;
                game.onKOImpact(this);
              }
            }
          } else {
            this.vy = 0;
            if (this.state === "jump") this.state = "idle";
            game.onLand(this);
          }
        } else {
          this.y = MD.FLOOR_Y;
          this.vy = 0;
        }
      } else {
        this.onGround = false;
      }

      if (this.x < MD.ARENA_LEFT) {
        this.x = MD.ARENA_LEFT;
        if (this.vx < 0) this.vx *= -0.22;
      } else if (this.x > MD.ARENA_RIGHT) {
        this.x = MD.ARENA_RIGHT;
        if (this.vx > 0) this.vx *= -0.22;
      }
    }

    receiveHit(attacker, type, game) {
      if (!this.canFight()) return null;
      const def = MOVES[type];
      const oldHp = this.hp;
      const dir = MD.sign(this.x - attacker.x) || 1;
      const fromFront = MD.sign(attacker.x - this.x) === this.facing;
      const blocking =
        this.state === "guard" && this.guard > 0 && fromFront && this.onGround;

      if (blocking) {
        const chip = Math.max(1, Math.round(def.damage * 0.16));
        this.hp = Math.max(0, this.hp - chip);
        this.damageTaken += oldHp - this.hp;
        this.guard = Math.max(0, this.guard - def.guardDamage);
        this.guardFlash = 0.18;
        this.guardRegenDelay = 0.7;
        this.vx = dir * 42;
        let broke = false;
        if (this.guard <= 0) {
          this.breakGuard(game, dir);
          broke = true;
        }
        return { blocked: true, broke, hpLost: chip };
      }

      this.hp = Math.max(0, this.hp - def.damage);
      this.damageTaken += oldHp - this.hp;
      this.hpTrail = Math.max(this.hpTrail, oldHp);
      this.flash = 0.13;
      this.state = "hit";
      this.hitTimer = def.hitstun;
      this.attackType = null;
      this.vx = dir * def.knockback;
      this.vy = -74;
      this.onGround = false;
      this.guardRegenDelay = 0.6;
      return { blocked: false, broke: false, hpLost: oldHp - this.hp };
    }

    breakGuard(game, dir) {
      if (this.state === "break") return;
      this.guard = 0;
      this.state = "break";
      this.breakTimer = 0.92;
      this.guardRegenDelay = 1.3;
      this.vx = dir * 80;
      this.flash = 0.08;
      game.onGuardBreak(this);
    }

    knockout(game, dir) {
      if (this.state === "ko") return;
      this.hp = 0;
      this.state = "ko";
      this.koTimer = 0;
      this.koBounces = 0;
      this.koLanded = false;
      this.vx = dir * 195;
      this.vy = -310;
      this.onGround = false;
      this.attackType = null;
      game.onKO(this);
    }

    setVictory() {
      if (this.state === "ko") return;
      this.state = "victory";
      this.attackType = null;
      this.vx = 0;
      this.flash = 0;
    }
  }

  /* -------------------------------------------------------
     Pulse cannon projectile.
     ------------------------------------------------------- */
  class Projectile {
    constructor(owner) {
      this.owner = owner;
      this.palette = owner.palette;
      this.x = owner.x + owner.facing * 14;
      this.y = owner.y - 51;
      this.vx = owner.facing * 345;
      this.radius = 5;
      this.life = 1.35;
      this.dead = false;
      this.trail = [];
      this.age = 0;
    }

    update(dt) {
      this.age += dt;
      this.life -= dt;
      this.trail.unshift({ x: this.x, y: this.y });
      if (this.trail.length > 9) this.trail.pop();
      this.x += this.vx * dt;
      if (this.life <= 0 || this.x < -30 || this.x > MD.W + 30) {
        this.dead = true;
      }
    }

    rect() {
      return {
        x: this.x - this.radius,
        y: this.y - this.radius,
        w: this.radius * 2,
        h: this.radius * 2,
      };
    }

    draw(ctx, time) {
      const p = this.palette;
      ctx.save();
      // Pixel tail.
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const point = this.trail[i];
        const k = 1 - i / this.trail.length;
        ctx.globalAlpha = k * 0.35;
        ctx.fillStyle = p.glow;
        const size = Math.max(1, Math.round(4 * k));
        ctx.fillRect(Math.round(point.x) - size / 2, Math.round(point.y) - size / 2, size, size);
      }

      // Outer glow.
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = p.glow;
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 13;
      ctx.fillRect(Math.round(this.x) - 7, Math.round(this.y) - 7, 14, 14);

      // Ring fragments.
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 4; i++) {
        const a = time * 9 + (i * Math.PI) / 2;
        ctx.fillRect(
          Math.round(this.x + Math.cos(a) * 7) - 1,
          Math.round(this.y + Math.sin(a) * 7) - 1,
          2,
          2
        );
      }

      // Core.
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = p.light;
      ctx.fillRect(Math.round(this.x) - 4, Math.round(this.y) - 4, 8, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(this.x) - 2, Math.round(this.y) - 2, 4, 4);
      ctx.restore();
    }
  }

  MD.KeyboardInput = KeyboardInput;
  MD.AIController = AIController;
  MD.Fighter = Fighter;
  MD.Projectile = Projectile;
})();
