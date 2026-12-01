/**
 * Core game loop, physics, commutator-brush switching, stealth AI, and HUD controller
 * for Isotope Commutator.
 */
(function (global) {
  const { ARENA_WIDTH, ARENA_HEIGHT } = global.LevelCatalog;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const renderer = new global.LabRenderer(ARENA_WIDTH, ARENA_HEIGHT);
  const particles = new global.ParticleSystem(ARENA_WIDTH, ARENA_HEIGHT);
  const audio = global.IsotopeAudio;

  // HUD elements
  const hudLevelName = document.getElementById("hud-level-name");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudCores = document.getElementById("hud-cores");
  const hudAlertPct = document.getElementById("hud-alert-pct");
  const hudAlertFill = document.getElementById("hud-alert-fill");
  const hudSurface = document.getElementById("hud-surface");

  const btnMute = document.getElementById("btn-mute");
  const muteLabel = document.getElementById("mute-label");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");

  // Overlays
  const overlays = {
    start: document.getElementById("overlay-start"),
    pause: document.getElementById("overlay-pause"),
    clear: document.getElementById("overlay-level-clear"),
    win: document.getElementById("overlay-win"),
    lose: document.getElementById("overlay-lose"),
  };

  const clearStatsEl = document.getElementById("clear-stats");
  const winStatsEl = document.getElementById("win-stats");
  const loseStatsEl = document.getElementById("lose-stats");
  const loseReasonEl = document.getElementById("lose-reason");

  // Game State
  const state = {
    screen: "start", // start | playing | paused | clear | win | lose
    levelIndex: 0,
    level: null,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 11,
      facing: 0,
      surface: "standard",
    },
    time: 0,
    timeRemaining: 120,
    campaignScore: 0,
    levelScore: 0,
    alertLevel: 0,
    maxAlertThisLevel: 0,
    exitPowered: false,
    airlockCharge: 0,
    exitUnlocked: false,
    poweredRewards: new Set(),
    hoveredBrush: null,
    nearestBrush: null,
    mouse: {
      x: 0,
      y: 0,
      down: false,
      inside: false,
      clickedBrush: false,
    },
    keys: new Set(),
    keyNames: new Set(),
    lastSparkTime: 0,
    lastTrailTime: 0,
    lastTimestamp: 0,
  };

  function focusGameCanvas() {
    if (canvas && typeof canvas.focus === "function") {
      try {
        canvas.focus({ preventScroll: true });
      } catch (_) {
        canvas.focus();
      }
    }
  }

  function clearInputs() {
    state.keys.clear();
    state.keyNames.clear();
    state.mouse.down = false;
    state.mouse.clickedBrush = false;
  }

  function showOverlay(name) {
    Object.keys(overlays).forEach((k) => {
      overlays[k].classList.toggle("active", k === name);
    });
  }

  function loadLevel(index, keepCampaignScore = true) {
    state.levelIndex = index;
    state.level = global.LevelCatalog.createLevel(index);
    if (!keepCampaignScore) {
      state.campaignScore = 0;
    }
    state.levelScore = 0;
    state.timeRemaining = state.level.timeLimit;
    state.alertLevel = 0;
    state.maxAlertThisLevel = 0;
    state.exitPowered = false;
    state.airlockCharge = 0;
    state.exitUnlocked = false;
    state.poweredRewards = new Set();
    state.hoveredBrush = null;
    state.nearestBrush = null;

    state.player = {
      x: state.level.spawn.x,
      y: state.level.spawn.y,
      vx: 0,
      vy: 0,
      radius: 11,
      facing: 0,
      surface: "standard",
    };

    // Initialize drone starting coordinates
    for (const drone of state.level.drones) {
      drone.x = drone.waypoints[0].x;
      drone.y = drone.waypoints[0].y;
      drone.wpIndex = 1;
      drone.angle = Math.atan2(
        drone.waypoints[1].y - drone.waypoints[0].y,
        drone.waypoints[1].x - drone.waypoints[0].x
      );
    }

    for (const scanner of state.level.scanners) {
      scanner.currentAngle = scanner.baseAngle;
    }

    particles.reset();
    hudLevelName.textContent = state.level.code;
    updateHUD();
  }

  function startLevel(index, keepScore = true) {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    clearInputs();
    audio.init();
    loadLevel(index, keepScore);
    state.screen = "playing";
    btnPause.textContent = "PAUSE";
    showOverlay(null);
    focusGameCanvas();
  }

  function instantRestart() {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    clearInputs();
    audio.init();
    loadLevel(state.levelIndex, state.levelIndex > 0);
    state.screen = "playing";
    btnPause.textContent = "PAUSE";
    showOverlay(null);
    focusGameCanvas();
  }

  function togglePause() {
    clearInputs();
    if (state.screen === "playing") {
      state.screen = "paused";
      btnPause.textContent = "RESUME";
      showOverlay("pause");
    } else if (state.screen === "paused") {
      state.screen = "playing";
      btnPause.textContent = "PAUSE";
      showOverlay(null);
      focusGameCanvas();
    }
  }

  // Geometry / Angle Helpers
  function normalizeAngle(a) {
    let res = a % (Math.PI * 2);
    if (res < 0) res += Math.PI * 2;
    return res;
  }

  function angleDiff(a, b) {
    let d = normalizeAngle(a - b);
    if (d > Math.PI) d -= Math.PI * 2;
    return d;
  }

  function isAngleInArc(targetAngle, arcStart, arcSpan) {
    const start = normalizeAngle(arcStart);
    const target = normalizeAngle(targetAngle);
    const end = start + arcSpan;
    if (end <= Math.PI * 2) {
      return target >= start && target <= end;
    }
    return target >= start || target <= end - Math.PI * 2;
  }

  function getBrushWorldPos(comm, brush) {
    return {
      x: comm.x + Math.cos(brush.angle) * (comm.radius + 17),
      y: comm.y + Math.sin(brush.angle) * (comm.radius + 17),
    };
  }

  function findBrushAt(x, y, maxRadius = 28) {
    if (!state.level) return null;
    let best = null;
    let bestDist = maxRadius;
    for (const comm of state.level.commutators) {
      for (const brush of comm.brushes) {
        const pos = getBrushWorldPos(comm, brush);
        const d = Math.hypot(x - pos.x, y - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = { comm, brush, dist: d };
        }
      }
    }
    return best;
  }

  function findCommutatorAt(x, y) {
    if (!state.level) return null;
    for (const comm of state.level.commutators) {
      if (Math.hypot(x - comm.x, y - comm.y) <= comm.radius + 9) {
        return comm;
      }
    }
    return null;
  }

  function findNearestBrushToPlayer(maxDist = 115) {
    if (!state.level) return null;
    let best = null;
    let bestDist = maxDist;
    for (const comm of state.level.commutators) {
      for (const brush of comm.brushes) {
        const pos = getBrushWorldPos(comm, brush);
        const d = Math.hypot(state.player.x - pos.x, state.player.y - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = { comm, brush, dist: d };
        }
      }
    }
    return best;
  }

  function switchBrush(comm, targetBrush) {
    if (!comm || !targetBrush) return;
    if (comm.exclusive) {
      if (targetBrush.engaged) {
        targetBrush.engaged = false;
        comm.activeBrushId = null;
      } else {
        for (const b of comm.brushes) {
          b.engaged = b.id === targetBrush.id;
        }
        comm.activeBrushId = targetBrush.id;
      }
    } else {
      targetBrush.engaged = !targetBrush.engaged;
    }

    const pos = getBrushWorldPos(comm, targetBrush);
    particles.emitSpark(pos.x, pos.y, targetBrush.color, 12);
    audio.playBrushSwitch(targetBrush.engaged);
  }

  function cycleCommutator(comm) {
    if (!comm || !comm.brushes.length) return;
    const brushes = comm.brushes;
    const activeIdx = brushes.findIndex((b) => b.engaged);
    const nextIdx = activeIdx + 1;
    if (nextIdx >= brushes.length) {
      for (const b of brushes) b.engaged = false;
      comm.activeBrushId = null;
      const pos = getBrushWorldPos(comm, brushes[Math.max(0, activeIdx)]);
      particles.emitSpark(pos.x, pos.y, "#94a3b8", 8);
      audio.playBrushSwitch(false);
    } else {
      switchBrush(comm, brushes[nextIdx]);
    }
  }

  function cycleNearestCommutator() {
    if (!state.level || state.screen !== "playing") return;
    let nearestComm = null;
    let bestDist = 128;
    for (const comm of state.level.commutators) {
      const d = Math.hypot(state.player.x - comm.x, state.player.y - comm.y);
      if (d < bestDist) {
        bestDist = d;
        nearestComm = comm;
      }
    }
    cycleCommutator(nearestComm);
  }

  // Physics & Collision
  function determineSurface(x, y) {
    for (const z of state.level.zones) {
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
        return z.type;
      }
    }
    return "standard";
  }

  function resolveCircleRect(px, py, r, rect) {
    const closestX = Math.max(rect.x, Math.min(px, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(py, rect.y + rect.h));
    const dx = px - closestX;
    const dy = py - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= r * r) return null;

    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const overlap = r - dist;
      return { nx: dx / dist, ny: dy / dist, overlap };
    }
    // Fallback if center is inside rect
    const leftPen = px - rect.x;
    const rightPen = rect.x + rect.w - px;
    const topPen = py - rect.y;
    const bottomPen = rect.y + rect.h - py;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) return { nx: -1, ny: 0, overlap: r + leftPen };
    if (minPen === rightPen) return { nx: 1, ny: 0, overlap: r + rightPen };
    if (minPen === topPen) return { nx: 0, ny: -1, overlap: r + topPen };
    return { nx: 0, ny: 1, overlap: r + bottomPen };
  }

  function distPointToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function isDirectionActive(codes, names) {
    for (const c of codes) {
      if (state.keys.has(c)) return true;
    }
    for (const n of names) {
      if (state.keyNames.has(n)) return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    const p = state.player;
    p.surface = determineSurface(p.x, p.y);

    let ax = 0;
    let ay = 0;

    if (isDirectionActive(["KeyW", "ArrowUp"], ["w", "arrowup"])) ay -= 1;
    if (isDirectionActive(["KeyS", "ArrowDown"], ["s", "arrowdown"])) ay += 1;
    if (isDirectionActive(["KeyA", "ArrowLeft"], ["a", "arrowleft"])) ax -= 1;
    if (isDirectionActive(["KeyD", "ArrowRight"], ["d", "arrowright"])) ax += 1;

    // Mouse steering when holding mouse button on arena floor
    if (ax === 0 && ay === 0 && state.mouse.down && !state.mouse.clickedBrush) {
      const mdx = state.mouse.x - p.x;
      const mdy = state.mouse.y - p.y;
      const md = Math.hypot(mdx, mdy);
      if (md > 10) {
        ax = mdx / md;
        ay = mdy / md;
      }
    }

    const inputMag = Math.hypot(ax, ay);
    if (inputMag > 0) {
      ax /= inputMag;
      ay /= inputMag;
    }

    if (p.surface === "zero") {
      // Zero-friction Cryo MagLev: near-zero drag, long momentum glide
      const accel = 440;
      const damping = 0.08;
      const maxSpeed = 255;
      p.vx += ax * accel * dt;
      p.vy += ay * accel * dt;
      const dampFactor = Math.exp(-damping * dt);
      p.vx *= dampFactor;
      p.vy *= dampFactor;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxSpeed) {
        p.vx = (p.vx / speed) * maxSpeed;
        p.vy = (p.vy / speed) * maxSpeed;
      }
    } else {
      // Standard & High-Friction Ceramic: smooth, responsive steering toward target velocity
      const isHigh = p.surface === "high";
      const maxSpeed = isHigh ? 168 : 215;
      const accel = isHigh ? 1750 : 1450;
      const releaseDamping = isHigh ? 18.0 : 9.5;

      if (inputMag > 0) {
        const targetVx = ax * maxSpeed;
        const targetVy = ay * maxSpeed;
        const dvx = targetVx - p.vx;
        const dvy = targetVy - p.vy;
        const dvDist = Math.hypot(dvx, dvy);
        const maxStep = accel * dt;
        if (dvDist <= maxStep) {
          p.vx = targetVx;
          p.vy = targetVy;
        } else {
          p.vx += (dvx / dvDist) * maxStep;
          p.vy += (dvy / dvDist) * maxStep;
        }
      } else {
        const dampFactor = Math.exp(-releaseDamping * dt);
        p.vx *= dampFactor;
        p.vy *= dampFactor;
        if (Math.hypot(p.vx, p.vy) < 2) {
          p.vx = 0;
          p.vy = 0;
        }
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Wall collisions with smooth tangential sliding
    for (const wall of state.level.walls) {
      const hit = resolveCircleRect(p.x, p.y, p.radius, wall);
      if (hit) {
        p.x += hit.nx * hit.overlap;
        p.y += hit.ny * hit.overlap;
        const vn = p.vx * hit.nx + p.vy * hit.ny;
        if (vn < 0) {
          p.vx -= vn * hit.nx;
          p.vy -= vn * hit.ny;
        }
      }
    }

    // Particle trails
    const finalSpeed = Math.hypot(p.vx, p.vy);
    if (state.time - state.lastTrailTime > 0.025) {
      particles.addTrailPoint(p.x, p.y, finalSpeed, p.surface);
      if (finalSpeed > 90 && Math.random() < 0.45) {
        particles.emitMotionMote(p.x, p.y, p.vx, p.vy, p.surface);
      }
      state.lastTrailTime = state.time;
    }
  }

  function updateCommutatorsAndCircuits(dt) {
    const level = state.level;

    // Track previous gate states to play subtle open/close audio
    const prevGateOpen = new Map(level.gates.map((g) => [g.id, g.charge > 0.15]));

    // Decay charges first
    for (const g of level.gates) {
      g.charge = Math.max(0, g.charge - dt / g.holdTime);
    }
    for (const s of level.scanners) {
      s.suppressedCharge = Math.max(0, s.suppressedCharge - dt / s.holdTime);
    }
    for (const d of level.drones) {
      d.suppressedCharge = Math.max(0, d.suppressedCharge - dt / d.holdTime);
    }
    state.airlockCharge = Math.max(0, state.airlockCharge - dt / 4.2);

    // Rotate commutators and evaluate brush contacts
    for (const comm of level.commutators) {
      comm.angle = normalizeAngle(comm.angle + comm.speed * dt);

      for (const brush of comm.brushes) {
        let conducting = false;
        if (brush.engaged) {
          for (const arc of comm.arcs) {
            if (isAngleInArc(brush.angle, comm.angle + arc.start, arc.span)) {
              conducting = true;
              break;
            }
          }
        }
        brush.isConducting = conducting;

        if (conducting) {
          // Occasional contact arc sparks
          if (state.time - state.lastSparkTime > 0.11 && Math.random() < 0.5) {
            const tipX = comm.x + Math.cos(brush.angle) * (comm.radius + 2);
            const tipY = comm.y + Math.sin(brush.angle) * (comm.radius + 2);
            particles.emitSpark(tipX, tipY, "#fde047", 2);
            state.lastSparkTime = state.time;
          }

          // Energize linked target
          if (brush.targetType === "gate") {
            const gate = level.gates.find((g) => g.id === brush.targetId);
            if (gate) gate.charge = Math.min(1, gate.charge + dt * 4.5);
          } else if (brush.targetType === "scanner") {
            const sc = level.scanners.find((s) => s.id === brush.targetId);
            if (sc) sc.suppressedCharge = Math.min(1, sc.suppressedCharge + dt * 4.5);
          } else if (brush.targetType === "drone") {
            const dr = level.drones.find((d) => d.id === brush.targetId);
            if (dr) dr.suppressedCharge = Math.min(1, dr.suppressedCharge + dt * 4.5);
          } else if (brush.targetType === "airlock") {
            state.airlockCharge = Math.min(1, state.airlockCharge + dt * 4.5);
          }

          // Award first-time circuit routing score
          if (!state.poweredRewards.has(brush.id)) {
            state.poweredRewards.add(brush.id);
            state.levelScore += 50;
          }
        }
      }
    }

    // Update conduit energized visual flags
    for (const wire of level.conduits) {
      wire.isEnergized = wire.brushRef.isConducting;
    }

    // Check gate state transitions for sound
    for (const g of level.gates) {
      const nowOpen = g.charge > 0.15;
      if (nowOpen !== prevGateOpen.get(g.id)) {
        audio.playGateToggle(nowOpen);
      }
    }

    state.exitPowered = !level.exit.requiresPower || state.airlockCharge > 0.15;
    const allCollected = level.isotopes.every((iso) => iso.collected);
    state.exitUnlocked = allCollected && state.exitPowered;
  }

  function updateStealthAndHazards(dt) {
    const level = state.level;
    const p = state.player;

    // 1. Check active Laser Gate collisions
    for (const gate of level.gates) {
      const isDisabled = gate.charge > 0.15;
      if (!isDisabled) {
        const d = distPointToSegment(p.x, p.y, gate.x1, gate.y1, gate.x2, gate.y2);
        if (d < p.radius * 0.78 + 3) {
          particles.emitBurst(p.x, p.y, "#f43f5e", 26, 180, 0.65);
          triggerLose(`Vaporized by Active Laser Gate ${gate.label}. Route commutator power to disable it first.`);
          return;
        }
      }
    }

    // 2. Update Scanners & Patrol Drones + Check Line-of-Sight Detection
    let spotted = false;

    for (const sc of level.scanners) {
      if (sc.suppressedCharge <= 0.15) {
        sc.currentAngle = sc.baseAngle + Math.sin(state.time * sc.speed + sc.phase) * sc.sweepAmp;
        if (isPlayerInCone(sc.x, sc.y, sc.currentAngle, sc.fov, sc.range, p, level.walls)) {
          spotted = true;
        }
      }
    }

    for (const dr of level.drones) {
      if (dr.suppressedCharge <= 0.15) {
        const target = dr.waypoints[dr.wpIndex];
        const dx = target.x - dr.x;
        const dy = target.y - dr.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) {
          dr.wpIndex = (dr.wpIndex + 1) % dr.waypoints.length;
        } else {
          const step = Math.min(dist, dr.speed * dt);
          dr.x += (dx / dist) * step;
          dr.y += (dy / dist) * step;
          dr.angle = Math.atan2(dy, dx);
        }
        if (isPlayerInCone(dr.x, dr.y, dr.angle, dr.fov, dr.range, p, level.walls)) {
          spotted = true;
        }
      }
    }

    if (spotted) {
      state.alertLevel = Math.min(1, state.alertLevel + dt * 0.88);
      state.maxAlertThisLevel = Math.max(state.maxAlertThisLevel, state.alertLevel);
      audio.playAlertTick(state.alertLevel);
      if (state.alertLevel >= 1) {
        particles.emitBurst(p.x, p.y, "#f43f5e", 28, 170, 0.7);
        triggerLose("Security Scanner Lock-On reached 100%. Use pillars or brush-jamming to stay unseen.");
        return;
      }
    } else {
      state.alertLevel = Math.max(0, state.alertLevel - dt * 0.42);
    }

    // 3. Collect Isotope Cores
    for (const iso of level.isotopes) {
      if (!iso.collected && Math.hypot(p.x - iso.x, p.y - iso.y) < p.radius + 14) {
        iso.collected = true;
        state.levelScore += 250;
        particles.emitBurst(iso.x, iso.y, "#34d399", 22, 145, 0.55);
        audio.playIsotopePickup();
      }
    }

    // 4. Check Exit Airlock
    if (state.exitUnlocked) {
      const ex = level.exit;
      if (Math.hypot(p.x - ex.x, p.y - ex.y) < ex.radius - 2) {
        triggerLevelWin();
      }
    }
  }

  function isPlayerInCone(ox, oy, coneAngle, fov, range, player, walls) {
    const dx = player.x - ox;
    const dy = player.y - oy;
    const dist = Math.hypot(dx, dy);
    if (dist > range - player.radius * 0.3) return false;
    const angleToPlayer = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(angleToPlayer, coneAngle)) > fov * 0.5) return false;
    return global.GeometryUtils.hasLineOfSight(ox, oy, player.x, player.y, walls);
  }

  function triggerLevelWin() {
    clearInputs();
    audio.playWin();
    const timeBonus = Math.round(state.timeRemaining * 8);
    const stealthBonus = Math.round((1 - state.maxAlertThisLevel) * 400);
    const clearBonus = 500;
    const totalEarned = state.levelScore + clearBonus + timeBonus + stealthBonus;
    state.campaignScore += totalEarned;

    const stealthLabel =
      state.maxAlertThisLevel < 0.05
        ? "GHOST (0%)"
        : state.maxAlertThisLevel < 0.5
        ? "OPERATIVE"
        : "COMPROMISED";

    const statsHtml = `
      <div class="stat-box"><span class="label">SECTOR CLEAR</span><span class="val">+${clearBonus}</span></div>
      <div class="stat-box"><span class="label">CORES &amp; CIRCUITS</span><span class="val">+${state.levelScore}</span></div>
      <div class="stat-box"><span class="label">TIME BONUS</span><span class="val">+${timeBonus}</span></div>
      <div class="stat-box"><span class="label">STEALTH (${stealthLabel})</span><span class="val">+${stealthBonus}</span></div>
    `;

    if (state.levelIndex < global.LevelCatalog.count() - 1) {
      state.screen = "clear";
      clearStatsEl.innerHTML = statsHtml;
      showOverlay("clear");
    } else {
      state.screen = "win";
      const rank = state.campaignScore >= 3600 ? "S" : state.campaignScore >= 2900 ? "A" : state.campaignScore >= 2200 ? "B" : "C";
      winStatsEl.innerHTML =
        statsHtml +
        `<div class="stat-box"><span class="label">FINAL SCORE</span><span class="val">${state.campaignScore}</span></div>
         <div class="stat-box"><span class="label">LAB RANK</span><span class="val">${rank}</span></div>`;
      showOverlay("win");
    }
    updateHUD();
  }

  function triggerLose(reason) {
    clearInputs();
    state.screen = "lose";
    audio.playLose();
    loseReasonEl.textContent = reason;
    const collected = state.level.isotopes.filter((i) => i.collected).length;
    const total = state.level.isotopes.length;
    loseStatsEl.innerHTML = `
      <div class="stat-box"><span class="label">SECTOR</span><span class="val">0${state.levelIndex + 1}</span></div>
      <div class="stat-box"><span class="label">SCORE</span><span class="val">${state.campaignScore + state.levelScore}</span></div>
      <div class="stat-box"><span class="label">ISOTOPES</span><span class="val">${collected} / ${total}</span></div>
      <div class="stat-box"><span class="label">TIME LEFT</span><span class="val">${formatTime(state.timeRemaining)}</span></div>
    `;
    showOverlay("lose");
    updateHUD();
  }

  function formatTime(secs) {
    const clamped = Math.max(0, Math.ceil(secs));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateHUD() {
    if (!state.level) return;
    const totalScore = state.campaignScore + state.levelScore;
    hudScore.textContent = String(totalScore).padStart(4, "0");

    hudTimer.textContent = formatTime(state.timeRemaining);
    hudTimer.classList.toggle("danger", state.timeRemaining <= 20);
    hudTimer.classList.toggle("amber", state.timeRemaining > 20);

    const collected = state.level.isotopes.filter((i) => i.collected).length;
    hudCores.textContent = `${collected} / ${state.level.isotopes.length}`;

    const pct = Math.round(state.alertLevel * 100);
    hudAlertPct.textContent = `${pct}%`;
    hudAlertFill.style.width = `${pct}%`;

    const surf = state.player.surface;
    hudSurface.className = "surface-badge" + (surf === "zero" ? " zero" : surf === "high" ? " high" : "");
    hudSurface.textContent =
      surf === "zero" ? "0-FRIC CRYO" : surf === "high" ? "HI-FRIC GRIP" : "STANDARD";
  }

  function updateHoverAndNearest() {
    const hoverHit = state.mouse.inside ? findBrushAt(state.mouse.x, state.mouse.y, 26) : null;
    state.hoveredBrush = hoverHit ? hoverHit.brush : null;

    const nearHit = findNearestBrushToPlayer(115);
    state.nearestBrush = nearHit ? nearHit.brush : null;
  }

  function tick(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;

    if (state.screen === "playing") {
      state.time += dt;
      state.timeRemaining -= dt;

      if (state.timeRemaining <= 0) {
        state.timeRemaining = 0;
        triggerLose("Containment Timer Expired — Cyclotron Core Destabilized.");
      } else {
        updatePlayer(dt);
        updateCommutatorsAndCircuits(dt);
        updateStealthAndHazards(dt);
        particles.update(dt, state.time);
        updateHoverAndNearest();
        updateHUD();
      }
    } else {
      // Keep gentle ambient cyclotron background motion when in start/menu screens
      state.time += dt * 0.45;
      particles.update(dt * 0.45, state.time);
    }

    renderer.render(ctx, state);
    requestAnimationFrame(tick);
  }

  // Coordinate Conversion for Responsive Canvas
  function getCanvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    const contentW = canvas.clientWidth || rect.width;
    const contentH = canvas.clientHeight || rect.height;
    const scaleX = ARENA_WIDTH / contentW;
    const scaleY = ARENA_HEIGHT / contentH;
    return {
      x: (evt.clientX - rect.left - canvas.clientLeft) * scaleX,
      y: (evt.clientY - rect.top - canvas.clientTop) * scaleY,
    };
  }

  // Input Listeners
  const PREVENT_SCROLL_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);
  const PREVENT_SCROLL_KEYS = new Set([
    "arrowup",
    "arrowdown",
    "arrowleft",
    "arrowright",
    " ",
    "spacebar",
  ]);

  function handleKeyDown(e) {
    const keyLower = (e.key || "").toLowerCase();
    if (PREVENT_SCROLL_CODES.has(e.code) || PREVENT_SCROLL_KEYS.has(keyLower)) {
      e.preventDefault();
    }

    if (e.code) state.keys.add(e.code);
    if (keyLower) state.keyNames.add(keyLower);

    if (e.code === "KeyR" || keyLower === "r") {
      if (state.screen !== "start") {
        instantRestart();
      }
      return;
    }
    if (e.code === "KeyP" || keyLower === "p" || e.code === "Escape" || keyLower === "escape") {
      if (state.screen === "playing" || state.screen === "paused") {
        togglePause();
      }
      return;
    }
    if (e.code === "KeyM" || keyLower === "m") {
      const muted = audio.toggleMute();
      muteLabel.textContent = muted ? "SFX: OFF" : "SFX: ON";
      return;
    }
    if (
      (e.code === "Space" || keyLower === " " || e.code === "KeyE" || keyLower === "e") &&
      state.screen === "playing" &&
      !e.repeat
    ) {
      audio.init();
      cycleNearestCommutator();
    }
  }

  function handleKeyUp(e) {
    const keyLower = (e.key || "").toLowerCase();
    if (e.code) state.keys.delete(e.code);
    if (keyLower) state.keyNames.delete(keyLower);
  }

  window.addEventListener("keydown", handleKeyDown, { passive: false });
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", clearInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInputs();
  });

  canvas.addEventListener("mousemove", (e) => {
    const pt = getCanvasCoords(e);
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.inside = true;
    const hit = findBrushAt(pt.x, pt.y, 28) || findCommutatorAt(pt.x, pt.y);
    canvas.style.cursor = hit ? "pointer" : "crosshair";
  });

  canvas.addEventListener("mouseleave", () => {
    state.mouse.inside = false;
    state.mouse.down = false;
  });

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    focusGameCanvas();
    audio.init();
    const pt = getCanvasCoords(e);
    state.mouse.x = pt.x;
    state.mouse.y = pt.y;
    state.mouse.down = true;

    if (state.screen === "playing") {
      const hit = findBrushAt(pt.x, pt.y, 28);
      if (hit) {
        state.mouse.clickedBrush = true;
        switchBrush(hit.comm, hit.brush);
      } else {
        const commHit = findCommutatorAt(pt.x, pt.y);
        if (commHit) {
          state.mouse.clickedBrush = true;
          cycleCommutator(commHit);
        } else {
          state.mouse.clickedBrush = false;
        }
      }
    }
  });

  window.addEventListener("mouseup", () => {
    state.mouse.down = false;
    state.mouse.clickedBrush = false;
  });

  // UI Button Bindings
  document.getElementById("btn-start").addEventListener("click", () => startLevel(0, false));
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", instantRestart);
  document.getElementById("btn-next-level").addEventListener("click", () => startLevel(1, true));
  document.getElementById("btn-replay-level").addEventListener("click", instantRestart);
  document.getElementById("btn-win-restart").addEventListener("click", () => startLevel(0, false));
  document.getElementById("btn-lose-retry").addEventListener("click", instantRestart);
  document.getElementById("btn-lose-reset-all").addEventListener("click", () => startLevel(0, false));

  btnRestart.addEventListener("click", () => {
    if (state.screen === "start") startLevel(0, false);
    else instantRestart();
  });

  btnPause.addEventListener("click", () => {
    if (state.screen === "playing" || state.screen === "paused") {
      togglePause();
    }
  });

  btnMute.addEventListener("click", () => {
    audio.init();
    const muted = audio.toggleMute();
    muteLabel.textContent = muted ? "SFX: OFF" : "SFX: ON";
    btnMute.blur();
    if (state.screen === "playing") focusGameCanvas();
  });

  // Expose read-only state hook for verification and debugging
  global.IsotopeGame = {
    getState: () => ({
      screen: state.screen,
      levelIndex: state.levelIndex,
      player: { ...state.player },
      keys: Array.from(state.keys),
    }),
  };

  // Initialize Level 1 behind start screen and launch loop
  loadLevel(0, false);
  showOverlay("start");
  requestAnimationFrame(tick);
})(window);
