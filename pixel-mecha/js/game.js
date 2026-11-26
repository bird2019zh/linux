/* =========================================================
   MECHA DUEL — game state, collision, match flow, boot
   ========================================================= */
(function () {
  "use strict";

  const MD = window.MD;

  const EMPTY_PAD = {
    isDown: () => false,
    wasPressed: () => false,
    endFrame: () => {},
    reset: () => {},
  };

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.ctx.imageSmoothingEnabled = false;

      this.scene = new MD.Scene();
      this.sfx = new MD.Sfx();
      this.fx = new MD.FX();

      this.p1pad = new MD.KeyboardInput("p1");
      this.p2pad = new MD.KeyboardInput("p2");
      this.ai = new MD.AIController();

      this.p1 = new MD.Fighter({
        name: "THUNDER-01",
        tag: "P1",
        spawnX: 218,
        facing: 1,
        palette: "p1",
        pad: this.p1pad,
      });
      this.p2 = new MD.Fighter({
        name: "CRIMSON-02",
        tag: "P2",
        spawnX: 422,
        facing: -1,
        palette: "p2",
        pad: this.ai,
      });

      this.mode = "cpu";
      this.phase = "menu";
      this.phaseTimer = 0;
      this.timeLeft = 60;
      this.time = 0;
      this.fightBanner = 0;
      this.projectiles = [];
      this.cameraShake = 0;
      this.hitStop = 0;
      this.flash = 0;
      this.flashColor = "#ffffff";
      this.flashRate = 3;
      this.endTimer = 0;
      this.victoryDelay = 0;
      this.winSfxPlayed = false;
      this.endReason = "";
      this.winner = null;
      this.resultShown = false;
      this.menuFadeTimer = 0;
      this.lastTime = performance.now();
      this.soundOn = true;

      this.dom = {
        startScreen: document.getElementById("startScreen"),
        resultScreen: document.getElementById("resultScreen"),
        resultCard: document.querySelector(".result-card"),
        resultKicker: document.getElementById("resultKicker"),
        resultTitle: document.getElementById("resultTitle"),
        resultSub: document.getElementById("resultSub"),
        statHp: document.getElementById("statHp"),
        statTime: document.getElementById("statTime"),
        statDmg: document.getElementById("statDmg"),
        soundBtn: document.getElementById("soundBtn"),
        rematchBtn: document.getElementById("rematchBtn"),
        menuBtn: document.getElementById("menuBtn"),
        modeButtons: Array.from(document.querySelectorAll("[data-mode]")),
      };

      this.bindEvents();
      this.resetMenu();
      this.renderLoop = this.renderLoop.bind(this);
      requestAnimationFrame(this.renderLoop);

      // Helpful for debugging the demo from the console.
      window.__MECHA__ = this;
    }

    /* -----------------------------------------------------
       UI / input wiring
       ----------------------------------------------------- */
    bindEvents() {
      window.addEventListener("keydown", (event) => this.onKeyDown(event));
      window.addEventListener("keyup", (event) => this.onKeyUp(event));
      window.addEventListener("blur", () => this.clearInputs());
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.clearInputs();
          if (this.phase === "fight") this.phase = "paused";
          this.lastTime = performance.now();
        }
      });
      document.addEventListener("pointerdown", () => this.sfx.unlock(), {
        passive: true,
      });

      for (const button of this.dom.modeButtons) {
        button.addEventListener("click", () => {
          this.sfx.unlock();
          this.sfx.ui();
          this.startMatch(button.dataset.mode);
        });
      }

      this.dom.rematchBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.ui();
        this.startMatch(this.mode);
      });

      this.dom.menuBtn.addEventListener("click", () => {
        this.sfx.ui();
        this.showMenu();
      });

      this.dom.soundBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.soundOn = !this.soundOn;
        this.sfx.setEnabled(this.soundOn);
        this.dom.soundBtn.textContent = this.soundOn ? "SFX ON" : "SFX OFF";
        this.dom.soundBtn.classList.toggle("is-off", !this.soundOn);
        if (this.soundOn) this.sfx.ui();
      });
    }

    isButtonFocused() {
      return document.activeElement && document.activeElement.tagName === "BUTTON";
    }

    onKeyDown(event) {
      const code = event.code;
      const isGameKey = MD.ALL_GAME_KEYS.has(code);
      this.sfx.unlock();

      if (isGameKey) {
        event.preventDefault();
        if (!event.repeat) {
          this.p1pad.handleDown(code);
          this.p2pad.handleDown(code);
        }
      }

      if (event.repeat) return;

      if (code === "Escape") {
        event.preventDefault();
        if (this.phase === "fight") {
          this.phase = "paused";
          this.clearInputs();
        } else if (this.phase === "paused") {
          this.phase = "fight";
          this.clearInputs();
        } else if (this.phase === "end") {
          this.showMenu();
        }
        return;
      }

      if (code === "Enter") {
        if (this.isButtonFocused()) return;
        event.preventDefault();
        if (this.phase === "menu") this.startMatch("cpu");
        else if (this.phase === "end") this.startMatch(this.mode);
        else if (this.phase === "paused") this.showMenu();
        return;
      }

      if ((code === "Digit2" || code === "Numpad2") && this.phase === "menu") {
        if (this.isButtonFocused()) return;
        event.preventDefault();
        this.startMatch("pvp");
        return;
      }

      if (code === "KeyR" && this.phase === "end") {
        event.preventDefault();
        this.startMatch(this.mode);
      }
    }

    onKeyUp(event) {
      this.p1pad.handleUp(event.code);
      this.p2pad.handleUp(event.code);
    }

    clearInputs() {
      this.p1pad.reset();
      this.p2pad.reset();
      this.ai.reset();
    }

    /* -----------------------------------------------------
       Match lifecycle
       ----------------------------------------------------- */
    resetMenu() {
      this.phase = "menu";
      this.mode = "cpu";
      this.p1.reset();
      this.p2.reset();
      this.p1.x = 218;
      this.p2.x = 422;
      this.p1.state = "idle";
      this.p2.state = "idle";
      this.p1.pad = this.p1pad;
      this.p2.pad = this.ai;
      this.timeLeft = 60;
      this.fightBanner = 0;
      this.projectiles.length = 0;
      this.fx.reset();
      this.cameraShake = 0;
      this.hitStop = 0;
      this.flash = 0;
      this.endTimer = 0;
      this.winner = null;
      this.endReason = "";
      this.resultShown = false;
    }

    startMatch(mode) {
      this.sfx.unlock();
      this.sfx.ui();
      this.mode = mode;
      this.phase = "countdown";
      this.phaseTimer = 1.9;
      this.timeLeft = 60;
      this.fightBanner = 0;
      this.hitStop = 0;
      this.cameraShake = 0;
      this.flash = 0;
      this.endTimer = 0;
      this.victoryDelay = 0;
      this.winSfxPlayed = false;
      this.endReason = "";
      this.winner = null;
      this.resultShown = false;
      this.projectiles.length = 0;
      this.fx.reset();

      this.p1.reset();
      this.p2.reset();
      this.p2.pad = mode === "cpu" ? this.ai : this.p2pad;
      this.ai.reset();
      this.p1pad.reset();
      this.p2pad.reset();

      clearTimeout(this.menuFadeTimer);
      this.dom.resultScreen.classList.add("hidden");
      this.dom.resultCard.classList.remove("p2-wins", "draw");
      const menu = this.dom.startScreen;
      menu.classList.add("is-leaving");
      this.menuFadeTimer = setTimeout(() => {
        menu.classList.add("hidden");
        menu.classList.remove("is-leaving");
      }, 220);

      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }

      this.sfx.ready();
    }

    showMenu() {
      this.clearInputs();
      clearTimeout(this.menuFadeTimer);
      this.dom.resultScreen.classList.add("hidden");
      this.dom.startScreen.classList.remove("hidden", "is-leaving");
      this.resetMenu();
      this.sfx.ui();
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
    }

    endRound(reason, winner) {
      if (this.phase === "end" || this.phase === "menu") return;
      this.endReason = reason;
      this.winner = winner || null;
      this.phase = "end";
      this.endTimer = reason === "KO" ? 2.05 : 1.7;
      this.victoryDelay = reason === "KO" ? 0.42 : 0.2;
      this.resultShown = false;
      this.projectiles.length = 0;
      this.hitStop = Math.max(this.hitStop, reason === "KO" ? 0.13 : 0.05);
      this.p1pad.endFrame();
      this.p2pad.endFrame();
    }

    showResult() {
      if (this.resultShown) return;
      this.resultShown = true;
      const card = this.dom.resultCard;
      card.classList.remove("p2-wins", "draw");

      if (!this.winner) {
        card.classList.add("draw");
        this.dom.resultTitle.textContent = "DRAW";
        this.dom.resultKicker.textContent =
          this.endReason === "TIME" ? "TIME LIMIT REACHED" : "MUTUAL DESTRUCTION";
        this.dom.resultSub.textContent = "双方机甲同时失去战斗能力";
        this.dom.statHp.textContent = `${Math.ceil(this.p1.hp)} / ${Math.ceil(this.p2.hp)}`;
        this.dom.statTime.textContent = `${(60 - this.timeLeft).toFixed(1)}S`;
        this.dom.statDmg.textContent = "--";
      } else {
        if (this.winner === this.p2) card.classList.add("p2-wins");
        this.dom.resultTitle.textContent = `${this.winner.tag} WINS`;
        this.dom.resultKicker.textContent =
          this.endReason === "KO" ? "K.O. CONFIRMED" : "TIME LIMIT REACHED";
        this.dom.resultSub.textContent =
          this.endReason === "KO"
            ? `${this.winner.name} 击破了对手`
            : `${this.winner.name} 以装甲优势获胜`;
        this.dom.statHp.textContent = `${Math.ceil(this.winner.hp)}%`;
        this.dom.statTime.textContent = `${(60 - this.timeLeft).toFixed(1)}S`;
        this.dom.statDmg.textContent = String(this.winner.damageTaken);
      }

      this.dom.resultScreen.classList.remove("hidden");
      this.clearInputs();
    }

    /* -----------------------------------------------------
       Update
       ----------------------------------------------------- */
    renderLoop(now) {
      const dt = MD.clamp((now - this.lastTime) / 1000, 0, 0.05);
      this.lastTime = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(this.renderLoop);
    }

    update(dt) {
      this.time += dt;
      this.scene.update(dt);
      this.cameraShake = Math.max(0, this.cameraShake - dt * 30);
      this.flash = Math.max(0, this.flash - dt * this.flashRate);

      if (this.phase === "menu") {
        this.updateFighters(dt, false);
        this.fx.update(dt);
        this.p1pad.endFrame();
        this.p2pad.endFrame();
        return;
      }

      if (this.phase === "paused") {
        return;
      }

      if (this.phase === "countdown") {
        this.phaseTimer -= dt;
        this.updateFighters(dt, false);
        this.fx.update(dt);
        this.p1pad.endFrame();
        this.p2pad.endFrame();
        if (this.phaseTimer <= 0) {
          this.phase = "fight";
          this.timeLeft = 60;
          this.fightBanner = 0.85;
          this.sfx.fight();
        }
        return;
      }

      if (this.phase === "fight") {
        if (this.hitStop > 0) {
          this.hitStop = Math.max(0, this.hitStop - dt);
          this.p1pad.endFrame();
          this.p2pad.endFrame();
          return;
        }

        this.timeLeft = Math.max(0, this.timeLeft - dt);
        this.fightBanner = Math.max(0, this.fightBanner - dt);

        if (this.timeLeft <= 0) {
          let winner = null;
          if (this.p1.hp > this.p2.hp) winner = this.p1;
          else if (this.p2.hp > this.p1.hp) winner = this.p2;
          this.endRound("TIME", winner);
          return;
        }

        if (this.mode === "cpu") {
          this.ai.update(dt, this.p2, this.p1, this);
        }

        this.updateFighters(dt, true);
        this.separateFighters();
        this.updateProjectiles(dt);
        this.fx.update(dt);

        this.p1pad.endFrame();
        this.p2pad.endFrame();

        if (this.phase !== "fight") return;
        return;
      }

      if (this.phase === "end") {
        if (this.hitStop > 0) {
          this.hitStop = Math.max(0, this.hitStop - dt);
          return;
        }

        if (this.victoryDelay > 0) {
          this.victoryDelay -= dt;
          if (this.victoryDelay <= 0 && this.winner) {
            this.winner.setVictory();
            if (!this.winSfxPlayed) {
              this.winSfxPlayed = true;
              this.sfx.win();
            }
          }
        }

        this.endTimer -= dt;
        this.updateFighters(dt, false);
        this.fx.update(dt);

        if (this.endTimer <= 0 && !this.resultShown) {
          this.showResult();
          if (this.winner && !this.winSfxPlayed) {
            this.winSfxPlayed = true;
            this.sfx.win();
          }
        }
      }
    }

    updateFighters(dt, allowControl) {
      if (!allowControl) {
        const p1pad = this.p1.pad;
        const p2pad = this.p2.pad;
        this.p1.pad = EMPTY_PAD;
        this.p2.pad = EMPTY_PAD;
        this.p1.update(dt, this, this.p2);
        this.p2.update(dt, this, this.p1);
        this.p1.pad = p1pad;
        this.p2.pad = p2pad;
      } else {
        this.p1.update(dt, this, this.p2);
        this.p2.update(dt, this, this.p1);
      }
    }

    separateFighters() {
      const a = this.p1;
      const b = this.p2;
      if (a.state === "ko" || b.state === "ko") return;
      if (Math.abs(a.x - b.x) > 30) return;
      if (Math.abs(a.y - b.y) > 56) return;

      const dx = b.x - a.x;
      const overlap = 30 - Math.abs(dx);
      if (overlap <= 0) return;
      const dir = MD.sign(dx) || 1;
      a.x -= (overlap / 2) * dir;
      b.x += (overlap / 2) * dir;

      a.x = MD.clamp(a.x, MD.ARENA_LEFT, MD.ARENA_RIGHT);
      b.x = MD.clamp(b.x, MD.ARENA_LEFT, MD.ARENA_RIGHT);

      if (b.x - a.x < 30) {
        if (a.x <= MD.ARENA_LEFT + 0.5) {
          b.x = Math.min(MD.ARENA_RIGHT, a.x + 30);
        } else if (b.x >= MD.ARENA_RIGHT - 0.5) {
          a.x = Math.max(MD.ARENA_LEFT, b.x - 30);
        }
      }
    }

    updateProjectiles(dt) {
      for (const shot of this.projectiles) {
        if (shot.dead) continue;
        shot.update(dt);
        if (shot.dead) continue;

        const target = shot.owner === this.p1 ? this.p2 : this.p1;
        if (target.canFight() && MD.rectsOverlap(shot.rect(), target.hurtRect())) {
          shot.dead = true;
          const dir = MD.sign(shot.vx) || 1;
          this.fx.muzzle(shot.x, shot.y, shot.palette.glow, dir, 7);
          this.resolveHit(shot.owner, target, "cannon", { x: shot.x, y: shot.y });
        }
      }

      // Projectiles cancel each other mid-air.
      for (let i = 0; i < this.projectiles.length; i++) {
        const a = this.projectiles[i];
        if (a.dead) continue;
        for (let j = i + 1; j < this.projectiles.length; j++) {
          const b = this.projectiles[j];
          if (b.dead || a.owner === b.owner) continue;
          if (MD.dist(a.x, a.y, b.x, b.y) < 14) {
            a.dead = true;
            b.dead = true;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            this.fx.sparks(mx, my, a.palette.glow, 12, 0, 0.9);
            this.fx.pulse(mx, my, "#ffffff");
            this.cameraShake = Math.max(this.cameraShake, 3);
            this.sfx.block();
          }
        }
      }

      this.projectiles = this.projectiles.filter((shot) => !shot.dead);
    }

    spawnProjectile(fighter) {
      if (this.phase !== "fight") return;
      this.projectiles.push(new MD.Projectile(fighter));
    }

    /* -----------------------------------------------------
       Combat events
       ----------------------------------------------------- */
    resolveHit(attacker, defender, type, point) {
      if (this.phase !== "fight") return;
      const result = defender.receiveHit(attacker, type, this);
      if (!result) return;

      const dir = MD.sign(defender.x - attacker.x) || attacker.facing;
      const color = attacker.palette.glow;

      if (result.blocked) {
        this.fx.shieldHit(point.x, point.y, defender.palette.glow, dir);
        this.fx.text("BLOCK", defender.x, defender.y - 86, "#a9f7ff", 1);
        this.sfx.block();
        this.cameraShake = Math.max(this.cameraShake, 2.2);
        this.hitStop = Math.max(this.hitStop, 0.025);
        this.triggerFlash("#bdf8ff", 0.1, 6);
      } else {
        this.fx.sparks(point.x, point.y, color, type === "cannon" ? 18 : 12, dir, type === "cannon" ? 1.3 : 1);
        this.fx.pulse(point.x, point.y, type === "cannon" ? "#ffd166" : "#ffffff");
        this.fx.text(`-${result.hpLost}`, defender.x, defender.y - 88, type === "cannon" ? "#ffd166" : "#ffffff", 2);
        if (type === "blade") this.sfx.bladeHit();
        else this.sfx.cannonHit();
        this.cameraShake = Math.max(this.cameraShake, type === "cannon" ? 7 : 4.5);
        this.hitStop = Math.max(this.hitStop, type === "cannon" ? 0.07 : 0.055);
        this.triggerFlash("#ffffff", type === "cannon" ? 0.16 : 0.1, 8);
      }

      if (defender.hp <= 0) {
        defender.knockout(this, dir);
        this.endRound("KO", attacker);
      }
    }

    onAttackStart(fighter, type) {
      if (type === "blade") {
        this.sfx.swing();
      } else {
        this.sfx.tone(150, 0.14, { type: "square", volume: 0.03, slideTo: 330 });
      }
    }

    onCannonFire(fighter) {
      const x = fighter.x + fighter.facing * 15;
      const y = fighter.y - 51;
      this.fx.muzzle(x, y, fighter.palette.glow, fighter.facing, 9);
      this.cameraShake = Math.max(this.cameraShake, 2.6);
      this.sfx.cannon();
    }

    onJump(fighter) {
      this.sfx.jump();
      this.fx.dust(fighter.x, MD.FLOOR_Y + 1, 0, 4);
    }

    onLand(fighter) {
      this.fx.dust(fighter.x, MD.FLOOR_Y + 1, 0, 5);
    }

    onGuardBreak(fighter) {
      const x = fighter.x + fighter.facing * 20;
      const y = fighter.y - 48;
      this.fx.guardBreak(x, y, fighter.palette.glow);
      this.fx.text("GUARD BREAK", fighter.x, fighter.y - 92, "#ffcc66", 1);
      this.sfx.guardBreak();
      this.cameraShake = Math.max(this.cameraShake, 5.5);
      this.hitStop = Math.max(this.hitStop, 0.06);
      this.triggerFlash(fighter.palette.glow, 0.16, 7);
    }

    onKO(fighter) {
      this.fx.explosion(fighter.x, fighter.y - 40, fighter.palette, true);
      this.sfx.ko();
      this.cameraShake = 12;
      this.triggerFlash("#ffffff", 0.8, 2.6);
    }

    onKOImpact(fighter) {
      this.fx.dust(fighter.x, MD.FLOOR_Y + 1, 0, 14, "#7c7a7a");
      this.fx.explosion(fighter.x, fighter.y - 18, fighter.palette, false);
      this.cameraShake = Math.max(this.cameraShake, 5);
    }

    triggerFlash(color, amount, rate) {
      if (amount >= this.flash) {
        this.flash = amount;
        this.flashColor = color;
        this.flashRate = rate;
      }
    }

    /* -----------------------------------------------------
       Draw
       ----------------------------------------------------- */
    draw() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, MD.W, MD.H);
      ctx.fillStyle = "#05040d";
      ctx.fillRect(0, 0, MD.W, MD.H);

      const shake = this.cameraShake;
      const sx = shake > 0 ? Math.round(MD.rand(-shake, shake)) : 0;
      const sy = shake > 0 ? Math.round(MD.rand(-shake * 0.6, shake * 0.6)) : 0;

      ctx.save();
      ctx.translate(sx, sy);

      this.scene.draw(ctx, this);

      this.scene.drawReflection(ctx, this.p2);
      this.scene.drawReflection(ctx, this.p1);
      this.scene.drawShadow(ctx, this.p2);
      this.scene.drawShadow(ctx, this.p1);

      MD.drawMech(ctx, this.p2, this.time);
      MD.drawMech(ctx, this.p1, this.time);

      for (const shot of this.projectiles) shot.draw(ctx, this.time);
      this.fx.drawParticles(ctx);
      this.fx.drawText(ctx);

      ctx.restore();

      if (this.phase !== "menu") {
        MD.HUD.draw(ctx, this);
        MD.HUD.drawAnnouncement(ctx, this);
      }

      if (this.phase === "paused") this.drawPause(ctx);

      if (this.flash > 0) {
        ctx.save();
        ctx.globalAlpha = MD.clamp(this.flash, 0, 1);
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, MD.W, MD.H);
        ctx.restore();
      }
    }

    drawPause(ctx) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = "#03030a";
      ctx.fillRect(0, 0, MD.W, MD.H);
      ctx.restore();

      MD.pixelTextShadow(ctx, "PAUSED", MD.W / 2, 132, {
        scale: 5,
        align: "center",
        color: "#dffaff",
        glow: 12,
        glowColor: "#58f4ff",
        shadow: "rgba(0,0,0,.8)",
        shadowOffset: 3,
      });
      MD.pixelText(ctx, "ESC RESUME  /  ENTER MAIN MENU", MD.W / 2, 180, {
        scale: 1,
        align: "center",
        color: "rgba(160,190,212,.75)",
      });
    }
  }

  function boot() {
    const canvas = document.getElementById("game");
    if (!canvas) return;
    new Game(canvas);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
