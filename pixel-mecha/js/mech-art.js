/* =========================================================
   MECHA DUEL — articulated pixel mecha renderer
   Every sprite is drawn from rectangles at runtime.
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  const PALETTES = {
    p1: {
      outline: "#020913",
      dark: "#071726",
      dark2: "#0b2d45",
      main: "#1a709e",
      main2: "#2fa8d8",
      light: "#8fe9ff",
      metal: "#6b8598",
      metalDark: "#334854",
      glow: "#63f6ff",
      accent: "#ffd166",
      visor: "#b8fcff",
      thruster: "#59e8ff",
      style: "fin",
    },
    p2: {
      outline: "#0d0307",
      dark: "#220811",
      dark2: "#49101f",
      main: "#98213d",
      main2: "#d83a5c",
      light: "#ff9fb0",
      metal: "#8f6c73",
      metalDark: "#4a3035",
      glow: "#ff5f87",
      accent: "#ffc95c",
      visor: "#ffe6a8",
      thruster: "#ff8a5c",
      style: "horn",
    },
  };

  const FLASH = {
    outline: "#102530",
    dark: "#718d99",
    dark2: "#a4bec9",
    main: "#dffaff",
    main2: "#ffffff",
    light: "#ffffff",
    metal: "#ffffff",
    metalDark: "#c6e2ec",
    glow: "#ffffff",
    accent: "#ffffff",
    visor: "#ffffff",
    thruster: "#ffffff",
    style: "fin",
  };

  MD.PALETTES = PALETTES;

  function box(ctx, x, y, w, h, color, outline) {
    MD.box(ctx, x, y, w, h, color, outline);
  }

  function line(ctx, x, y, w, h, color, alpha) {
    MD.rect(ctx, x, y, w, h, color, alpha);
  }

  function drawThrusterFlames(ctx, p, f, time) {
    if (f.onGround && f.state !== "jump") return;
    const flicker = 0.65 + Math.sin(time * 28 + f.animTime * 13) * 0.25;
    const baseY = -39;
    const nozzles = [-18, -12];
    for (let n = 0; n < nozzles.length; n++) {
      const x = nozzles[n];
      const len = Math.round((9 + n * 2) * flicker);
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = p.thruster;
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 9;
      ctx.fillRect(x - 2, baseY, 7, len + 4);
      ctx.restore();

      ctx.globalAlpha = 0.6;
      ctx.fillStyle = p.thruster;
      ctx.fillRect(x, baseY, 4, len);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#fff6ca";
      ctx.fillRect(x + 1, baseY, 2, Math.max(3, len - 4));
      ctx.globalAlpha = 1;
    }
  }

  function drawLeg(ctx, p, opts) {
    const { hipX, footX, lift, back, crouch = 0, jump = false } = opts;
    const outline = back ? p.dark : p.outline;
    const thighColor = back ? p.dark2 : p.main;
    const shinColor = back ? p.dark2 : p.main2;
    const kneeColor = back ? p.metalDark : p.metal;
    const footColor = back ? p.metalDark : p.metal;
    const hipY = -35 + crouch;
    const footY = -3 - lift;
    const kneeY = jump ? footY - 7 : footY - 14;
    const kneeX = footX - 3;

    // Thigh — stepped blocks create a diagonal, pixel-friendly limb.
    for (let i = 0; i < 3; i++) {
      const t = i / 2;
      const x = MD.lerp(hipX, kneeX, t * 0.82);
      const y = MD.lerp(hipY + 2, kneeY - 2, t);
      box(ctx, x, y, 6, 6, i === 2 ? kneeColor : thighColor, outline);
    }

    // Knee joint.
    box(ctx, kneeX - 1, kneeY - 2, 7, 5, kneeColor, outline);
    line(ctx, kneeX, kneeY - 1, 2, 1, p.light, 0.5);

    // Shin.
    const shinH = Math.max(4, footY - kneeY - 1);
    box(ctx, kneeX - 1, kneeY + 3, 6, shinH, shinColor, outline);
    line(ctx, kneeX, kneeY + 4, 1, Math.max(2, shinH - 3), p.light, 0.32);

    // Foot / armored toe.
    box(ctx, footX - 4, footY - 3, 13, 3, footColor, outline);
    line(ctx, footX + 5, footY - 2, 3, 1, p.accent, 0.7);
    line(ctx, footX - 3, footY - 2, 4, 1, p.light, 0.25);
  }

  function drawBackArm(ctx, p, f, bob) {
    const swing = f.state === "walk" ? Math.sin(f.walkPhase) * 2 : 0;
    const y = bob;
    box(ctx, -21, -58 + y, 6, 12, p.dark2, p.outline);
    box(ctx, -20 + swing, -47 + y, 5, 9, p.metalDark, p.outline);
    box(ctx, -20 + swing, -39 + y, 6, 5, p.metalDark, p.outline);
    line(ctx, -20, -56 + y, 2, 6, p.main, 0.5);
  }

  function drawTorso(ctx, p, f, bob, crouch) {
    const y = bob + crouch;

    // Backpack / power plant.
    box(ctx, -22, -60 + y, 10, 17, p.dark, p.outline);
    box(ctx, -20, -57 + y, 6, 11, p.metalDark, null);
    line(ctx, -19, -54 + y, 3, 1, p.glow, 0.45);
    line(ctx, -19, -51 + y, 3, 1, p.glow, 0.25);

    // Hips.
    box(ctx, -10, -38 + y, 20, 7, p.dark2, p.outline);
    line(ctx, -7, -36 + y, 5, 1, p.metal, 0.6);
    line(ctx, 3, -36 + y, 4, 1, p.metal, 0.4);

    // Waist.
    box(ctx, -8, -45 + y, 16, 9, p.dark2, p.outline);
    line(ctx, -6, -42 + y, 12, 1, p.metalDark, 0.8);
    line(ctx, -4, -40 + y, 8, 1, p.accent, 0.32);

    // Chest block.
    box(ctx, -15, -61 + y, 30, 18, p.main, p.outline);
    box(ctx, -12, -63 + y, 24, 4, p.main2, null);
    line(ctx, -13, -58 + y, 10, 2, p.light, 0.55);
    line(ctx, -13, -55 + y, 7, 1, p.light, 0.22);

    // Center armor / cockpit.
    box(ctx, -8, -58 + y, 16, 12, p.dark2, p.outline);
    line(ctx, -7, -57 + y, 14, 1, p.metal, 0.4);
    box(ctx, -3, -53 + y, 6, 6, p.dark, p.outline);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.accent;
    ctx.shadowColor = p.accent;
    ctx.shadowBlur = 8;
    ctx.fillRect(-1, -51 + y, 3, 3);
    ctx.restore();
    line(ctx, -1, -50 + y, 1, 1, "#ffffff", 0.9);

    // Side vents.
    for (let i = 0; i < 3; i++) {
      line(ctx, -13, -50 + y + i * 2, 4, 1, p.metalDark, 0.9);
      line(ctx, 9, -50 + y + i * 2, 4, 1, p.metalDark, 0.7);
    }

    // Shoulder pads.
    box(ctx, -22, -61 + y, 9, 11, p.dark2, p.outline);
    box(ctx, -21, -63 + y, 7, 4, p.metal, null);
    line(ctx, -21, -62 + y, 5, 1, p.light, 0.55);
    box(ctx, 13, -61 + y, 9, 11, p.main2, p.outline);
    box(ctx, 14, -63 + y, 7, 4, p.metal, null);
    line(ctx, 15, -62 + y, 5, 1, p.light, 0.65);
    line(ctx, 15, -57 + y, 5, 1, p.accent, 0.6);

    // Tiny hazard stripe on the chest.
    line(ctx, 9, -47 + y, 4, 1, p.accent, 0.55);
  }

  function drawHead(ctx, p, f, bob, crouch) {
    const y = bob + crouch;

    // Neck.
    box(ctx, -3, -66 + y, 6, 5, p.metalDark, p.outline);

    // Helmet shell.
    box(ctx, -7, -75 + y, 14, 10, p.main, p.outline);
    box(ctx, -6, -76 + y, 12, 3, p.main2, null);
    line(ctx, -5, -75 + y, 6, 1, p.light, 0.65);
    line(ctx, -6, -70 + y, 2, 2, p.metal, 0.65);

    // Visor.
    ctx.save();
    ctx.fillStyle = p.visor;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 7;
    ctx.fillRect(-3, -72 + y, 9, 2);
    ctx.restore();
    line(ctx, -2, -72 + y, 5, 1, "#ffffff", 0.9);
    line(ctx, -2, -69 + y, 3, 1, p.metalDark, 0.8);
    line(ctx, 4, -69 + y, 2, 1, p.accent, 0.7);

    // Ear / crest detail.
    if (p.style === "horn") {
      box(ctx, -10, -75 + y, 3, 6, p.accent, p.outline);
      box(ctx, -12, -80 + y, 3, 5, p.accent, p.outline);
      line(ctx, -11, -79 + y, 1, 2, "#fff3bd", 0.8);
      box(ctx, 6, -80 + y, 2, 6, p.metal, p.outline);
    } else {
      box(ctx, -9, -74 + y, 2, 5, p.metal, p.outline);
      box(ctx, 6, -81 + y, 1, 8, p.metal, p.outline);
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = p.accent;
      ctx.shadowColor = p.accent;
      ctx.shadowBlur = 6;
      ctx.fillRect(5, -83 + y, 3, 2);
      ctx.restore();
    }
  }

  function drawFrontArm(ctx, p, f, bob, crouch) {
    const y = bob + crouch;
    const t = f.attackTime;
    const attacking = f.state === "attack";
    const regen = f.state === "victory";

    let upper = { x: 13, y: -58 + y, w: 7, h: 12 };
    let fore = { x: 16, y: -47 + y, w: 6, h: 10 };
    let fist = { x: 16, y: -38 + y, w: 8, h: 6 };
    let glowHand = false;

    if (f.state === "guard") {
      upper = { x: 12, y: -60 + y, w: 9, h: 7 };
      fore = { x: 18, y: -57 + y, w: 6, h: 19 };
      fist = { x: 16, y: -40 + y, w: 9, h: 6 };
      glowHand = true;
    } else if (regen) {
      upper = { x: 14, y: -69 + y, w: 6, h: 12 };
      fore = { x: 15, y: -79 + y, w: 6, h: 12 };
      fist = { x: 14, y: -86 + y, w: 8, h: 6 };
      glowHand = true;
    } else if (attacking && f.attackType === "blade") {
      if (t < 0.11) {
        const k = MD.clamp(t / 0.11, 0, 1);
        upper = { x: 12 - k * 2, y: -57 + y, w: 7, h: 9 };
        fore = { x: 10 - k * 2, y: -50 + y, w: 6, h: 9 };
        fist = { x: 8 - k * 2, y: -42 + y, w: 7, h: 6 };
        glowHand = true;
      } else if (t < 0.31) {
        upper = { x: 14, y: -58 + y, w: 9, h: 7 };
        fore = { x: 22, y: -57 + y, w: 11, h: 6 };
        fist = { x: 33, y: -58 + y, w: 7, h: 7 };
        glowHand = true;
      } else {
        const k = MD.clamp((t - 0.31) / 0.1, 0, 1);
        upper = { x: 14, y: -58 + y, w: 8, h: 9 + k * 2 };
        fore = { x: 16 + k * 5, y: -50 + y, w: 6, h: 9 };
        fist = { x: 15 + k * 4, y: -41 + y, w: 7, h: 6 };
      }
    } else if (attacking && f.attackType === "cannon") {
      const brace = Math.sin(MD.clamp(t / 0.24, 0, 1) * Math.PI) * 4;
      upper = { x: 13, y: -57 + y, w: 8, h: 10 };
      fore = { x: 19 + brace * 0.3, y: -48 + y, w: 7, h: 9 };
      fist = { x: 20 + brace * 0.3, y: -40 + y, w: 8, h: 6 };
      glowHand = true;
    } else if (f.state === "walk") {
      const swing = Math.sin(f.walkPhase) * 2;
      upper = { x: 13, y: -58 + y, w: 7, h: 12 };
      fore = { x: 16 + swing, y: -47 + y, w: 6, h: 10 };
      fist = { x: 16 + swing, y: -38 + y, w: 8, h: 6 };
    }

    // Arm segments.
    box(ctx, upper.x, upper.y, upper.w, upper.h, p.main2, p.outline);
    line(ctx, upper.x + 1, upper.y + 1, 2, upper.h - 3, p.light, 0.28);
    box(ctx, fore.x, fore.y, fore.w, fore.h, p.metal, p.outline);
    line(ctx, fore.x + 1, fore.y + 1, 1, fore.h - 2, p.light, 0.4);
    box(ctx, fist.x, fist.y, fist.w, fist.h, p.dark2, p.outline);
    line(ctx, fist.x + 2, fist.y + 1, 3, 1, p.accent, 0.7);

    if (glowHand) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = p.glow;
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 8;
      ctx.fillRect(fist.x + fist.w - 3, fist.y + 1, 3, 3);
      ctx.restore();
    }

    return { x: fist.x + fist.w, y: fist.y + 2 };
  }

  function drawBlade(ctx, p, f, hand, time) {
    if (f.state !== "attack" || f.attackType !== "blade") return;
    const t = f.attackTime;
    if (t < 0.08) return;

    const active = t >= 0.11 && t < 0.34;
    const progress = active ? MD.clamp((t - 0.11) / 0.2, 0, 1) : 0;
    const originX = hand.x + 1;
    const originY = hand.y - 1;

    // Energy edge.
    ctx.save();
    ctx.globalAlpha = active ? 0.9 : 0.5;
    ctx.fillStyle = p.glow;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 10;
    const len = active ? 31 : 14;
    for (let i = 0; i < len; i++) {
      const px = Math.round(originX + i);
      const py = Math.round(originY - i * 0.55);
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.fillStyle = "#ffffff";
    for (let i = 3; i < len - 2; i += 2) {
      const px = Math.round(originX + i);
      const py = Math.round(originY - i * 0.55);
      ctx.fillRect(px, py, 1, 1);
    }
    ctx.restore();

    // Slash trail — a pixel-sampled arc.
    if (active) {
      ctx.save();
      const steps = 24;
      for (let i = 0; i < steps; i++) {
        const k = i / steps;
        if (k > progress) break;
        const a = -1.28 + k * 1.48;
        const px = Math.round(22 + Math.cos(a) * 48);
        const py = Math.round(-48 - 6 + Math.sin(a) * 48);
        ctx.globalAlpha = 0.08 + k * 0.08;
        ctx.fillStyle = p.glow;
        ctx.fillRect(px - 3, py - 3, 7, 7);
        ctx.globalAlpha = 0.36 + k * 0.36;
        ctx.fillStyle = p.light;
        ctx.fillRect(px - 1, py - 1, 3, 3);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px, py, 1, 1);
      }
      ctx.restore();
    }

    // Hilt.
    box(ctx, originX - 2, originY - 1, 4, 4, p.metal, p.outline);
  }

  function drawCannonFx(ctx, p, f) {
    if (f.state !== "attack" || f.attackType !== "cannon") return;
    const t = f.attackTime;
    const charging = t < 0.24;
    const pulse = 0.7 + Math.sin(t * 90) * 0.3;
    if (charging) {
      ctx.save();
      ctx.globalAlpha = 0.35 + (t / 0.24) * 0.5;
      ctx.fillStyle = p.glow;
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 12;
      const r = 2 + (t / 0.24) * 5;
      ctx.fillRect(2 - r, -54 - r, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(3, -53, 3, 3);
      ctx.restore();
    } else if (t < 0.37) {
      const k = (t - 0.24) / 0.13;
      ctx.save();
      ctx.globalAlpha = 1 - k * 0.8;
      ctx.fillStyle = p.glow;
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 16;
      ctx.fillRect(6, -56, 5, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(9, -54, 2, 4);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.fillRect(
          8 + Math.round(Math.cos(a) * (6 + k * 7)),
          -52 + Math.round(Math.sin(a) * (6 + k * 7)),
          2,
          2
        );
      }
      ctx.restore();
    }
    if (Math.sin(t * 70) > 0 && charging) {
      line(ctx, -1, -52, 1 + pulse * 2, 1, "#ffffff", 0.8);
    }
  }

  function drawShield(ctx, p, f, time) {
    if (f.state !== "guard" && f.guardFlash <= 0) return;
    const low = f.guard < 28;
    const flicker = low ? 0.45 + Math.abs(Math.sin(time * 20)) * 0.4 : 0.82;
    const flash = f.guardFlash > 0 ? 0.55 : 0;
    const alpha = MD.clamp(flicker + flash, 0, 1);
    const cx = 33;
    const top = -75;
    const height = 55;

    ctx.save();
    ctx.globalAlpha = alpha;
    // Faint energy fill, sampled per scanline for a pixel barrier.
    for (let row = 0; row < height; row += 2) {
      const t = row / height;
      const half = 6 + Math.sin(t * Math.PI) * 9;
      ctx.globalAlpha = 0.1 + Math.sin(t * Math.PI) * 0.08 + flash * 0.12;
      ctx.fillStyle = p.glow;
      ctx.fillRect(Math.round(cx - half), top + row, Math.round(half * 2), 2);
    }

    // Border.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.glow;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = flash > 0 ? 18 : 10;
    for (let row = 0; row < height; row += 2) {
      const t = row / height;
      const half = 6 + Math.sin(t * Math.PI) * 9;
      ctx.fillRect(Math.round(cx - half), top + row, 2, 2);
      ctx.fillRect(Math.round(cx + half - 2), top + row, 2, 2);
    }
    ctx.fillStyle = p.light;
    ctx.fillRect(cx - 7, top, 14, 2);
    ctx.fillRect(cx - 7, top + height - 2, 14, 2);

    // Internal grid.
    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.34;
    ctx.fillStyle = p.light;
    for (let gy = top + 8; gy < top + height - 4; gy += 8) {
      ctx.fillRect(cx - 13, gy, 26, 1);
    }
    ctx.fillRect(cx - 1, top + 4, 2, height - 8);

    // Moving scanline.
    const scanY = top + 4 + ((time * 45) % (height - 8));
    ctx.globalAlpha = alpha * 0.78;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 14, scanY, 28, 1);
    ctx.restore();
  }

  function drawMech(ctx, f, time) {
    const p = f.flash > 0 ? FLASH : f.palette;
    const x = Math.round(f.x);
    const y = Math.round(f.y);
    const bob = f.state === "idle" ? Math.round(Math.sin(f.animTime * 3.2) * 1) : 0;
    const crouch = f.state === "guard" ? 2 : 0;

    ctx.save();
    ctx.translate(x, y);

    if (f.state === "ko") {
      const angle = Math.min(1.35, f.koTimer * 2.5) * -f.facing;
      ctx.translate(0, -24);
      ctx.rotate(angle);
      ctx.translate(0, 24);
    }

    ctx.scale(f.facing, 1);

    // Back thruster flames.
    drawThrusterFlames(ctx, p, f, time);

    // Back arm & leg.
    drawBackArm(ctx, p, f, bob + crouch);
    const walking = f.state === "walk";
    const swing = walking ? Math.sin(f.walkPhase) : 0;
    let backFoot = -5 - swing * 4;
    let frontFoot = 5 + swing * 4;
    let backLift = walking ? Math.max(0, -swing) * 3 : 0;
    let frontLift = walking ? Math.max(0, swing) * 3 : 0;
    if (!f.onGround) {
      backFoot = -5;
      frontFoot = 6;
      backLift = 9;
      frontLift = 7;
    }
    if (f.state === "guard") {
      backFoot = -8;
      frontFoot = 8;
      backLift = 0;
      frontLift = 0;
    }
    drawLeg(ctx, p, {
      hipX: -8,
      footX: backFoot,
      lift: backLift,
      back: true,
      crouch,
      jump: !f.onGround,
    });

    drawTorso(ctx, p, f, bob, crouch);

    drawLeg(ctx, p, {
      hipX: 5,
      footX: frontFoot,
      lift: frontLift,
      back: false,
      crouch,
      jump: !f.onGround,
    });

    drawHead(ctx, p, f, bob, crouch);
    const hand = drawFrontArm(ctx, p, f, bob, crouch);
    drawBlade(ctx, p, f, hand, time);
    drawCannonFx(ctx, p, f);
    drawShield(ctx, p, f, time);

    // Core light spill.
    if (f.state !== "ko") {
      ctx.save();
      ctx.globalAlpha = 0.16 + (Math.sin(time * 4) + 1) * 0.03;
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.arc(0, -49, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  MD.drawMech = drawMech;
})();
