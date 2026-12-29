/* G0841 Isotope Commutator — High-DPI 2D Canvas Cyclotron Containment Renderer */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  const LOGICAL_SIZE = 600;
  const CX = 300;
  const CY = 300;
  const MONO = '"Cascadia Code", "JetBrains Mono", Consolas, monospace';

  const ctxState = {
    canvas: null,
    ctx: null,
    dpr: 1,
    level: null,
    chambers: [],
    options: {},
    handlers: {},
    hitTargets: [], // { opId, x, y, w, h, lineA?, lineB? }
    hoveredOpId: null,
    rafId: null,
    startTime: performance.now(),
    lastFrameMs: performance.now(),
    player: null,
    rotors: {}, // { [ringId]: { angle, vel } }
    anim: null, // { op, prevChambers, startMs, duration }
    solvePulseStart: 0,
    lastSolved: false,
    eventsBound: false,
    resizeObserver: null,
  };

  function setupCanvas(canvas) {
    if (ctxState.canvas !== canvas) {
      ctxState.canvas = canvas;
      ctxState.ctx = canvas.getContext("2d");
      ctxState.eventsBound = false;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssSize = rect.width > 60 ? Math.min(rect.width, 600) : 560;
    const targetW = Math.round(cssSize * dpr);
    const targetH = Math.round(cssSize * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctxState.dpr = targetW / LOGICAL_SIZE;

    if (!ctxState.eventsBound) {
      bindCanvasEvents(canvas);
      ctxState.eventsBound = true;
    }

    if (!ctxState.rafId) {
      ctxState.lastFrameMs = performance.now();
      const loop = function (now) {
        drawFrame(now);
        ctxState.rafId = requestAnimationFrame(loop);
      };
      ctxState.rafId = requestAnimationFrame(loop);
    }
  }

  function getLogicalPoint(evt) {
    const rect = ctxState.canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * LOGICAL_SIZE,
      y: ((evt.clientY - rect.top) / rect.height) * LOGICAL_SIZE,
    };
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function findHitOp(pt) {
    // Check pill/button hits first
    for (let i = ctxState.hitTargets.length - 1; i >= 0; i--) {
      const t = ctxState.hitTargets[i];
      if (
        pt.x >= t.x - t.w / 2 - 4 &&
        pt.x <= t.x + t.w / 2 + 4 &&
        pt.y >= t.y - t.h / 2 - 4 &&
        pt.y <= t.y + t.h / 2 + 4
      ) {
        return t.opId;
      }
    }
    // Check bridge line proximity
    for (let i = ctxState.hitTargets.length - 1; i >= 0; i--) {
      const t = ctxState.hitTargets[i];
      if (t.lineA && t.lineB) {
        if (distToSegment(pt.x, pt.y, t.lineA.x, t.lineA.y, t.lineB.x, t.lineB.y) <= 13) {
          return t.opId;
        }
      }
    }
    return null;
  }

  function bindCanvasEvents(canvas) {
    canvas.addEventListener("pointermove", function (evt) {
      if (!ctxState.level) return;
      const opId = findHitOp(getLogicalPoint(evt));
      canvas.style.cursor = opId ? "pointer" : "default";
      if (opId !== ctxState.hoveredOpId) {
        ctxState.hoveredOpId = opId;
        if (ctxState.handlers.onHover) ctxState.handlers.onHover(opId);
      }
    });

    canvas.addEventListener("pointerleave", function () {
      canvas.style.cursor = "default";
      if (ctxState.hoveredOpId !== null) {
        ctxState.hoveredOpId = null;
        if (ctxState.handlers.onHover) ctxState.handlers.onHover(null);
      }
    });

    canvas.addEventListener("click", function (evt) {
      if (!ctxState.level) return;
      const opId = findHitOp(getLogicalPoint(evt));
      if (opId === "__brush_toggle__") {
        if (ctxState.handlers.onToggleBrush) ctxState.handlers.onToggleBrush();
        return;
      }
      if (opId && ctxState.handlers.onApply) {
        ctxState.handlers.onApply(opId);
      }
    });

    if (typeof ResizeObserver !== "undefined") {
      if (ctxState.resizeObserver) ctxState.resizeObserver.disconnect();
      ctxState.resizeObserver = new ResizeObserver(function () {
        if (ctxState.canvas) setupCanvas(ctxState.canvas);
      });
      ctxState.resizeObserver.observe(canvas);
    }
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function chamferRectPath(ctx, x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /* ---------- LAYER 1: LABORATORY BOUNDARIES & CONTAINMENT BAY ---------- */
  function drawContainmentEnvironment(ctx, t) {
    // Deep vacuum-chamber floor base
    const bgGrad = ctx.createRadialGradient(CX, CY, 25, CX, CY, 340);
    bgGrad.addColorStop(0, "#102032");
    bgGrad.addColorStop(0.55, "#0a1420");
    bgGrad.addColorStop(1, "#060b12");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    // Outer reinforced bulkhead frame
    ctx.save();
    chamferRectPath(ctx, 10, 10, 580, 580, 26);
    ctx.fillStyle = "#0b131d";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#263f57";
    ctx.stroke();

    // Inner containment shield wall perimeter (Zone-A Boundary)
    chamferRectPath(ctx, 22, 22, 556, 556, 20);
    const floorGrad = ctx.createRadialGradient(CX, CY, 16, CX, CY, 290);
    floorGrad.addColorStop(0, "#0f2234");
    floorGrad.addColorStop(0.7, "#0b1623");
    floorGrad.addColorStop(1, "#08101a");
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.stroke();

    // Clip interior for grid & hazard rails
    ctx.save();
    chamferRectPath(ctx, 22, 22, 556, 556, 20);
    ctx.clip();

    // Precision drafting floor grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.055)";
    ctx.lineWidth = 1;
    for (let g = 30; g < 600; g += 30) {
      ctx.beginPath();
      ctx.moveTo(g, 22);
      ctx.lineTo(g, 578);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, g);
      ctx.lineTo(578, g);
      ctx.stroke();
    }

    // Subtle safety hazard caution stripes along Top & Bottom containment boundaries
    function drawHazardBar(y) {
      ctx.save();
      ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
      ctx.fillRect(110, y, 380, 9);
      ctx.beginPath();
      ctx.rect(110, y, 380, 9);
      ctx.clip();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.34)";
      ctx.lineWidth = 4;
      for (let x = 96; x < 510; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y + 12);
        ctx.lineTo(x + 12, y - 3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.32)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(110, y, 380, 9);
    }
    drawHazardBar(22);
    drawHazardBar(569);

    // Subtle pulsing perimeter glow lines on Left & Right shielding walls
    const wallAlpha = 0.25 + 0.1 * Math.sin(t * 2.1);
    ctx.strokeStyle = "rgba(56, 189, 248, " + wallAlpha.toFixed(3) + ")";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(25, 150);
    ctx.lineTo(25, 450);
    ctx.moveTo(575, 150);
    ctx.lineTo(575, 450);
    ctx.stroke();

    ctx.restore(); // end clip

    // Corner structural stanchions / bolts
    const corners = [
      [34, 34], [566, 34], [34, 566], [566, 566],
      [16, 160], [584, 160], [16, 440], [584, 440],
    ];
    corners.forEach(function (pt) {
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#162638";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#3c5f7f";
      ctx.stroke();
    });

    // Zone-A Boundary & Sector labels
    ctx.font = "700 8.5px " + MONO;
    ctx.fillStyle = "rgba(245, 158, 11, 0.72)";
    ctx.textAlign = "left";
    ctx.fillText(
      ctxState.level && ctxState.level.isTutorial
        ? "ZONE-A // TUTORIAL BAY (SAFE)"
        : "ZONE-A // CONTAINMENT BOUNDARY",
      38,
      47
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(125, 211, 252, 0.58)";
    ctx.fillText("SHIELDING: ACTIVE", 562, 47);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(100, 124, 148, 0.75)";
    ctx.fillText("BAY-G0841 // FLOOR SCALE 1:12", 38, 560);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(45, 212, 191, 0.65)";
    ctx.fillText("VACUUM: 1.2e-7 TORR", 562, 560);

    // Cardinal compass ticks
    ctx.font = "700 9px " + MONO;
    ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N · 000°", CX, 40);
    ctx.fillText("S · 180°", CX, 560);
    ctx.save();
    ctx.translate(40, CY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("W · 270°", 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(560, CY);
    ctx.rotate(Math.PI / 2);
    ctx.fillText("E · 090°", 0, 0);
    ctx.restore();

    ctx.restore();
  }

  /* ---------- LAYER 2: CYCLOTRON DEE CAVITIES & OUTER MAGNETIC FIELD ---------- */
  function drawCyclotronZones(ctx, level, t, solved) {
    const outerR = Math.max.apply(
      null,
      level.rings.map(function (r) { return r.r; })
    );
    const fieldR = Math.min(256, outerR + 50);

    // Circular magnetic containment field zone
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, fieldR, 0, Math.PI * 2);
    ctx.fillStyle = solved ? "rgba(45, 212, 191, 0.05)" : "rgba(14, 165, 233, 0.035)";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = solved ? "rgba(52, 211, 153, 0.45)" : "rgba(56, 189, 248, 0.22)";
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cyclotron Dee-electrode chambers (left & right semicircles)
    const deeR = fieldR - 14;
    ctx.beginPath();
    ctx.arc(CX - 5, CY, deeR, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.035)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(CX + 5, CY, deeR, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = "rgba(45, 212, 191, 0.03)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(45, 212, 191, 0.14)";
    ctx.stroke();

    // Main crosshairs
    ctx.strokeStyle = "rgba(56, 189, 248, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CX - fieldR, CY);
    ctx.lineTo(CX + fieldR, CY);
    ctx.moveTo(CX, CY - fieldR);
    ctx.lineTo(CX, CY + fieldR);
    ctx.stroke();

    // Outer calibrated degree ticks
    for (let deg = 0; deg < 360; deg += 10) {
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = deg % 30 === 0;
      const r1 = fieldR - (major ? 10 : 5);
      const r2 = fieldR;
      ctx.beginPath();
      ctx.moveTo(CX + r1 * Math.cos(rad), CY + r1 * Math.sin(rad));
      ctx.lineTo(CX + r2 * Math.cos(rad), CY + r2 * Math.sin(rad));
      ctx.strokeStyle = major ? "rgba(125, 211, 252, 0.35)" : "rgba(71, 102, 133, 0.25)";
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.stroke();
    }

    // Rotating outer flux scanner arc
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(t * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, fieldR - 6, 0, Math.PI * 0.42);
    ctx.strokeStyle = solved ? "rgba(52, 211, 153, 0.65)" : "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, fieldR - 6, Math.PI, Math.PI * 1.42);
    ctx.strokeStyle = solved ? "rgba(45, 212, 191, 0.55)" : "rgba(45, 212, 191, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function stepRotors(level, dt, brushMode) {
    if (!level || !level.rings) return;
    const isZero = brushMode === "zero";
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);

    level.rings.forEach(function (ring, idx) {
      let r = ctxState.rotors[ring.id];
      if (!r) {
        r = { angle: 0, vel: 0 };
        ctxState.rotors[ring.id] = r;
      }

      if (isZero) {
        // Superconducting mag-lev: low damping + gentle continuous coast drift
        const idleDrift = (idx % 2 === 0 ? 1 : -1) * 0.18;
        r.vel += (idleDrift - r.vel) * Math.min(1, clampedDt * 1.4);
      } else {
        // High-friction carbon brushes: strong mechanical braking
        r.vel *= Math.exp(-9.5 * clampedDt);
        if (Math.abs(r.vel) < 0.01) r.vel = 0;
      }

      r.angle += r.vel * clampedDt;
    });
  }

  /* ---------- LAYER 2A: ALTERNATING FRICTION ROOMS (LEVEL 2) ---------- */
  function drawFrictionZones(ctx, level) {
    if (!level || !Array.isArray(level.frictionZones)) return;
    level.frictionZones.forEach(function (z) {
      const isZero = z.mode === "zero";
      ctx.save();
      ctx.fillStyle = isZero ? "rgba(45, 212, 191, 0.045)" : "rgba(245, 158, 11, 0.04)";
      ctx.fillRect(z.x, z.y, z.w, z.h);

      ctx.strokeStyle = isZero ? "rgba(45, 212, 191, 0.2)" : "rgba(245, 158, 11, 0.18)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);

      ctx.font = "700 7px " + MONO;
      ctx.fillStyle = isZero ? "rgba(94, 234, 212, 0.6)" : "rgba(252, 211, 77, 0.6)";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(z.label || (isZero ? "ZERO-FRICTION" : "HIGH-FRICTION"), z.x + 8, z.y + 8);
      ctx.restore();
    });
  }

  /* ---------- LAYER 2B: SPLIT LANES TO DUAL TARGET DESTINATIONS ---------- */
  function drawSplitLanes(ctx, level, t) {
    if (!level || !Array.isArray(level.splitLanes)) return;
    level.splitLanes.forEach(function (lane, idx) {
      const pts = lane.points;
      if (!pts || pts.length < 2) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Wide shielded lane bed
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineWidth = 24;
      ctx.strokeStyle = "rgba(12, 22, 34, 0.85)";
      ctx.stroke();

      // Colored lane guide rail
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = lane.color || "#38bdf8";
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -t * 26;
      ctx.stroke();
      ctx.setLineDash([]);

      // Lane label along vertical leg
      const last = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const mx = (last.x + prev.x) / 2 + (idx === 0 ? -16 : 16);
      const my = (last.y + prev.y) / 2;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(idx === 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.font = "700 7.5px " + MONO;
      ctx.fillStyle = lane.color || "#38bdf8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lane.label || "LANE", 0, 0);
      ctx.restore();

      ctx.restore();
    });
  }

  /* ---------- LAYER 3: RING BEAM PATHWAYS & ROTATING COMMUTATOR ROTORS ---------- */
  function drawRingPathways(ctx, level, previewOp, hintOp, brushMode, t) {
    const isZero = brushMode === "zero";

    level.rings.forEach(function (ring, rIdx) {
      const isHighlighted = previewOp && previewOp.kind === "rotate" && previewOp.ring === ring.id;
      const isHinted = hintOp && hintOp.kind === "rotate" && hintOp.ring === ring.id;
      const rotor = ctxState.rotors[ring.id] || { angle: 0, vel: 0 };
      const segCount = ring.r > 140 ? 24 : 16;

      ctx.save();

      // Broad shielded pathway bed (Zone-B)
      ctx.beginPath();
      ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2);
      ctx.lineWidth = 28;
      ctx.strokeStyle = isHinted
        ? "rgba(245, 158, 11, 0.16)"
        : isHighlighted
        ? "rgba(56, 189, 248, 0.16)"
        : "rgba(18, 36, 54, 0.85)";
      ctx.stroke();

      // Rotating segmented conductive commutator bars
      const segSpan = (Math.PI * 2) / segCount;
      const barSpan = segSpan * 0.72;
      for (let s = 0; s < segCount; s++) {
        const a0 = rotor.angle + s * segSpan;
        const a1 = a0 + barSpan;
        ctx.beginPath();
        ctx.arc(ring.cx, ring.cy, ring.r, a0, a1);
        ctx.lineWidth = 9;
        ctx.strokeStyle = isHinted
          ? "rgba(245, 158, 11, 0.45)"
          : isZero
          ? "rgba(45, 212, 191, 0.28)"
          : "rgba(217, 119, 6, 0.26)";
        ctx.stroke();
      }

      // Pathway outer/inner rail borders
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = isHinted
        ? "rgba(245, 158, 11, 0.72)"
        : isHighlighted
        ? "rgba(56, 189, 248, 0.78)"
        : "rgba(56, 189, 248, 0.24)";
      ctx.beginPath();
      ctx.arc(ring.cx, ring.cy, ring.r + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ring.cx, ring.cy, ring.r - 14, 0, Math.PI * 2);
      ctx.stroke();

      // Center animated beam current line
      ctx.beginPath();
      ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = isHinted
        ? "#f59e0b"
        : isHighlighted
        ? "#38bdf8"
        : "rgba(56, 189, 248, 0.42)";
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = (rIdx % 2 === 0 ? -1 : 1) * t * 22;
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting beam energy particles along the pathway
      const particleCount = level.rings.length > 1 ? 3 : 4;
      for (let i = 0; i < particleCount; i++) {
        const dir = rIdx % 2 === 0 ? 1 : -1;
        const ang = dir * t * (0.6 + rIdx * 0.25) + (i * Math.PI * 2) / particleCount;
        const px = ring.cx + ring.r * Math.cos(ang);
        const py = ring.cy + ring.r * Math.sin(ang);
        ctx.beginPath();
        ctx.arc(px, py, isHighlighted || isHinted ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = isHinted ? "#fbbf24" : "#7dd3fc";
        ctx.shadowColor = isHinted ? "#f59e0b" : "#38bdf8";
        ctx.shadowBlur = 8;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Subtle ring zone label tucked cleanly at 135°
      const labelAng = ((135 - 90) * Math.PI) / 180;
      const lx = ring.cx + (ring.r + 24) * Math.cos(labelAng);
      const ly = ring.cy + (ring.r + 24) * Math.sin(labelAng);
      ctx.font = "700 7.5px " + MONO;
      ctx.fillStyle = "rgba(125, 211, 252, 0.65)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ring.label + " PATH", lx, ly);

      ctx.restore();
    });
  }

  /* ---------- LAYER 4: TRANSFER PATHWAYS / GATE BRIDGES ---------- */
  function drawTransferPathways(ctx, level, previewOpId, hintOpId, t) {
    level.operators.forEach(function (op) {
      if (op.kind === "rotate" || !op.pairs || !op.pairs.length) return;
      const pair = op.pairs[0];
      const cA = level.chambers[pair[0]];
      const cB = level.chambers[pair[1]];
      if (!cA || !cB) return;

      const isCross = op.kind === "cross";
      const isRadial = op.kind === "radial";
      const isHighlighted = previewOpId === op.id;
      const isHinted = hintOpId === op.id;

      const baseColor = isCross ? "#f59e0b" : isRadial ? "#a78bfa" : "#2dd4bf";
      const activeColor = isHinted ? "#fbbf24" : baseColor;

      ctx.save();

      // Wide shielded transfer conduit bed (Zone-C)
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cA.x, cA.y);
      ctx.lineTo(cB.x, cB.y);
      ctx.lineWidth = isHighlighted || isHinted ? 20 : 16;
      ctx.strokeStyle = isHighlighted || isHinted ? "rgba(18, 36, 52, 0.96)" : "rgba(13, 25, 38, 0.9)";
      ctx.stroke();

      // Outer conduit energy rim
      ctx.beginPath();
      ctx.moveTo(cA.x, cA.y);
      ctx.lineTo(cB.x, cB.y);
      ctx.lineWidth = isHighlighted || isHinted ? 9 : 6;
      ctx.strokeStyle = activeColor;
      ctx.globalAlpha = isHighlighted || isHinted ? 0.42 : 0.2;
      if (isHighlighted || isHinted) {
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 14;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      // Dashed traveling conduit current
      ctx.beginPath();
      ctx.moveTo(cA.x, cA.y);
      ctx.lineTo(cB.x, cB.y);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = isHighlighted || isHinted ? activeColor : "rgba(148, 195, 224, 0.55)";
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -t * 18;
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving energy shuttle pulse along the transfer pathway
      const pulse = (Math.sin(t * 2.6 + pair[0]) + 1) * 0.5;
      const px = cA.x + (cB.x - cA.x) * pulse;
      const py = cA.y + (cB.y - cA.y) * pulse;
      ctx.beginPath();
      ctx.arc(px, py, isHighlighted || isHinted ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = activeColor;
      ctx.fill();

      // Interactive Gate Control Pill
      const mx = (cA.x + cB.x) / 2;
      const my = (cA.y + cB.y) / 2 + (op.ui && op.ui.offsetY ? op.ui.offsetY : 0);
      const pillText = (op.ui && op.ui.pillText) || op.label;
      const w = Math.max(58, pillText.length * 7.2 + 18);
      const h = 23;

      roundedRectPath(ctx, mx - w / 2, my - h / 2, w, h, 11.5);
      ctx.fillStyle = isHinted ? "#2d200a" : isHighlighted ? "#112b38" : "#0e1a27";
      ctx.fill();
      ctx.lineWidth = isHighlighted || isHinted ? 2 : 1.5;
      ctx.strokeStyle = isHighlighted || isHinted ? activeColor : "rgba(92, 134, 168, 0.72)";
      if (isHighlighted || isHinted) {
        ctx.shadowColor = activeColor;
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = "700 9.5px " + MONO;
      ctx.fillStyle = isHinted ? "#fde68a" : isHighlighted ? "#f0f9ff" : "#cce1f4";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pillText, mx, my + 0.5);

      ctxState.hitTargets.push({ opId: op.id, x: mx, y: my, w: w, h: h, lineA: cA, lineB: cB });
      ctx.restore();
    });
  }

  /* ---------- LAYER 5: CYCLOTRON CORE & ROTARY BUTTONS ---------- */
  function drawCoreAndRotors(ctx, level, state, previewOpId, hintOpId, solved, t) {
    const aligned = G0841.engine.countAligned(state, level.target);
    const pct = Math.round((aligned / level.target.length) * 100);

    // Core Zone halo (Zone-E)
    const corePulse = 1 + 0.06 * Math.sin(t * 3.1);
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, 34 * corePulse, 0, Math.PI * 2);
    ctx.fillStyle = solved ? "rgba(52, 211, 153, 0.14)" : "rgba(167, 139, 250, 0.08)";
    ctx.fill();

    // Rotating core containment ring
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(-t * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.strokeStyle = solved ? "rgba(52, 211, 153, 0.65)" : "rgba(167, 139, 250, 0.42)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Solid core hub
    ctx.beginPath();
    ctx.arc(CX, CY, 25, 0, Math.PI * 2);
    ctx.fillStyle = "#0b1622";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = solved ? "#34d399" : "#38bdf8";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 7.5px " + MONO;
    ctx.fillStyle = solved ? "#6ee7b7" : "#7dd3fc";
    ctx.fillText("RF CORE", CX, CY - 6);
    ctx.font = "800 10px " + MONO;
    ctx.fillStyle = solved ? "#34d399" : "#e4eef7";
    ctx.fillText(pct + "%", CX, CY + 6);

    // Expanding shockwave on solve
    if (solved && ctxState.solvePulseStart > 0) {
      const elapsed = (performance.now() - ctxState.solvePulseStart) / 900;
      if (elapsed < 1) {
        const rad = 26 + elapsed * 240;
        ctx.beginPath();
        ctx.arc(CX, CY, rad, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(52, 211, 153, " + ((1 - elapsed) * 0.75).toFixed(3) + ")";
        ctx.lineWidth = 4 * (1 - elapsed);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Interactive Rotor buttons
    level.operators.forEach(function (op) {
      if (op.kind !== "rotate" || !op.ui) return;
      const isHighlighted = previewOpId === op.id;
      const isHinted = hintOpId === op.id;
      const label = op.ui.text || op.label;
      const w = Math.max(60, label.length * 7.6 + 18);
      const h = 28;
      const stroke = isHinted ? "#fbbf24" : isHighlighted ? "#38bdf8" : "#355a7a";

      ctx.save();
      roundedRectPath(ctx, op.ui.x - w / 2, op.ui.y - h / 2, w, h, 14);
      ctx.fillStyle = isHinted ? "#2d200a" : isHighlighted ? "#122e42" : "#101f2f";
      ctx.fill();
      ctx.lineWidth = isHighlighted || isHinted ? 2 : 1.5;
      ctx.strokeStyle = stroke;
      if (isHighlighted || isHinted) {
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 11;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = "700 10px " + MONO;
      ctx.fillStyle = isHinted ? "#fde68a" : isHighlighted ? "#ffffff" : "#bfe7ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, op.ui.x, op.ui.y + 0.5);

      ctxState.hitTargets.push({ opId: op.id, x: op.ui.x, y: op.ui.y, w: w, h: h });
      ctx.restore();
    });
  }

  /* ---------- LAYER 6: COLLECTOR SOCKETS & ANIMATED ISOTOPE CAPSULES ---------- */
  function drawSockets(ctx, level, state, affectedIds, showTarget) {
    const chamberRadius = level.chambers.length >= 8 ? 30 : 38;

    level.chambers.forEach(function (ch, idx) {
      const targetIsoId = level.target[idx];
      const targetIso = G0841.ISOTOPES[targetIsoId];
      const locked = state[idx] === targetIsoId;
      const preview = affectedIds.has(idx);

      ctx.save();
      ctx.translate(ch.x, ch.y);

      // Recessed outer collector socket well
      ctx.beginPath();
      ctx.arc(0, 0, chamberRadius + 6, 0, Math.PI * 2);
      ctx.fillStyle = "#08111a";
      ctx.fill();
      ctx.lineWidth = preview ? 3 : 2;
      ctx.strokeStyle = locked ? "#34d399" : preview ? "#38bdf8" : "#2c465e";
      if (locked) {
        ctx.shadowColor = "#34d399";
        ctx.shadowBlur = 12;
      } else if (preview) {
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Target color ring collar
      ctx.beginPath();
      ctx.arc(0, 0, chamberRadius + 1, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = targetIso ? targetIso.stroke : "#64748b";
      ctx.globalAlpha = locked ? 0.95 : 0.62;
      if (!locked) ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Chamber index label above socket
      ctx.font = "700 8.5px " + MONO;
      ctx.fillStyle = locked ? "#6ee7b7" : "#6c87a1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ch.label, 0, -(chamberRadius + 14));

      // Target requirement badge below socket
      if (showTarget) {
        const tagY = chamberRadius + 17;
        const tagText = locked ? "LOCK " + targetIsoId : "REQ " + targetIsoId;
        const tw = Math.max(54, tagText.length * 5.7 + 10);
        roundedRectPath(ctx, -tw / 2, tagY - 7.5, tw, 15, 4);
        ctx.fillStyle = locked ? "#0c241f" : "#0e1925";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = locked ? "rgba(52, 211, 153, 0.72)" : "#2a4158";
        ctx.stroke();

        ctx.font = "700 8.5px " + MONO;
        ctx.fillStyle = locked ? "#6ee7b7" : "#9cb3c9";
        ctx.fillText(tagText, 0, tagY + 0.5);
      }

      ctx.restore();
    });
  }

  function computeAnimatedPositions(level, now) {
    const positions = level.chambers.map(function (c) {
      return { x: c.x, y: c.y };
    });
    const anim = ctxState.anim;
    if (!anim) return { positions: positions, usePrevIds: false };

    const rawT = (now - anim.startMs) / anim.duration;
    if (rawT >= 1) {
      ctxState.anim = null;
      return { positions: positions, usePrevIds: false };
    }

    const p = easeOutCubic(Math.max(0, rawT));
    const op = anim.op;

    if (op.kind === "rotate" && Array.isArray(op.cycle)) {
      const c = op.cycle;
      const steps = anim.brushMode === "zero" ? 2 : 1;
      const ring = level.rings.find(function (r) { return r.id === op.ring; });
      for (let i = 0; i < c.length; i++) {
        const fromIdx = c[i];
        const toIdx = c[(i + steps) % c.length];
        const a = level.chambers[fromIdx];
        const b = level.chambers[toIdx];
        if (ring) {
          const angA = Math.atan2(a.y - ring.cy, a.x - ring.cx);
          let angB = Math.atan2(b.y - ring.cy, b.x - ring.cx);
          let diff = angB - angA;
          // Preserve sign of rotation direction for 2-step zero-friction coast
          if (steps === 2 && op.direction === "cw" && diff <= 0) diff += Math.PI * 2;
          if (steps === 2 && op.direction === "ccw" && diff >= 0) diff -= Math.PI * 2;
          if (steps === 1) {
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
          }
          const ang = angA + diff * p;
          positions[fromIdx] = {
            x: ring.cx + ring.r * Math.cos(ang),
            y: ring.cy + ring.r * Math.sin(ang),
          };
        } else {
          positions[fromIdx] = {
            x: a.x + (b.x - a.x) * p,
            y: a.y + (b.y - a.y) * p,
          };
        }
      }
      return { positions: positions, usePrevIds: true };
    }

    if (Array.isArray(op.pairs)) {
      op.pairs.forEach(function (pair) {
        const a = level.chambers[pair[0]];
        const b = level.chambers[pair[1]];
        positions[pair[0]] = { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
        positions[pair[1]] = { x: b.x + (a.x - b.x) * p, y: b.y + (a.y - b.y) * p };
      });
      return { positions: positions, usePrevIds: true };
    }

    return { positions: positions, usePrevIds: false };
  }

  function drawCapsules(ctx, level, state, now) {
    const chamberRadius = level.chambers.length >= 8 ? 30 : 38;
    const capR = chamberRadius - 6;
    const animInfo = computeAnimatedPositions(level, now);
    const drawIds = animInfo.usePrevIds ? ctxState.anim.prevChambers : state;

    for (let idx = 0; idx < level.chambers.length; idx++) {
      const isoId = drawIds[idx];
      const iso = G0841.ISOTOPES[isoId];
      const pos = animInfo.positions[idx];
      if (!iso) continue;

      ctx.save();
      ctx.translate(pos.x, pos.y);

      // Soft ambient capsule glow
      ctx.beginPath();
      ctx.arc(0, 0, capR, 0, Math.PI * 2);
      ctx.fillStyle = iso.color;
      ctx.globalAlpha = 0.24;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = iso.stroke;
      ctx.stroke();

      // Inner pressurized capsule core
      ctx.beginPath();
      ctx.arc(0, 0, capR - 5, 0, Math.PI * 2);
      ctx.fillStyle = iso.color;
      ctx.globalAlpha = 0.62;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Specular highlight arc
      ctx.beginPath();
      ctx.arc(-4, -5, capR - 11, Math.PI * 1.05, Math.PI * 1.65);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.stroke();

      // Symbol & mass number
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = (capR < 26 ? "800 13.5px " : "800 16px ") + MONO;
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(iso.symbol, 0, -2);

      ctx.font = (capR < 26 ? "700 7.5px " : "700 8.5px ") + MONO;
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillText("A=" + iso.mass, 0, capR < 26 ? 9.5 : 11);

      ctx.restore();
    }
  }

  /* ---------- LAYER 5B: HALF-LIFE BRUSH CONTACT CALIPERS ---------- */
  function drawBrushCalipers(ctx, level, brushMode, t, halfLifePct, isHovered) {
    if (!level || !level.rings || !level.rings.length) return;
    const isZero = brushMode === "zero";
    const gap = isZero ? 22 : 11; // zero-friction retracts outward; high-friction clamps onto slip ring
    const color = isZero ? "#2dd4bf" : "#f59e0b";
    const glow = isZero ? "rgba(45, 212, 191, 0.72)" : "rgba(245, 158, 11, 0.72)";
    const angles = level.rings.length > 1 ? [45, 225] : [45, 135, 225, 315];

    level.rings.forEach(function (ring) {
      angles.forEach(function (deg, idx) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const bx = ring.cx + (ring.r + gap) * Math.cos(rad);
        const by = ring.cy + (ring.r + gap) * Math.sin(rad);

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rad + Math.PI / 2);

        // Caliper bracket shoe
        roundedRectPath(ctx, -13, -5, 26, 10, 3);
        ctx.fillStyle = isZero ? "#0d292d" : "#2c200b";
        ctx.fill();
        ctx.lineWidth = isHovered ? 2.2 : 1.5;
        ctx.strokeStyle = color;
        if (isHovered || !isZero) {
          ctx.shadowColor = glow;
          ctx.shadowBlur = isHovered ? 12 : 7;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Carbon contact face strip facing the ring
        ctx.fillStyle = color;
        ctx.fillRect(-8, 3.5, 16, 2.2);

        // Animated high-friction carbon sparks (flare with rotor velocity) OR zero-friction mag-lev wave
        const primaryRotor = ctxState.rotors[ring.id] || { vel: 0 };
        const speedFactor = Math.min(1, Math.abs(primaryRotor.vel) / 3.5);
        if (!isZero) {
          const sparkCount = speedFactor > 0.15 ? 4 : 2;
          for (let s = 0; s < sparkCount; s++) {
            const sp = (t * (3.8 + speedFactor * 4.5) + idx * 1.1 + s * (1 / sparkCount)) % 1;
            const sx = (s % 2 === 0 ? -1 : 1) * (8 + sp * (14 + speedFactor * 10));
            const sy = 5 + Math.sin(sp * Math.PI) * (5 + speedFactor * 4);
            ctx.beginPath();
            ctx.arc(sx, sy, (1.5 + speedFactor * 0.9) * (1 - sp * 0.5), 0, Math.PI * 2);
            ctx.fillStyle = "rgba(253, 224, 71, " + ((0.65 + speedFactor * 0.35) * (1 - sp)).toFixed(2) + ")";
            ctx.fill();
          }
        } else {
          // Subtle levitation gap pulse lines between retracted shoe and ring
          const wave = 0.45 + 0.35 * Math.sin(t * 5 + idx);
          ctx.strokeStyle = "rgba(94, 234, 212, " + wave.toFixed(2) + ")";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-7, 9.5);
          ctx.lineTo(7, 9.5);
          ctx.stroke();
        }

        ctx.restore();
        ctxState.hitTargets.push({ opId: "__brush_toggle__", x: bx, y: by, w: 28, h: 20 });
      });
    });

    // Half-life radial integrity arc around the RF Core
    const pct = Math.max(0, Math.min(1, halfLifePct == null ? 1 : halfLifePct));
    const hlColor = pct < 0.25 ? "#fb7185" : pct < 0.5 ? "#f59e0b" : "#2dd4bf";
    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = hlColor;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.shadowColor = hlColor;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- LAYER 5C: DIRECT CURRENT (DC) BUS FLOW & INTERRUPTION ---------- */
  function drawDcCurrentFlow(ctx, level, dcActive, t) {
    const ring = level.rings[0];
    if (!ring) return;

    const isDualSideBySide =
      level.rings.length === 2 && level.rings[0].cx !== level.rings[1].cx;
    const leftEnd = isDualSideBySide
      ? level.rings[0].cx - level.rings[0].r - 14
      : ring.cx - (ring.r + 14);
    const rightStart = isDualSideBySide
      ? level.rings[1].cx + level.rings[1].r + 14
      : ring.cx + (ring.r + 14);
    const leftStart = 28;
    const rightEnd = 572;

    ctx.save();

    function drawBus(x1, x2, label, isPositive) {
      ctx.beginPath();
      ctx.moveTo(x1, CY);
      ctx.lineTo(x2, CY);
      ctx.lineWidth = 7;
      ctx.strokeStyle = dcActive ? "rgba(16, 48, 44, 0.9)" : "rgba(38, 18, 26, 0.85)";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x1, CY);
      ctx.lineTo(x2, CY);
      ctx.lineWidth = 2;
      ctx.strokeStyle = dcActive ? "#34d399" : "#fb7185";
      if (!dcActive) ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (dcActive) {
        const span = x2 - x1;
        for (let i = 0; i < 3; i++) {
          const prog = (t * 0.9 + i / 3) % 1;
          const px = isPositive ? x1 + prog * span : x2 - prog * span;
          ctx.beginPath();
          ctx.arc(px, CY, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = "#6ee7b7";
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 8;
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else {
        const mx = (x1 + x2) / 2;
        ctx.fillStyle = "#160c12";
        ctx.fillRect(mx - 8, CY - 5, 16, 10);
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx - 6, CY + 4);
        ctx.lineTo(mx + 4, CY - 5);
        ctx.stroke();
      }

      ctx.font = "700 7.5px " + MONO;
      ctx.fillStyle = dcActive ? "#6ee7b7" : "#fda4af";
      ctx.textAlign = isPositive ? "left" : "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(label, isPositive ? x1 + 6 : x2 - 6, CY - 7);
    }

    drawBus(leftStart, leftEnd, "+DC IN", true);
    drawBus(rightStart, rightEnd, "-DC OUT", false);

    const badgeText = dcActive ? "DC FLOW: ACTIVE (24.0 A)" : "DC FLOW: INTERRUPTED (OPEN)";
    const bw = Math.max(150, badgeText.length * 5.8 + 18);
    roundedRectPath(ctx, CX - bw / 2, 54, bw, 17, 5);
    ctx.fillStyle = dcActive ? "rgba(10, 34, 30, 0.9)" : "rgba(42, 14, 22, 0.92)";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = dcActive ? "rgba(52, 211, 153, 0.7)" : "rgba(251, 113, 133, 0.85)";
    ctx.stroke();

    ctx.font = "700 8px " + MONO;
    ctx.fillStyle = dcActive ? "#6ee7b7" : "#fda4af";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, CX, 62.5);

    ctx.restore();
  }

  /* ---------- LAYER 6A: STATIC LABORATORY PYLON OBSTACLES ---------- */
  function drawStaticObstacles(ctx, level) {
    if (!level || !Array.isArray(level.obstacles)) return;
    level.obstacles.forEach(function (ob) {
      ctx.save();
      ctx.translate(ob.x, ob.y);

      // Octagonal containment pylon
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        const px = ob.r * Math.cos(a);
        const py = ob.r * Math.sin(a);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "#111c28";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#f59e0b";
      ctx.stroke();

      // Inner hazard core
      ctx.beginPath();
      ctx.arc(0, 0, ob.r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
      ctx.fill();

      ctx.font = "700 7px " + MONO;
      ctx.fillStyle = "#fcd34d";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ob.label || "PYLON", 0, 0);

      ctx.restore();
    });
  }

  /* ---------- LAYER 6B: DECAYING PARTICLE TRAILS & CRYSTALLIZED OBSTACLES ---------- */
  function drawHazardTrails(ctx, player, t) {
    if (!player || !player.hazardNodes || !player.hazardNodes.length) return;
    const isStealth = Boolean(player.stealthActive);

    for (let i = 0; i < player.hazardNodes.length; i++) {
      const n = player.hazardNodes[i];
      const isSolid = n.age >= n.solidAt;
      const lifeLeft = Math.max(0, 1 - n.age / n.maxAge);
      const fade = lifeLeft < 0.2 ? lifeLeft / 0.2 : 1;

      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.globalAlpha = (isStealth && isSolid ? 0.38 : 0.92) * fade;

      if (!isSolid) {
        // Phase 1: Fresh glowing particle cloud (grace period before solidifying)
        const charge = n.age / n.solidAt;
        ctx.beginPath();
        ctx.arc(0, 0, 7 + Math.sin(t * 6 + i) * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, n.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        // Phase 2: Solidified crystalline hazard obstacle
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          const px = n.r * Math.cos(a);
          const py = n.r * Math.sin(a);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = isStealth ? "rgba(167, 139, 250, 0.16)" : "rgba(251, 113, 133, 0.24)";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isStealth ? "#a78bfa" : "#fb7185";
        if (!isStealth) {
          ctx.shadowColor = "#fb7185";
          ctx.shadowBlur = 8;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Remaining decay arc
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeLeft);
        ctx.strokeStyle = isStealth ? "rgba(167, 139, 250, 0.55)" : "rgba(245, 158, 11, 0.65)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /* ---------- LAYER 6C: CLEAR DESTINATION PADS (SINGLE OR DUAL EXIT) ---------- */
  function drawDestinationPad(ctx, level, state, dcActive, visitedDests, destSyncRemaining, t) {
    const list = Array.isArray(level && level.destinations)
      ? level.destinations
      : level && level.destination
      ? [level.destination]
      : [];
    if (!list.length) return;

    const aligned = G0841.engine.countAligned(state, level.target);
    const ready = aligned === level.target.length && dcActive;
    const pulse = 1 + 0.08 * Math.sin(t * 4.2);

    list.forEach(function (d) {
      const visited = Boolean(visitedDests && visitedDests[d.label]);
      const accent = d.color || "#34d399";

      ctx.save();
      ctx.translate(d.x, d.y);

      if (ready && !visited) {
        ctx.beginPath();
        ctx.arc(0, 0, (d.r + 9) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(0, 0, d.r, 0, Math.PI * 2);
      ctx.fillStyle = visited
        ? "rgba(16, 62, 52, 0.9)"
        : ready
        ? "rgba(14, 42, 52, 0.88)"
        : "rgba(15, 25, 38, 0.85)";
      ctx.fill();
      ctx.lineWidth = visited || ready ? 2.2 : 1.5;
      ctx.strokeStyle = visited ? "#34d399" : ready ? accent : "#334d66";
      if (ready || visited) {
        ctx.shadowColor = visited ? "#34d399" : accent;
        ctx.shadowBlur = 14;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = "700 7.5px " + MONO;
      ctx.fillStyle = visited ? "#6ee7b7" : ready ? "#e0f2fe" : "#64748b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(d.label || "EXIT PAD", 0, -4);

      ctx.font = "700 7px " + MONO;
      ctx.fillStyle = visited ? "#34d399" : ready ? "#a7f3d0" : "#94a3b8";
      const subText = visited
        ? destSyncRemaining > 0
          ? "SYNC " + destSyncRemaining.toFixed(1) + "s"
          : "LOCKED"
        : ready
        ? destSyncRemaining > 0
          ? destSyncRemaining.toFixed(1) + "s LEFT"
          : "ENTER"
        : aligned + "/" + level.target.length + " + DC";
      ctx.fillText(subText, 0, 7);

      ctx.restore();
    });
  }

  /* ---------- LAYER 7: CONTROLLABLE CYCLOTRON TECHNICIAN ---------- */
  function drawPlayer(ctx, player, level, t) {
    if (!player) return;

    // Render zero-friction mag-lev glide trail behind technician
    if (player.trail && player.trail.length) {
      for (let i = 0; i < player.trail.length; i++) {
        const pt = player.trail[i];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + (i / player.trail.length) * 6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(45, 212, 191, " + (pt.alpha * 0.28).toFixed(3) + ")";
        ctx.fill();
      }
    }

    const bob = player.moving ? Math.sin(player.stridePhase) : 0;
    const idlePulse = 1 + 0.08 * Math.sin(t * 3.4);

    // Subtle proximity halo when near an interactable operator
    ctx.save();
    ctx.translate(player.x, player.y);
    if (player.stealthActive) {
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(167, 139, 250, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (player.collisionFlash > 0.02) {
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 7 + (1 - player.collisionFlash) * 6, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(245, 158, 11, " + (player.collisionFlash * 0.85).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (player.nearbyOpId) {
      ctx.beginPath();
      ctx.arc(0, 0, (player.radius + 9) * idlePulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Contact ground shadow
    ctx.beginPath();
    ctx.ellipse(0, 4, player.radius + 1, player.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fill();

    // Rotate avatar toward travel direction
    ctx.save();
    ctx.rotate(player.angle);

    // Subtle forward heading beam cone
    const cone = ctx.createRadialGradient(8, 0, 2, 16, 0, 26);
    cone.addColorStop(0, "rgba(56, 189, 248, 0.28)");
    cone.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.arc(6, 0, 28, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();

    // Animated anti-static lab boots
    const stepOffset = bob * 4.2;
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    roundedRectPath(ctx, -4 + stepOffset, -9.5, 7.5, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    roundedRectPath(ctx, -4 - stepOffset, 5, 7.5, 4.5, 2);
    ctx.fill();
    ctx.stroke();

    // Rear coolant / telemetry backpack canisters
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#64748b";
    roundedRectPath(ctx, -11.5, -7, 6, 14, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(-9.2, -3.5, 1.5, 0, Math.PI * 2);
    ctx.arc(-9.2, 3.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Suit torso / shoulder armor plates
    ctx.fillStyle = "#dbeafe";
    ctx.strokeStyle = "#0ea5e9";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 7.8, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet shell
    ctx.fillStyle = "#f1f5f9";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1.5, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing cyan HUD visor facing forward
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(4.2, 0, 4.4, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(5.4, -1.2, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end rotation

    // Floating [E] interaction prompt badge above player when near a control
    if (player.nearbyOpId && level) {
      const op = level.operators.find(function (item) { return item.id === player.nearbyOpId; });
      const label = "[E] " + (op ? op.label : "ACTIVATE");
      ctx.font = "700 8px " + MONO;
      const pw = Math.max(58, label.length * 5.2 + 12);
      roundedRectPath(ctx, -pw / 2, -31, pw, 15, 4);
      ctx.fillStyle = "rgba(8, 26, 36, 0.94)";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#2dd4bf";
      ctx.stroke();
      ctx.fillStyle = "#99f6e4";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, -23.5);
    }

    ctx.restore();
  }

  /* ---------- MAIN 60 FPS DRAW LOOP ---------- */
  function drawFrame(now) {
    const ctx = ctxState.ctx;
    const level = ctxState.level;
    if (!ctx || !level) return;

    const dt = (now - ctxState.lastFrameMs) / 1000;
    ctxState.lastFrameMs = now;

    // Step player movement & collision detection inside active game loop
    if (ctxState.player && G0841.player) {
      G0841.player.stepPlayer(ctxState.player, dt, level, now);
    }

    const t = (now - ctxState.startTime) / 1000;
    const opts = ctxState.options || {};
    const showTarget = opts.showTarget !== false;
    const brushMode = opts.brushMode === "zero" ? "zero" : "high";
    const dcActive = opts.dcActive !== false;

    // Step physical commutator rotors synced with brush friction mode
    stepRotors(level, dt, brushMode);

    const halfLifePct = opts.halfLifePct != null ? opts.halfLifePct : 1;
    const nearbyOpId = ctxState.player ? ctxState.player.nearbyOpId : null;
    const rawPreview = opts.previewOpId || ctxState.hoveredOpId || nearbyOpId || null;
    const previewOpId = rawPreview === "__brush_toggle__" ? null : rawPreview;
    const brushHovered = ctxState.hoveredOpId === "__brush_toggle__";
    const hintOpId = opts.hintOpId || null;
    const solved = Boolean(opts.solved);

    const previewOp = previewOpId
      ? level.operators.find(function (op) { return op.id === previewOpId; })
      : null;
    const hintOp = hintOpId
      ? level.operators.find(function (op) { return op.id === hintOpId; })
      : null;
    const affectedIds = previewOp
      ? new Set(G0841.engine.getAffectedChambers(previewOp))
      : new Set();

    ctxState.hitTargets = [];
    ctx.save();
    ctx.setTransform(ctxState.dpr, 0, 0, ctxState.dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    drawContainmentEnvironment(ctx, t);
    drawFrictionZones(ctx, level);
    drawCyclotronZones(ctx, level, t, solved);
    drawSplitLanes(ctx, level, t);
    drawRingPathways(ctx, level, previewOp, hintOp, brushMode, t);
    drawTransferPathways(ctx, level, previewOpId, hintOpId, t);
    drawCoreAndRotors(ctx, level, ctxState.chambers, previewOpId, hintOpId, solved, t);
    drawDcCurrentFlow(ctx, level, dcActive, t);
    drawBrushCalipers(ctx, level, brushMode, t, halfLifePct, brushHovered);
    drawSockets(ctx, level, ctxState.chambers, affectedIds, showTarget);
    drawStaticObstacles(ctx, level);
    drawCapsules(ctx, level, ctxState.chambers, now);
    drawDestinationPad(ctx, level, ctxState.chambers, dcActive, opts.visitedDests, opts.destSyncRemaining || 0, t);
    drawHazardTrails(ctx, ctxState.player, t);
    drawPlayer(ctx, ctxState.player, level, t);

    ctx.restore();
  }

  function triggerAnimation(op, prevChambers, brushMode) {
    if (!op || !prevChambers) return;
    const isZero = brushMode === "zero";
    if (op.kind === "rotate" && op.ring) {
      if (!ctxState.rotors[op.ring]) {
        ctxState.rotors[op.ring] = { angle: 0, vel: 0 };
      }
      const dir = op.direction === "ccw" ? -1 : 1;
      ctxState.rotors[op.ring].vel += dir * (isZero ? 6.2 : 4.2);
    }
    ctxState.anim = {
      op: op,
      prevChambers: prevChambers.slice(),
      brushMode: isZero ? "zero" : "high",
      startMs: performance.now(),
      duration: isZero && op.kind === "rotate" ? 310 : 240,
    };
  }

  function renderLevel(canvas, level, state, options, handlers) {
    if (!canvas) return;
    const wasSolved = ctxState.lastSolved;
    const nowSolved = Boolean(options && options.solved);

    if (ctxState.level !== level) {
      ctxState.anim = null;
    }
    ctxState.level = level;
    ctxState.chambers = state.slice();
    ctxState.options = options || {};
    ctxState.handlers = handlers || {};
    if (options && options.player) {
      ctxState.player = options.player;
    }

    if (nowSolved && !wasSolved) {
      ctxState.solvePulseStart = performance.now();
    }
    ctxState.lastSolved = nowSolved;

    setupCanvas(canvas);
  }

  G0841.renderer = {
    renderLevel: renderLevel,
    triggerAnimation: triggerAnimation,
  };
})(window);
