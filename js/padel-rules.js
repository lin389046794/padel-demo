/**
 * Authentic FIP Padel Court Geometry, Wall Surface Physics (Glass vs. Wire Mesh),
 * and Official Scoring Engine.
 * Works in browser (window.PadelRules) and Node.js (module.exports) for automated testing.
 */
(function (root) {
  "use strict";

  const COURT = {
    WIDTH: 10.0,
    LENGTH: 20.0,
    HALF_W: 5.0,
    HALF_L: 10.0,
    SERVICE_LINE: 6.95, // 6.95m from net, 3.05m from back glass
    NET_HEIGHT_CENTER: 0.88,
    NET_HEIGHT_POST: 0.92,
    BALL_RADIUS: 0.034, // official padel ball ~6.5cm diameter (visual radius scaled slightly)
    GRAVITY: 13.8, // tuned for crisp, readable arcade-authentic flight
    AIR_DRAG: 0.14,
    FLOOR_RESTITUTION: 0.72,
    FLOOR_FRICTION: 0.88,
    GLASS_RESTITUTION: 0.81,
    GLASS_TANGENTIAL: 0.95,
    MESH_RESTITUTION: 0.34,
    MESH_TANGENTIAL: 0.60,
    MESH_DEFLECT_RAD: 0.42,
    BACK_GLASS_H: 3.0,
    BACK_TOTAL_H: 4.0,
    SIDE_DEEP_Y: 8.0, // |y| in [8, 10]: 3m glass + 1m mesh
    SIDE_STEP_Y: 6.0, // |y| in [6, 8]: 2m glass + 1m mesh; |y| < 6: 3m full mesh
    SIDE_STEP_GLASS_H: 2.0,
    SIDE_MID_MESH_H: 3.0,
  };

  /**
   * Returns exact net height at lateral coordinate x in [-5, 5].
   */
  function getNetHeight(x) {
    const t = Math.min(1, Math.abs(x) / COURT.HALF_W);
    return COURT.NET_HEIGHT_CENTER + (COURT.NET_HEIGHT_POST - COURT.NET_HEIGHT_CENTER) * (t * t);
  }

  /**
   * Classifies a point of impact on a court boundary wall into:
   * - 'glass' : Tempered glass panel (clean, predictable high-energy rebound)
   * - 'mesh'  : Metallic wire mesh fence (deadens speed + unpredictable deflection)
   * - 'over'  : Ball cleared the top of the enclosure cage
   *
   * @param {'back'|'side'} wallKind
   * @param {number} y Longitudinal coordinate in [-10, 10]
   * @param {number} z Height above turf in meters
   */
  function getWallMaterial(wallKind, y, z) {
    if (wallKind === "back") {
      if (z > COURT.BACK_TOTAL_H) return "over";
      if (z <= COURT.BACK_GLASS_H) return "glass";
      return "mesh";
    }
    const absY = Math.abs(y);
    if (absY >= COURT.SIDE_DEEP_Y) {
      if (z > COURT.BACK_TOTAL_H) return "over";
      if (z <= COURT.BACK_GLASS_H) return "glass";
      return "mesh";
    }
    if (absY >= COURT.SIDE_STEP_Y) {
      if (z > COURT.SIDE_MID_MESH_H) return "over";
      if (z <= COURT.SIDE_STEP_GLASS_H) return "glass";
      return "mesh";
    }
    if (z > COURT.SIDE_MID_MESH_H) return "over";
    return "mesh";
  }

  /**
   * Checks whether a serve's first floor bounce (x, y) is inside the correct diagonal service box.
   * Player defends y > 0; AI defends y < 0.
   *
   * @param {number} x
   * @param {number} y
   * @param {'player'|'ai'} server
   * @param {'right'|'left'} serveBox Server's perspective: 'right' (deuce) or 'left' (ad)
   */
  function isServeInDiagonalBox(x, y, server, serveBox) {
    const tol = 0.08;
    if (server === "player") {
      // Player serves toward y < 0; from player's right (x > 0) -> diagonal box is x < 0
      const inDepth = y <= -tol && y >= -(COURT.SERVICE_LINE + tol);
      if (!inDepth) return false;
      return serveBox === "right" ? x <= tol && x >= -(COURT.HALF_W + tol) : x >= -tol && x <= COURT.HALF_W + tol;
    } else {
      // AI serves toward y > 0; from AI's right (x < 0) -> diagonal box is x > 0
      const inDepth = y >= tol && y <= COURT.SERVICE_LINE + tol;
      if (!inDepth) return false;
      return serveBox === "right" ? x >= -tol && x <= COURT.HALF_W + tol : x <= tol && x >= -(COURT.HALF_W + tol);
    }
  }

  /**
   * Applies wall rebound physics to a ball velocity vector.
   * Glass = predictable specular rebound with high restitution.
   * Wire Mesh = strong deadening + unpredictable angular deflection.
   *
   * @param {{vx:number, vy:number, vz:number}} vel
   * @param {'x'|'y'} normalAxis Axis perpendicular to the wall ('x' for side walls, 'y' for back walls)
   * @param {'glass'|'mesh'} material
   * @param {function():number} [rng] Optional RNG returning [0, 1)
   */
  function applyWallBounce(vel, normalAxis, material, rng) {
    const rand = typeof rng === "function" ? rng : Math.random;
    if (material === "glass") {
      if (normalAxis === "x") {
        vel.vx = -vel.vx * COURT.GLASS_RESTITUTION;
        vel.vy = vel.vy * COURT.GLASS_TANGENTIAL;
      } else {
        vel.vy = -vel.vy * COURT.GLASS_RESTITUTION;
        vel.vx = vel.vx * COURT.GLASS_TANGENTIAL;
      }
      // Subtle upward preserve on glass so back-glass returns stay readable and playable
      vel.vz = vel.vz * 0.92;
      return { material: "glass", deflectionRad: 0 };
    }

    // Wire mesh: deadens velocity and kicks at an unpredictable angle
    if (normalAxis === "x") {
      vel.vx = -vel.vx * COURT.MESH_RESTITUTION;
      vel.vy = vel.vy * COURT.MESH_TANGENTIAL;
    } else {
      vel.vy = -vel.vy * COURT.MESH_RESTITUTION;
      vel.vx = vel.vx * COURT.MESH_TANGENTIAL;
    }

    // Apply unpredictable yaw deflection in XY plane
    const speedXY = Math.hypot(vel.vx, vel.vy);
    const deflectionRad = (rand() * 2 - 1) * COURT.MESH_DEFLECT_RAD;
    if (speedXY > 0.2) {
      const baseAngle = Math.atan2(vel.vy, vel.vx);
      const newAngle = baseAngle + deflectionRad;
      vel.vx = Math.cos(newAngle) * speedXY;
      vel.vy = Math.sin(newAngle) * speedXY;
      // Ensure normal component stays directed back into the court
      if (normalAxis === "x" && Math.abs(vel.vx) < 0.8) {
        vel.vx = Math.sign(vel.vx || 1) * 0.8;
      } else if (normalAxis === "y" && Math.abs(vel.vy) < 0.8) {
        vel.vy = Math.sign(vel.vy || 1) * 0.8;
      }
    }
    // Wire mesh kills vertical bounce and occasionally pops or drops awkwardly
    vel.vz = vel.vz * 0.45 + (rand() * 2 - 1) * 1.1;
    return { material: "mesh", deflectionRad };
  }

  /**
   * Computes a clean parabolic velocity vector from (x0, y0, z0) to land at (tx, ty, 0)
   * in flight time T seconds (accounting for gravity & mild air drag compensation).
   */
  function solveTrajectoryVelocity(x0, y0, z0, tx, ty, flightTime) {
    const T = Math.max(0.28, flightTime);
    // Compensate slightly for exponential air drag (exp(-k*t))
    const dragFactor = 1 + COURT.AIR_DRAG * T * 0.52;
    const vx = ((tx - x0) / T) * dragFactor;
    const vy = ((ty - y0) / T) * dragFactor;
    const vz = (0.5 * COURT.GRAVITY * T * T - z0) / T;
    return { vx, vy, vz };
  }

  /**
   * Predicts where a ball will land on z = 0 (including glass wall bounces)
   * so both the AI and subtle player auto-assist can read authentic glass rebounds!
   */
  function predictBallPath(ball, maxTime = 2.0, dt = 0.025) {
    let x = ball.x;
    let y = ball.y;
    let z = ball.z;
    let vx = ball.vx;
    let vy = ball.vy;
    let vz = ball.vz;
    let bounced = ball.bouncesOnTargetSide > 0;
    let hitGlass = false;
    let firstBounce = null;
    let glassReboundPoint = null;
    let interceptPlayer = null;
    let interceptAI = null;

    for (let t = 0; t < maxTime; t += dt) {
      const drag = Math.max(0, 1 - COURT.AIR_DRAG * dt);
      vx *= drag;
      vy *= drag;
      vz -= COURT.GRAVITY * dt;

      x += vx * dt;
      y += vy * dt;
      z += vz * dt;

      // Side walls
      if (x < -COURT.HALF_W) {
        x = -COURT.HALF_W;
        const mat = getWallMaterial("side", y, z);
        if (mat === "glass") {
          vx = -vx * COURT.GLASS_RESTITUTION;
          vy *= COURT.GLASS_TANGENTIAL;
          hitGlass = true;
        } else {
          vx = -vx * COURT.MESH_RESTITUTION;
          vy *= COURT.MESH_TANGENTIAL;
        }
      } else if (x > COURT.HALF_W) {
        x = COURT.HALF_W;
        const mat = getWallMaterial("side", y, z);
        if (mat === "glass") {
          vx = -vx * COURT.GLASS_RESTITUTION;
          vy *= COURT.GLASS_TANGENTIAL;
          hitGlass = true;
        } else {
          vx = -vx * COURT.MESH_RESTITUTION;
          vy *= COURT.MESH_TANGENTIAL;
        }
      }

      // Back walls
      if (y < -COURT.HALF_L) {
        y = -COURT.HALF_L;
        const mat = getWallMaterial("back", y, z);
        if (mat === "glass") {
          vy = -vy * COURT.GLASS_RESTITUTION;
          vx *= COURT.GLASS_TANGENTIAL;
          hitGlass = true;
          if (!glassReboundPoint) glassReboundPoint = { x, y, z, t };
        } else {
          vy = -vy * COURT.MESH_RESTITUTION;
        }
      } else if (y > COURT.HALF_L) {
        y = COURT.HALF_L;
        const mat = getWallMaterial("back", y, z);
        if (mat === "glass") {
          vy = -vy * COURT.GLASS_RESTITUTION;
          vx *= COURT.GLASS_TANGENTIAL;
          hitGlass = true;
          if (!glassReboundPoint) glassReboundPoint = { x, y, z, t };
        } else {
          vy = -vy * COURT.MESH_RESTITUTION;
        }
      }

      // Floor bounce
      if (z <= COURT.BALL_RADIUS) {
        z = COURT.BALL_RADIUS;
        if (!firstBounce) {
          firstBounce = { x, y, t };
        }
        if (bounced) {
          // Second bounce reached
          break;
        }
        bounced = true;
        vz = Math.abs(vz) * COURT.FLOOR_RESTITUTION;
        vx *= COURT.FLOOR_FRICTION;
        vy *= COURT.FLOOR_FRICTION;
      }

      // Ideal strike window on player side (y > 1.2, playable height z < 2.2)
      if (!interceptPlayer && y > 1.5 && y < 9.3 && z < 2.2 && (bounced || (vy > 0 && y > 4.2))) {
        interceptPlayer = { x, y, z, t, afterGlass: hitGlass };
      }
      // If ball bounces off player back glass and comes back out into hitting zone, prefer that
      if (hitGlass && y > 4.5 && y < 9.2 && vy < 0 && z < 2.0) {
        interceptPlayer = { x, y, z, t, afterGlass: true };
      }

      // Ideal strike window on AI side (y < -1.2)
      if (!interceptAI && y < -1.5 && y > -9.3 && z < 2.2 && (bounced || (vy < 0 && y < -4.2))) {
        interceptAI = { x, y, z, t, afterGlass: hitGlass };
      }
      if (hitGlass && y < -4.5 && y > -9.2 && vy > 0 && z < 2.0) {
        interceptAI = { x, y, z, t, afterGlass: true };
      }
    }

    return { firstBounce, glassReboundPoint, interceptPlayer, interceptAI, endPos: { x, y, z } };
  }

  /**
   * Authentic Padel Match Scoreboard (15-30-40 with Golden Point option).
   */
  class PadelScoreboard {
    constructor(options = {}) {
      this.goldenPoint = options.goldenPoint !== undefined ? !!options.goldenPoint : true;
      this.gamesToWin = options.gamesToWin || 2;
      this.reset();
    }

    reset() {
      this.points = { player: 0, ai: 0 };
      this.games = { player: 0, ai: 0 };
      this.server = "player";
      this.totalPointsInGame = 0;
      this.matchWinner = null;
    }

    getServeBox() {
      // Even points -> right (deuce) box; odd points -> left (ad) box
      return this.totalPointsInGame % 2 === 0 ? "right" : "left";
    }

    isGoldenPointNow() {
      return this.goldenPoint && this.points.player === 3 && this.points.ai === 3;
    }

    getDisplayPoints() {
      const labels = ["0", "15", "30", "40"];
      const p = this.points.player;
      const a = this.points.ai;
      if (p >= 3 && a >= 3) {
        if (this.goldenPoint) return { player: "40", ai: "40", status: "GOLDEN POINT" };
        if (p === a) return { player: "40", ai: "40", status: "DEUCE" };
        return p > a
          ? { player: "AD", ai: "40", status: "ADVANTAGE" }
          : { player: "40", ai: "AD", status: "ADVANTAGE" };
      }
      return {
        player: labels[Math.min(3, p)],
        ai: labels[Math.min(3, a)],
        status: this.goldenPoint ? "GOLDEN PT" : "STD DEUCE",
      };
    }

    /**
     * Awards a point to 'player' or 'ai'.
     * Returns { gameWonBy, matchWonBy, isGoldenPointNext }
     */
    awardPoint(winner) {
      if (this.matchWinner) return { gameWonBy: null, matchWonBy: this.matchWinner };
      const loser = winner === "player" ? "ai" : "player";
      this.points[winner] += 1;
      this.totalPointsInGame += 1;

      let gameWonBy = null;
      const pw = this.points[winner];
      const pl = this.points[loser];

      if (this.goldenPoint) {
        if (pw >= 4) gameWonBy = winner;
      } else {
        if (pw >= 4 && pw - pl >= 2) gameWonBy = winner;
      }

      if (gameWonBy) {
        this.games[gameWonBy] += 1;
        this.points.player = 0;
        this.points.ai = 0;
        this.totalPointsInGame = 0;
        this.server = this.server === "player" ? "ai" : "player";

        if (this.games[gameWonBy] >= this.gamesToWin) {
          this.matchWinner = gameWonBy;
        }
      }

      return {
        gameWonBy,
        matchWonBy: this.matchWinner,
        isGoldenPointNext: this.isGoldenPointNow(),
      };
    }
  }

  const PadelRules = {
    COURT,
    getNetHeight,
    getWallMaterial,
    isServeInDiagonalBox,
    applyWallBounce,
    solveTrajectoryVelocity,
    predictBallPath,
    PadelScoreboard,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PadelRules;
  } else {
    root.PadelRules = PadelRules;
  }
})(typeof window !== "undefined" ? window : globalThis);
