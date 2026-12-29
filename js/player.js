/* G0841 Isotope Commutator — Controllable Player Physics & Collision Detection */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  const BOUNDS = {
    minX: 28,
    maxX: 572,
    minY: 36,
    maxY: 564,
    chamfer: 22, // matches inner containment wall chamfer
    coreX: 300,
    coreY: 300,
    coreRadius: 27,
    interactRadius: 62,
  };

  const BRUSH_PHYSICS = {
    high: { speedMax: 185, accel: 1380, friction: 11.5 },
    zero: { speedMax: 258, accel: 940, friction: 0.95 },
  };

  function createPlayer(spawn) {
    const x = spawn ? spawn.x : 116;
    const y = spawn ? spawn.y : 484;
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      radius: 12,
      angle: -Math.PI / 4, // facing cyclotron core
      brushMode: "high", // 'high' | 'zero'
      speedMax: BRUSH_PHYSICS.high.speedMax,
      accel: BRUSH_PHYSICS.high.accel,
      friction: BRUSH_PHYSICS.high.friction,
      stridePhase: 0,
      moving: false,
      collided: false,
      collisionFlash: 0, // 0..1 visual bump feedback
      lastBumpTime: 0,
      nearbyOpId: null,
      trail: [],
      hazardNodes: [], // { x, y, age, solidAt, maxAge, r }
      lastDropX: x,
      lastDropY: y,
      stealthActive: false,
      stealthEnergy: 100, // 0..100
      keys: {
        up: false,
        down: false,
        left: false,
        right: false,
      },
    };
  }

  function setBrushMode(player, mode) {
    const next = mode === "zero" ? "zero" : "high";
    const phys = BRUSH_PHYSICS[next];
    player.brushMode = next;
    player.speedMax = phys.speedMax;
    player.accel = phys.accel;
    player.friction = phys.friction;
  }

  function resetPlayer(player, spawn) {
    player.x = spawn ? spawn.x : 116;
    player.y = spawn ? spawn.y : 484;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 4;
    player.stridePhase = 0;
    player.moving = false;
    player.collided = false;
    player.collisionFlash = 0;
    player.nearbyOpId = null;
    player.trail = [];
    player.hazardNodes = [];
    player.lastDropX = player.x;
    player.lastDropY = player.y;
    player.stealthActive = false;
    player.stealthEnergy = 100;
    player.keys.up = false;
    player.keys.down = false;
    player.keys.left = false;
    player.keys.right = false;
  }

  function clearKeys(player) {
    player.keys.up = false;
    player.keys.down = false;
    player.keys.left = false;
    player.keys.right = false;
  }

  function setKey(player, code, isDown) {
    switch (code) {
      case "KeyW":
      case "ArrowUp":
        player.keys.up = isDown;
        return true;
      case "KeyS":
      case "ArrowDown":
        player.keys.down = isDown;
        return true;
      case "KeyA":
      case "ArrowLeft":
        player.keys.left = isDown;
        return true;
      case "KeyD":
      case "ArrowRight":
        player.keys.right = isDown;
        return true;
      default:
        return false;
    }
  }

  function normalizeAngleDiff(target, current) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  /**
   * Resolves player-vs-circle obstacle collisions with clean tangential sliding.
   */
  function resolveCircleObstacle(player, ox, oy, oRadius) {
    const dx = player.x - ox;
    const dy = player.y - oy;
    const dist = Math.hypot(dx, dy);
    const minDist = player.radius + oRadius;

    if (dist < minDist) {
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      player.x = ox + nx * minDist;
      player.y = oy + ny * minDist;

      // Remove inward normal velocity component so player slides cleanly
      const vn = player.vx * nx + player.vy * ny;
      if (vn < 0) {
        player.vx -= vn * nx;
        player.vy -= vn * ny;
      }
      return true;
    }
    return false;
  }

  /**
   * Resolves outer laboratory containment walls including 45-degree corner chamfers.
   */
  function resolveContainmentBounds(player) {
    let hit = false;
    const r = player.radius;

    // Straight walls
    if (player.x < BOUNDS.minX + r) {
      player.x = BOUNDS.minX + r;
      if (player.vx < 0) player.vx = 0;
      hit = true;
    } else if (player.x > BOUNDS.maxX - r) {
      player.x = BOUNDS.maxX - r;
      if (player.vx > 0) player.vx = 0;
      hit = true;
    }

    if (player.y < BOUNDS.minY + r) {
      player.y = BOUNDS.minY + r;
      if (player.vy < 0) player.vy = 0;
      hit = true;
    } else if (player.y > BOUNDS.maxY - r) {
      player.y = BOUNDS.maxY - r;
      if (player.vy > 0) player.vy = 0;
      hit = true;
    }

    // Diagonal corner chamfers
    const limit = BOUNDS.chamfer + r * 0.72;
    const corners = [
      { cx: BOUNDS.minX, cy: BOUNDS.minY, nx: 0.7071, ny: 0.7071 },
      { cx: BOUNDS.maxX, cy: BOUNDS.minY, nx: -0.7071, ny: 0.7071 },
      { cx: BOUNDS.minX, cy: BOUNDS.maxY, nx: 0.7071, ny: -0.7071 },
      { cx: BOUNDS.maxX, cy: BOUNDS.maxY, nx: -0.7071, ny: -0.7071 },
    ];

    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      const d = (player.x - c.cx) * c.nx + (player.y - c.cy) * c.ny;
      if (d < limit) {
        const push = limit - d;
        player.x += c.nx * push;
        player.y += c.ny * push;
        const vn = player.vx * c.nx + player.vy * c.ny;
        if (vn < 0) {
          player.vx -= vn * c.nx;
          player.vy -= vn * c.ny;
        }
        hit = true;
      }
    }

    return hit;
  }

  function getLevelObstacles(level) {
    const obstacles = [
      { id: "core", x: BOUNDS.coreX, y: BOUNDS.coreY, r: BOUNDS.coreRadius },
    ];
    if (!level || !level.chambers) return obstacles;

    const socketR = level.chambers.length >= 8 ? 36 : 44;
    for (let i = 0; i < level.chambers.length; i++) {
      const ch = level.chambers[i];
      obstacles.push({ id: ch.label, x: ch.x, y: ch.y, r: socketR });
    }
    if (Array.isArray(level.obstacles)) {
      for (let i = 0; i < level.obstacles.length; i++) {
        const ob = level.obstacles[i];
        obstacles.push({ id: ob.id || "OBS-" + i, x: ob.x, y: ob.y, r: ob.r });
      }
    }
    return obstacles;
  }

  function findNearbyOperator(player, level) {
    if (!level || !level.operators) return null;
    let bestId = null;
    let bestDist = BOUNDS.interactRadius;

    for (let i = 0; i < level.operators.length; i++) {
      const op = level.operators[i];
      let tx = null;
      let ty = null;

      if (op.kind === "rotate" && op.ui) {
        tx = op.ui.x;
        ty = op.ui.y;
      } else if (op.pairs && op.pairs.length) {
        const cA = level.chambers[op.pairs[0][0]];
        const cB = level.chambers[op.pairs[0][1]];
        if (cA && cB) {
          tx = (cA.x + cB.x) / 2;
          ty = (cA.y + cB.y) / 2 + (op.ui && op.ui.offsetY ? op.ui.offsetY : 0);
        }
      }

      if (tx === null || ty === null) continue;
      const dist = Math.hypot(player.x - tx, player.y - ty);
      if (dist <= bestDist) {
        bestDist = dist;
        bestId = op.id;
      }
    }

    return bestId;
  }

  function getZoneFrictionMode(player, level) {
    if (!level || !Array.isArray(level.frictionZones)) return null;
    for (let i = 0; i < level.frictionZones.length; i++) {
      const z = level.frictionZones[i];
      if (player.x >= z.x && player.x <= z.x + z.w && player.y >= z.y && player.y <= z.y + z.h) {
        return z.mode;
      }
    }
    return null;
  }

  function stepPlayer(player, dt, level, nowMs) {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);

    // Alternating room friction zones override movement physics when present
    const zoneMode = getZoneFrictionMode(player, level);
    const effectiveMode = zoneMode || player.brushMode;
    const phys = BRUSH_PHYSICS[effectiveMode] || BRUSH_PHYSICS.high;
    player.speedMax = phys.speedMax;
    player.accel = phys.accel;
    player.friction = phys.friction;
    player.effectiveMode = effectiveMode;

    // Input direction vector
    let ix = (player.keys.right ? 1 : 0) - (player.keys.left ? 1 : 0);
    let iy = (player.keys.down ? 1 : 0) - (player.keys.up ? 1 : 0);
    const hasInput = ix !== 0 || iy !== 0;

    if (hasInput) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      player.vx += ix * player.accel * clampedDt;
      player.vy += iy * player.accel * clampedDt;
    }

    // Apply damping / friction (near-zero glide inertia in zero-friction mode)
    const inputDamp = effectiveMode === "zero" ? 0.18 : 0.42;
    const damp = Math.exp(-player.friction * (hasInput ? inputDamp : 1) * clampedDt);
    player.vx *= damp;
    player.vy *= damp;

    // Clamp max velocity
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > player.speedMax) {
      const scale = player.speedMax / spd;
      player.vx *= scale;
      player.vy *= scale;
    } else if (!hasInput && spd < 3) {
      player.vx = 0;
      player.vy = 0;
    }

    // Integrate position
    player.x += player.vx * clampedDt;
    player.y += player.vy * clampedDt;

    // Resolve collisions (walls, RF core, collector sockets)
    let hit = resolveContainmentBounds(player);
    const obstacles = getLevelObstacles(level);
    for (let i = 0; i < obstacles.length; i++) {
      if (resolveCircleObstacle(player, obstacles[i].x, obstacles[i].y, obstacles[i].r)) {
        hit = true;
      }
    }

    // Update Stealth energy & suppress/phase-through decaying particle obstacles
    if (player.stealthActive) {
      player.stealthEnergy = Math.max(0, player.stealthEnergy - 28 * clampedDt);
      if (player.stealthEnergy <= 0) {
        player.stealthActive = false;
      }
    } else {
      player.stealthEnergy = Math.min(100, player.stealthEnergy + 18 * clampedDt);
    }

    // Drop decaying particle trail nodes when moving outside Stealth (advanced timing in Level 3)
    const isAdv = Boolean(level && level.id >= 3);
    const dropDist = isAdv ? 22 : 26;
    if (!player.stealthActive && Math.hypot(player.x - player.lastDropX, player.y - player.lastDropY) >= dropDist) {
      player.hazardNodes.push({
        x: player.x,
        y: player.y,
        age: 0,
        solidAt: isAdv ? 1.05 : 1.4,
        maxAge: isAdv ? 11.0 : 8.5,
        r: isAdv ? 12 : 10,
      });
      player.lastDropX = player.x;
      player.lastDropY = player.y;
      if (player.hazardNodes.length > (isAdv ? 34 : 28)) player.hazardNodes.shift();
    }

    // Age trail nodes and collide with crystallized obstacles (unless in Stealth)
    for (let i = player.hazardNodes.length - 1; i >= 0; i--) {
      const node = player.hazardNodes[i];
      node.age += clampedDt;
      if (node.age >= node.maxAge) {
        player.hazardNodes.splice(i, 1);
        continue;
      }
      if (!player.stealthActive && node.age >= node.solidAt) {
        if (resolveCircleObstacle(player, node.x, node.y, node.r)) {
          hit = true;
        }
      }
    }

    // Second pass against outer bounds in case a socket push nudged edge
    if (resolveContainmentBounds(player)) {
      hit = true;
    }

    player.collided = hit;
    if (hit && nowMs - player.lastBumpTime > 120) {
      player.collisionFlash = 1;
      player.lastBumpTime = nowMs;
    }
    if (player.collisionFlash > 0) {
      player.collisionFlash = Math.max(0, player.collisionFlash - clampedDt * 4.5);
    }

    // Update facing & stride animation
    const finalSpd = Math.hypot(player.vx, player.vy);
    player.moving = finalSpd > 8;
    if (player.moving) {
      const targetAngle = Math.atan2(player.vy, player.vx);
      player.angle += normalizeAngleDiff(targetAngle, player.angle) * Math.min(1, clampedDt * 14);
      player.stridePhase += finalSpd * clampedDt * 0.14;
    }

    // Update nearest interactable commutator operator
    player.nearbyOpId = findNearbyOperator(player, level);

    // Update fading glide trail (visible in zero-friction mag-lev mode)
    if (effectiveMode === "zero" && finalSpd > 26) {
      player.trail.push({ x: player.x, y: player.y, alpha: 0.72 });
      if (player.trail.length > 18) player.trail.shift();
    }
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].alpha -= clampedDt * 2.2;
      if (player.trail[i].alpha <= 0) player.trail.splice(i, 1);
    }

    return player;
  }

  G0841.player = {
    BOUNDS: BOUNDS,
    BRUSH_PHYSICS: BRUSH_PHYSICS,
    createPlayer: createPlayer,
    setBrushMode: setBrushMode,
    resetPlayer: resetPlayer,
    clearKeys: clearKeys,
    setKey: setKey,
    stepPlayer: stepPlayer,
    getLevelObstacles: getLevelObstacles,
    findNearbyOperator: findNearbyOperator,
  };
})(window);
