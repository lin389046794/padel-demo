/**
 * Lightweight 2.5D HTML5 Canvas Padel Mini-Game
 * Features:
 * - Authentic 10m x 20m enclosed court (Tempered Glass vs. Wire Mesh walls)
 * - Underarm bounce serve with glass-valid / mesh-fault rules
 * - Back-glass returns (bajada), lobs over net-rushing AI, smashes, Golden Point scoring
 * - 5-second pick-up-and-play hybrid controls (Mouse/Touch/Keyboard + smart positioning assist)
 */
(function () {
  "use strict";

  const BRAND = window.PADEL_BRAND_CONFIG || {};
  const RULES = window.PadelRules;
  const COURT = RULES.COURT;
  const audio = new window.PadelAudio();

  // DOM References
  const canvas = document.getElementById("padel-canvas");
  const ctx = canvas.getContext("2d");

  const brandLabelEl = document.getElementById("brand-label");
  const scoreboardMatchEl = document.getElementById("scoreboard-match");
  const scoreboardRallyEl = document.getElementById("scoreboard-rally");
  const gamesPlayerEl = document.getElementById("games-player");
  const ptsPlayerEl = document.getElementById("pts-player");
  const gamesAiEl = document.getElementById("games-ai");
  const ptsAiEl = document.getElementById("pts-ai");
  const modeBadgeEl = document.getElementById("mode-badge");
  const serveIndicatorEl = document.getElementById("serve-indicator");

  const rallyCountEl = document.getElementById("rally-count");
  const rallyScoreEl = document.getElementById("rally-score");
  const rallyBestEl = document.getElementById("rally-best");

  const actionHintEl = document.getElementById("action-hint");
  const overlayStartEl = document.getElementById("overlay-start");
  const overlayEndEl = document.getElementById("overlay-end");
  const endKickerEl = document.getElementById("end-kicker");
  const endNewBestEl = document.getElementById("end-new-best");
  const endTitleEl = document.getElementById("end-title");
  const endRankEl = document.getElementById("end-rank");
  const endSubtitleEl = document.getElementById("end-subtitle");
  const statWinnersEl = document.getElementById("stat-winners");
  const statGlassEl = document.getElementById("stat-glass");
  const statLongestEl = document.getElementById("stat-longest");
  const startBestBarEl = document.getElementById("start-best-bar");
  const brandCtaFooterEl = document.getElementById("brand-cta-footer");
  const brandCtaPromptEl = document.getElementById("brand-cta-prompt");
  const brandCtaLinkEl = document.getElementById("brand-cta-link");

  const btnMute = document.getElementById("btn-mute");
  const iconSoundOn = document.getElementById("icon-sound-on");
  const iconSoundOff = document.getElementById("icon-sound-off");
  const btnMenu = document.getElementById("btn-menu");
  const btnPlay = document.getElementById("btn-play");
  const btnRematch = document.getElementById("btn-rematch");
  const btnShare = document.getElementById("btn-share");
  const btnBackMenu = document.getElementById("btn-back-menu");
  const btnSwing = document.getElementById("btn-swing");
  const btnLob = document.getElementById("btn-lob");
  const chkGolden = document.getElementById("chk-golden");
  const modeButtons = Array.from(document.querySelectorAll(".mode-option"));
  const diffButtons = Array.from(document.querySelectorAll(".diff-btn"));

  if (BRAND.brandName && brandLabelEl) {
    brandLabelEl.textContent = BRAND.brandName;
  }

  // Optional Brand Logo Image (Milestone 2 drop-in)
  let brandLogoImg = null;
  if (BRAND.logoUrl) {
    brandLogoImg = new Image();
    brandLogoImg.src = BRAND.logoUrl;
  }

  const DIFFICULTY = {
    casual: { aiSpeed: 5.0, aiReach: 1.28, aiLead: 0.42, aiReact: 0.14, aiPace: 0.78, aiError: 0.08, aiNetBias: 0.38, aiSharpness: 0.28 },
    club:   { aiSpeed: 6.2, aiReach: 1.38, aiLead: 0.50, aiReact: 0.09, aiPace: 0.88, aiError: 0.04, aiNetBias: 0.54, aiSharpness: 0.48 },
    pro:    { aiSpeed: 7.4, aiReach: 1.48, aiLead: 0.58, aiReact: 0.05, aiPace: 1.00, aiError: 0.02, aiNetBias: 0.68, aiSharpness: 0.72 },
  };

  // Game State
  const state = {
    screen: "menu", // 'menu' | 'playing' | 'ended'
    mode: "match", // 'match' | 'rally'
    difficulty: "club",
    goldenPoint: true,
    scoreboard: new RULES.PadelScoreboard({ goldenPoint: true, gamesToWin: 2 }),

    phase: "serve_ready", // 'serve_ready' | 'serve_drop' | 'rally' | 'point_over'
    phaseTimer: 0,
    serveFaults: 0,
    isServeFlight: false,
    serveNetTouched: false,

    rallyHits: 0,
    rallyScore: 0,
    rallyBest: Number(localStorage.getItem("padel_rally_best") || 0),
    stats: {
      winners: 0,
      glassReturns: 0,
      longestRally: 0,
    },

    // Shake & hitstop juice
    shakeTime: 0,
    shakeMag: 0,
    hitStop: 0,

    // Entities
    player: {
      x: 2.0,
      y: 7.75,
      vx: 0,
      vy: 0,
      swingTimer: 0,
      swingType: "drive",
      swingSide: 1, // +1 forehand, -1 backhand
      bufferTimer: 0,
      bufferType: "drive",
      controlMode: "auto", // 'mouse' | 'keys' | 'auto'
      manualTimer: 0,
      pointerTargetX: null,
      pointerTargetY: null,
    },
    ai: {
      x: -2.0,
      y: -7.5,
      vx: 0,
      vy: 0,
      swingTimer: 0,
      swingType: "drive",
      swingSide: 1,
      targetX: 0,
      targetY: -5.5,
      serveDelay: 0,
      reactTimer: 0,
      lockedTargetX: 0,
      lockedTargetY: -6.0,
    },
    ball: {
      x: 2.0,
      y: 7.6,
      z: 0.95,
      vx: 0,
      vy: 0,
      vz: 0,
      lastHitter: "player",
      bouncesOnTargetSide: 0,
      crossedNetSinceHit: false,
      touchedGlassAfterBounce: false,
      touchedMeshAfterBounce: false,
      touchedOwnGlass: false,
      trail: [],
      visible: true,
    },

    // Visual Effects
    ripples: [], // wall & floor bounce ripples
    callouts: [], // floating on-court text callouts
    sparks: [], // particle hits

    // Input flags
    keys: { left: false, right: false, up: false, down: false },
    pointerDown: false,
  };

  // Layout / 2.5D Projection cache
  const view = {
    w: 800,
    h: 600,
    dpr: 1,
    cx: 400,
    yFar: 130,
    yNear: 560,
    courtW: 480,
    pxPerM: 48,
    zScale: 37,
  };

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    view.w = Math.max(280, Math.floor(rect.width));
    view.h = Math.max(260, Math.floor(rect.height));
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(view.w * view.dpr);
    canvas.height = Math.floor(view.h * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    view.cx = view.w * 0.5;
    // Ensure 10m court + 4m far back wall always fit comfortably on mobile & desktop
    const maxW = view.w * 0.86;
    const maxFromH = view.h * 0.86;
    view.courtW = Math.min(maxW, maxFromH);
    view.pxPerM = view.courtW / COURT.WIDTH;
    view.zScale = view.pxPerM * 0.76;

    const topWallPx = COURT.BACK_TOTAL_H * view.zScale * 0.62;
    const topSafe = 38 + topWallPx;
    const bottomSafe = 24;
    const availH = Math.max(180, view.h - topSafe - bottomSafe);
    const desiredCourtH = Math.min(availH, view.courtW * 1.18);

    view.yFar = topSafe + (availH - desiredCourtH) * 0.42;
    view.yNear = view.yFar + desiredCourtH;
  }

  /**
   * Projects 3D court coordinates (x in [-5,5], y in [-10,10], z >= 0) to 2D canvas pixels.
   */
  function project(x, y, z = 0) {
    const u = (y + COURT.HALF_L) / COURT.LENGTH; // 0 = AI back wall, 1 = player back wall
    const clampedU = Math.max(-0.15, Math.min(1.15, u));
    const persp = 0.62 + 0.38 * clampedU;
    const vFloor = clampedU >= 0 ? Math.pow(clampedU, 1.12) : clampedU * 0.85;
    const floorY = view.yFar + (view.yNear - view.yFar) * vFloor;
    const sx = view.cx + x * view.pxPerM * persp;
    const sy = floorY - z * view.zScale * persp;
    return { x: sx, y: sy, scale: persp, floorY };
  }

  /**
   * Converts canvas screen coordinates (sx, sy) approximately back to player-side court (x, y).
   */
  function unprojectToPlayerCourt(sx, sy) {
    const t = Math.max(0.54, Math.min(0.98, (sy - view.yFar) / Math.max(1, view.yNear - view.yFar)));
    const u = Math.pow(t, 1 / 1.12);
    const persp = 0.62 + 0.38 * u;
    const x = (sx - view.cx) / (view.pxPerM * persp);
    const y = u * COURT.LENGTH - COURT.HALF_L;
    return {
      x: Math.max(-COURT.HALF_W + 0.65, Math.min(COURT.HALF_W - 0.65, x)),
      y: Math.max(1.35, Math.min(COURT.HALF_L - 0.75, y)),
    };
  }

  // ---------- Visual Feedback Helpers ----------
  function spawnCallout(text, x, y, z, color = "#efff99", size = 16) {
    let adjustedZ = z;
    for (let i = 0; i < state.callouts.length; i++) {
      const existing = state.callouts[i];
      if (Math.abs(existing.y - y) < 2.5 && Math.abs(existing.z - adjustedZ) < 0.7) {
        adjustedZ += 0.65;
      }
    }
    state.callouts.push({
      text,
      x,
      y,
      z: adjustedZ,
      color,
      size,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  function spawnRipple(kind, x, y, z, color) {
    state.ripples.push({
      kind, // 'floor' | 'glass' | 'mesh' | 'net'
      x,
      y,
      z,
      color,
      life: 0.48,
      maxLife: 0.48,
    });
  }

  function spawnSparks(x, y, z, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 2.8;
      state.sparks.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 1.2 + Math.random() * 2.4,
        color,
        life: 0.34 + Math.random() * 0.16,
        maxLife: 0.5,
      });
    }
  }

  function triggerShake(mag, time = 0.14) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, time);
  }

  // ---------- HUD Updates ----------
  function updateHUD() {
    if (state.mode === "match") {
      scoreboardMatchEl.classList.remove("hidden");
      scoreboardRallyEl.classList.add("hidden");
      const dp = state.scoreboard.getDisplayPoints();
      gamesPlayerEl.textContent = String(state.scoreboard.games.player);
      gamesAiEl.textContent = String(state.scoreboard.games.ai);
      ptsPlayerEl.textContent = dp.player;
      ptsAiEl.textContent = dp.ai;
      modeBadgeEl.textContent = dp.status;
      serveIndicatorEl.textContent =
        state.scoreboard.server === "player"
          ? state.serveFaults === 1
            ? "YOU · 2ND SERVE"
            : "YOU SERVING"
          : state.serveFaults === 1
          ? "CPU · 2ND SERVE"
          : "CPU SERVING";
    } else {
      scoreboardMatchEl.classList.add("hidden");
      scoreboardRallyEl.classList.remove("hidden");
      rallyCountEl.textContent = String(state.rallyHits);
      rallyScoreEl.textContent = String(state.rallyScore);
      rallyBestEl.textContent = String(state.rallyBest);
    }
  }

  function updateActionHint() {
    if (state.screen !== "playing") {
      actionHintEl.classList.add("hidden");
      return;
    }
    if (state.phase === "serve_ready") {
      const server = state.mode === "rally" ? "player" : state.scoreboard.server;
      if (server === "player") {
        actionHintEl.textContent =
          state.serveFaults === 1
            ? "2nd Serve — Click / Space to Underarm Serve"
            : "Underarm Bounce Serve — Click / Space / SWING";
        actionHintEl.classList.remove("hidden");
      } else {
        actionHintEl.textContent = "CPU preparing underarm serve…";
        actionHintEl.classList.remove("hidden");
      }
    } else {
      actionHintEl.classList.add("hidden");
    }
  }

  // ---------- Match & Point Lifecycle ----------
  function startNewSession() {
    audio.unlock();
    state.screen = "playing";
    state.goldenPoint = !!chkGolden.checked;
    state.scoreboard = new RULES.PadelScoreboard({
      goldenPoint: state.goldenPoint,
      gamesToWin: 2,
    });
    state.stats = { winners: 0, glassReturns: 0, longestRally: 0 };
    state.rallyHits = 0;
    state.rallyScore = 0;
    state.sessionStartBest = state.rallyBest;
    state.ripples = [];
    state.callouts = [];
    state.sparks = [];

    overlayStartEl.classList.add("hidden");
    overlayEndEl.classList.add("hidden");

    setupNextPoint(true);
  }

  function setupNextPoint(resetFaults = true) {
    if (resetFaults) state.serveFaults = 0;
    state.phase = "serve_ready";
    state.phaseTimer = 0;
    state.isServeFlight = false;
    state.serveNetTouched = false;
    state.ball.trail = [];
    state.ball.bouncesOnTargetSide = 0;
    state.ball.crossedNetSinceHit = false;
    state.ball.touchedGlassAfterBounce = false;
    state.ball.touchedMeshAfterBounce = false;
    state.ball.touchedOwnGlass = false;
    state.ball.visible = true;

    const server = state.mode === "rally" ? "player" : state.scoreboard.server;
    const serveBox = state.mode === "rally" ? "right" : state.scoreboard.getServeBox();

    if (server === "player") {
      const sx = serveBox === "right" ? 2.15 : -2.15;
      state.player.x = sx;
      state.player.y = 7.85;
      state.ai.x = -sx * 0.95;
      state.ai.y = -7.35;
      state.ball.x = state.player.x + (sx > 0 ? -0.35 : 0.35);
      state.ball.y = state.player.y - 0.35;
      state.ball.z = 0.98;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      state.ball.lastHitter = "player";
    } else {
      // AI serves from its own right (x < 0) or left (x > 0)
      const sx = serveBox === "right" ? -2.15 : 2.15;
      state.ai.x = sx;
      state.ai.y = -7.85;
      state.player.x = -sx * 0.95;
      state.player.y = 7.5;
      state.ball.x = state.ai.x + (sx > 0 ? -0.35 : 0.35);
      state.ball.y = state.ai.y + 0.35;
      state.ball.z = 0.98;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.ball.vz = 0;
      state.ball.lastHitter = "ai";
      state.ai.serveDelay = 0.72;
    }

    state.player.bufferTimer = 0;
    state.player.swingTimer = 0;
    state.ai.swingTimer = 0;
    updateHUD();
    updateActionHint();

    if (state.mode === "match" && state.scoreboard.isGoldenPointNow() && resetFaults) {
      spawnCallout("GOLDEN POINT!", 0, 0, 2.2, "#fbbf24", 20);
    }
  }

  /**
   * Starts the authentic underarm bounce serve drop (ball drops to turf, bounces to waist, then struck).
   */
  function triggerServeDrop(server, shotVariant = "drive") {
    if (state.phase !== "serve_ready") return;
    state.phase = "serve_drop";
    state.phaseTimer = 0;
    state.serveVariant = shotVariant;
    state.servingActor = server;
    state.serveDroppedBounceDone = false;

    const actor = server === "player" ? state.player : state.ai;
    state.ball.x = actor.x + (actor.x >= 0 ? -0.32 : 0.32);
    state.ball.y = actor.y + (server === "player" ? -0.38 : 0.38);
    state.ball.z = 1.02;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = -4.2; // crisp drop onto turf
    updateActionHint();
  }

  function launchUnderarmServe(server, shotVariant) {
    const serveBox = state.mode === "rally" ? "right" : state.scoreboard.getServeBox();
    const actor = server === "player" ? state.player : state.ai;
    actor.swingTimer = 0.24;
    actor.swingType = "serve";
    actor.swingSide = actor.x >= 0 ? 1 : -1;

    // Target diagonal service box cleanly (with slight slice angle toward side glass if requested)
    let tx, ty;
    if (server === "player") {
      const sideSign = serveBox === "right" ? -1 : 1; // right box serves to x < 0
      const towardGlass = shotVariant === "lob" ? 3.55 : 2.35 + (Math.random() - 0.5) * 1.1;
      tx = sideSign * towardGlass;
      ty = shotVariant === "lob" ? -5.85 : -5.15 - Math.random() * 0.9;
    } else {
      const sideSign = serveBox === "right" ? 1 : -1; // AI's right (x<0) serves to x > 0
      const diff = DIFFICULTY[state.difficulty];
      const angle = 2.0 + Math.random() * (1.2 + diff.aiPace * 0.35);
      tx = sideSign * Math.min(3.8, angle);
      ty = 4.9 + Math.random() * 1.25;
    }

    const flightTime = server === "player" ? (shotVariant === "lob" ? 0.98 : 0.88) : 0.94;
    const vel = RULES.solveTrajectoryVelocity(
      state.ball.x,
      state.ball.y,
      state.ball.z,
      tx,
      ty,
      flightTime
    );

    // Ensure underarm clearance over net (z stays cleanly above 0.92m at y=0)
    state.ball.vx = vel.vx;
    state.ball.vy = vel.vy;
    state.ball.vz = Math.max(vel.vz, 4.75);
    state.ball.lastHitter = server;
    state.ball.bouncesOnTargetSide = 0;
    state.ball.crossedNetSinceHit = false;
    state.ball.touchedGlassAfterBounce = false;
    state.ball.touchedMeshAfterBounce = false;
    state.ball.touchedOwnGlass = false;
    state.ball.isHotShot = shotVariant === "lob";
    state.ball.trail = [];

    state.ai.whiffRolled = false;
    state.ai.willWhiffThisShot = false;
    state.ai.reactTimer = server === "player" ? DIFFICULTY[state.difficulty].aiReact * 0.7 : 0;

    state.isServeFlight = true;
    state.serveNetTouched = false;
    state.phase = "rally";
    state.phaseTimer = 0;

    audio.playPaddleHit(0.75, "drive");
    spawnSparks(state.ball.x, state.ball.y, state.ball.z, "#d9f93d", 6);
    spawnCallout(
      shotVariant === "lob" && server === "player" ? "SLICE TO GLASS!" : "UNDERARM SERVE",
      state.ball.x,
      state.ball.y,
      1.35,
      "#a5f3fc",
      12
    );
  }

  function handleServeFault(reason) {
    audio.playPointLose();
    const server = state.mode === "rally" ? "player" : state.scoreboard.server;

    if (state.mode === "rally") {
      spawnCallout(reason + " — RETRY", 0, 0, 1.8, "#fbbf24", 15);
      state.phase = "point_over";
      state.phaseTimer = 0.9;
      state.pendingAction = () => setupNextPoint(true);
      return;
    }

    state.serveFaults += 1;
    if (state.serveFaults === 1) {
      spawnCallout(reason + " · 2ND SERVE", 0, 0, 2.0, "#fbbf24", 16);
      state.phase = "point_over";
      state.phaseTimer = 1.05;
      state.pendingAction = () => setupNextPoint(false);
    } else {
      const winner = server === "player" ? "ai" : "player";
      finishPoint(winner, "DOUBLE FAULT");
    }
    updateHUD();
  }

  function handleServeLet() {
    audio.playNetClip();
    spawnCallout("LET · REPLAY SERVE", 0, 0, 2.0, "#7dd3fc", 16);
    state.phase = "point_over";
    state.phaseTimer = 1.0;
    state.pendingAction = () => setupNextPoint(false);
  }

  function finishPoint(winner, reasonText) {
    if (state.phase === "point_over") return;
    state.phase = "point_over";
    state.phaseTimer = 1.35;

    if (state.rallyHits > state.stats.longestRally) {
      state.stats.longestRally = state.rallyHits;
    }

    if (state.mode === "rally") {
      if (state.rallyScore > state.rallyBest) {
        state.rallyBest = state.rallyScore;
        try {
          localStorage.setItem("padel_rally_best", String(state.rallyBest));
        } catch (_) {}
      }
      audio.playPointLose();
      spawnCallout(reasonText || "RALLY ENDED", 0, 0, 2.0, "#fb7185", 18);
      updateHUD();
      state.pendingAction = () => showEndScreen(true);
      return;
    }

    // Match Mode scoring
    if (winner === "player") {
      state.stats.winners += 1;
      audio.playPointWin();
      spawnCallout(reasonText || "POINT YOU!", 0, 0.5, 2.0, "#d9f93d", 19);
    } else {
      audio.playPointLose();
      spawnCallout(reasonText || "POINT CPU", 0, -0.5, 2.0, "#fb7185", 18);
    }

    const res = state.scoreboard.awardPoint(winner);
    state.rallyHits = 0;
    updateHUD();

    if (res.matchWonBy) {
      if (res.matchWonBy === "player") audio.playMatchWin();
      state.phaseTimer = 1.5;
      state.pendingAction = () => showEndScreen(res.matchWonBy === "player");
    } else if (res.gameWonBy) {
      spawnCallout(
        res.gameWonBy === "player" ? "GAME TO YOU!" : "GAME TO CPU",
        0,
        0,
        2.7,
        res.gameWonBy === "player" ? "#38bdf8" : "#fb7185",
        20
      );
      state.phaseTimer = 1.65;
      state.pendingAction = () => setupNextPoint(true);
    } else {
      state.pendingAction = () => setupNextPoint(true);
    }
  }

  function computePadelRank(mode, playerWon) {
    if (mode === "rally") {
      const sc = state.rallyScore;
      if (sc >= 350) return { label: "🏆 Premier Padel Legend", nextGoal: "Top Rank Achieved!" };
      if (sc >= 180) return { label: "⚡ Bandeja Specialist", nextGoal: "Next: 🏆 Legend (350+ pts)" };
      if (sc >= 80) return { label: "🔷 Glass Wall Tactician", nextGoal: "Next: ⚡ Specialist (180+ pts)" };
      return { label: "🎾 Club Rookie", nextGoal: "Next: 🔷 Glass Tactician (80+ pts)" };
    }
    const cleanSweep = playerWon && state.scoreboard.games.ai === 0;
    if (cleanSweep && state.stats.glassReturns >= 2) {
      return { label: "🏆 Premier Padel Legend", nextGoal: "Clean 2–0 sweep with glass mastery!" };
    }
    if (playerWon && state.stats.glassReturns >= 1) {
      return { label: "⚡ Bandeja Specialist", nextGoal: "Try Pro difficulty or 2–0 sweep!" };
    }
    if (playerWon) {
      return { label: "🔷 Glass Wall Tactician", nextGoal: "Use back-glass returns for extra style!" };
    }
    return { label: "🎾 Club Challenger", nextGoal: "Use LOB (Shift) to push CPU off the net!" };
  }

  function updateStartBestBar() {
    if (!startBestBarEl) return;
    if (state.rallyBest > 0) {
      const rank =
        state.rallyBest >= 350
          ? "🏆 Premier Padel Legend"
          : state.rallyBest >= 180
          ? "⚡ Bandeja Specialist"
          : state.rallyBest >= 80
          ? "🔷 Glass Wall Tactician"
          : "🎾 Club Rookie";
      startBestBarEl.textContent =
        "Personal Best: " + state.rallyBest + " pts · " + rank;
      startBestBarEl.classList.remove("hidden");
    } else {
      startBestBarEl.classList.add("hidden");
    }
  }

  function showEndScreen(playerWon) {
    state.screen = "ended";
    updateActionHint();

    const rank = computePadelRank(state.mode, playerWon);
    const isNewBest =
      state.mode === "rally" &&
      state.rallyScore > 0 &&
      state.rallyScore > (state.sessionStartBest || 0);

    if (endNewBestEl) {
      endNewBestEl.classList.toggle("hidden", !isNewBest);
    }
    if (endRankEl) {
      endRankEl.textContent = rank.label;
    }

    const brandTitle = BRAND.brandName || "PADEL COURT";
    if (state.mode === "rally") {
      endKickerEl.textContent = "RALLY CHASE COMPLETE";
      endTitleEl.textContent = state.rallyScore + " PTS";
      endSubtitleEl.textContent =
        "Personal Best: " + state.rallyBest + " pts · " + rank.nextGoal;
      statWinnersEl.textContent = String(state.rallyHits);
      statWinnersEl.nextElementSibling.textContent = "Rally Hits";
      state.lastShareText =
        "🎾 " +
        brandTitle +
        " — " +
        state.rallyScore +
        " pts (" +
        rank.label +
        ") | " +
        state.stats.glassReturns +
        " Glass Returns | Longest Rally: " +
        state.stats.longestRally +
        "!";
    } else {
      endKickerEl.textContent = playerWon ? "MATCH VICTORY" : "MATCH COMPLETE";
      endTitleEl.textContent = playerWon ? "YOU WIN!" : "CPU WINS";
      endSubtitleEl.textContent =
        "Final Games: " +
        state.scoreboard.games.player +
        " – " +
        state.scoreboard.games.ai +
        (state.goldenPoint ? " (Golden Point)" : "") +
        " · " +
        rank.nextGoal;
      statWinnersEl.textContent = String(state.stats.winners);
      statWinnersEl.nextElementSibling.textContent = "Points Won";
      state.lastShareText =
        "🎾 " +
        brandTitle +
        " — " +
        (playerWon ? "Won " : "Played ") +
        state.scoreboard.games.player +
        "–" +
        state.scoreboard.games.ai +
        " (" +
        rank.label +
        ") | " +
        state.stats.glassReturns +
        " Glass Returns!";
    }

    if (btnShare) btnShare.textContent = "Share Result";

    // Optional Brand CTA Footer (Milestone 2 website conversion slot)
    if (brandCtaFooterEl && BRAND.cta && BRAND.cta.enabled) {
      brandCtaPromptEl.textContent = BRAND.cta.prompt || "";
      brandCtaLinkEl.textContent = BRAND.cta.label || "";
      if (BRAND.cta.url) {
        brandCtaLinkEl.href = BRAND.cta.url;
        brandCtaLinkEl.style.pointerEvents = "auto";
      } else {
        brandCtaLinkEl.removeAttribute("href");
        brandCtaLinkEl.style.pointerEvents = "none";
      }
      brandCtaFooterEl.classList.remove("hidden");
    }

    statGlassEl.textContent = String(state.stats.glassReturns);
    statLongestEl.textContent = String(state.stats.longestRally);
    updateStartBestBar();
    overlayEndEl.classList.remove("hidden");
  }

  // ---------- Player & AI Shot Execution ----------
  function requestPlayerSwing(shotType) {
    audio.unlock();
    if (state.screen !== "playing") return;

    if (state.phase === "serve_ready") {
      const server = state.mode === "rally" ? "player" : state.scoreboard.server;
      if (server === "player") {
        triggerServeDrop("player", shotType);
      }
      return;
    }

    if (state.phase !== "rally") return;

    // Buffer swing generously so early clicks feel snappy & responsive
    state.player.bufferTimer = 0.34;
    state.player.bufferType = shotType;
    const hit = tryExecutePlayerSwing();
    // Always show crisp visual swing feedback even if slightly early
    if (!hit && state.player.swingTimer <= 0) {
      state.player.swingTimer = 0.18;
      state.player.swingType = shotType;
      state.player.swingSide = state.ball.x >= state.player.x ? 1 : -1;
    }
  }

  function canPlayerStrikeBall() {
    const b = state.ball;
    const p = state.player;
    if (b.lastHitter === "player") return false;
    if (b.y < 0.25) return false;
    // On receive of serve, receiver MUST let the ball bounce once first (authentic padel rule)
    if (state.isServeFlight && b.bouncesOnTargetSide === 0) return false;

    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const dist = Math.hypot(dx, dy);
    return dist <= 3.1 && b.z <= 2.8;
  }

  function tryExecutePlayerSwing() {
    if (state.player.bufferTimer <= 0) return false;
    if (!canPlayerStrikeBall()) return false;

    const b = state.ball;
    const p = state.player;
    const reqType = p.bufferType;
    p.bufferTimer = 0;

    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const dist = Math.hypot(dx, dy);

    // Determine timing quality (genuine waist-height sweet spot so mouse hover doesn't spam rockets!)
    const isPerfect = dist < 0.68 && b.z > 0.38 && b.z < 1.25;
    const isOffGlass = b.touchedGlassAfterBounce;
    const isSmash = reqType === "drive" && b.z > 1.32 && p.y < 5.4;
    const isVolley = b.bouncesOnTargetSide === 0 && p.y < 5.0;

    let actualType = reqType;
    if (isSmash) actualType = "smash";

    p.swingTimer = 0.25;
    p.swingType = actualType;
    p.swingSide = dx >= -0.15 ? 1 : -1;

    // Intuitive Mouse/Position Aiming:
    // Standing slightly left of the ball pushes it RIGHT (+x); standing right pushes it LEFT (-x)!
    // Build real 2-shot Padel combos: pull CPU wide, then punish the wide-open opposite corner!
    const awayFromAi = state.ai.x >= 0 ? -1 : 1;
    const offsetSteer = Math.max(-1, Math.min(1, dx / 1.0));
    let aimX;
    if (actualType === "smash") {
      aimX = awayFromAi * (3.3 + Math.random() * 1.0);
    } else if (isPerfect || isOffGlass) {
      const baseCorner = awayFromAi * (3.1 + Math.random() * 0.9);
      aimX = Math.max(-4.35, Math.min(4.35, baseCorner * 0.85 + offsetSteer * 0.8));
    } else {
      const naturalCross = -Math.sign(p.x || awayFromAi) * (1.1 + Math.random() * 1.1);
      aimX = Math.max(-3.5, Math.min(3.5, naturalCross * 0.52 + offsetSteer * 1.9));
    }

    // Manual keyboard steering override if holding left/right
    if (state.keys.left) aimX = Math.max(-4.4, aimX - 1.9);
    if (state.keys.right) aimX = Math.min(4.4, aimX + 1.9);

    let targetY, flightTime;
    if (actualType === "lob") {
      aimX = Math.max(-3.6, Math.min(3.6, awayFromAi * (1.8 + Math.random() * 1.3)));
      targetY = -8.45 - Math.random() * 0.7;
      flightTime = 1.48;
    } else if (actualType === "smash") {
      targetY = -4.6 - Math.random() * 1.4;
      flightTime = 0.56;
      triggerShake(5.5, 0.16);
      state.hitStop = 0.035;
    } else if (isPerfect || isOffGlass) {
      targetY = -5.6 - Math.random() * 1.6;
      flightTime = 0.76;
      state.hitStop = 0.022;
      triggerShake(2.2, 0.08);
    } else {
      const rallySpeedup = state.mode === "rally" ? Math.min(0.12, state.rallyHits * 0.006) : 0;
      targetY = isVolley ? -5.4 - Math.random() * 1.8 : -6.4 - Math.random() * 1.8;
      flightTime = Math.max(0.74, 0.88 - rallySpeedup);
    }

    const vel = RULES.solveTrajectoryVelocity(b.x, b.y, b.z, aimX, targetY, flightTime);
    b.vx = vel.vx;
    b.vy = vel.vy;
    b.vz = actualType === "lob" ? Math.max(vel.vz, 9.6) : vel.vz;
    b.isHotShot = isPerfect || isSmash || isOffGlass || actualType === "lob";

    // Subtle human reaction pause (short enough to rally naturally, long enough not to look psychic)
    const diff = DIFFICULTY[state.difficulty];
    state.ai.reactTimer =
      diff.aiReact +
      (actualType === "smash" ? 0.10 : 0) +
      (actualType === "lob" && state.ai.y > -5.2 ? 0.12 : 0);

    // Reset flight tracking
    b.lastHitter = "player";
    b.bouncesOnTargetSide = 0;
    b.crossedNetSinceHit = false;
    b.touchedGlassAfterBounce = false;
    b.touchedMeshAfterBounce = false;
    b.touchedOwnGlass = false;
    state.isServeFlight = false;

    // Stats & Rally Score
    state.rallyHits += 1;
    if (isOffGlass) state.stats.glassReturns += 1;
    if (state.mode === "rally") {
      let add = 10;
      if (isPerfect) add += 15;
      if (isOffGlass) add += 50;
      if (actualType === "smash") add += 25;
      if (actualType === "lob") add += 15;
      state.rallyScore += add;
      if (state.rallyScore > state.rallyBest) state.rallyBest = state.rallyScore;
    }
    updateHUD();

    // Audio & Juice Callouts
    audio.playPaddleHit(actualType === "smash" ? 1.0 : isPerfect ? 0.9 : 0.72, actualType);
    spawnSparks(
      b.x,
      b.y,
      b.z,
      actualType === "smash" ? "#fbbf24" : isOffGlass ? "#38bdf8" : "#d9f93d",
      actualType === "smash" ? 14 : 8
    );

    if (isOffGlass) {
      spawnCallout(
        state.mode === "rally" ? "OFF THE GLASS! +50" : "OFF THE GLASS!",
        b.x,
        b.y,
        b.z + 0.9,
        "#38bdf8",
        16
      );
    } else if (actualType === "smash") {
      spawnCallout("REMATE SMASH!", b.x, b.y, b.z + 0.9, "#fbbf24", 18);
    } else if (actualType === "lob") {
      spawnCallout("LOB!", b.x, b.y, b.z + 0.85, "#a5f3fc", 15);
    } else if (isPerfect) {
      spawnCallout("PERFECT!", b.x, b.y, b.z + 0.85, "#d9f93d", 15);
    }

    return true;
  }

  function executeAiSwing() {
    const b = state.ball;
    const ai = state.ai;
    const diff = DIFFICULTY[state.difficulty];

    const isOffGlass = b.touchedGlassAfterBounce;
    const shouldLob =
      state.player.y < 4.5 && Math.random() < (state.mode === "rally" ? 0.35 : 0.45);
    const shouldSmash = b.z > 1.45 && ai.y > -5.0 && Math.random() < 0.5;

    let shotType = "drive";
    if (shouldLob) shotType = "lob";
    else if (shouldSmash) shotType = "smash";

    ai.swingTimer = 0.25;
    ai.swingType = shotType;
    ai.swingSide = b.x >= ai.x ? 1 : -1;

    // Calculate target on player's side (y in [2.5, 9.1])
    let targetX, targetY, flightTime;
    if (state.mode === "rally") {
      // Friendly, playable returns that occasionally test player's back glass!
      const testGlass = Math.random() < 0.32;
      targetX = (Math.random() - 0.5) * 5.6;
      targetY = testGlass ? 8.2 + Math.random() * 0.7 : 5.2 + Math.random() * 2.2;
      flightTime = shotType === "lob" ? 1.58 : Math.max(0.84, 1.12 - state.rallyHits * 0.006);
    } else {
      // Match AI: balanced placement (only aims sharply away from player part of the time)
      const openSide = state.player.x >= 0 ? -1 : 1;
      const goSharp = Math.random() < diff.aiSharpness;
      targetX = goSharp
        ? openSide * (1.5 + Math.random() * 2.1)
        : (Math.random() - 0.5) * 5.4;

      // Realistic human-like unforced errors (especially off wire mesh deflections or rushed back-glass saves!)
      const rushedSave = isOffGlass && Math.random() < diff.aiError * 0.9;
      const meshError = b.touchedMeshAfterBounce && Math.random() < 0.55;
      const normalError = Math.random() < diff.aiError * 0.65;
      if (meshError || rushedSave || normalError) {
        // Either sails long onto player glass on the full, or clips into net
        if (Math.random() < 0.6) {
          targetY = 10.75; // OUT ON THE FULL!
          flightTime = 0.85;
        } else {
          targetY = -0.3; // drops short into net
          flightTime = 0.48;
        }
      } else if (shotType === "lob") {
        targetX = Math.max(-3.3, Math.min(3.3, targetX * 0.75));
        targetY = 8.15 + Math.random() * 0.65;
        flightTime = 1.62;
      } else if (shotType === "smash") {
        targetY = 6.0 + Math.random() * 1.7;
        flightTime = 0.82 / diff.aiPace;
      } else {
        const deepGlassBall = Math.random() < 0.36;
        targetY = deepGlassBall ? 8.05 + Math.random() * 0.85 : 5.0 + Math.random() * 2.4;
        flightTime = 1.08 / diff.aiPace;
      }
    }

    const vel = RULES.solveTrajectoryVelocity(b.x, b.y, b.z, targetX, targetY, flightTime);
    b.vx = vel.vx;
    b.vy = vel.vy;
    b.vz = shotType === "lob" ? Math.max(vel.vz, 9.4) : vel.vz;

    b.lastHitter = "ai";
    b.bouncesOnTargetSide = 0;
    b.crossedNetSinceHit = false;
    b.touchedGlassAfterBounce = false;
    b.touchedMeshAfterBounce = false;
    b.touchedOwnGlass = false;
    state.isServeFlight = false;

    state.rallyHits += 1;
    updateHUD();

    audio.playPaddleHit(shotType === "smash" ? 0.9 : 0.68, shotType);
    spawnSparks(b.x, b.y, b.z, "#fb7185", 7);
    if (isOffGlass) {
      spawnCallout("CPU GLASS SAVE", b.x, b.y, b.z + 0.8, "#fda4af", 13);
    } else if (shotType === "lob") {
      spawnCallout("CPU LOB", b.x, b.y, b.z + 0.8, "#fda4af", 13);
    }
  }

  // ---------- Main Physics & AI Step ----------
  function stepSimulation(dt) {
    // Effects decay
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      state.ripples[i].life -= dt;
      if (state.ripples[i].life <= 0) state.ripples.splice(i, 1);
    }
    for (let i = state.callouts.length - 1; i >= 0; i--) {
      state.callouts[i].life -= dt;
      state.callouts[i].z += dt * 0.65;
      if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
    }
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.life -= dt;
      sp.vz -= 9.5 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z = Math.max(0.02, sp.z + sp.vz * dt);
      if (sp.life <= 0) state.sparks.splice(i, 1);
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeMag = 0;
    }

    if (state.screen !== "playing") return;

    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      return;
    }

    // Swing timers
    if (state.player.swingTimer > 0) state.player.swingTimer = Math.max(0, state.player.swingTimer - dt);
    if (state.ai.swingTimer > 0) state.ai.swingTimer = Math.max(0, state.ai.swingTimer - dt);
    if (state.player.bufferTimer > 0) {
      state.player.bufferTimer = Math.max(0, state.player.bufferTimer - dt);
      tryExecutePlayerSwing();
    }
    if (state.player.manualTimer > 0) {
      state.player.manualTimer = Math.max(0, state.player.manualTimer - dt);
    }

    // Phase: Point Over pause
    if (state.phase === "point_over") {
      state.phaseTimer -= dt;
      // Keep ball softly rolling while paused
      stepBallPassive(dt);
      if (state.phaseTimer <= 0 && state.pendingAction) {
        const fn = state.pendingAction;
        state.pendingAction = null;
        fn();
      }
      return;
    }

    // Phase: Serve Ready
    if (state.phase === "serve_ready") {
      const server = state.mode === "rally" ? "player" : state.scoreboard.server;
      if (server === "ai") {
        state.ai.serveDelay -= dt;
        if (state.ai.serveDelay <= 0) {
          triggerServeDrop("ai", "drive");
        }
      }
      return;
    }

    // Phase: Authentic Underarm Bounce Serve Drop
    if (state.phase === "serve_drop") {
      const b = state.ball;
      b.vz -= COURT.GRAVITY * dt;
      b.z += b.vz * dt;
      if (b.z <= COURT.BALL_RADIUS && !state.serveDroppedBounceDone) {
        b.z = COURT.BALL_RADIUS;
        b.vz = 4.6;
        state.serveDroppedBounceDone = true;
        audio.playTurfBounce(5);
        spawnRipple("floor", b.x, b.y, 0, "rgba(255,255,255,0.65)");
      } else if (state.serveDroppedBounceDone && b.z >= 0.72) {
        // Strike strictly at/below waist height (<= 0.88m)
        launchUnderarmServe(state.servingActor, state.serveVariant);
      }
      return;
    }

    // Phase: Active Rally
    updatePlayerMovement(dt);
    updateAiMovementAndHit(dt);
    stepBallPhysics(dt);
  }

  function stepBallPassive(dt) {
    const b = state.ball;
    const drag = Math.max(0, 1 - COURT.AIR_DRAG * dt);
    b.vx *= drag;
    b.vy *= drag;
    b.vz -= COURT.GRAVITY * dt;
    b.x = Math.max(-COURT.HALF_W, Math.min(COURT.HALF_W, b.x + b.vx * dt));
    b.y = Math.max(-COURT.HALF_L, Math.min(COURT.HALF_L, b.y + b.vy * dt));
    b.z += b.vz * dt;
    if (b.z <= COURT.BALL_RADIUS) {
      b.z = COURT.BALL_RADIUS;
      b.vz = Math.abs(b.vz) * 0.45;
      b.vx *= 0.8;
      b.vy *= 0.8;
    }
  }

  function updatePlayerMovement(dt) {
    const p = state.player;
    const b = state.ball;
    const keySpeed = 9.2;

    // 1. Keyboard movement (WASD / Arrow keys)
    let kx = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
    let ky = (state.keys.down ? 1 : 0) - (state.keys.up ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      p.controlMode = "keys";
      const len = Math.hypot(kx, ky);
      p.x += (kx / len) * keySpeed * dt;
      p.y += (ky / len) * keySpeed * dt;
    } else if (p.controlMode === "mouse" && p.pointerTargetX !== null) {
      // 2. Direct 1:1 Responsive Mouse / Touch-Drag Control (zero auto-assist fighting!)
      const dx = p.pointerTargetX - p.x;
      const dy = p.pointerTargetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.03) {
        const ease = 1 - Math.exp(-16 * dt);
        const maxStep = 18 * dt;
        const step = Math.min(dist, Math.max(dist * ease, Math.min(dist, maxStep)));
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    } else if (p.controlMode === "auto") {
      // 3. Smart Auto-Assist Positioning (for pure 1-button Spacebar / mobile button-tap play)
      let goalX = 0;
      let goalY = 6.8;

      if (b.lastHitter === "ai") {
        const pred = RULES.predictBallPath(b, 1.8, 0.03);
        if (pred.interceptPlayer) {
          goalX = pred.interceptPlayer.x;
          goalY = pred.interceptPlayer.y;
          if (pred.interceptPlayer.afterGlass) {
            goalY = Math.min(8.2, Math.max(5.5, goalY - 0.35));
          }
        } else if (pred.firstBounce && pred.firstBounce.y > 0) {
          goalX = pred.firstBounce.x;
          goalY = Math.min(8.5, pred.firstBounce.y + 0.65);
        }
      } else {
        goalX = b.x * 0.28;
        goalY = 5.4;
      }

      const dx = goalX - p.x;
      const dy = goalY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.12) {
        const assistSpeed = b.lastHitter === "ai" ? 7.8 : 4.6;
        const step = Math.min(dist, assistSpeed * dt);
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }

    p.x = Math.max(-COURT.HALF_W + 0.6, Math.min(COURT.HALF_W - 0.6, p.x));
    p.y = Math.max(1.25, Math.min(COURT.HALF_L - 0.72, p.y));

    if (p.bufferTimer > 0) {
      tryExecutePlayerSwing();
    }
  }

  function updateAiMovementAndHit(dt) {
    const ai = state.ai;
    const b = state.ball;
    const diff = DIFFICULTY[state.difficulty];

    if (ai.reactTimer > 0) {
      ai.reactTimer = Math.max(0, ai.reactTimer - dt);
    }

    if (b.lastHitter === "player") {
      if (state.mode === "rally") {
        // In endless Rally Chase, AI stays friendly and returns balls to keep player's streak going
        const pred = RULES.predictBallPath(b, 1.4, 0.03);
        if (pred.interceptAI) {
          ai.targetX = pred.interceptAI.x;
          ai.targetY = pred.interceptAI.y;
        }
      } else {
        // MATCH MODE: Athletic human anticipation!
        // Anticipates lightly (58% speed) while ball is on player's side (never camps at landing spot),
        // then bursts at full athletic speed once ball crosses the net — smart, crisp rallies,
        // yet genuinely beatable by pulling CPU wide and attacking the open opposite corner!
        if (b.y < 6.5 && ai.reactTimer <= 0) {
          const lead = b.y > 0 ? diff.aiLead * 0.65 : diff.aiLead;
          const leadX = Math.max(-COURT.HALF_W + 0.6, Math.min(COURT.HALF_W - 0.6, b.x + b.vx * lead));
          const leadY = Math.max(-8.85, Math.min(-1.7, b.y + b.vy * lead));
          ai.targetX = leadX;
          ai.targetY = leadY;
        } else {
          ai.targetX = ai.x;
          ai.targetY = ai.y;
        }
      }
    } else {
      // After AI hits, recover smoothly toward mid-court/net tactical position
      ai.targetX = b.x * 0.22;
      ai.targetY = -6.5 + diff.aiNetBias * 3.4;
    }

    const dx = ai.targetX - ai.x;
    const dy = ai.targetY - ai.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.08) {
      const preNetMult = b.lastHitter === "player" && b.y > 0 ? 0.58 : 1.0;
      const meshPenalty = b.touchedMeshAfterBounce ? 0.72 : 1.0;
      const lobScramblePenalty = b.z > 2.4 && b.y < ai.y ? 0.84 : 1.0;
      const spd =
        (state.mode === "rally" ? 6.6 : diff.aiSpeed * preNetMult) *
        meshPenalty *
        lobScramblePenalty;
      const step = Math.min(dist, spd * dt);
      ai.x += (dx / dist) * step;
      ai.y += (dy / dist) * step;
    }

    ai.x = Math.max(-COURT.HALF_W + 0.6, Math.min(COURT.HALF_W - 0.6, ai.x));
    ai.y = Math.max(-COURT.HALF_L + 0.72, Math.min(-1.35, ai.y));

    // Check if AI can return the ball (no fake random whiffs — if AI physically gets there, it plays it!)
    if (b.lastHitter === "player" && b.y < -0.5) {
      if (state.isServeFlight && b.bouncesOnTargetSide === 0) return;
      const d = Math.hypot(b.x - ai.x, b.y - ai.y);
      const reach = state.mode === "rally" ? 1.80 : diff.aiReach;
      const maxHitZ = 1.92;
      const readyToHit =
        b.bouncesOnTargetSide >= 1 || (b.y > -4.4 && b.z <= 1.82 && b.vy < 0);
      if (d <= reach && b.z <= maxHitZ && readyToHit) {
        executeAiSwing();
      }
    }
  }

  function stepBallPhysics(dt) {
    const b = state.ball;
    const subSteps = 3;
    const sdt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      if (state.phase !== "rally") return;

      const prevX = b.x;
      const prevY = b.y;
      const prevZ = b.z;

      const drag = Math.max(0, 1 - COURT.AIR_DRAG * sdt);
      b.vx *= drag;
      b.vy *= drag;
      b.vz -= COURT.GRAVITY * sdt;

      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      b.z += b.vz * sdt;

      // 1. Net crossing check (y = 0)
      if ((prevY > 0 && b.y <= 0) || (prevY < 0 && b.y >= 0)) {
        const frac = Math.abs(prevY) / Math.max(0.0001, Math.abs(b.y - prevY));
        const crossX = prevX + (b.x - prevX) * frac;
        const crossZ = prevZ + (b.z - prevZ) * frac;
        const netH = RULES.getNetHeight(crossX);

        if (crossZ < netH - 0.08) {
          // Ball hit directly into net
          audio.playNetClip();
          spawnRipple("net", crossX, 0, crossZ, "#ffffff");
          b.vy = -b.vy * 0.2;
          b.vx *= 0.4;
          b.vz = -1.0;
          if (state.isServeFlight) {
            handleServeFault("NET FAULT");
          } else {
            const winner = b.lastHitter === "player" ? "ai" : "player";
            finishPoint(winner, "INTO THE NET");
          }
          return;
        } else if (crossZ <= netH + 0.08) {
          // Clipped top net tape and rolled over
          audio.playNetClip();
          spawnRipple("net", crossX, 0, netH, "#ffffff");
          b.vx *= 0.82;
          b.vy *= 0.82;
          b.vz += 0.6;
          if (state.isServeFlight) state.serveNetTouched = true;
        }

        b.crossedNetSinceHit = true;
      }

      // 2. Side Wall collisions (x = ±5.0)
      if (b.x < -COURT.HALF_W || b.x > COURT.HALF_W) {
        const sideSign = b.x < 0 ? -1 : 1;
        b.x = sideSign * COURT.HALF_W;
        if (handleWallCollision("side", "x")) return;
      }

      // 3. Back Wall collisions (y = ±10.0)
      if (b.y < -COURT.HALF_L || b.y > COURT.HALF_L) {
        const backSign = b.y < 0 ? -1 : 1;
        b.y = backSign * COURT.HALF_L;
        if (handleWallCollision("back", "y")) return;
      }

      // 4. Floor bounce (z <= BALL_RADIUS)
      if (b.z <= COURT.BALL_RADIUS) {
        b.z = COURT.BALL_RADIUS;
        if (handleFloorBounce()) return;
      }
    }

    // Append to ribbon trail
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 18) b.trail.shift();
  }

  function handleWallCollision(wallKind, normalAxis) {
    const b = state.ball;
    const mat = RULES.getWallMaterial(wallKind, b.y, b.z);
    const onHitterOwnSide =
      (b.lastHitter === "player" && b.y > 0) || (b.lastHitter === "ai" && b.y < 0);

    // Ball cleared the top of the enclosure cage!
    if (mat === "over") {
      if (b.bouncesOnTargetSide >= 1 && !onHitterOwnSide) {
        // Authentic Padel "Por 3 / Por 4" smash out of the court!
        spawnCallout("OUT OF THE COURT! WINNER!", b.x, b.y, b.z, "#fbbf24", 19);
        finishPoint(b.lastHitter, "POR 4 SMASH WINNER!");
      } else {
        const winner = b.lastHitter === "player" ? "ai" : "player";
        if (state.isServeFlight) handleServeFault("SERVE OUT");
        else finishPoint(winner, "OUT OVER CAGE");
      }
      return true;
    }

    // Own-side wall hit before crossing net:
    // Legal boast (contra-pared) if hitting own GLASS; fault if own MESH!
    if (onHitterOwnSide && !b.crossedNetSinceHit) {
      if (mat === "glass") {
        RULES.applyWallBounce(b, normalAxis, "glass");
        b.touchedOwnGlass = true;
        audio.playGlassHit(Math.hypot(b.vx, b.vy));
        spawnRipple("glass", b.x, b.y, b.z, "#7dd3fc");
        spawnCallout("OWN GLASS BOAST!", b.x, b.y, b.z + 0.5, "#7dd3fc", 13);
        return false;
      } else {
        audio.playMeshHit(Math.hypot(b.vx, b.vy));
        spawnRipple("mesh", b.x, b.y, b.z, "#fbbf24");
        const winner = b.lastHitter === "player" ? "ai" : "player";
        finishPoint(winner, "HIT OWN MESH");
        return true;
      }
    }

    // Opponent-side wall hit BEFORE first floor bounce -> OUT!
    if (!onHitterOwnSide && b.bouncesOnTargetSide === 0) {
      if (mat === "glass") {
        audio.playGlassHit(Math.hypot(b.vx, b.vy));
        spawnRipple("glass", b.x, b.y, b.z, "#fb7185");
      } else {
        audio.playMeshHit(Math.hypot(b.vx, b.vy));
        spawnRipple("mesh", b.x, b.y, b.z, "#fb7185");
      }
      RULES.applyWallBounce(b, normalAxis, mat);
      if (state.isServeFlight) {
        handleServeFault("SERVE LONG");
      } else {
        const winner = b.lastHitter === "player" ? "ai" : "player";
        finishPoint(winner, "OUT ON THE FULL");
      }
      return true;
    }

    // Authentic Padel Serve Rule: Serve bounced in box and then hit WIRE MESH -> FAULT!
    if (state.isServeFlight && mat === "mesh") {
      RULES.applyWallBounce(b, normalAxis, "mesh");
      audio.playMeshHit(Math.hypot(b.vx, b.vy));
      spawnRipple("mesh", b.x, b.y, b.z, "#fbbf24");
      handleServeFault("MESH SERVE FAULT!");
      return true;
    }

    // After 1 legal floor bounce: BALL REMAINS IN PLAY!
    RULES.applyWallBounce(b, normalAxis, mat);

    if (mat === "glass") {
      b.touchedGlassAfterBounce = true;
      audio.playGlassHit(Math.hypot(b.vx, b.vy));
      spawnRipple("glass", b.x, b.y, b.z, "#7dd3fc");
      spawnSparks(b.x, b.y, b.z, "#9ae6ff", 6);
      spawnCallout("GLASS REBOUND!", b.x, b.y, b.z + 0.55, "#7dd3fc", 13);
    } else {
      b.touchedMeshAfterBounce = true;
      audio.playMeshHit(Math.hypot(b.vx, b.vy));
      spawnRipple("mesh", b.x, b.y, b.z, "#fbbf24");
      spawnSparks(b.x, b.y, b.z, "#fbbf24", 7);
      spawnCallout("MESH DEFLECT!", b.x, b.y, b.z + 0.55, "#fbbf24", 13);
    }

    return false;
  }

  function handleFloorBounce() {
    const b = state.ball;
    const speed = Math.hypot(b.vx, b.vy, b.vz);
    audio.playTurfBounce(speed);
    spawnRipple("floor", b.x, b.y, 0, "rgba(255,255,255,0.75)");

    const onHitterOwnSide =
      (b.lastHitter === "player" && b.y > 0) || (b.lastHitter === "ai" && b.y < 0);

    // Ball bounced on hitter's own side before crossing net -> fault
    if (onHitterOwnSide && !b.crossedNetSinceHit) {
      if (state.isServeFlight) handleServeFault("SHORT SERVE");
      else finishPoint(b.lastHitter === "player" ? "ai" : "player", "FAULT");
      return true;
    }

    // First bounce on receiver's side during a serve
    if (state.isServeFlight && b.bouncesOnTargetSide === 0) {
      const serveBox = state.mode === "rally" ? "right" : state.scoreboard.getServeBox();
      const inBox = RULES.isServeInDiagonalBox(b.x, b.y, b.lastHitter, serveBox);
      if (!inBox) {
        handleServeFault("SERVE OUT OF BOX");
        return true;
      }
      if (state.serveNetTouched) {
        handleServeLet();
        return true;
      }
    }

    b.bouncesOnTargetSide += 1;

    // 2nd bounce ends the point!
    if (b.bouncesOnTargetSide >= 2) {
      const reason =
        b.touchedGlassAfterBounce
          ? b.lastHitter === "player"
            ? "GLASS WINNER!"
            : "DOUBLE BOUNCE"
          : b.lastHitter === "player"
          ? "WINNER!"
          : "DOUBLE BOUNCE";
      finishPoint(b.lastHitter, reason);
      return true;
    }

    // Standard turf bounce physics
    b.vz = Math.abs(b.vz) * COURT.FLOOR_RESTITUTION;
    b.vx *= COURT.FLOOR_FRICTION;
    b.vy *= COURT.FLOOR_FRICTION;
    return false;
  }

  // ---------- 2.5D Court & Entity Renderer ----------
  function render() {
    ctx.save();
    if (state.shakeTime > 0 && state.shakeMag > 0) {
      const sx = (Math.random() - 0.5) * state.shakeMag * 2;
      const sy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    // Clear background
    ctx.clearRect(-20, -20, view.w + 40, view.h + 40);

    drawStadiumAtmosphere();
    drawCourtFloor();
    drawFarWalls();
    drawSponsorBoards();
    drawSideWalls();
    drawFloorRipples();
    drawServeBoxHighlight();
    drawTimingIndicator();

    // Depth-sorted entities: AI -> Net -> Player (and ball layered naturally by y)
    const drawList = [
      { y: state.ai.y, fn: () => drawCharacter(state.ai, "ai") },
      { y: 0, fn: () => drawNet() },
      { y: state.player.y, fn: () => drawCharacter(state.player, "player") },
    ];
    if (state.ball.visible) {
      drawList.push({ y: state.ball.y + 0.05, fn: () => drawBall() });
    }
    drawList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < drawList.length; i++) {
      drawList[i].fn();
    }

    // Translucent near back glass wall (keeps player clear while showing authentic glass cage)
    drawNearBackGlass();
    drawWallRipples();
    drawSparks();
    drawCallouts();

    ctx.restore();
  }

  function poly(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
  }

  /**
   * Subtle Premier Padel night-stadium floodlight poles & soft light halos around court perimeter.
   */
  function drawStadiumAtmosphere() {
    const corners = [
      { x: -COURT.HALF_W - 0.85, y: -COURT.HALF_L + 1.2, dir: 1 },
      { x: COURT.HALF_W + 0.85, y: -COURT.HALF_L + 1.2, dir: -1 },
      { x: -COURT.HALF_W - 0.9, y: 2.5, dir: 1 },
      { x: COURT.HALF_W + 0.9, y: 2.5, dir: -1 },
    ];

    ctx.save();
    for (let i = 0; i < corners.length; i++) {
      const lamp = corners[i];
      const base = project(lamp.x, lamp.y, 0);
      const top = project(lamp.x, lamp.y, 5.2);
      const target = project(lamp.x + lamp.dir * 4.5, lamp.y + 2.2, 0);

      // Soft translucent stadium light cone
      const beamGrad = ctx.createRadialGradient(top.x, top.y, 2, target.x, target.y, view.pxPerM * 4.5);
      beamGrad.addColorStop(0, "rgba(254, 243, 199, 0.22)");
      beamGrad.addColorStop(0.45, "rgba(186, 230, 253, 0.06)");
      beamGrad.addColorStop(1, "rgba(186, 230, 253, 0)");

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(target.x - view.pxPerM * 2.1, target.y);
      ctx.lineTo(target.x + view.pxPerM * 2.1, target.y);
      ctx.closePath();
      ctx.fill();

      // Sleek floodlight pole
      ctx.strokeStyle = "rgba(71, 98, 130, 0.55)";
      ctx.lineWidth = Math.max(1.8, view.pxPerM * 0.055 * base.scale);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();

      // Warm glowing LED fixture head
      const glow = ctx.createRadialGradient(top.x, top.y, 1, top.x, top.y, 13 * top.scale);
      glow.addColorStop(0, "rgba(255, 251, 235, 0.95)");
      glow.addColorStop(0.4, "rgba(253, 224, 71, 0.35)");
      glow.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(top.x, top.y, 13 * top.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Environmental court-side sponsor boards along the far back wall header & bottom apron
   * (brand-ready tournament look without obstructing any gameplay space).
   */
  function drawSponsorBoards() {
    const c = BRAND.court || {};
    const boards =
      Array.isArray(BRAND.sponsorBoards) && BRAND.sponsorBoards.length > 0
        ? BRAND.sponsorBoards
        : [BRAND.brandName || "PADEL COURT"];
    const bg = c.sponsorBg || "#1d4ed8";
    const fg = c.sponsorText || "#ffffff";

    // Two clean tournament fascia boards mounted along the far back glass bottom rail
    const slots = [
      { x1: -4.45, x2: -0.55, text: boards[0] },
      { x1: 0.55, x2: 4.45, text: boards[1] || boards[0] },
    ];

    ctx.save();
    for (let i = 0; i < slots.length; i++) {
      const sl = slots[i];
      const pBL = project(sl.x1, -COURT.HALF_L, 0.02);
      const pBR = project(sl.x2, -COURT.HALF_L, 0.02);
      const pTR = project(sl.x2, -COURT.HALF_L, 0.52);
      const pTL = project(sl.x1, -COURT.HALF_L, 0.52);

      poly([pBL, pBR, pTR, pTL]);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = "rgba(191, 219, 254, 0.72)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const midX = (pBL.x + pBR.x) * 0.5;
      const midY = (pBL.y + pTL.y) * 0.5;
      const fontSize = Math.max(8, Math.min(12, Math.floor((pBR.x - pBL.x) * 0.088)));
      ctx.fillStyle = fg;
      ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sl.text, midX, midY + 0.5);
    }
    ctx.restore();
  }

  function drawCourtFloor() {
    const c = BRAND.court || {};
    const fl = project(-COURT.HALF_W, -COURT.HALF_L, 0);
    const fr = project(COURT.HALF_W, -COURT.HALF_L, 0);
    const nr = project(COURT.HALF_W, COURT.HALF_L, 0);
    const nl = project(-COURT.HALF_W, COURT.HALF_L, 0);

    // Subtle outer apron shadow
    const pad = 1.1;
    poly([
      project(-COURT.HALF_W - pad, -COURT.HALF_L - 0.5, 0),
      project(COURT.HALF_W + pad, -COURT.HALF_L - 0.5, 0),
      project(COURT.HALF_W + pad, COURT.HALF_L + 0.5, 0),
      project(-COURT.HALF_W - pad, COURT.HALF_L + 0.5, 0),
    ]);
    ctx.fillStyle = c.outerSurface || "#0f2947";
    ctx.fill();

    // Main Padel blue turf gradient
    const turfGrad = ctx.createLinearGradient(0, fl.y, 0, nl.y);
    turfGrad.addColorStop(0, c.turfSecondary || "#17529b");
    turfGrad.addColorStop(0.5, c.turfPrimary || "#1d63b8");
    turfGrad.addColorStop(1, "#1859a8");
    poly([fl, fr, nr, nl]);
    ctx.fillStyle = turfGrad;
    ctx.fill();

    // Subtle turf lawn bands for depth perception
    ctx.fillStyle = "rgba(255, 255, 255, 0.028)";
    for (let y = -10; y < 10; y += 2) {
      if (((y + 10) / 2) % 2 === 0) {
        poly([
          project(-COURT.HALF_W, y, 0),
          project(COURT.HALF_W, y, 0),
          project(COURT.HALF_W, y + 2, 0),
          project(-COURT.HALF_W, y + 2, 0),
        ]);
        ctx.fill();
      }
    }

    // Brand watermark on court (Milestone 2 customization showcase)
    const midFar = project(0, -3.5, 0);
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
    ctx.font = `900 ${Math.max(12, Math.floor(view.pxPerM * 0.44))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
      const lw = view.pxPerM * 2.6;
      const lh = (brandLogoImg.naturalHeight / brandLogoImg.naturalWidth) * lw;
      ctx.globalAlpha = 0.2;
      ctx.drawImage(brandLogoImg, midFar.x - lw / 2, midFar.y - lh / 2, lw, lh);
    } else {
      ctx.fillText(BRAND.brandName || "PADEL COURT", midFar.x, midFar.y);
    }
    ctx.restore();

    // Official FIP Padel Court Lines
    ctx.strokeStyle = c.lineColor || "rgba(255,255,255,0.92)";
    ctx.lineWidth = Math.max(1.5, view.pxPerM * 0.055);
    ctx.lineJoin = "round";

    // Perimeter border
    poly([fl, fr, nr, nl]);
    ctx.stroke();

    // Service lines (y = ±6.95)
    const slFarL = project(-COURT.HALF_W, -COURT.SERVICE_LINE, 0);
    const slFarR = project(COURT.HALF_W, -COURT.SERVICE_LINE, 0);
    const slNearL = project(-COURT.HALF_W, COURT.SERVICE_LINE, 0);
    const slNearR = project(COURT.HALF_W, COURT.SERVICE_LINE, 0);

    ctx.beginPath();
    ctx.moveTo(slFarL.x, slFarL.y);
    ctx.lineTo(slFarR.x, slFarR.y);
    ctx.moveTo(slNearL.x, slNearL.y);
    ctx.lineTo(slNearR.x, slNearR.y);

    // Center service line (between -6.95 and +6.95, extending 20cm past service line per FIP rules)
    const cFar = project(0, -(COURT.SERVICE_LINE + 0.2), 0);
    const cNear = project(0, COURT.SERVICE_LINE + 0.2, 0);
    ctx.moveTo(cFar.x, cFar.y);
    ctx.lineTo(cNear.x, cNear.y);
    ctx.stroke();
  }

  function drawMeshQuad(p00, p10, p11, p01, cols, rows) {
    // Semi-transparent metallic mesh backing
    poly([p00, p10, p11, p01]);
    ctx.fillStyle = "rgba(18, 36, 56, 0.22)";
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = (BRAND.court && BRAND.court.meshColor) || "rgba(182, 204, 224, 0.42)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    // Grid lines via bilinear interpolation
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const bx = p00.x + (p10.x - p00.x) * u;
      const by = p00.y + (p10.y - p00.y) * u;
      const tx = p01.x + (p11.x - p01.x) * u;
      const ty = p01.y + (p11.y - p01.y) * u;
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
    }
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const lx = p00.x + (p01.x - p00.x) * v;
      const ly = p00.y + (p01.y - p00.y) * v;
      const rx = p10.x + (p11.x - p10.x) * v;
      const ry = p10.y + (p11.y - p10.y) * v;
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Metallic frame top rail
    ctx.strokeStyle = "rgba(195, 220, 245, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p01.x, p01.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlassQuad(p00, p10, p11, p01, panels = 5, alphaMult = 1.0) {
    const grad = ctx.createLinearGradient(p00.x, p01.y, p10.x, p00.y);
    grad.addColorStop(0, `rgba(175, 232, 255, ${0.22 * alphaMult})`);
    grad.addColorStop(0.45, `rgba(130, 210, 255, ${0.1 * alphaMult})`);
    grad.addColorStop(0.65, `rgba(220, 246, 255, ${0.22 * alphaMult})`);
    grad.addColorStop(1, `rgba(135, 205, 255, ${0.12 * alphaMult})`);

    poly([p00, p10, p11, p01]);
    ctx.fillStyle = grad;
    ctx.fill();

    // Panel joints & crisp glass border
    ctx.strokeStyle = `rgba(205, 240, 255, ${0.58 * alphaMult})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (panels > 1) {
      ctx.strokeStyle = `rgba(195, 234, 255, ${0.34 * alphaMult})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < panels; i++) {
        const u = i / panels;
        ctx.moveTo(p00.x + (p10.x - p00.x) * u, p00.y + (p10.y - p00.y) * u);
        ctx.lineTo(p01.x + (p11.x - p01.x) * u, p01.y + (p11.y - p01.y) * u);
      }
      ctx.stroke();
    }
  }

  function drawFarWalls() {
    const y = -COURT.HALF_L;
    // 3m Tempered Glass back wall (5 standard 2m glass panels across 10m)
    drawGlassQuad(
      project(-COURT.HALF_W, y, 0),
      project(COURT.HALF_W, y, 0),
      project(COURT.HALF_W, y, COURT.BACK_GLASS_H),
      project(-COURT.HALF_W, y, COURT.BACK_GLASS_H),
      5,
      1.0
    );
    // 1m Top Wire Mesh band above glass (3m -> 4m)
    drawMeshQuad(
      project(-COURT.HALF_W, y, COURT.BACK_GLASS_H),
      project(COURT.HALF_W, y, COURT.BACK_GLASS_H),
      project(COURT.HALF_W, y, COURT.BACK_TOTAL_H),
      project(-COURT.HALF_W, y, COURT.BACK_TOTAL_H),
      18,
      3
    );
  }

  function drawSideWalls() {
    [-1, 1].forEach((side) => {
      const x = side * COURT.HALF_W;

      // 1. Far Deep Glass: y in [-10, -8] (3m glass + 1m mesh)
      drawGlassQuad(
        project(x, -10, 0),
        project(x, -8, 0),
        project(x, -8, 3.0),
        project(x, -10, 3.0),
        1,
        0.95
      );
      drawMeshQuad(
        project(x, -10, 3.0),
        project(x, -8, 3.0),
        project(x, -8, 4.0),
        project(x, -10, 4.0),
        4,
        2
      );

      // 2. Far Stepped Glass: y in [-8, -6] (2m glass + 1m mesh)
      drawGlassQuad(
        project(x, -8, 0),
        project(x, -6, 0),
        project(x, -6, 2.0),
        project(x, -8, 2.0),
        1,
        0.92
      );
      drawMeshQuad(
        project(x, -8, 2.0),
        project(x, -6, 2.0),
        project(x, -6, 3.0),
        project(x, -8, 3.0),
        4,
        2
      );

      // 3. Mid-Court Full 3m Wire Mesh Fence: y in [-6, +6]
      drawMeshQuad(
        project(x, -6, 0),
        project(x, 6, 0),
        project(x, 6, 3.0),
        project(x, -6, 3.0),
        18,
        6
      );

      // 4. Near Stepped Glass: y in [6, 8] (2m glass + 1m mesh)
      drawGlassQuad(
        project(x, 6, 0),
        project(x, 8, 0),
        project(x, 8, 2.0),
        project(x, 6, 2.0),
        1,
        0.82
      );
      drawMeshQuad(
        project(x, 6, 2.0),
        project(x, 8, 2.0),
        project(x, 8, 3.0),
        project(x, 6, 3.0),
        4,
        2
      );

      // 5. Near Deep Glass: y in [8, 10] (3m glass + 1m mesh)
      drawGlassQuad(
        project(x, 8, 0),
        project(x, 10, 0),
        project(x, 10, 3.0),
        project(x, 8, 3.0),
        1,
        0.78
      );
      drawMeshQuad(
        project(x, 8, 3.0),
        project(x, 10, 3.0),
        project(x, 10, 4.0),
        project(x, 8, 4.0),
        4,
        2
      );

      // Structural dark metallic corner & transition posts
      [-10, -6, 0, 6, 10].forEach((py) => {
        const topH = Math.abs(py) >= 8 ? 4.0 : 3.0;
        const pBot = project(x, py, 0);
        const pTop = project(x, py, topH);
        ctx.strokeStyle = "#334d6b";
        ctx.lineWidth = Math.max(2, view.pxPerM * 0.065 * pBot.scale);
        ctx.beginPath();
        ctx.moveTo(pBot.x, pBot.y);
        ctx.lineTo(pTop.x, pTop.y);
        ctx.stroke();
      });
    });
  }

  function drawNearBackGlass() {
    // Low-opacity glass outline at y = +10 so the player is 100% clear yet glass wall is visible
    const y = COURT.HALF_L;
    drawGlassQuad(
      project(-COURT.HALF_W, y, 0),
      project(COURT.HALF_W, y, 0),
      project(COURT.HALF_W, y, 1.35),
      project(-COURT.HALF_W, y, 1.35),
      5,
      0.24
    );
  }

  function drawServeBoxHighlight() {
    if (state.phase !== "serve_ready" && state.phase !== "serve_drop") return;
    const server = state.mode === "rally" ? "player" : state.scoreboard.server;
    if (server !== "player") return;

    const serveBox = state.mode === "rally" ? "right" : state.scoreboard.getServeBox();
    const x1 = serveBox === "right" ? -COURT.HALF_W : 0;
    const x2 = serveBox === "right" ? 0 : COURT.HALF_W;

    const pulse = 0.14 + 0.08 * Math.sin(performance.now() * 0.006);
    poly([
      project(x1, -COURT.SERVICE_LINE, 0),
      project(x2, -COURT.SERVICE_LINE, 0),
      project(x2, 0, 0),
      project(x1, 0, 0),
    ]);
    ctx.fillStyle = `rgba(217, 249, 61, ${pulse})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 249, 61, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTimingIndicator() {
    if (state.screen !== "playing" || state.phase !== "rally") return;
    const b = state.ball;
    if (b.lastHitter !== "ai" || b.y < 0.2) return;

    const p = state.player;
    const dist = Math.hypot(b.x - p.x, b.y - p.y);
    const inRange = canPlayerStrikeBall();
    const gp = project(b.x, b.y, 0);

    // Draw crisp ground landing/timing target ring around incoming ball
    const baseR = view.pxPerM * 0.55 * gp.scale;
    const ringR = Math.max(baseR * 0.65, Math.min(baseR * 2.2, baseR * (0.65 + dist * 0.32)));

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, ringR, ringR * 0.55, 0, 0, Math.PI * 2);
    ctx.strokeStyle = inRange
      ? dist < 1.15
        ? "#d9f93d"
        : "#38bdf8"
      : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = inRange ? 2.6 : 1.4;
    ctx.stroke();

    if (inRange) {
      ctx.fillStyle = dist < 0.68 ? "rgba(217, 249, 61, 0.25)" : "rgba(56, 189, 248, 0.16)";
      ctx.fill();
      ctx.font = `900 ${Math.max(10, Math.floor(view.pxPerM * 0.26 * gp.scale))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = dist < 0.68 ? "#efff99" : "#bae6fd";
      ctx.fillText(dist < 0.68 ? "PERFECT!" : "CLICK", gp.x, gp.y + ringR * 0.72);
    }
    ctx.restore();
  }

  function drawNet() {
    const c = BRAND.court || {};
    const leftBot = project(-COURT.HALF_W, 0, 0);
    const rightBot = project(COURT.HALF_W, 0, 0);
    const leftTop = project(-COURT.HALF_W, 0, COURT.NET_HEIGHT_POST);
    const rightTop = project(COURT.HALF_W, 0, COURT.NET_HEIGHT_POST);
    const midTop = project(0, 0, COURT.NET_HEIGHT_CENTER);

    // Net shadow on turf
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.beginPath();
    ctx.moveTo(leftBot.x, leftBot.y);
    ctx.lineTo(rightBot.x, rightBot.y);
    ctx.lineTo(rightBot.x, rightBot.y + 6);
    ctx.lineTo(leftBot.x, leftBot.y + 6);
    ctx.closePath();
    ctx.fill();

    // Translucent net mesh
    ctx.beginPath();
    ctx.moveTo(leftBot.x, leftBot.y);
    ctx.lineTo(rightBot.x, rightBot.y);
    ctx.lineTo(rightTop.x, rightTop.y);
    ctx.quadraticCurveTo(midTop.x, midTop.y, leftTop.x, leftTop.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(10, 22, 38, 0.45)";
    ctx.fill();

    // Vertical & horizontal net strings
    ctx.strokeStyle = c.netColor || "rgba(235, 244, 255, 0.48)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const cols = 22;
    for (let i = 1; i < cols; i++) {
      const x = -COURT.HALF_W + (COURT.WIDTH * i) / cols;
      const pb = project(x, 0, 0);
      const pt = project(x, 0, RULES.getNetHeight(x));
      ctx.moveTo(pb.x, pb.y);
      ctx.lineTo(pt.x, pt.y);
    }
    for (let r = 1; r <= 3; r++) {
      const hFrac = r / 4;
      const pl = project(-COURT.HALF_W, 0, COURT.NET_HEIGHT_POST * hFrac);
      const pm = project(0, 0, COURT.NET_HEIGHT_CENTER * hFrac);
      const pr = project(COURT.HALF_W, 0, COURT.NET_HEIGHT_POST * hFrac);
      ctx.moveTo(pl.x, pl.y);
      ctx.quadraticCurveTo(pm.x, pm.y, pr.x, pr.y);
    }
    ctx.stroke();

    // Crisp white top net tape
    ctx.strokeStyle = c.netTapeColor || "#ffffff";
    ctx.lineWidth = Math.max(2.6, view.pxPerM * 0.075 * leftBot.scale);
    ctx.beginPath();
    ctx.moveTo(leftTop.x, leftTop.y);
    ctx.quadraticCurveTo(midTop.x, midTop.y, rightTop.x, rightTop.y);
    ctx.stroke();

    // Center net strap
    const midBot = project(0, 0, 0);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midBot.x, midBot.y);
    ctx.lineTo(midTop.x, midTop.y);
    ctx.stroke();
  }

  function drawCharacter(actor, who) {
    const e = BRAND.entities || {};
    const primary = who === "player" ? e.playerPrimary || "#22d3ee" : e.aiPrimary || "#fb7185";
    const accent = who === "player" ? e.playerAccent || "#083344" : e.aiAccent || "#4c0519";

    const foot = project(actor.x, actor.y, 0);
    const s = view.pxPerM * foot.scale;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y, s * 0.44, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs / athletic stance
    ctx.strokeStyle = "#0e1e33";
    ctx.lineWidth = Math.max(2.5, s * 0.13);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(foot.x - s * 0.14, foot.y - s * 0.04);
    ctx.lineTo(foot.x - s * 0.1, foot.y - s * 0.42);
    ctx.moveTo(foot.x + s * 0.14, foot.y - s * 0.04);
    ctx.lineTo(foot.x + s * 0.1, foot.y - s * 0.42);
    ctx.stroke();

    // Torso / jersey
    const torsoY = foot.y - s * 0.72;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(foot.x - s * 0.26, torsoY - s * 0.12, s * 0.52, s * 0.46, s * 0.16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Head
    ctx.fillStyle = "#f4d0b5";
    ctx.beginPath();
    ctx.arc(foot.x, torsoY - s * 0.28, s * 0.19, 0, Math.PI * 2);
    ctx.fill();

    // Athletic headband / hair cap
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(foot.x, torsoY - s * 0.33, s * 0.18, Math.PI, 0);
    ctx.fill();

    // Solid Perforated Padel Paddle (NOT a stringed tennis racket!)
    const swingFrac = actor.swingTimer > 0 ? 1 - actor.swingTimer / 0.25 : 0;
    const baseAngle = who === "player" ? -0.65 * actor.swingSide : 2.5 * actor.swingSide;
    const swingSweep = actor.swingTimer > 0 ? Math.sin(swingFrac * Math.PI) * 1.65 * actor.swingSide : 0;
    const armAngle = baseAngle - swingSweep;

    const handX = foot.x + Math.cos(armAngle) * s * 0.42;
    const handY = torsoY + s * 0.06 + Math.sin(armAngle) * s * 0.34;

    // Arm
    ctx.strokeStyle = "#f4d0b5";
    ctx.lineWidth = Math.max(2, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(foot.x + actor.swingSide * s * 0.2, torsoY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Swing motion arc trail
    if (actor.swingTimer > 0) {
      ctx.save();
      ctx.strokeStyle =
        actor.swingType === "smash"
          ? "rgba(251, 191, 36, 0.72)"
          : actor.swingType === "lob"
          ? "rgba(125, 211, 252, 0.65)"
          : "rgba(217, 249, 61, 0.62)";
      ctx.lineWidth = Math.max(2.5, s * 0.09);
      ctx.beginPath();
      ctx.arc(foot.x, torsoY, s * 0.68, armAngle - 0.55, armAngle + 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // Teardrop solid carbon Padel racket head with perforation dots
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(armAngle + Math.PI / 2);

    // Handle grip
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.16);
    ctx.stroke();

    // Solid perforated carbon face
    ctx.fillStyle = who === "player" ? "#0f172a" : "#271019";
    ctx.strokeStyle = primary;
    ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.34, s * 0.16, s * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Signature Padel holes
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    const holeOffsets = [
      [-0.06, -0.39],
      [0.06, -0.39],
      [0, -0.34],
      [-0.06, -0.29],
      [0.06, -0.29],
    ];
    holeOffsets.forEach(([hx, hy]) => {
      ctx.beginPath();
      ctx.arc(hx * s, hy * s, Math.max(1, s * 0.018), 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawBall() {
    const b = state.ball;
    const e = BRAND.entities || {};

    // Ribbon flight trail
    if (b.trail.length > 1) {
      for (let i = 1; i < b.trail.length; i++) {
        const p0 = project(b.trail[i - 1].x, b.trail[i - 1].y, b.trail[i - 1].z);
        const p1 = project(b.trail[i].x, b.trail[i].y, b.trail[i].z);
        const alpha = (i / b.trail.length) * 0.52;
        ctx.strokeStyle = b.touchedGlassAfterBounce
          ? `rgba(125, 211, 252, ${alpha})`
          : `rgba(217, 249, 61, ${alpha})`;
        ctx.lineWidth = Math.max(1.2, (i / b.trail.length) * view.pxPerM * 0.14 * p1.scale);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // Ground shadow directly beneath ball (essential 3D height cue for lobs & bounces!)
    const shadow = project(b.x, b.y, 0);
    const heightFactor = Math.max(0.35, 1 - b.z * 0.13);
    const shadowR = Math.max(3, view.pxPerM * 0.15 * shadow.scale * heightFactor);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * heightFactor})`;
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, shadowR, shadowR * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Actual elevated ball
    const pos = project(b.x, b.y, b.z);
    const r = Math.max(4.5, view.pxPerM * 0.155 * pos.scale * (1 + Math.min(0.35, b.z * 0.05)));

    const grad = ctx.createRadialGradient(pos.x - r * 0.3, pos.y - r * 0.3, r * 0.1, pos.x, pos.y, r);
    grad.addColorStop(0, "#f8ff9c");
    grad.addColorStop(0.55, e.ballColor || "#d9f93d");
    grad.addColorStop(1, e.ballRim || "#98bc14");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawFloorRipples() {
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      if (rp.kind !== "floor") continue;
      const t = 1 - rp.life / rp.maxLife;
      const p = project(rp.x, rp.y, 0);
      const rad = view.pxPerM * (0.14 + t * 0.55) * p.scale;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWallRipples() {
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      if (rp.kind === "floor") continue;
      const t = 1 - rp.life / rp.maxLife;
      const p = project(rp.x, rp.y, rp.z);
      const rad = view.pxPerM * (0.16 + t * 0.85) * p.scale;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.92;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = rp.kind === "glass" ? 2.6 : 2;
      if (rp.kind === "mesh") ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSparks() {
    for (let i = 0; i < state.sparks.length; i++) {
      const sp = state.sparks[i];
      const p = project(sp.x, sp.y, sp.z);
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.8, view.pxPerM * 0.06 * p.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCallouts() {
    for (let i = 0; i < state.callouts.length; i++) {
      const c = state.callouts[i];
      const p = project(c.x, c.y, c.z);
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${c.size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(6, 16, 30, 0.86)";
      ctx.strokeText(c.text, p.x, p.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, p.x, p.y);
      ctx.restore();
    }
  }

  // ---------- Input Wiring (Desktop + Mobile + Embedded Iframe Safe) ----------
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyM") {
      toggleMuteUI();
      return;
    }
    if (state.screen !== "playing") {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (state.screen === "menu" || state.screen === "ended") startNewSession();
      }
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW") state.keys.up = true;
    if (e.code === "ArrowDown" || e.code === "KeyS") state.keys.down = true;

    if (e.code === "Space") {
      e.preventDefault();
      if (state.player.controlMode !== "keys") state.player.controlMode = "auto";
      requestPlayerSwing("drive");
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyE") {
      e.preventDefault();
      if (state.player.controlMode !== "keys") state.player.controlMode = "auto";
      requestPlayerSwing("lob");
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") state.keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") state.keys.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW") state.keys.up = false;
    if (e.code === "ArrowDown" || e.code === "KeyS") state.keys.down = false;
  });

  // Mouse / Touch steering & clicking directly on canvas
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (state.screen === "playing") {
      state.pointerDown = true;
      const pos = unprojectToPlayerCourt(sx, sy);
      state.player.pointerTargetX = pos.x;
      state.player.pointerTargetY = pos.y;
      state.player.controlMode = "mouse";

      if (e.button === 2) {
        requestPlayerSwing("lob");
      } else {
        requestPlayerSwing("drive");
      }
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.screen !== "playing") return;
    // Direct, instant 1:1 mouse movement on PC, or touch-drag on mobile!
    if (e.pointerType === "mouse" || state.pointerDown) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const pos = unprojectToPlayerCourt(sx, sy);
      state.player.pointerTargetX = pos.x;
      state.player.pointerTargetY = pos.y;
      state.player.controlMode = "mouse";
    }
  });

  window.addEventListener("pointerup", () => {
    state.pointerDown = false;
  });

  // Dedicated mobile / mouse buttons (switch to auto-assist if player uses bottom buttons)
  btnSwing.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    state.player.controlMode = "auto";
    requestPlayerSwing("drive");
  });
  btnLob.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    state.player.controlMode = "auto";
    requestPlayerSwing("lob");
  });

  // UI Buttons
  function toggleMuteUI() {
    const muted = audio.toggleMute();
    iconSoundOn.classList.toggle("hidden", muted);
    iconSoundOff.classList.toggle("hidden", !muted);
  }
  btnMute.addEventListener("click", toggleMuteUI);

  btnMenu.addEventListener("click", () => {
    state.screen = "menu";
    overlayEndEl.classList.add("hidden");
    overlayStartEl.classList.remove("hidden");
    updateActionHint();
  });

  btnPlay.addEventListener("click", startNewSession);
  btnRematch.addEventListener("click", startNewSession);
  if (btnShare) {
    btnShare.addEventListener("click", () => {
      const text = state.lastShareText || "Play " + (BRAND.brandName || "PADEL COURT") + "!";
      const done = () => {
        btnShare.textContent = "Copied!";
        setTimeout(() => {
          btnShare.textContent = "Share Result";
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {
          fallbackCopy(text);
          done();
        });
      } else {
        fallbackCopy(text);
        done();
      }
    });
  }

  function fallbackCopy(str) {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(ta);
  }

  btnBackMenu.addEventListener("click", () => {
    state.screen = "menu";
    overlayEndEl.classList.add("hidden");
    overlayStartEl.classList.remove("hidden");
    updateStartBestBar();
    updateActionHint();
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.mode = btn.dataset.mode;
    });
  });

  diffButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      diffButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.difficulty = btn.dataset.diff;
    });
  });

  // ---------- Main RAF Loop ----------
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepSimulation(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  updateHUD();
  updateStartBestBar();
  requestAnimationFrame(loop);
})();
