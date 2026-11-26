/* =========================================================
   MECHA DUEL — canvas HUD, portraits, announcements
   ========================================================= */
(function () {
  "use strict";

  const MD = (window.MD = window.MD || {});

  const P1_COLOR = "#4ddeff";
  const P2_COLOR = "#ff516f";

  function drawPortrait(ctx, fighter, x, y, size, tag) {
    const p = fighter.palette;
    const low = fighter.hp <= 25;
    const blink = low && Math.sin(performance.now() * 0.018) > 0;

    ctx.fillStyle = "rgba(2,3,10,.72)";
    ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
    ctx.fillStyle = "#101226";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "rgba(255,255,255,.06)";
    ctx.fillRect(x, y, size, 1);

    const border = blink ? "#ff6b7f" : p.glow;
    ctx.strokeStyle = border;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    ctx.globalAlpha = 1;

    // Corner accent.
    ctx.fillStyle = p.glow;
    ctx.fillRect(x, y, 6, 1);
    ctx.fillRect(x, y, 1, 6);

    // Mini helmet icon.
    const cx = Math.round(x + size / 2);
    const cy = Math.round(y + size / 2) - 2;
    ctx.fillStyle = p.outline;
    ctx.fillRect(cx - 10, cy - 8, 20, 16);
    ctx.fillStyle = p.main;
    ctx.fillRect(cx - 9, cy - 7, 18, 13);
    ctx.fillStyle = p.main2;
    ctx.fillRect(cx - 8, cy - 7, 16, 3);
    ctx.fillStyle = p.metal;
    ctx.fillRect(cx - 10, cy - 4, 2, 6);
    ctx.fillRect(cx + 8, cy - 4, 2, 6);
    ctx.fillStyle = p.dark2;
    ctx.fillRect(cx - 6, cy - 1, 12, 5);
    ctx.save();
    ctx.fillStyle = p.visor;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 5;
    ctx.fillRect(cx - 4, cy - 2, 9, 2);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 3, cy - 2, 3, 1);

    if (p.style === "horn") {
      ctx.fillStyle = p.accent;
      ctx.fillRect(cx - 12, cy - 8, 3, 5);
      ctx.fillRect(cx - 14, cy - 11, 2, 4);
      ctx.fillRect(cx + 8, cy - 10, 1, 5);
    } else {
      ctx.fillStyle = p.accent;
      ctx.fillRect(cx - 6, cy - 9, 2, 4);
      ctx.fillRect(cx + 7, cy - 12, 1, 6);
    }

    // Scanline detail.
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#000000";
    for (let sy = y + 4; sy < y + size - 9; sy += 3) {
      ctx.fillRect(x + 2, sy, size - 4, 1);
    }
    ctx.globalAlpha = 1;

    // Tag bar.
    ctx.fillStyle = "rgba(2,3,10,.85)";
    ctx.fillRect(x, y + size - 9, size, 9);
    MD.pixelText(ctx, tag, x + 3, y + size - 8, {
      scale: 1,
      color: p.glow,
    });
  }

  function drawSegmentBar(ctx, options) {
    const {
      x,
      y,
      w,
      h,
      value,
      trail,
      color,
      direction = 1,
      low = false,
      background = "#181425",
    } = options;
    const pct = MD.clamp(value / 100, 0, 1);
    const trailPct = MD.clamp((trail === undefined ? value : trail) / 100, 0, 1);
    const fillW = Math.round(w * pct);
    const trailW = Math.round(w * trailPct);
    const fillX = direction > 0 ? x : x + w - fillW;
    const trailX = direction > 0 ? x : x + w - trailW;

    // Outer frame.
    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = background;
    ctx.fillRect(x, y, w, h);

    // Damage chip trail.
    if (trailW > fillW) {
      ctx.fillStyle = "rgba(255,229,153,.62)";
      ctx.fillRect(trailX, y, trailW, h);
    }

    // Actual health.
    ctx.fillStyle = color;
    ctx.fillRect(fillX, y, fillW, h);
    if (fillW > 1) {
      ctx.fillStyle = "rgba(255,255,255,.38)";
      ctx.fillRect(fillX, y, fillW, 1);
      ctx.fillStyle = "rgba(0,0,0,.23)";
      ctx.fillRect(fillX, y + h - 2, fillW, 1);
    }

    // Segment separators.
    const segments = 20;
    ctx.fillStyle = "rgba(4,4,12,.55)";
    for (let i = 1; i < segments; i++) {
      ctx.fillRect(Math.round(x + (w / segments) * i), y, 1, h);
    }

    // Remaining area texture.
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#8293ad";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x + 8 + i * 37, y + 5, 9, 1);
    }
    ctx.globalAlpha = 1;

    // Low-health pulse border.
    if (low) {
      const pulse = 0.35 + Math.abs(Math.sin(performance.now() * 0.006)) * 0.55;
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = "#ff667d";
      ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
      ctx.globalAlpha = 1;
    }

    // Value.
    const valueText = String(Math.ceil(value));
    MD.pixelText(ctx, valueText, direction > 0 ? x + w - 4 : x + 4, y + 3, {
      scale: 1,
      align: direction > 0 ? "right" : "left",
      color: "rgba(255,255,255,.78)",
      shadow: "rgba(0,0,0,.6)",
      shadowOffset: 1,
    });
  }

  function drawGuardBar(ctx, fighter, x, y, w, direction) {
    const pct = MD.clamp(fighter.guard / 100, 0, 1);
    const low = fighter.guard < 28;
    const color = low
      ? Math.sin(performance.now() * 0.02) > 0
        ? "#ff7a52"
        : "#ffb15e"
      : fighter.palette.glow;
    const fillW = Math.round(w * pct);
    const fillX = direction > 0 ? x : x + w - fillW;

    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(x - 1, y - 1, w + 2, 5 + 2);
    ctx.fillStyle = "#11101f";
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = "rgba(88,122,150,.22)";
    ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(fillX, y, fillW, 5);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,.42)";
    ctx.fillRect(fillX, y, fillW, 1);

    // Segments.
    ctx.fillStyle = "rgba(4,4,12,.55)";
    for (let i = 1; i < 10; i++) {
      ctx.fillRect(Math.round(x + (w / 10) * i), y, 1, 5);
    }
  }

  function drawHUD(ctx, game) {
    if (game.phase === "menu") return;
    const p1 = game.p1;
    const p2 = game.p2;

    // Readability gradient behind the HUD.
    const shade = ctx.createLinearGradient(0, 0, 0, 76);
    shade.addColorStop(0, "rgba(3,3,10,.78)");
    shade.addColorStop(0.7, "rgba(3,3,10,.25)");
    shade.addColorStop(1, "rgba(3,3,10,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, MD.W, 76);

    // Portraits.
    drawPortrait(ctx, p1, 18, 13, 38, "P1");
    drawPortrait(
      ctx,
      p2,
      MD.W - 56,
      13,
      38,
      game.mode === "cpu" ? "CPU" : "P2"
    );

    // Names.
    MD.pixelTextShadow(ctx, p1.name, 64, 12, {
      scale: 1,
      color: "#e9fbff",
      shadow: "rgba(0,0,0,.85)",
      shadowOffset: 1,
    });
    MD.pixelTextShadow(ctx, p2.name, MD.W - 64, 12, {
      scale: 1,
      align: "right",
      color: "#ffeef2",
      shadow: "rgba(0,0,0,.85)",
      shadowOffset: 1,
    });

    // Health.
    drawSegmentBar(ctx, {
      x: 64,
      y: 26,
      w: 206,
      h: 12,
      value: p1.hp,
      trail: p1.hpTrail,
      color: P1_COLOR,
      direction: 1,
      low: p1.hp <= 25,
    });
    drawSegmentBar(ctx, {
      x: MD.W - 270,
      y: 26,
      w: 206,
      h: 12,
      value: p2.hp,
      trail: p2.hpTrail,
      color: P2_COLOR,
      direction: -1,
      low: p2.hp <= 25,
    });

    // Guard.
    drawGuardBar(ctx, p1, 64, 43, 142, 1);
    drawGuardBar(ctx, p2, MD.W - 206, 43, 142, -1);
    MD.pixelText(ctx, "GRD", 210, 42, {
      scale: 1,
      color: "rgba(167,190,211,.5)",
    });
    MD.pixelText(ctx, "GRD", MD.W - 214, 42, {
      scale: 1,
      align: "right",
      color: "rgba(167,190,211,.5)",
    });

    // Center timer.
    const time = Math.max(0, Math.ceil(game.timeLeft));
    const urgent = time <= 10;
    const blink = urgent && Math.sin(performance.now() * 0.014) > 0;
    const tx = MD.W / 2;

    ctx.fillStyle = "rgba(2,2,10,.82)";
    ctx.fillRect(tx - 26, 11, 52, 40);
    ctx.strokeStyle = urgent ? "rgba(255,79,110,.65)" : "rgba(88,244,255,.34)";
    ctx.lineWidth = 1;
    ctx.strokeRect(tx - 26.5, 11.5, 52, 40);
    ctx.fillStyle = urgent ? "#ff5c76" : "#58f4ff";
    ctx.fillRect(tx - 26, 11, 10, 1);
    ctx.fillRect(tx + 16, 50, 10, 1);
    ctx.fillStyle = "rgba(255,255,255,.08)";
    ctx.fillRect(tx - 23, 15, 46, 1);

    MD.pixelTextShadow(ctx, String(time).padStart(2, "0"), tx, 17, {
      scale: 3,
      align: "center",
      color: blink ? "#ff657f" : urgent ? "#ffd166" : "#ffffff",
      glow: 7,
      glowColor: urgent ? "#ff5c76" : "#58f4ff",
      shadow: "rgba(0,0,0,.8)",
      shadowOffset: 2,
    });
    MD.pixelText(ctx, "TIME", tx, 41, {
      scale: 1,
      align: "center",
      color: "rgba(164,184,203,.66)",
    });

    // Thin duel markers at each side of the timer.
    ctx.fillStyle = "rgba(136,233,255,.2)";
    ctx.fillRect(tx - 60, 55, 22, 1);
    ctx.fillRect(tx + 38, 55, 22, 1);
  }

  function drawAnnouncement(ctx, game) {
    if (game.phase === "countdown") {
      const ready = game.phaseTimer > 0.72;
      const alpha = ready ? 0.9 : 0.4 + Math.abs(Math.sin(performance.now() * 0.012)) * 0.55;
      ctx.fillStyle = "rgba(3,3,12,.34)";
      ctx.fillRect(0, 106, MD.W, 78);
      ctx.fillStyle = "rgba(88,244,255,.25)";
      ctx.fillRect(0, 106, MD.W, 1);
      ctx.fillRect(0, 183, MD.W, 1);

      MD.pixelTextShadow(ctx, ready ? "READY" : "READY", MD.W / 2, 124, {
        scale: 5,
        align: "center",
        color: ready ? "#f2fdff" : "#9ceeff",
        glow: 12,
        glowColor: "#58f4ff",
        alpha,
        shadow: "rgba(0,0,0,.9)",
        shadowOffset: 3,
      });
      MD.pixelText(ctx, "DUEL PROTOCOL ENGAGED", MD.W / 2, 168, {
        scale: 1,
        align: "center",
        color: "rgba(152,196,218,.72)",
      });
    }

    if (game.fightBanner > 0 && game.phase === "fight") {
      const k = MD.clamp(game.fightBanner / 0.85, 0, 1);
      const alpha = Math.min(1, k * 2.2);
      ctx.fillStyle = "rgba(3,3,12,.2)";
      ctx.fillRect(0, 104, MD.W, 86);
      MD.pixelTextShadow(ctx, "FIGHT!", MD.W / 2, 120, {
        scale: 6,
        align: "center",
        color: "#ffd166",
        glow: 16,
        glowColor: "#ff7a3d",
        alpha,
        shadow: "rgba(20,2,4,.8)",
        shadowOffset: 4,
      });
      MD.pixelText(ctx, "ENGAGE", MD.W / 2, 171, {
        scale: 1,
        align: "center",
        color: "rgba(255,209,102,.72)",
        alpha,
      });
    }

    if (game.phase === "end") {
      const ko = game.endReason === "KO";
      const title = ko ? "K.O." : "TIME UP";
      const color = ko ? "#ff516f" : "#ffd166";
      const glow = ko ? "#ff1f4c" : "#ff9f43";
      ctx.fillStyle = "rgba(3,2,8,.46)";
      ctx.fillRect(0, 95, MD.W, 105);
      ctx.fillStyle = ko ? "rgba(255,81,111,.28)" : "rgba(255,209,102,.24)";
      ctx.fillRect(0, 95, MD.W, 1);
      ctx.fillRect(0, 199, MD.W, 1);

      MD.pixelTextShadow(ctx, title, MD.W / 2, 116, {
        scale: ko ? 7 : 5,
        align: "center",
        color,
        glow: 20,
        glowColor: glow,
        shadow: "rgba(0,0,0,.85)",
        shadowOffset: 4,
      });

      if (game.endTimer < 1.45 && game.winner) {
        MD.pixelTextShadow(ctx, `${game.winner.tag} WINS`, MD.W / 2, 172, {
          scale: 2,
          align: "center",
          color: "#effdff",
          glow: 8,
          glowColor: game.winner.palette.glow,
        });
      } else if (game.endTimer < 1.45 && !game.winner) {
        MD.pixelText(ctx, "DRAW", MD.W / 2, 174, {
          scale: 2,
          align: "center",
          color: "#ffd166",
          glow: 8,
          glowColor: "#ff9f43",
        });
      }
    }
  }

  MD.HUD = {
    draw: drawHUD,
    drawAnnouncement,
  };
})();
