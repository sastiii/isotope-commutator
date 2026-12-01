/**
 * Level definitions for Isotope Commutator.
 * Arena dimensions: 1120 x 660.
 */
(function (global) {
  const ARENA_WIDTH = 1120;
  const ARENA_HEIGHT = 660;
  const WALL_THICKNESS = 22;

  function buildOuterWalls() {
    const t = WALL_THICKNESS;
    return [
      { x: 0, y: 0, w: ARENA_WIDTH, h: t },
      { x: 0, y: ARENA_HEIGHT - t, w: ARENA_WIDTH, h: t },
      { x: 0, y: 0, w: t, h: ARENA_HEIGHT },
      { x: ARENA_WIDTH - t, y: 0, w: t, h: ARENA_HEIGHT },
    ];
  }

  function makePolylineLength(points) {
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    }
    return total;
  }

  function buildConduits(level) {
    const conduits = [];
    for (const comm of level.commutators) {
      for (const brush of comm.brushes) {
        const bx = comm.x + Math.cos(brush.angle) * (comm.radius + 14);
        const by = comm.y + Math.sin(brush.angle) * (comm.radius + 14);
        let targetPos = null;
        if (brush.targetType === "gate") {
          const g = level.gates.find((item) => item.id === brush.targetId);
          if (g) targetPos = { x: (g.x1 + g.x2) * 0.5, y: (g.y1 + g.y2) * 0.5 };
        } else if (brush.targetType === "scanner") {
          const s = level.scanners.find((item) => item.id === brush.targetId);
          if (s) targetPos = { x: s.x, y: s.y };
        } else if (brush.targetType === "drone") {
          const d = level.drones.find((item) => item.id === brush.targetId);
          if (d) targetPos = { x: d.waypoints[0].x, y: d.waypoints[0].y };
        } else if (brush.targetType === "airlock") {
          targetPos = { x: level.exit.x, y: level.exit.y };
        }
        if (targetPos) {
          const midX = bx + (targetPos.x - bx) * 0.5;
          const points = [
            { x: bx, y: by },
            { x: midX, y: by },
            { x: midX, y: targetPos.y },
            targetPos,
          ];
          conduits.push({
            id: `${comm.id}-${brush.id}`,
            brushRef: brush,
            commRef: comm,
            color: brush.color,
            points,
            totalLen: makePolylineLength(points),
          });
        }
      }
    }
    return conduits;
  }

  function createLevel1() {
    const level = {
      index: 0,
      code: "SECTOR 01 // HARMONIC DRIFT",
      title: "Cyclotron Outer Ring",
      timeLimit: 135,
      spawn: { x: 95, y: 555 },
      exit: { x: 1015, y: 330, radius: 28, requiresPower: true },
      hint: "Engage Brush C1-A (Space/E or Click) to drop Laser Gate G1, collect 3 Isotopes, then switch C2-A -> C2-B to open Gate G2 and power the Airlock!",
      walls: [
        ...buildOuterWalls(),
        // Left wing horizontal separator (passage on right x: 225..350)
        { x: 22, y: 395, w: 203, h: 18 },
        // Left-to-Center divider with Gate G1 gap (y: 245..345)
        { x: 350, y: 22, w: 18, h: 223 },
        { x: 350, y: 345, w: 18, h: 293 },
        // Cover pillars
        { x: 185, y: 120, w: 46, h: 46, pillar: true },
        { x: 485, y: 135, w: 48, h: 74, pillar: true },
        { x: 615, y: 285, w: 52, h: 82, pillar: true },
        { x: 495, y: 455, w: 50, h: 54, pillar: true },
        { x: 880, y: 425, w: 48, h: 86, pillar: true },
        // Center-to-Right divider with Gate G2 gap (y: 275..385)
        { x: 760, y: 22, w: 18, h: 253 },
        { x: 760, y: 385, w: 18, h: 253 },
      ],
      zones: [
        // High-friction ceramic grip rooms
        { x: 36, y: 440, w: 295, h: 182, type: "high", label: "HIGH-FRICTION CERAMIC" },
        { x: 385, y: 235, w: 185, h: 125, type: "high", label: "HIGH-FRICTION PAD" },
        { x: 605, y: 500, w: 138, h: 122, type: "high", label: "HIGH-FRICTION BAY" },
        { x: 920, y: 255, w: 155, h: 150, type: "high", label: "DOCKING DAMPENER" },
        // Zero-friction cryo maglev rooms
        { x: 42, y: 40, w: 288, h: 185, type: "zero", label: "ZERO-FRICTION CRYO" },
        { x: 388, y: 42, w: 350, h: 155, type: "zero", label: "ZERO-FRICTION LANE" },
        { x: 800, y: 72, w: 275, h: 162, type: "zero", label: "ZERO-FRICTION GLIDE" },
      ],
      commutators: [
        {
          id: "C1",
          label: "C1",
          x: 282,
          y: 515,
          radius: 40,
          angle: 0.4,
          speed: 1.15,
          arcs: [
            { start: 0, span: 1.55 },
            { start: Math.PI, span: 1.55 },
          ],
          exclusive: true,
          activeBrushId: null,
          brushes: [
            {
              id: "C1-A",
              label: "A",
              angle: -Math.PI / 2,
              targetType: "gate",
              targetId: "G1",
              color: "#38bdf8",
              desc: "Drop Gate G1",
            },
            {
              id: "C1-B",
              label: "B",
              angle: 0,
              targetType: "scanner",
              targetId: "S2",
              color: "#f59e0b",
              desc: "Suppress S2",
            },
          ],
        },
        {
          id: "C2",
          label: "C2",
          x: 530,
          y: 300,
          radius: 42,
          angle: 1.1,
          speed: -1.2,
          arcs: [
            { start: 0, span: 1.5 },
            { start: Math.PI, span: 1.5 },
          ],
          exclusive: true,
          activeBrushId: null,
          brushes: [
            {
              id: "C2-A",
              label: "A",
              angle: 0,
              targetType: "gate",
              targetId: "G2",
              color: "#38bdf8",
              desc: "Drop Gate G2",
            },
            {
              id: "C2-B",
              label: "B",
              angle: Math.PI / 2,
              targetType: "airlock",
              targetId: "EXIT",
              color: "#34d399",
              desc: "Power Airlock",
            },
          ],
        },
      ],
      gates: [
        {
          id: "G1",
          label: "G1",
          x1: 359,
          y1: 245,
          x2: 359,
          y2: 345,
          charge: 0,
          holdTime: 3.4,
        },
        {
          id: "G2",
          label: "G2",
          x1: 769,
          y1: 275,
          x2: 769,
          y2: 385,
          charge: 0,
          holdTime: 4.5,
        },
      ],
      scanners: [
        {
          id: "S1",
          label: "S1",
          x: 298,
          y: 52,
          baseAngle: Math.PI * 0.74,
          sweepAmp: 0.48,
          speed: 0.9,
          phase: 0,
          range: 245,
          fov: 0.4,
          suppressedCharge: 0,
          holdTime: 3.2,
        },
        {
          id: "S2",
          label: "S2",
          x: 575,
          y: 48,
          baseAngle: Math.PI * 0.5,
          sweepAmp: 0.68,
          speed: 1.05,
          phase: 1.2,
          range: 255,
          fov: 0.42,
          suppressedCharge: 0,
          holdTime: 3.4,
        },
        {
          id: "S3",
          label: "S3",
          x: 1058,
          y: 575,
          baseAngle: -Math.PI * 0.72,
          sweepAmp: 0.45,
          speed: 1.1,
          phase: 0.6,
          range: 265,
          fov: 0.4,
          suppressedCharge: 0,
          holdTime: 3.0,
        },
      ],
      drones: [
        {
          id: "D1",
          label: "D1",
          waypoints: [
            { x: 425, y: 405 },
            { x: 705, y: 405 },
          ],
          speed: 78,
          range: 160,
          fov: 0.48,
          suppressedCharge: 0,
          holdTime: 3.0,
        },
      ],
      isotopes: [
        { id: "I1", x: 96, y: 112, collected: false },
        { id: "I2", x: 688, y: 112, collected: false },
        { id: "I3", x: 685, y: 562, collected: false },
      ],
    };

    level.conduits = buildConduits(level);
    return level;
  }

  function createLevel2() {
    const level = {
      index: 1,
      code: "SECTOR 02 // PHASE INVERSION",
      title: "Central Dee Chamber",
      timeLimit: 180,
      spawn: { x: 84, y: 92 },
      exit: { x: 1035, y: 545, radius: 28, requiresPower: true },
      hint: "Route 3-way commutators carefully: suppress patrol drones & turrets, glide through cryo bays, collect all 4 Isotopes, and power the Extraction Airlock!",
      walls: [
        ...buildOuterWalls(),
        // Left wing horizontal wall (passage at x: 225..340)
        { x: 22, y: 222, w: 203, h: 18 },
        // Left-to-Center divider with Gates G1 (y: 130..225) and G2 (y: 445..545)
        { x: 340, y: 22, w: 18, h: 108 },
        { x: 340, y: 225, w: 18, h: 220 },
        { x: 340, y: 545, w: 18, h: 93 },
        // Left wing pillar
        { x: 162, y: 405, w: 48, h: 58, pillar: true },
        // Central Dee cover pillars
        { x: 430, y: 138, w: 44, h: 64, pillar: true },
        { x: 655, y: 138, w: 44, h: 64, pillar: true },
        { x: 430, y: 458, w: 44, h: 64, pillar: true },
        { x: 655, y: 458, w: 44, h: 64, pillar: true },
        // Center-to-Right divider with Gate G3 (y: 275..385)
        { x: 775, y: 22, w: 18, h: 253 },
        { x: 775, y: 385, w: 18, h: 253 },
        // Right Vault pillars
        { x: 965, y: 188, w: 48, h: 52, pillar: true },
        { x: 878, y: 445, w: 48, h: 52, pillar: true },
      ],
      zones: [
        // High-friction ceramic zones
        { x: 36, y: 268, w: 288, h: 354, type: "high", label: "HIGH-FRICTION CONTAINMENT" },
        { x: 476, y: 280, w: 180, h: 112, type: "high", label: "HIGH-FRICTION SPINE" },
        { x: 838, y: 266, w: 185, h: 130, type: "high", label: "HIGH-FRICTION HUB" },
        // Zero-friction cryo bays
        { x: 36, y: 38, w: 285, h: 168, type: "zero", label: "ZERO-FRICTION ENTRY" },
        { x: 378, y: 42, w: 376, h: 225, type: "zero", label: "ZERO-FRICTION NORTH DEE" },
        { x: 378, y: 400, w: 376, h: 222, type: "zero", label: "ZERO-FRICTION SOUTH DEE" },
        { x: 806, y: 42, w: 272, h: 192, type: "zero", label: "ZERO-FRICTION REACTOR N" },
        { x: 806, y: 428, w: 272, h: 194, type: "zero", label: "ZERO-FRICTION REACTOR S" },
      ],
      commutators: [
        {
          id: "L2-C1",
          label: "C1",
          x: 258,
          y: 356,
          radius: 40,
          angle: 0.2,
          speed: 1.45,
          arcs: [
            { start: 0, span: 1.3 },
            { start: Math.PI, span: 1.3 },
          ],
          exclusive: true,
          activeBrushId: null,
          brushes: [
            {
              id: "L2-C1-A",
              label: "A",
              angle: -Math.PI / 2,
              targetType: "gate",
              targetId: "L2-G1",
              color: "#38bdf8",
              desc: "Drop Gate G1",
            },
            {
              id: "L2-C1-B",
              label: "B",
              angle: 0,
              targetType: "gate",
              targetId: "L2-G2",
              color: "#22d3ee",
              desc: "Drop Gate G2",
            },
            {
              id: "L2-C1-C",
              label: "C",
              angle: Math.PI,
              targetType: "scanner",
              targetId: "L2-S1",
              color: "#f59e0b",
              desc: "Suppress S1",
            },
          ],
        },
        {
          id: "L2-C2",
          label: "C2",
          x: 566,
          y: 336,
          radius: 44,
          angle: 0.8,
          speed: -1.65,
          arcs: [
            { start: 0, span: 1.4 },
            { start: Math.PI, span: 1.4 },
          ],
          exclusive: true,
          activeBrushId: null,
          brushes: [
            {
              id: "L2-C2-A",
              label: "A",
              angle: -Math.PI / 2,
              targetType: "drone",
              targetId: "L2-D1",
              color: "#f59e0b",
              desc: "Jam Drone D1",
            },
            {
              id: "L2-C2-B",
              label: "B",
              angle: Math.PI / 2,
              targetType: "drone",
              targetId: "L2-D2",
              color: "#f59e0b",
              desc: "Jam Drone D2",
            },
            {
              id: "L2-C2-C",
              label: "C",
              angle: 0,
              targetType: "gate",
              targetId: "L2-G3",
              color: "#38bdf8",
              desc: "Drop Gate G3",
            },
          ],
        },
        {
          id: "L2-C3",
          label: "C3",
          x: 912,
          y: 330,
          radius: 38,
          angle: 0.0,
          speed: 1.75,
          arcs: [
            { start: 0, span: 1.35 },
            { start: Math.PI, span: 1.35 },
          ],
          exclusive: true,
          activeBrushId: null,
          brushes: [
            {
              id: "L2-C3-A",
              label: "A",
              angle: -Math.PI / 2,
              targetType: "scanner",
              targetId: "L2-S2",
              color: "#f59e0b",
              desc: "Suppress S2",
            },
            {
              id: "L2-C3-B",
              label: "B",
              angle: Math.PI / 2,
              targetType: "scanner",
              targetId: "L2-S3",
              color: "#f59e0b",
              desc: "Suppress S3",
            },
            {
              id: "L2-C3-C",
              label: "C",
              angle: 0,
              targetType: "airlock",
              targetId: "EXIT",
              color: "#34d399",
              desc: "Power Airlock",
            },
          ],
        },
      ],
      gates: [
        {
          id: "L2-G1",
          label: "G1",
          x1: 349,
          y1: 130,
          x2: 349,
          y2: 225,
          charge: 0,
          holdTime: 4.0,
        },
        {
          id: "L2-G2",
          label: "G2",
          x1: 349,
          y1: 445,
          x2: 349,
          y2: 545,
          charge: 0,
          holdTime: 4.0,
        },
        {
          id: "L2-G3",
          label: "G3",
          x1: 784,
          y1: 275,
          x2: 784,
          y2: 385,
          charge: 0,
          holdTime: 4.5,
        },
      ],
      scanners: [
        {
          id: "L2-S1",
          label: "S1",
          x: 56,
          y: 330,
          baseAngle: 1.08,
          sweepAmp: 0.42,
          speed: 1.25,
          phase: 0,
          range: 255,
          fov: 0.42,
          suppressedCharge: 0,
          holdTime: 3.2,
        },
        {
          id: "L2-S2",
          label: "S2",
          x: 830,
          y: 64,
          baseAngle: 0.45,
          sweepAmp: 0.52,
          speed: 1.35,
          phase: 0.4,
          range: 265,
          fov: 0.38,
          suppressedCharge: 0,
          holdTime: 3.2,
        },
        {
          id: "L2-S3",
          label: "S3",
          x: 830,
          y: 596,
          baseAngle: -0.45,
          sweepAmp: 0.52,
          speed: 1.35,
          phase: 1.8,
          range: 265,
          fov: 0.38,
          suppressedCharge: 0,
          holdTime: 3.2,
        },
      ],
      drones: [
        {
          id: "L2-D1",
          label: "D1",
          waypoints: [
            { x: 398, y: 215 },
            { x: 734, y: 215 },
          ],
          speed: 105,
          range: 175,
          fov: 0.46,
          suppressedCharge: 0,
          holdTime: 3.4,
        },
        {
          id: "L2-D2",
          label: "D2",
          waypoints: [
            { x: 734, y: 448 },
            { x: 398, y: 448 },
          ],
          speed: 105,
          range: 175,
          fov: 0.46,
          suppressedCharge: 0,
          holdTime: 3.4,
        },
      ],
      isotopes: [
        { id: "L2-I1", x: 92, y: 562, collected: false },
        { id: "L2-I2", x: 566, y: 84, collected: false },
        { id: "L2-I3", x: 566, y: 576, collected: false },
        { id: "L2-I4", x: 1030, y: 92, collected: false },
      ],
    };

    level.conduits = buildConduits(level);
    return level;
  }

  global.LevelCatalog = {
    ARENA_WIDTH,
    ARENA_HEIGHT,
    WALL_THICKNESS,
    createLevel(index) {
      return index === 0 ? createLevel1() : createLevel2();
    },
    count() {
      return 2;
    },
  };
})(window);
